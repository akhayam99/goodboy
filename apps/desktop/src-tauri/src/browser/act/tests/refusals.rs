use serde_json::json;

use super::*;
use crate::browser::act::controls::{controls, Listing};
use crate::browser::act::facts::Verb;
use crate::browser::lend::EndReason;
use crate::query_bridge::protocol::{ACT_REFUSED, ASK_PENDING, NOT_LENT, TAB_ASLEEP};

#[test]
fn a_second_act_while_an_ask_waits_is_refused_with_ask_pending_and_touches_no_page() {
    let rig = Rig::new(true, control("Send invoice"));
    rig.act(Verb::Click, None).expect("asks");
    let before = rig.page.calls.borrow().len();

    let code = code_of(rig.act(Verb::Click, None));

    assert_eq!(code.as_deref(), Some(ASK_PENDING));
    assert_eq!(rig.page.calls.borrow().len(), before);
}

#[test]
fn checks_the_lend_then_the_right_then_the_tab_then_the_site_before_it_reads_the_page() {
    let no_lend = Rig::new(true, control("Save"));
    no_lend.registry.end_lend("t1", EndReason::Taken);
    assert_eq!(
        code_of(no_lend.act(Verb::Click, None)).as_deref(),
        Some(NOT_LENT)
    );

    let read_only = Rig::new(false, control("Save"));
    assert_eq!(
        code_of(read_only.act(Verb::Click, None)).as_deref(),
        Some(ACT_REFUSED)
    );

    let asleep = Rig::new(true, control("Save"));
    asleep.registry.set_shown("t1", false, 10);
    assert_eq!(
        code_of(asleep.act(Verb::Click, None)).as_deref(),
        Some(TAB_ASLEEP)
    );

    let moved = Rig::new(true, control("Save"));
    *moved.page.live.borrow_mut() = "https://northwind.test/".into();
    assert_eq!(
        code_of(moved.act(Verb::Click, None)).as_deref(),
        Some("away")
    );
    assert!(moved.lend().is_some());

    for rig in [&no_lend, &read_only, &asleep, &moved] {
        assert!(rig.page.calls.borrow().is_empty());
    }
}

#[test]
fn does_not_act_on_a_sign_in_page_and_says_so_on_the_line() {
    let mut rig = Rig::new(true, link("Orders", "https://acme.test/orders"));
    rig.page.has_password = true;

    let code = code_of(rig.act(Verb::Click, None));

    assert_eq!(code.as_deref(), Some(ACT_REFUSED));
    assert!(!rig.page.pressed());
    assert!(rig.lend().expect("lent").act.is_at_sign_in);
}

#[test]
fn controls_reads_nothing_on_a_sign_in_page_and_says_so() {
    let mut rig = Rig::new(true, control("Next"));
    rig.page.has_password = true;

    let error = rig
        .run(|env| {
            controls(
                env,
                Listing {
                    tab_id: "t1",
                    session_id: "s1",
                    role: "scout",
                    reference: None,
                },
            )
        })
        .expect_err("refused");

    assert_eq!(error.code.as_deref(), Some("at_sign_in"));
    let lend = rig.lend().expect("lent");
    assert!(lend.act.is_at_sign_in);
    assert_eq!(lend.last_read, None);
}

#[test]
fn an_ask_never_opens_on_a_tab_that_left_the_screen_while_it_was_read() {
    let rig = Rig::new(true, control("Send invoice"));
    let page = Rival {
        fake: &rig.page,
        registry: &rig.registry,
        op: "facts",
        meanwhile: &|registry| {
            registry.set_shown("t1", false, 9);
        },
    };

    let result = rig.run_on(&page, |env| {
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

    assert_eq!(code_of(result).as_deref(), Some("tab_asleep"));
    assert_eq!(rig.lend().expect("lent").act.ask, None);
    assert!(!rig.page.pressed());
}

#[test]
fn an_act_on_a_tab_off_the_screen_waits_and_touches_nothing() {
    for found in [
        control("Send invoice"),
        link("Orders", "https://acme.test/orders"),
    ] {
        let rig = Rig::new(true, found);
        rig.registry.set_shown("t1", false, 9);

        assert_eq!(
            code_of(rig.act(Verb::Click, None)).as_deref(),
            Some("tab_asleep")
        );
        assert!(rig.page.ops().is_empty());
        assert_eq!(rig.lend().expect("lent").act.ask, None);
    }
}

#[test]
fn a_page_that_is_not_a_sign_in_page_anymore_clears_the_flag() {
    let rig = Rig::new(true, link("Orders", "https://acme.test/orders"));
    rig.registry
        .update_lend("t1", |lend| lend.act.is_at_sign_in = true);

    rig.act(Verb::Click, None).expect("acts");

    assert!(!rig.lend().expect("lent").act.is_at_sign_in);
}

#[test]
fn a_control_that_is_gone_is_refused_before_anything_else() {
    let rig = Rig::new(true, control("Save"));
    *rig.page.control.borrow_mut() = None;

    assert_eq!(
        code_of(rig.act(Verb::Click, None)).as_deref(),
        Some(ACT_REFUSED)
    );
    assert!(!rig.page.pressed());
}

#[test]
fn the_never_list_holds_even_for_a_control_that_would_act_at_once() {
    let cases = [
        with(
            control("Password"),
            &[
                ("tag", json!("input")),
                ("type", json!("password")),
                ("isEditable", json!(true)),
            ],
        ),
        with(
            control("Code"),
            &[
                ("tag", json!("input")),
                ("type", json!("text")),
                ("isEditable", json!(true)),
                ("isSecret", json!(true)),
            ],
        ),
        with(
            control("Attachment"),
            &[("tag", json!("input")), ("type", json!("file"))],
        ),
        link("Docs", "https://northwind.test/docs"),
        with(
            link("Open", "https://acme.test/a"),
            &[("target", json!("_blank"))],
        ),
        with(
            link("Open", "https://acme.test/a.pdf"),
            &[("hasDownload", json!(true))],
        ),
        link("Run", "javascript:void(0)"),
        with(control("Sign in with a passkey"), &[]),
        with(control("Save"), &[("isDisabled", json!(true))]),
        with(control("Save"), &[("isCovered", json!(true))]),
    ];
    for found in cases {
        let rig = Rig::new(true, found.clone());

        let result = rig.act(Verb::Click, None);

        assert_eq!(code_of(result).as_deref(), Some(ACT_REFUSED), "{found}");
        assert!(!rig.page.pressed(), "{found}");
        assert!(rig.lend().expect("lent").act.ask.is_none(), "{found}");
    }
}

#[test]
fn a_passkey_request_open_on_the_tab_refuses_every_act() {
    let rig = Rig::new(true, link("Orders", "https://acme.test/orders"));
    rig.registry.mark_passkey_blocked("t1");

    assert_eq!(
        code_of(rig.act(Verb::Click, None)).as_deref(),
        Some(ACT_REFUSED)
    );
    assert!(!rig.page.pressed());
}

#[test]
fn text_that_redaction_would_change_is_refused_before_it_asks_or_types() {
    let area = with(
        control("Comment"),
        &[
            ("tag", json!("textarea")),
            ("isEditable", json!(true)),
            ("isMultiline", json!(true)),
        ],
    );
    let rig = Rig::new(true, area);

    let code = code_of(rig.act(Verb::Type, Some("key sk-abcdefghijklmnopqrstuv")));

    assert_eq!(code.as_deref(), Some(ACT_REFUSED));
    assert!(!rig.page.pressed());
    assert!(rig.lend().expect("lent").act.ask.is_none());
}

#[test]
fn a_long_text_is_refused_at_the_cap_of_its_field() {
    let line = with(
        control("Customer"),
        &[("tag", json!("input")), ("isEditable", json!(true))],
    );
    let rig = Rig::new(true, line);

    assert_eq!(
        code_of(rig.act(Verb::Type, Some(&"a".repeat(201)))).as_deref(),
        Some(ACT_REFUSED)
    );
}

#[test]
fn a_page_that_did_not_answer_is_an_error_and_never_a_silent_success() {
    let mut rig = Rig::new(true, link("Orders", "https://acme.test/orders"));
    rig.page.answers_ok = false;

    assert!(rig.act(Verb::Click, None).is_err());
    assert_eq!(rig.lend().expect("lent").act.last_act, None);
}
