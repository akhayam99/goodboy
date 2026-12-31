use std::hash::{DefaultHasher, Hash, Hasher};

const SAME_LOOKS: usize = 3;
const SAME_FOR_MS: i64 = 60_000;
const SAME_ACTS: usize = 3;
const MAX_KINDS: usize = 12;

pub(crate) const SAME_ACT: &str =
    "The same act ended the same way three times in a row. Do not try it again: take another way, or end your turn as blocked and say what the page shows.";

#[derive(Clone, Debug, PartialEq, Eq)]
struct Looked {
    kind: String,
    print: u64,
}

#[derive(Clone, Debug, Default, PartialEq, Eq)]
pub(crate) struct Stillness {
    looked: Vec<Looked>,
    since_ms: Option<i64>,
    same_looks: usize,
    last_act: Option<u64>,
    same_acts: usize,
    waited: Vec<String>,
}

pub(crate) fn print_of(text: &str) -> u64 {
    let mut hasher = DefaultHasher::new();
    text.hash(&mut hasher);
    hasher.finish()
}

pub(crate) fn same_page(for_ms: i64) -> String {
    let minutes = (for_ms / 60_000).max(1);
    let unit = match minutes {
        1 => "minute",
        _ => "minutes",
    };
    format!(
        "Nothing new on this page for {minutes} {unit}. Do not sleep and look again: take the next step, or end your turn as blocked and say what the page shows."
    )
}

impl Stillness {
    pub(crate) fn news(&mut self, now_ms: i64) {
        *self = Self {
            since_ms: Some(now_ms),
            waited: std::mem::take(&mut self.waited),
            ..Self::default()
        };
    }

    pub(crate) fn look(&mut self, kind: &str, print: u64, now_ms: i64) -> Option<i64> {
        let since = *self.since_ms.get_or_insert(now_ms);
        let Some(looked) = self.looked.iter_mut().find(|looked| looked.kind == kind) else {
            if self.looked.len() == MAX_KINDS {
                self.looked.remove(0);
            }
            self.looked.push(Looked {
                kind: kind.to_string(),
                print,
            });
            return None;
        };
        if looked.print != print {
            looked.print = print;
            self.since_ms = Some(now_ms);
            self.same_looks = 0;
            self.last_act = None;
            self.same_acts = 0;
            return None;
        }
        self.same_looks += 1;
        (self.same_looks >= SAME_LOOKS && now_ms - since >= SAME_FOR_MS).then_some(since)
    }

    pub(crate) fn has_waited_for(&self, request: &str) -> bool {
        self.waited.iter().any(|id| id == request)
    }

    pub(crate) fn wait_no_more_for(&mut self, requests: Vec<String>) {
        self.waited = requests;
    }

    pub(crate) fn act(&mut self, print: u64) -> bool {
        if self.last_act != Some(print) {
            self.last_act = Some(print);
            self.same_acts = 0;
        }
        self.same_acts += 1;
        self.same_acts >= SAME_ACTS
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const MINUTE: i64 = 60_000;

    #[test]
    fn a_page_that_stays_the_same_is_named_after_three_more_looks_and_a_minute() {
        let mut still = Stillness::default();

        assert_eq!(still.look("page", 7, 1_000), None);
        assert_eq!(still.look("page", 7, 30_000), None);
        assert_eq!(still.look("page", 7, 90_000), None);
        assert_eq!(still.look("page", 7, 4 * MINUTE), Some(1_000));
        assert_eq!(still.look("page", 7, 5 * MINUTE), Some(1_000));
    }

    #[test]
    fn quick_looks_and_looks_of_another_kind_are_not_a_wait() {
        let mut still = Stillness::default();

        for at in 0..20 {
            assert_eq!(still.look("page", 7, at * 100), None);
        }
        let mut still = Stillness::default();
        for (at, kind) in ["page", "controls", "controls e4", "controls e5"]
            .iter()
            .enumerate()
        {
            let now = i64::try_from(at).expect("small") * MINUTE;
            assert_eq!(still.look(kind, 7, now), None);
        }
    }

    #[test]
    fn a_change_of_the_page_or_an_act_that_did_something_starts_again() {
        let mut still = Stillness::default();
        for at in 0..3 {
            still.look("page", 7, at * MINUTE);
        }

        assert_eq!(still.look("page", 8, 4 * MINUTE), None);
        assert_eq!(still.look("page", 8, 5 * MINUTE), None);
        still.news(6 * MINUTE);
        assert_eq!(still.look("page", 8, 9 * MINUTE), None);
        assert_eq!(still.look("page", 8, 9 * MINUTE + 1), None);
    }

    #[test]
    fn the_third_same_end_of_the_same_act_is_named_and_another_act_starts_again() {
        let mut still = Stillness::default();

        assert!(!still.act(print_of("click e4 covered")));
        assert!(!still.act(print_of("click e4 covered")));
        assert!(still.act(print_of("click e4 covered")));
        assert!(!still.act(print_of("click e5 covered")));
        assert!(!still.act(print_of("click e4 covered")));
    }

    #[test]
    fn an_act_that_brought_something_new_to_the_page_is_no_repeat() {
        let mut still = Stillness::default();
        still.look("page", 1, 0);
        for print in 2..8 {
            assert!(!still.act(print_of("click e4")));
            still.look("page", print, 0);
        }

        assert!(!still.act(print_of("click e4")));
        still.look("page", 7, 0);
        assert!(!still.act(print_of("click e4")));
        still.look("page", 7, 0);
        assert!(still.act(print_of("click e4")));
    }

    #[test]
    fn says_the_minutes_in_words() {
        assert!(same_page(61_000).starts_with("Nothing new on this page for 1 minute."));
        assert!(same_page(5 * MINUTE).starts_with("Nothing new on this page for 5 minutes."));
    }
}
