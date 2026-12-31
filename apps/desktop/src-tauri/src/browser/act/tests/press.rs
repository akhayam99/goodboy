use serde_json::json;

use super::*;
use crate::browser::act::acts::{act, answer, Actor, Answering, Request};
use crate::browser::act::facts::Verb;
use crate::browser::act::wait::{poll_once, Poll, Polled};
use crate::browser::act::wire::AskEnd;
use crate::query_bridge::protocol::{ACT_REFUSED, NOT_LENT};

fn answer_yes(rig: &Rig, page: &dyn Page) {
    rig.run_on(page, |env| {
        answer(
            env,
            Answering {
                tab_id: "t1",
                session_id: "s1",
                ask_id: "ask-1",
                is_allowed: true,
            },
        )
    })
    .expect("answers");
}

#[test]
fn take_back_during_the_outline_presses_nothing() {
    let rig = Rig::new(true, link("Orders", "https://acme.test/orders"));
    let rival = Rival {
        fake: &rig.page,
        registry: &rig.registry,
        op: "outline",
        meanwhile: &|registry| registry.end_lend("t1", crate::browser::lend::EndReason::Taken),
    };

    let result = rig.run_on(&rival, |env| {
        act(
            env,
            &actor(),
            Request {
                tab_id: "t1",
                verb: Verb::Click,
                reference: "e1",
                text: None,
                option: None,
                to: None,
                files: None,
            },
        )
    });

    assert_eq!(code_of(result).as_deref(), Some(NOT_LENT));
    assert_eq!(rig.page.ops(), vec!["facts", "outline"]);
}

#[test]
fn take_back_during_the_outline_of_a_yes_presses_nothing() {
    let rig = Rig::new(true, control("Send invoice"));
    rig.act(Verb::Click, None).expect("asks");
    let rival = Rival {
        fake: &rig.page,
        registry: &rig.registry,
        op: "outline",
        meanwhile: &|registry| registry.end_lend("t1", crate::browser::lend::EndReason::Taken),
    };

    answer_yes(&rig, &rival);

    assert_eq!(rig.page.ops(), vec!["facts", "outline"]);
}

#[test]
fn a_lend_made_again_or_an_act_right_taken_back_during_the_outline_presses_nothing() {
    for change in [
        (&|registry: &BrowserRegistry| {
            registry.update_lend("t1", |lend| lend.generation += 1);
        }) as &dyn Fn(&BrowserRegistry),
        &|registry: &BrowserRegistry| {
            registry.update_lend("t1", |lend| lend.act.can_act = false);
        },
    ] {
        let rig = Rig::new(true, link("Orders", "https://acme.test/orders"));
        let rival = Rival {
            fake: &rig.page,
            registry: &rig.registry,
            op: "outline",
            meanwhile: change,
        };

        let result = rig.run_on(&rival, |env| {
            act(
                env,
                &actor(),
                Request {
                    tab_id: "t1",
                    verb: Verb::Click,
                    reference: "e1",
                    text: None,
                    option: None,
                    to: None,
                    files: None,
                },
            )
        });

        assert!(result.is_err());
        assert!(!rig.page.pressed());
    }
}

#[test]
fn another_ask_replacing_the_one_that_was_answered_presses_nothing() {
    let rig = Rig::new(true, control("Send invoice"));
    rig.act(Verb::Click, None).expect("asks");
    let rival = Rival {
        fake: &rig.page,
        registry: &rig.registry,
        op: "outline",
        meanwhile: &|registry| {
            registry.update_lend("t1", |lend| {
                lend.desk().end_ask();
                lend.pending = None;
            });
        },
    };

    answer_yes(&rig, &rival);

    assert!(!rig.page.pressed());
}

#[test]
fn a_page_that_answers_late_is_told_to_the_agent_without_a_retry_invitation() {
    let rig = Rig::new(true, link("Orders", "https://acme.test/orders"));
    rig.page
        .fails
        .borrow_mut()
        .push(("click".into(), "late".into()));

    let error = rig.act(Verb::Click, None).expect_err("refused");

    assert_eq!(error.code.as_deref(), Some(ACT_REFUSED));
    assert!(error
        .message
        .contains("The page was slow, look again before you repeat it"));
    assert!(!error.message.to_lowercase().contains("try again"));
}

#[test]
fn a_page_that_does_not_answer_gets_the_same_words() {
    let mut rig = Rig::new(true, link("Orders", "https://acme.test/orders"));
    rig.page.answers_ok = false;

    let error = rig.act(Verb::Click, None).expect_err("refused");

    assert!(error
        .message
        .contains("The page was slow, look again before you repeat it"));
}

#[test]
fn a_yes_after_the_address_changed_ends_with_the_page_moved_on() {
    let rig = Rig::new(true, control("Send invoice"));
    rig.act(Verb::Click, None).expect("asks");
    rig.page
        .fails
        .borrow_mut()
        .push(("outline".into(), "moved".into()));

    answer_yes(&rig, &rig.page);

    assert!(!rig.page.pressed());
    let lend = rig.lend().expect("lent");
    assert_eq!(lend.act.ask, None);
    assert_eq!(lend.act.ask_end, Some(AskEnd::PageMoved));
}

#[test]
fn a_yes_that_fails_says_why_on_the_line() {
    for (error, end) in [
        ("changed", AskEnd::PageChanged),
        ("gone", AskEnd::ControlGone),
        ("covered", AskEnd::Covered),
        ("late", AskEnd::PageSlow),
    ] {
        let rig = Rig::new(true, control("Send invoice"));
        rig.act(Verb::Click, None).expect("asks");
        rig.page
            .fails
            .borrow_mut()
            .push(("click".into(), error.into()));

        answer_yes(&rig, &rig.page);

        assert_eq!(rig.lend().expect("lent").act.ask_end, Some(end), "{error}");
    }
}

#[test]
fn a_field_that_lost_the_focus_is_not_typed_into() {
    let field = with(
        control("Customer"),
        &[
            ("tag", json!("input")),
            ("type", json!("text")),
            ("isEditable", json!(true)),
            ("form", form("post", "https://acme.test/x", true, json!([]))),
        ],
    );
    let rig = Rig::new(true, field);
    rig.page
        .fails
        .borrow_mut()
        .push(("type".into(), "not_focused".into()));

    let error = rig
        .act(Verb::Type, Some("Northwind 42"))
        .expect_err("refused");

    assert_eq!(error.code.as_deref(), Some(ACT_REFUSED));
    assert!(error.message.contains("focus"));
    assert_eq!(rig.lend().expect("lent").act.last_act, None);
}

#[test]
fn the_ask_shows_the_visible_text_first_and_the_other_name_after_it() {
    let button = with(control("Complete order"), &[("visible", json!("Pay now"))]);
    let rig = Rig::new(true, button);
    rig.act(Verb::Click, None).expect("asks");

    let ask = rig.lend().expect("lent").act.ask.expect("an ask");

    assert_eq!(ask.label, "Pay now");
    assert_eq!(ask.also.as_deref(), Some("Complete order"));
}

#[test]
fn the_ask_keeps_one_name_when_the_visible_text_is_the_name() {
    let button = with(
        control("Send invoice"),
        &[("visible", json!("send  Invoice"))],
    );
    let rig = Rig::new(true, button);
    rig.act(Verb::Click, None).expect("asks");

    let ask = rig.lend().expect("lent").act.ask.expect("an ask");

    assert_eq!(ask.also, None);
}

#[test]
fn a_submit_that_sends_to_another_path_names_the_address() {
    let submit = with(
        control("Save"),
        &[
            ("isSubmit", json!(true)),
            (
                "form",
                form(
                    "post",
                    "https://acme.test/billing/close?now=1",
                    true,
                    json!([]),
                ),
            ),
        ],
    );
    let rig = Rig::new(true, submit);
    rig.act(Verb::Click, None).expect("asks");

    let ask = rig.lend().expect("lent").act.ask.expect("an ask");

    assert_eq!(ask.to.as_deref(), Some("/billing/close?now=1"));
}

#[test]
fn a_submit_that_sends_to_the_page_own_path_names_no_address() {
    let submit = with(
        control("Save"),
        &[
            ("isSubmit", json!(true)),
            (
                "form",
                form("post", "https://acme.test/orders", true, json!([])),
            ),
        ],
    );
    let rig = Rig::new(true, submit);
    rig.act(Verb::Click, None).expect("asks");

    assert_eq!(rig.lend().expect("lent").act.ask.expect("an ask").to, None);
}

#[test]
fn a_waiter_that_sees_the_turn_dead_first_announces_the_lend() {
    let rig = Rig::new(true, control("Send invoice"));
    let (turn, process) = crate::query_bridge::TurnProcess::of_test(4_000_002);
    rig.run(|env| {
        act(
            env,
            &Actor {
                turn: Some(turn),
                ..actor()
            },
            Request {
                tab_id: "t1",
                verb: Verb::Click,
                reference: "e1",
                text: None,
                option: None,
                to: None,
                files: None,
            },
        )
    })
    .expect("asks");
    drop(process);
    let before = *rig.events.changed.borrow();

    let polled = poll_once(Poll {
        registry: &rig.registry,
        tab_id: "t1",
        session_id: "s1",
        ask_id: "ask-1",
        turn: Some(turn),
        outbox: &rig.events,
    });

    assert!(matches!(polled, Polled::Settled(_)));
    assert!(*rig.events.changed.borrow() > before);
}

#[test]
fn a_navigation_clears_the_sign_in_flag_and_the_ask() {
    let rig = Rig::new(true, control("Send invoice"));
    rig.registry
        .update_lend("t1", |lend| lend.act.is_at_sign_in = true);

    let is_changed = rig
        .registry
        .update_lend("t1", |lend| lend.desk().navigated())
        .expect("lent")
        .out;

    assert!(is_changed);
    assert!(!rig.lend().expect("lent").act.is_at_sign_in);
}
