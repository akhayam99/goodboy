use serde_json::json;

use super::*;
use crate::browser::act::acts::{act, answer, log_line, Answer, Answering, Request};
use crate::browser::act::desk::Resolution;
use crate::browser::act::facts::Verb;
use crate::browser::act::wait::{poll_once, Poll, Polled};
use crate::query_bridge::protocol::NOT_LENT;

#[test]
fn a_same_origin_link_is_clicked_at_once_with_the_facts_it_was_read_with() {
    let rig = Rig::new(true, link("Orders", "https://acme.test/orders"));

    let answer = rig.act(Verb::Click, None).expect("acts");

    assert!(matches!(answer, Answer::Done(_)));
    let calls = rig.page.calls.borrow();
    assert_eq!(calls[0].0, "facts");
    assert_eq!(calls[1].0, "outline");
    assert_eq!(calls[2].0, "click");
    assert_eq!(
        calls[2].1,
        rig.page
            .control
            .borrow()
            .as_ref()
            .expect("a control")
            .to_string()
    );
    drop(calls);
    let last = rig.lend().expect("lent").act.last_act.expect("noted");
    assert_eq!(
        (last.kind, last.label.as_str(), last.text),
        (Verb::Click, "Orders", None)
    );
}

#[test]
fn a_button_asks_and_presses_nothing_until_the_person_says_yes() {
    let rig = Rig::new(true, control("Send invoice"));

    let answer = rig.act(Verb::Click, None).expect("asks");

    assert_eq!(answer, Answer::Asked("ask-1".into()));
    assert!(!rig.page.pressed());
    let ask = rig
        .lend()
        .expect("lent")
        .act
        .ask
        .expect("an ask on the line");
    assert_eq!(
        (ask.label.as_str(), ask.kind),
        ("Send invoice", Verb::Click)
    );
}

#[test]
fn a_yes_presses_what_was_asked_and_the_waiter_hears_done_once() {
    let rig = Rig::new(true, control("Send invoice"));
    rig.act(Verb::Click, None).expect("asks");

    rig.run(|env| {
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

    assert_eq!(rig.page.ops(), vec!["facts", "outline", "click"]);
    let polled = poll_once(Poll {
        registry: &rig.registry,
        tab_id: "t1",
        session_id: "s1",
        ask_id: "ask-1",
        turn: None,
        outbox: &rig.events,
    });
    assert!(matches!(polled, Polled::Settled(ref value) if value["state"] == "done"));
    assert_eq!(rig.lend().expect("lent").act.ask, None);
    assert_eq!(
        rig.lend().expect("lent").act.last_act.expect("noted").label,
        "Send invoice"
    );
}

#[test]
fn a_no_presses_nothing_and_the_waiter_hears_refused() {
    let rig = Rig::new(true, control("Send invoice"));
    rig.act(Verb::Click, None).expect("asks");

    rig.run(|env| {
        answer(
            env,
            Answering {
                tab_id: "t1",
                session_id: "s1",
                ask_id: "ask-1",
                is_allowed: false,
            },
        )
    })
    .expect("answers");

    assert!(!rig.page.pressed());
    let polled = poll_once(Poll {
        registry: &rig.registry,
        tab_id: "t1",
        session_id: "s1",
        ask_id: "ask-1",
        turn: None,
        outbox: &rig.events,
    });
    assert_eq!(polled, Polled::Settled(json!({ "state": "refused" })));
}

#[test]
fn a_yes_after_the_page_changed_presses_nothing_and_ends_the_ask() {
    let rig = Rig::new(true, control("Send invoice"));
    rig.act(Verb::Click, None).expect("asks");
    *rig.page.control.borrow_mut() = Some(control("Delete everything"));

    rig.run(|env| {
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

    assert_eq!(rig.page.ops(), vec!["facts", "outline"]);
    assert_eq!(rig.lend().expect("lent").act.last_act, None);
    let polled = poll_once(Poll {
        registry: &rig.registry,
        tab_id: "t1",
        session_id: "s1",
        ask_id: "ask-1",
        turn: None,
        outbox: &rig.events,
    });
    assert_eq!(polled, Polled::Settled(json!({ "state": "ended" })));
}

#[test]
fn the_ask_says_how_many_fields_of_a_long_form_it_does_not_show() {
    let submit = with(
        control("Save all"),
        &[
            ("isSubmit", json!(true)),
            (
                "form",
                json!({
                    "method": "post",
                    "action": "https://acme.test/bulk",
                    "hasSubmit": true,
                    "fields": [{ "label": "Line 0", "value": "v0" }],
                    "more": 11,
                }),
            ),
        ],
    );
    let rig = Rig::new(true, submit);
    rig.act(Verb::Click, None).expect("asks");
    let ask = rig.lend().expect("lent").act.ask.expect("an ask");
    assert_eq!(ask.fields.len(), 1);
    assert_eq!(ask.more_fields, 11);
}

#[test]
fn the_ask_lists_the_visible_fields_of_the_form_and_a_changed_field_presses_nothing() {
    let submit = with(
        control("Send invoice"),
        &[
            ("isSubmit", json!(true)),
            (
                "form",
                form(
                    "post",
                    "https://acme.test/invoices",
                    true,
                    json!([{ "label": "Customer", "value": "Acme" }, { "label": "Amount", "value": "4200" }]),
                ),
            ),
        ],
    );
    let rig = Rig::new(true, submit.clone());
    rig.act(Verb::Click, None).expect("asks");
    let fields = rig.lend().expect("lent").act.ask.expect("an ask").fields;
    assert_eq!(fields.len(), 2);
    assert_eq!(
        (fields[1].label.as_str(), fields[1].value.as_str()),
        ("Amount", "4200")
    );

    let mut tampered = submit;
    tampered["form"]["fields"][1]["value"] = json!("999999");
    *rig.page.control.borrow_mut() = Some(tampered);
    rig.run(|env| {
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

    assert_eq!(rig.lend().expect("lent").act.last_act, None);
}

#[test]
fn an_old_or_unknown_ask_is_refused_when_answered() {
    let rig = Rig::new(true, control("Send invoice"));
    rig.act(Verb::Click, None).expect("asks");

    let result = rig.run(|env| {
        answer(
            env,
            Answering {
                tab_id: "t1",
                session_id: "s1",
                ask_id: "ask-0",
                is_allowed: true,
            },
        )
    });

    assert!(result.is_err());
    assert!(rig.lend().expect("lent").act.ask.is_some());
}

#[test]
fn typing_in_a_textarea_outside_a_form_asks_and_shows_the_full_text() {
    let area = with(
        control("Comment"),
        &[
            ("tag", json!("textarea")),
            ("isEditable", json!(true)),
            ("isMultiline", json!(true)),
        ],
    );
    let rig = Rig::new(true, area);

    let answer = rig.act(Verb::Type, Some("Looks good to me")).expect("asks");

    assert_eq!(answer, Answer::Asked("ask-1".into()));
    let ask = rig.lend().expect("lent").act.ask.expect("an ask");
    assert_eq!(ask.text.as_deref(), Some("Looks good to me"));
    assert!(!rig.page.pressed());
}

#[test]
fn typing_in_a_form_with_a_submit_control_types_at_once_and_the_line_says_what() {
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

    rig.act(Verb::Type, Some("Northwind 42")).expect("types");

    let last = rig.lend().expect("lent").act.last_act.expect("noted");
    assert_eq!(last.kind, Verb::Type);
    assert_eq!(last.label, "Customer");
    assert_eq!(last.text.as_deref(), Some("Northwind 42"));
}

#[test]
fn an_act_that_moved_the_tab_to_another_origin_ends_the_lend() {
    let rig = Rig::new(true, link("Orders", "https://acme.test/orders"));
    *rig.page.live_after_act.borrow_mut() = Some("https://northwind.test/".into());

    let code = code_of(rig.act(Verb::Click, None));

    assert_eq!(code.as_deref(), Some(NOT_LENT));
    assert!(rig.lend().is_none());
    assert!(*rig.events.ended.borrow() >= 1);
}

#[test]
fn scroll_acts_at_once_without_a_control_and_is_noted_on_the_line() {
    let rig = Rig::new(true, control("Save"));

    let answer = rig
        .run(|env| {
            act(
                env,
                &actor(),
                Request {
                    tab_id: "t1",
                    verb: Verb::Scroll,
                    reference: "",
                    text: None,
                    option: None,
                    to: Some("down"),
                },
            )
        })
        .expect("scrolls");

    assert!(matches!(answer, Answer::Done(_)));
    assert_eq!(
        rig.lend().expect("lent").act.last_act.expect("noted").kind,
        Verb::Scroll
    );
}

#[test]
fn the_act_log_line_names_the_run_session_tab_origin_and_kind_and_nothing_else() {
    let line = log_line("run-7", "s1", "t1", ORIGIN, Verb::Type);

    assert_eq!(
        line,
        "[browser] lend_act run=run-7 session=s1 tab=t1 origin=https://acme.test kind=type"
    );
}

#[test]
fn keeps_a_forged_run_id_from_adding_log_lines() {
    let line = log_line(
        "run\n[browser] lend_act password=hunter2",
        "s1",
        "t1",
        ORIGIN,
        Verb::Click,
    );

    assert_eq!(line.lines().count(), 1);
    assert!(!line.contains("password="));
}

#[test]
fn an_unfinished_ask_resolution_is_not_a_done_act() {
    let rig = Rig::new(true, control("Send invoice"));
    rig.act(Verb::Click, None).expect("asks");

    rig.registry.update_lend("t1", |lend| {
        lend.desk().resolve("ask-1", Resolution::Ended);
    });

    assert_eq!(rig.lend().expect("lent").act.last_act, None);
}
