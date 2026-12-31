use std::collections::BTreeSet;

use super::text::{shown, MAX_LINE_CHARS};
use crate::browser::console::ConsoleRead;

#[derive(Clone, Debug, PartialEq, Eq)]
pub(crate) struct Sent {
    pub(crate) id: String,
    pub(crate) what: String,
    pub(crate) status: Option<u16>,
}

#[derive(Clone, Debug, Default, PartialEq, Eq)]
pub(crate) struct Traffic {
    pub(crate) is_heard: bool,
    pub(crate) running: Vec<Sent>,
    pub(crate) over: Vec<Sent>,
    pub(crate) loading: Vec<String>,
}

fn carries_something(method: &str) -> bool {
    !matches!(method, "" | "GET" | "HEAD" | "OPTIONS")
}

fn sent(id: &str, method: &str, address: &str, status: Option<u16>) -> Option<Sent> {
    carries_something(method).then(|| Sent {
        id: id.to_string(),
        what: shown(&format!("{method} {address}"), MAX_LINE_CHARS),
        status,
    })
}

impl Sent {
    fn has_failed(&self) -> bool {
        self.status
            .is_some_and(|status| status == 0 || status >= 400)
    }
}

pub(crate) fn traffic_of(read: &ConsoleRead) -> Traffic {
    Traffic {
        is_heard: read.is_heard,
        loading: read.running.iter().map(|one| one.id.clone()).collect(),
        running: read
            .running
            .iter()
            .filter_map(|one| sent(&one.id, &one.method, &one.address, None))
            .collect(),
        over: read
            .entries
            .iter()
            .filter_map(|entry| {
                let id = &entry.network.as_ref()?.id;
                sent(id, entry.method.as_deref()?, &entry.text, entry.status)
            })
            .collect(),
    }
}

#[derive(Default)]
pub(super) struct Ledger {
    before: BTreeSet<String>,
    answered: BTreeSet<String>,
    pub(super) is_heard: bool,
    pub(super) running: Vec<Sent>,
    pub(super) failed: Option<Sent>,
    pub(super) answered_since_failure: usize,
}

impl Ledger {
    pub(super) fn starting_from(traffic: &Traffic) -> Self {
        Self {
            before: traffic.running.iter().map(|one| one.id.clone()).collect(),
            ..Self::default()
        }
    }

    pub(super) fn take(&mut self, traffic: Traffic) {
        self.is_heard = traffic.is_heard;
        let is_new = |one: &Sent| !self.before.contains(&one.id);
        let over: Vec<Sent> = traffic.over.into_iter().filter(is_new).collect();
        self.running = traffic.running.into_iter().filter(is_new).collect();
        for one in over {
            match one.has_failed() {
                true => {
                    self.failed = Some(one);
                    self.answered_since_failure = 0;
                }
                false => {
                    let is_first = self.answered.insert(one.id);
                    self.answered_since_failure += usize::from(is_first);
                }
            }
        }
    }

    pub(super) fn sent_count(&self) -> usize {
        self.answered.len() + self.running.len() + usize::from(self.failed.is_some())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn one(id: &str, status: Option<u16>) -> Sent {
        Sent {
            id: id.into(),
            what: "POST store.acme.test/files".into(),
            status,
        }
    }

    fn traffic(running: Vec<Sent>, over: Vec<Sent>) -> Traffic {
        Traffic {
            is_heard: true,
            running,
            over,
            ..Traffic::default()
        }
    }

    #[test]
    fn a_request_that_ran_before_the_files_is_not_theirs() {
        let mut ledger = Ledger::starting_from(&traffic(vec![one("r1", None)], vec![]));

        ledger.take(traffic(
            vec![one("r1", None), one("r2", None)],
            vec![one("r1", Some(500))],
        ));

        assert_eq!(ledger.running, vec![one("r2", None)]);
        assert_eq!(ledger.failed, None);
        assert_eq!(ledger.sent_count(), 1);
    }

    #[test]
    fn a_request_that_got_no_answer_or_a_refusal_has_failed() {
        for status in [0, 403, 503] {
            let mut ledger = Ledger::default();

            ledger.take(traffic(vec![], vec![one("r1", Some(status))]));

            assert_eq!(ledger.failed, Some(one("r1", Some(status))));
        }
    }

    #[test]
    fn a_request_that_only_reads_is_no_upload() {
        assert_eq!(sent("r1", "GET", "/orders", Some(500)), None);
        assert!(sent("r1", "PUT", "/orders", Some(200)).is_some());
    }
}
