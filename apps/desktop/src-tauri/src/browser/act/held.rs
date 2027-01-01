use std::collections::{BTreeMap, BTreeSet};

use super::desk::Stage;
use crate::browser::lend::TabLend;

#[derive(Debug, PartialEq, Eq)]
pub(crate) enum Paint {
    Hold { reference: String },
    Release,
}

#[derive(Default)]
pub(crate) struct Held {
    asks: BTreeMap<String, String>,
    pointed: BTreeSet<String>,
}

impl Held {
    pub(crate) fn step(&mut self, lend: &TabLend) -> Option<Paint> {
        if lend.act.now.is_some() || lend.act.ask.is_some() {
            self.pointed.insert(lend.tab_id.clone());
        }
        let waiting = lend
            .pending
            .as_ref()
            .filter(|pending| pending.stage == Stage::Waiting && lend.act.ask.is_some());
        match waiting {
            Some(pending) => {
                if self.asks.get(&lend.tab_id) == Some(&pending.id) {
                    return None;
                }
                self.asks.insert(lend.tab_id.clone(), pending.id.clone());
                Some(Paint::Hold {
                    reference: pending.planned.reference.clone(),
                })
            }
            None => self.asks.remove(&lend.tab_id).map(|_| Paint::Release),
        }
    }

    pub(crate) fn gone(&mut self, tab_id: &str) -> bool {
        self.asks.remove(tab_id).is_some()
    }

    pub(crate) fn keeps(&self, tab_id: &str) -> bool {
        self.asks.contains_key(tab_id)
    }

    pub(crate) fn pointed(&self) -> Vec<String> {
        self.pointed.iter().cloned().collect()
    }

    pub(crate) fn leaves(&mut self, tab_id: &str) -> bool {
        self.asks.remove(tab_id);
        self.pointed.remove(tab_id)
    }

    pub(crate) fn tabs(&self) -> Vec<String> {
        self.asks.keys().cloned().collect()
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::browser::act::desk::{Opened, Planned};
    use crate::browser::act::facts::Verb;
    use crate::browser::act::step::read_step;
    use crate::browser::act::stillness::Stillness;
    use crate::browser::act::wire::{ActView, Ask};

    fn lend() -> TabLend {
        TabLend {
            tab_id: "t1".into(),
            session_id: "s1".into(),
            origin: "https://acme.test".into(),
            lent_at: 1,
            generation: 1,
            last_read: None,
            act: ActView {
                can_act: true,
                ..ActView::fresh()
            },
            pending: None,
            typed: 0,
            stillness: Stillness::default(),
            is_covered: false,
        }
    }

    fn ask(lend: &mut TabLend, id: &str) {
        lend.desk()
            .open(Opened {
                ask: Ask {
                    id: id.into(),
                    kind: Verb::Click,
                    label: "Send".into(),
                    text: None,
                    asked_at: 1,
                    also: None,
                    to: None,
                    fields: vec![],
                    more_fields: 0,
                    is_replacing: false,
                    because: None,
                },
                planned: Planned {
                    generation: 1,
                    turn: None,
                    verb: Verb::Click,
                    reference: "d1-e4".into(),
                    bound: String::new(),
                    text: None,
                    unasked: 0,
                    option: None,
                    to: None,
                    label: "Send".into(),
                    run_id: None,
                    step: read_step("st-1".into(), 1),
                    is_save: false,
                    is_covered: false,
                    is_page_read: false,
                    files: None,
                },
            })
            .expect("opens");
    }

    #[test]
    fn holds_the_outline_while_an_ask_waits_and_releases_it_when_the_ask_ends() {
        let mut held = Held::default();
        let mut lend = lend();
        assert_eq!(held.step(&lend), None);

        ask(&mut lend, "a1");
        assert_eq!(
            held.step(&lend),
            Some(Paint::Hold {
                reference: "d1-e4".into()
            })
        );
        assert_eq!(held.step(&lend), None);

        lend.desk().end_ask();
        assert_eq!(held.step(&lend), Some(Paint::Release));
        assert_eq!(held.step(&lend), None);
    }

    #[test]
    fn releases_when_the_answer_is_taken() {
        let mut held = Held::default();
        let mut lend = lend();
        ask(&mut lend, "a1");
        held.step(&lend);

        lend.desk().answer("a1", true).expect("answers");

        assert_eq!(held.step(&lend), Some(Paint::Release));
    }

    #[test]
    fn forgets_a_tab_that_is_gone() {
        let mut held = Held::default();
        let mut lend = lend();
        ask(&mut lend, "a1");
        held.step(&lend);

        assert_eq!(held.tabs(), vec!["t1".to_string()]);
        assert!(held.gone("t1"));
        assert!(!held.gone("t1"));
    }

    #[test]
    fn the_pointer_leaves_a_tab_once_whatever_was_shown_there() {
        let mut held = Held::default();
        let mut lend = lend();
        held.step(&lend);
        assert_eq!(held.pointed(), Vec::<String>::new());

        lend.act.now = Some(read_step("st-1".into(), 1));
        held.step(&lend);
        lend.act.now = None;
        held.step(&lend);

        assert_eq!(held.pointed(), vec!["t1".to_string()]);
        assert!(held.leaves("t1"));
        assert!(!held.leaves("t1"));
    }

    #[test]
    fn a_late_hold_for_an_ask_that_has_ended_is_stale() {
        let mut held = Held::default();
        let mut lend = lend();
        ask(&mut lend, "a1");
        held.step(&lend);
        assert!(held.keeps("t1"));

        lend.desk().end_ask();
        held.step(&lend);

        assert!(!held.keeps("t1"));
        assert!(!held.keeps("t2"));
    }
}
