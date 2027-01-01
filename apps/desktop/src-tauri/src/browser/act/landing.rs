use std::time::{Duration, Instant};

use serde::Deserialize;

use super::acts::{run_checked, still_ours, Env, Pressing, Script};
use super::gate::Refusal;
use super::text::{shown, MAX_LINE_CHARS};
use super::traffic::{Ledger, Sent};

const LOOK_EVERY: Duration = Duration::from_millis(250);
const CALM: Duration = Duration::from_millis(700);
const CALM_WITHOUT_A_NAME: Duration = Duration::from_secs(2);
const CALM_AFTER_A_FAILURE: Duration = Duration::from_secs(3);
const NOTHING_AFTER: Duration = Duration::from_secs(4);
const MARK_LEFT_ALONE: Duration = Duration::from_secs(15);
const LONGEST: Duration = Duration::from_secs(50);
const PATIENCE: Duration = Duration::from_secs(25);
const SLOWEST_BYTES_A_SECOND: u64 = 100_000;

#[derive(Clone, Debug, Default, PartialEq, Eq, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub(crate) struct Sight {
    pub(crate) pending: usize,
    pub(crate) busy: usize,
    pub(crate) shown: usize,
    pub(crate) is_held: bool,
    pub(crate) is_on_view: bool,
    pub(crate) is_touched: bool,
    pub(crate) message: String,
    pub(crate) print: String,
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub(crate) enum Trouble {
    Failed(Sent),
    NoAnswer(Sent),
    LeftAlone,
    Ignored,
    Said(String),
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub(crate) enum Landing {
    Attached { is_shown: bool },
    Uploading(Option<Sent>),
    Stuck(Trouble),
}

#[derive(Debug, PartialEq, Eq)]
pub(super) enum Look {
    Again,
    Nothing,
    Ignored,
    Over(Landing),
}

pub(super) struct Seen<'a> {
    pub(super) sight: &'a Sight,
    pub(super) ledger: &'a Ledger,
    pub(super) files: usize,
    pub(super) bytes: u64,
    pub(super) waited: Duration,
    pub(super) calm: Duration,
}

fn stuck(trouble: Trouble) -> Look {
    Look::Over(Landing::Stuck(trouble))
}

fn trouble_of(seen: &Seen<'_>) -> Option<Trouble> {
    let message = shown(&seen.sight.message, MAX_LINE_CHARS);
    let is_made_good = message.is_empty()
        && seen.sight.shown >= seen.files
        && seen.ledger.answered_since_failure >= seen.files;
    let failed = seen.ledger.failed.as_ref().filter(|_| !is_made_good);
    match (failed, message.is_empty()) {
        (Some(failed), _) => Some(Trouble::Failed(failed.clone())),
        (None, false) => Some(Trouble::Said(message)),
        (None, true) => None,
    }
}

fn patience_for(bytes: u64) -> Duration {
    PATIENCE + Duration::from_secs(bytes / SLOWEST_BYTES_A_SECOND)
}

fn look_while_it_runs(seen: &Seen<'_>) -> Look {
    let oldest = seen.ledger.running.first();
    let is_marked = seen.sight.pending > 0 || seen.sight.busy > 0;
    if oldest.is_none() && seen.calm >= CALM_AFTER_A_FAILURE {
        if let Some(trouble) = trouble_of(seen) {
            return stuck(trouble);
        }
    }
    if oldest.is_none() && seen.ledger.is_heard && seen.calm >= MARK_LEFT_ALONE {
        return stuck(Trouble::LeftAlone);
    }
    if seen.waited < LONGEST {
        return Look::Again;
    }
    match oldest {
        Some(sent) if is_marked && seen.calm >= patience_for(seen.bytes) => {
            stuck(Trouble::NoAnswer(sent.clone()))
        }
        _ => Look::Over(Landing::Uploading(oldest.cloned())),
    }
}

pub(super) fn look_at(seen: &Seen<'_>) -> Look {
    let sight = seen.sight;
    if sight.pending > 0 || sight.busy > 0 || !seen.ledger.running.is_empty() {
        return look_while_it_runs(seen);
    }
    if let Some(trouble) = trouble_of(seen) {
        return match seen.calm >= CALM_AFTER_A_FAILURE || seen.waited >= LONGEST {
            true => stuck(trouble),
            false => Look::Again,
        };
    }
    if sight.shown >= seen.files || sight.is_on_view {
        return match seen.calm >= CALM {
            true => Look::Over(Landing::Attached { is_shown: true }),
            false => Look::Again,
        };
    }
    if sight.is_touched || seen.ledger.sent_count() > 0 {
        return match seen.calm >= CALM_WITHOUT_A_NAME {
            true => Look::Over(Landing::Attached { is_shown: false }),
            false => Look::Again,
        };
    }
    match (seen.waited >= NOTHING_AFTER, sight.is_held) {
        (false, _) => Look::Again,
        (true, true) => Look::Ignored,
        (true, false) => Look::Nothing,
    }
}

pub(super) struct Watching<'a> {
    pub(super) pressing: &'a Pressing<'a>,
    pub(super) site: &'a str,
    pub(super) files: usize,
    pub(super) bytes: u64,
}

fn sight_of(env: &Env<'_>, site: &str) -> Result<Option<Sight>, Refusal> {
    let script = Script {
        op: "landed",
        reference: "",
        text: "",
        option: "",
        to: "",
        expect: "",
        site,
        is_asked: false,
        is_page_read: false,
    };
    match run_checked(env, &script) {
        Ok(outcome) => Ok(outcome.landed),
        Err(Refusal::PageDidNotAnswer) => Err(Refusal::PageDidNotAnswer),
        Err(_) => Ok(None),
    }
}

pub(super) enum Watched {
    Unseen,
    Nothing,
    Ignored,
    Landed(Landing),
}

pub(super) fn watch(
    env: &Env<'_>,
    watching: &Watching<'_>,
    mut ledger: Ledger,
) -> Result<Watched, Refusal> {
    let begun = Instant::now();
    let mut rested = Duration::ZERO;
    let mut last = (Sight::default(), 0_usize, Duration::ZERO);
    loop {
        still_ours(env, watching.pressing)?;
        ledger.take(env.page.traffic());
        let waited = rested.max(begun.elapsed());
        match sight_of(env, watching.site) {
            Ok(None) => return Ok(Watched::Unseen),
            Ok(Some(sight)) => {
                let count = ledger.sent_count() - ledger.running.len();
                if (&sight, count) != (&last.0, last.1) {
                    last = (sight, count, waited);
                }
            }
            Err(_) if waited >= LONGEST => {
                return Ok(Watched::Landed(Landing::Uploading(None)));
            }
            Err(_) => {}
        }
        let look = look_at(&Seen {
            sight: &last.0,
            ledger: &ledger,
            files: watching.files,
            bytes: watching.bytes,
            waited,
            calm: waited.saturating_sub(last.2),
        });
        match look {
            Look::Again => {}
            Look::Nothing => return Ok(Watched::Nothing),
            Look::Ignored => return Ok(Watched::Ignored),
            Look::Over(landing) => return Ok(Watched::Landed(landing)),
        }
        env.page.rest(LOOK_EVERY);
        rested += LOOK_EVERY;
    }
}

#[cfg(test)]
mod tests {
    use super::super::traffic::Traffic;
    use super::*;

    fn post(status: Option<u16>) -> Sent {
        Sent {
            id: "r2".into(),
            what: "POST store.acme.test/files".into(),
            status,
        }
    }

    fn ledger(running: Vec<Sent>, over: Vec<Sent>) -> Ledger {
        let mut ledger = Ledger::default();
        ledger.take(Traffic {
            is_heard: true,
            running,
            over,
            ..Traffic::default()
        });
        ledger
    }

    fn look(sight: Sight, ledger: &Ledger, waited: u64, calm: u64) -> Look {
        look_at(&Seen {
            sight: &sight,
            ledger,
            files: 2,
            bytes: 200_000,
            waited: Duration::from_secs(waited),
            calm: Duration::from_secs(calm),
        })
    }

    fn marked() -> Sight {
        Sight {
            pending: 2,
            is_touched: true,
            ..Sight::default()
        }
    }

    fn shows(shown: usize) -> Sight {
        Sight {
            shown,
            is_touched: true,
            ..Sight::default()
        }
    }

    #[test]
    fn it_is_attached_only_when_every_file_shows_and_nothing_runs() {
        let quiet = ledger(vec![], vec![post(Some(204))]);
        let running = ledger(vec![post(None)], vec![]);
        let attached = Look::Over(Landing::Attached { is_shown: true });

        assert_eq!(look(shows(2), &quiet, 3, 1), attached);
        assert_eq!(look(shows(2), &quiet, 3, 0), Look::Again);
        assert_eq!(look(shows(2), &running, 3, 1), Look::Again);
        assert_eq!(look(shows(1), &quiet, 3, 1), Look::Again);
        assert_eq!(look(marked(), &quiet, 3, 1), Look::Again);
    }

    #[test]
    fn a_failed_request_is_named_whether_the_mark_stays_or_goes() {
        let failed = ledger(vec![], vec![post(Some(503))]);
        let said = Look::Over(Landing::Stuck(Trouble::Failed(post(Some(503)))));

        assert_eq!(look(marked(), &failed, 4, 3), said);
        assert_eq!(look(shows(0), &failed, 4, 3), said);
        assert_eq!(look(shows(0), &failed, 2, 1), Look::Again);
        assert_eq!(look(marked(), &failed, 2, 1), Look::Again);
    }

    #[test]
    fn names_on_the_page_never_hide_a_failed_upload() {
        let failed = ledger(vec![], vec![post(Some(503))]);
        let said = Look::Over(Landing::Stuck(Trouble::Failed(post(Some(503)))));
        assert_eq!(look(shows(2), &failed, 2, 1), Look::Again);
        assert_eq!(look(shows(2), &failed, 4, 3), said);
        assert_eq!(look(shows(2), &failed, 50, 0), said);

        let half = ledger(vec![], vec![post(Some(503)), post(Some(204))]);
        assert_eq!(look(shows(2), &half, 4, 3), said);
    }

    #[test]
    fn a_retry_of_the_page_that_went_through_is_attached() {
        let again = |id: &str| Sent {
            id: id.into(),
            ..post(Some(204))
        };
        let retried = ledger(vec![], vec![post(Some(503)), again("r3"), again("r4")]);

        assert_eq!(
            look(shows(2), &retried, 4, 1),
            Look::Over(Landing::Attached { is_shown: true })
        );
        let complaining = Sight {
            message: "one.png Upload failed".into(),
            ..shows(2)
        };
        assert_eq!(
            look(complaining, &retried, 4, 3),
            Look::Over(Landing::Stuck(Trouble::Failed(post(Some(503)))))
        );
    }

    #[test]
    fn a_mark_that_nothing_works_on_is_stuck() {
        let quiet = ledger(vec![], vec![]);

        assert_eq!(look(marked(), &quiet, 14, 14), Look::Again);
        assert_eq!(
            look(marked(), &quiet, 15, 15),
            Look::Over(Landing::Stuck(Trouble::LeftAlone))
        );
        assert_eq!(look(marked(), &Ledger::default(), 15, 15), Look::Again);
    }

    #[test]
    fn a_request_with_no_answer_is_waited_for_and_then_named() {
        let running = ledger(vec![post(None)], vec![]);

        assert_eq!(look(marked(), &running, 49, 49), Look::Again);
        assert_eq!(
            look(marked(), &running, 50, 50),
            Look::Over(Landing::Stuck(Trouble::NoAnswer(post(None))))
        );
        assert_eq!(
            look(marked(), &running, 50, 5),
            Look::Over(Landing::Uploading(Some(post(None))))
        );
    }

    #[test]
    fn what_the_page_says_is_the_reason_when_no_request_failed() {
        let sight = Sight {
            message: "That file is too large".into(),
            ..shows(0)
        };

        assert_eq!(
            look(sight, &ledger(vec![], vec![]), 4, 3),
            Look::Over(Landing::Stuck(Trouble::Said(
                "That file is too large".into()
            )))
        );
    }

    #[test]
    fn a_hidden_field_that_holds_the_files_is_not_called_attached_when_nothing_moves() {
        let quiet = ledger(vec![], vec![]);
        let hidden = || Sight {
            is_held: true,
            ..Sight::default()
        };
        let seen = Sight {
            is_on_view: true,
            ..hidden()
        };

        assert_eq!(look(hidden(), &quiet, 3, 3), Look::Again);
        assert_eq!(look(hidden(), &quiet, 4, 4), Look::Ignored);
        assert_eq!(
            look(seen, &quiet, 1, 1),
            Look::Over(Landing::Attached { is_shown: true })
        );
    }

    #[test]
    fn a_page_that_did_nothing_took_nothing() {
        let quiet = ledger(vec![], vec![]);

        assert_eq!(look(Sight::default(), &quiet, 3, 3), Look::Again);
        assert_eq!(look(Sight::default(), &quiet, 4, 4), Look::Nothing);
        assert_eq!(
            look(shows(0), &quiet, 4, 2),
            Look::Over(Landing::Attached { is_shown: false })
        );
    }
}
