use std::time::Duration;

use serde_json::Value;

use super::acts::Outbox;
use super::desk::{Resolution, Watched};
use super::gate::{error_of, Refusal};
use super::reply;
use crate::browser::lend::TabLend;
use crate::browser::registry::BrowserRegistry;
use crate::query_bridge::protocol::{BridgeError, ASK_GONE};
use crate::query_bridge::TurnId;

pub(crate) const WAIT_LIMIT: Duration = Duration::from_secs(60);
pub(crate) const WAIT_STEP: Duration = Duration::from_millis(100);

#[derive(Debug, PartialEq, Eq)]
pub(crate) enum Polled {
    Waiting,
    Settled(Value),
    Away,
    Gone,
}

pub(crate) struct Poll<'a> {
    pub(crate) registry: &'a BrowserRegistry,
    pub(crate) tab_id: &'a str,
    pub(crate) session_id: &'a str,
    pub(crate) ask_id: &'a str,
    pub(crate) turn: Option<TurnId>,
    pub(crate) outbox: &'a dyn Outbox,
}

fn watched(lend: &mut TabLend, ask_id: &str, turn: Option<TurnId>) -> (Watched, bool) {
    let first = lend.desk().watch(ask_id);
    let Some(turn) = turn else {
        return (first, false);
    };
    if first == Watched::Waiting && !turn.is_live() {
        let is_changed = lend.desk().end_for_turn(turn.pid());
        return (Watched::Resolved(Resolution::Ended), is_changed);
    }
    (first, false)
}

pub(crate) fn poll_once(
    Poll {
        registry,
        tab_id,
        session_id,
        ask_id,
        turn,
        outbox,
    }: Poll<'_>,
) -> Polled {
    let Some(update) = registry.update_lend(tab_id, |lend| match lend.session_id == session_id {
        true => watched(lend, ask_id, turn),
        false => (Watched::Gone, false),
    }) else {
        return Polled::Settled(reply::ended());
    };
    let (watched, is_changed) = update.out;
    if is_changed {
        outbox.lend_changed(&update.window_label, &update.lend);
    }
    match watched {
        Watched::Waiting => Polled::Waiting,
        Watched::Gone => Polled::Gone,
        Watched::Resolved(Resolution::Done(done)) => Polled::Settled(reply::done(&done)),
        Watched::Resolved(Resolution::Refused) => Polled::Settled(reply::refused()),
        Watched::Resolved(Resolution::Ended) => Polled::Settled(reply::ended()),
        Watched::Resolved(Resolution::Away) => Polled::Away,
    }
}

pub(crate) async fn wait_loop(
    limit: Duration,
    step: Duration,
    mut poll: impl FnMut() -> Polled,
) -> Option<Polled> {
    let mut waited = Duration::ZERO;
    loop {
        match poll() {
            Polled::Waiting => {}
            settled => return Some(settled),
        }
        if waited >= limit {
            return None;
        }
        tokio::time::sleep(step).await;
        waited += step;
    }
}

pub(crate) fn gone_error() -> BridgeError {
    BridgeError::coded(
        ASK_GONE,
        "that ask is gone. Run controls to see the page, then decide again.",
    )
}

pub(crate) fn settled_value(polled: Option<Polled>, ask_id: &str) -> Result<Value, BridgeError> {
    match polled {
        None => Ok(reply::asked(ask_id)),
        Some(Polled::Settled(value)) => Ok(value),
        Some(Polled::Gone) => Err(gone_error()),
        Some(Polled::Away) => Err(error_of(&Refusal::WentAway)),
        Some(Polled::Waiting) => Ok(reply::asked(ask_id)),
    }
}

#[cfg(test)]
mod tests {
    use serde_json::json;

    use super::*;
    use crate::browser::act::desk::{Done, Opened, Planned};
    use crate::browser::act::facts::Verb;
    use crate::browser::act::step::{read_step, StepNote};
    use crate::browser::act::wire::{ActView, Ask};
    use crate::browser::profile::ProfileId;
    use crate::browser::registry::{LendRequest, NewTab};
    use tauri::{LogicalPosition, LogicalSize, Rect};

    fn registry_with_ask(turn: Option<TurnId>) -> BrowserRegistry {
        let registry = BrowserRegistry::default();
        registry.insert(NewTab {
            id: "t1",
            session_id: "s1",
            window_label: "main",
            profile: ProfileId::of_workspace("harborline").expect("workspace id is valid"),
            url: "https://acme.test/",
            rect: Rect {
                position: LogicalPosition::new(0.0, 0.0).into(),
                size: LogicalSize::new(10.0, 10.0).into(),
            },
            is_shown: true,
            opener_id: None,
            now_ms: 1,
        });
        registry
            .begin_lend(LendRequest {
                tab_id: "t1",
                session_id: "s1",
                origin: "https://acme.test",
                navigation: 0,
                now_ms: 2,
            })
            .expect("lends");
        registry.update_lend("t1", |lend| {
            lend.act = ActView {
                can_act: true,
                ..ActView::fresh()
            };
            lend.desk()
                .open(Opened {
                    ask: Ask {
                        id: "a1".into(),
                        kind: Verb::Click,
                        label: "Send invoice".into(),
                        text: None,
                        asked_at: 3,
                        also: None,
                        to: None,
                        fields: vec![],
                        more_fields: 0,
                        is_replacing: false,
                    },
                    planned: Planned {
                        generation: 1,
                        turn,
                        verb: Verb::Click,
                        reference: "e1".into(),
                        bound: String::new(),
                        text: None,
                        unasked: 0,
                        option: None,
                        to: None,
                        label: "Send invoice".into(),
                        run_id: None,
                        step: read_step("st-1".into(), 3),
                        is_save: false,
                        covered_by: None,
                        loses_text: false,
                        widens_save: false,
                        files: None,
                    },
                })
                .expect("opens");
        });
        registry
    }

    struct Silent;

    impl Outbox for Silent {
        fn lend_changed(&self, _window_label: &str, _lend: &TabLend) {}
        fn step_over(&self, _window_label: &str, _note: &StepNote) {}
    }

    fn poll_of<'a>(registry: &'a BrowserRegistry, session_id: &'a str, ask_id: &'a str) -> Polled {
        poll_once(Poll {
            registry,
            tab_id: "t1",
            session_id,
            ask_id,
            turn: None,
            outbox: &Silent,
        })
    }

    #[test]
    fn keeps_waiting_while_nobody_answered() {
        let registry = registry_with_ask(None);

        assert_eq!(poll_of(&registry, "s1", "a1"), Polled::Waiting);
    }

    #[test]
    fn hears_done_when_the_press_finished_and_only_once() {
        let registry = registry_with_ask(None);
        registry.update_lend("t1", |lend| {
            lend.desk().answer("a1", true).expect("answers");
            lend.desk().resolve(
                "a1",
                Resolution::Done(Done {
                    title: "Orders".into(),
                    path: "/orders".into(),
                    is_changed: false,
                    field: None,
                    is_unread: false,
                }),
            );
        });

        let first = poll_of(&registry, "s1", "a1");

        assert_eq!(
            first,
            Polled::Settled(json!({
                "state": "done", "title": "Orders", "path": "/orders", "changed": false
            }))
        );
        assert_eq!(poll_of(&registry, "s1", "a1"), Polled::Gone);
    }

    #[test]
    fn hears_refused_when_the_person_said_no() {
        let registry = registry_with_ask(None);
        registry.update_lend("t1", |lend| {
            lend.desk().answer("a1", false).expect("answers");
        });

        assert_eq!(
            poll_of(&registry, "s1", "a1"),
            Polled::Settled(json!({ "state": "refused" }))
        );
    }

    #[test]
    fn hears_ended_when_the_lend_ended_and_holds_no_lock_while_it_waits() {
        let registry = registry_with_ask(None);
        assert_eq!(poll_of(&registry, "s1", "a1"), Polled::Waiting);
        assert!(registry.lend_of("t1").is_some());

        registry.end_lend("t1", crate::browser::lend::EndReason::Taken);

        assert_eq!(
            poll_of(&registry, "s1", "a1"),
            Polled::Settled(json!({ "state": "ended" }))
        );
    }

    #[test]
    fn hears_ended_when_the_turn_that_asked_is_over() {
        let (turn, process) = crate::query_bridge::TurnProcess::of_test(4_000_001);
        let registry = registry_with_ask(Some(turn));
        drop(process);

        let polled = poll_once(Poll {
            registry: &registry,
            tab_id: "t1",
            session_id: "s1",
            ask_id: "a1",
            turn: Some(turn),
            outbox: &Silent,
        });

        assert_eq!(polled, Polled::Settled(json!({ "state": "ended" })));
        let lend = registry.lend_of("t1").expect("still lent");
        assert_eq!(lend.act.ask, None);
        assert_eq!(
            lend.act.ask_end,
            Some(crate::browser::act::wire::AskEnd::TurnEnded)
        );
    }

    #[test]
    fn an_unknown_ask_or_another_session_is_gone() {
        let registry = registry_with_ask(None);

        assert_eq!(poll_of(&registry, "s1", "a9"), Polled::Gone);
        assert_eq!(poll_of(&registry, "s2", "a1"), Polled::Gone);
        assert_eq!(
            settled_value(Some(Polled::Gone), "a9")
                .expect_err("refused")
                .code
                .as_deref(),
            Some(ASK_GONE)
        );
    }

    #[tokio::test]
    async fn stops_waiting_at_the_limit_and_says_asked_so_the_agent_runs_wait_again() {
        let mut calls = 0;

        let polled = wait_loop(Duration::from_millis(30), Duration::from_millis(10), || {
            calls += 1;
            Polled::Waiting
        })
        .await;

        assert_eq!(polled, None);
        assert!(calls >= 3);
        assert_eq!(
            settled_value(polled, "a1").expect("asked")["state"],
            "asked"
        );
    }

    #[tokio::test]
    async fn stops_waiting_the_moment_an_answer_arrives() {
        let mut calls = 0;

        let polled = wait_loop(Duration::from_secs(60), Duration::from_millis(10), || {
            calls += 1;
            match calls {
                1..=2 => Polled::Waiting,
                _ => Polled::Settled(json!({ "state": "refused" })),
            }
        })
        .await;

        assert_eq!(polled, Some(Polled::Settled(json!({ "state": "refused" }))));
        assert_eq!(calls, 3);
    }
}
