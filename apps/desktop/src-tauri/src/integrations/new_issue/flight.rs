use std::collections::{HashMap, HashSet};
use std::future::Future;
use std::sync::{Mutex, MutexGuard, OnceLock, PoisonError};

use super::{CreatedIssue, IssueDraft, NewIssueError};

const NO_LINK: &str = "There is no link to look for this task by.";

#[derive(Default)]
struct Board {
    flying: HashSet<String>,
    made: HashMap<String, Vec<CreatedIssue>>,
}

fn board() -> MutexGuard<'static, Board> {
    static BOARD: OnceLock<Mutex<Board>> = OnceLock::new();
    BOARD
        .get_or_init(Mutex::default)
        .lock()
        .unwrap_or_else(PoisonError::into_inner)
}

struct Flight {
    source: String,
}

impl Flight {
    fn take(source: &str) -> Result<Self, NewIssueError> {
        if !board().flying.insert(source.to_string()) {
            return Err(NewIssueError::Busy);
        }
        Ok(Flight {
            source: source.to_string(),
        })
    }

    fn land(&self, issue: &CreatedIssue) {
        let mut board = board();
        let made = board.made.entry(self.source.clone()).or_default();
        if !made.iter().any(|held| held.url == issue.url) {
            made.push(issue.clone());
        }
    }
}

impl Drop for Flight {
    fn drop(&mut self) {
        board().flying.remove(&self.source);
    }
}

pub(crate) fn made_from(source: &str) -> Vec<CreatedIssue> {
    board().made.get(source.trim()).cloned().unwrap_or_default()
}

fn unknown_of(found: Vec<CreatedIssue>, known_urls: &[String]) -> Option<CreatedIssue> {
    found
        .into_iter()
        .find(|issue| !known_urls.contains(&issue.url))
}

pub(crate) async fn create_once<Find, Found, Write>(
    draft: &IssueDraft,
    find: Find,
    write: Write,
) -> Result<CreatedIssue, NewIssueError>
where
    Find: Fn() -> Found,
    Found: Future<Output = Result<Vec<CreatedIssue>, NewIssueError>>,
    Write: Future<Output = Result<CreatedIssue, NewIssueError>>,
{
    let source = draft.source.trim();
    if source.is_empty() {
        return Err(NewIssueError::Refused(NO_LINK.to_string()));
    }
    let flight = Flight::take(source)?;
    if let Some(issue) = unknown_of(made_from(source), &draft.known_urls) {
        return Err(NewIssueError::AlreadyMade(issue));
    }
    let before = find().await.map_err(NewIssueError::before_the_write)?;
    if let Some(issue) = unknown_of(before, &draft.known_urls) {
        flight.land(&issue);
        return Err(NewIssueError::AlreadyMade(issue));
    }
    let failure = match write.await {
        Ok(issue) => {
            flight.land(&issue);
            return Ok(issue);
        }
        Err(failure) => failure,
    };
    if !matches!(failure, NewIssueError::Unconfirmed(_)) {
        return Err(failure);
    }
    let after = find().await.unwrap_or_default();
    match unknown_of(after, &draft.known_urls) {
        Some(issue) => {
            flight.land(&issue);
            Ok(issue)
        }
        None => Err(failure),
    }
}

#[cfg(test)]
mod tests {
    use std::sync::atomic::{AtomicUsize, Ordering};

    use super::super::testing::draft_from;
    use super::*;

    fn issue(key: &str) -> CreatedIssue {
        CreatedIssue {
            key: key.to_string(),
            url: format!("link/{key}"),
            is_person_lost: false,
        }
    }

    fn lost() -> NewIssueError {
        NewIssueError::Unconfirmed("no answer".to_string())
    }

    #[tokio::test]
    async fn two_windows_that_press_together_make_one_task() {
        let draft = draft_from("two-windows");
        let writes = AtomicUsize::new(0);
        let press = || async {
            create_once(&draft, || async { Ok(vec![]) }, async {
                writes.fetch_add(1, Ordering::SeqCst);
                tokio::task::yield_now().await;
                Ok(issue("LED-1"))
            })
            .await
        };
        let (first, second) = tokio::join!(press(), press());
        assert_eq!(first, Ok(issue("LED-1")));
        assert_eq!(second, Err(NewIssueError::Busy));
        assert_eq!(
            press().await,
            Err(NewIssueError::AlreadyMade(issue("LED-1")))
        );
        assert_eq!(writes.load(Ordering::SeqCst), 1);
        assert_eq!(made_from("two-windows"), vec![issue("LED-1")]);
    }

    #[tokio::test]
    async fn a_task_the_person_saw_does_not_stop_another_one() {
        let mut draft = draft_from("another-one");
        draft.known_urls = vec!["link/LED-1".to_string()];
        let made = create_once(&draft, || async { Ok(vec![issue("LED-1")]) }, async {
            Ok(issue("LED-2"))
        })
        .await;
        assert_eq!(made, Ok(issue("LED-2")));
    }

    #[tokio::test]
    async fn a_lost_answer_is_looked_for_and_found() {
        let draft = draft_from("lost-found");
        let looks = AtomicUsize::new(0);
        let made = create_once(
            &draft,
            || async {
                match looks.fetch_add(1, Ordering::SeqCst) {
                    0 => Ok(vec![]),
                    _ => Ok(vec![issue("LED-3")]),
                }
            },
            async { Err(lost()) },
        )
        .await;
        assert_eq!(made, Ok(issue("LED-3")));
        assert_eq!(looks.load(Ordering::SeqCst), 2);
    }

    #[tokio::test]
    async fn a_lost_answer_that_is_not_found_stays_a_doubt_and_can_be_tried_again() {
        let draft = draft_from("lost-unknown");
        let made = create_once(&draft, || async { Ok(vec![]) }, async { Err(lost()) }).await;
        assert_eq!(made, Err(lost()));
        let again = create_once(&draft, || async { Ok(vec![issue("LED-4")]) }, async {
            panic!("the task is there already")
        })
        .await;
        assert_eq!(again, Err(NewIssueError::AlreadyMade(issue("LED-4"))));
    }

    #[tokio::test]
    async fn nothing_is_written_when_the_host_cannot_be_read() {
        let draft = draft_from("silent");
        let made = create_once(&draft, || async { Err(lost()) }, async {
            panic!("nothing may be written")
        })
        .await;
        assert_eq!(made.expect_err("silent").kind(), "unreachable");
    }

    #[tokio::test]
    async fn a_clear_no_ends_the_flight_without_a_second_look() {
        let draft = draft_from("refused");
        let looks = AtomicUsize::new(0);
        let no = || NewIssueError::Refused("title: is too long".to_string());
        let made = create_once(
            &draft,
            || async {
                looks.fetch_add(1, Ordering::SeqCst);
                Ok(vec![])
            },
            async { Err(no()) },
        )
        .await;
        assert_eq!(made, Err(no()));
        assert_eq!(looks.load(Ordering::SeqCst), 1);
        assert_eq!(made_from("refused"), vec![]);
    }

    #[tokio::test]
    async fn a_source_with_no_link_makes_nothing() {
        let made = create_once(&draft_from(" "), || async { Ok(vec![]) }, async {
            panic!("nothing may be written")
        })
        .await;
        assert_eq!(made.expect_err("no link").kind(), "refused");
    }
}
