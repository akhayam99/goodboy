use serde_json::{json, Value};

use super::*;
use crate::browser::act::acts::{act, Answer, Request};
use crate::browser::act::cover::Cover;
use crate::browser::act::facts::Verb;
use crate::browser::act::press_words::SaveKind;
use crate::browser::lend::EndReason;
use crate::browser::registry::SiteLend;
use crate::browser::site_answers::LendStart;

const PAGE: &str = "https://acme.test/orders";

fn save(name: &str) -> Value {
    with(
        control(name),
        &[
            ("visible", json!(name)),
            ("isSubmit", json!(true)),
            (
                "form",
                form("post", "https://acme.test/orders", true, json!([])),
            ),
        ],
    )
}

fn cover(rig: &Rig, message: &str, page: &str) {
    let lend = rig.lend().expect("lent");
    rig.registry.note_start(
        &lend,
        Some(LendStart::Level),
        Some(Cover {
            message: message.into(),
            kind: SaveKind::Save,
            pages: vec![page.into()],
            files: vec![],
            is_again: false,
            said_at: 5,
        }),
    );
}

fn is_asked(answer: &Answer) -> bool {
    matches!(answer, Answer::Asked(_))
}

#[test]
fn the_save_the_person_asked_for_is_pressed_once_and_the_next_one_asks() {
    let rig = Rig::new(true, save("Save changes"));
    cover(&rig, "m1", PAGE);

    assert!(!is_asked(&rig.act(Verb::Click, None).expect("presses")));
    let step = rig.events.steps.borrow()[0].clone();
    assert!(step.is_save && step.is_as_asked);

    assert!(is_asked(&rig.act(Verb::Click, None).expect("asks")));
}

#[test]
fn a_new_lend_for_the_same_message_covers_nothing_more() {
    let rig = Rig::new(true, save("Save"));
    cover(&rig, "m1", PAGE);
    rig.act(Verb::Click, None).expect("presses");

    cover(&rig, "m1", PAGE);

    assert!(is_asked(&rig.act(Verb::Click, None).expect("asks")));
}

#[test]
fn a_save_without_his_words_on_another_page_or_with_another_name_still_asks() {
    let bare = Rig::new(true, save("Save"));
    assert!(is_asked(&bare.act(Verb::Click, None).expect("asks")));

    let elsewhere = Rig::new(true, save("Save"));
    cover(&elsewhere, "m1", "https://acme.test/orders/42");
    assert!(is_asked(&elsewhere.act(Verb::Click, None).expect("asks")));

    for name in ["Pay", "Delete", "Merge", "Approve", "Send", "Save and pay"] {
        let other = Rig::new(true, save(name));
        cover(&other, "m1", PAGE);
        assert!(
            is_asked(&other.act(Verb::Click, None).expect("asks")),
            "{name}"
        );
    }
}

#[test]
fn a_page_that_changed_after_it_was_read_gets_no_covered_press() {
    let rig = Rig::new(true, save("Save"));
    cover(&rig, "m1", PAGE);
    rig.page
        .fails
        .borrow_mut()
        .push(("outline".into(), "changed".into()));

    assert!(rig.act(Verb::Click, None).is_err());

    assert!(!rig.page.pressed());
}

fn field(pairs: &[(&str, Value)]) -> Value {
    let area = with(
        control("Description"),
        &[
            ("tag", json!("textarea")),
            ("isEditable", json!(true)),
            ("isMultiline", json!(true)),
            ("form", form("post", PAGE, true, json!([]))),
        ],
    );
    with(area, pairs)
}

#[test]
fn a_job_that_lost_text_of_a_field_asks_before_it_saves() {
    let rig = Rig::new(
        true,
        field(&[
            ("holds", json!(9)),
            ("adds", json!(3)),
            ("losesText", json!(true)),
        ]),
    );
    cover(&rig, "m1", PAGE);
    rig.act_at(Verb::Type, Some("New"), Some("all"))
        .expect("types");

    *rig.page.control.borrow_mut() = Some(save("Save"));

    assert!(is_asked(&rig.act(Verb::Click, None).expect("asks")));
}

#[test]
fn a_long_text_asks_unless_the_save_of_that_page_was_asked_for() {
    let long = "a".repeat(2_000);
    let plain = Rig::new(true, field(&[]));
    assert!(is_asked(&plain.act(Verb::Type, Some(&long)).expect("asks")));

    let covered = Rig::new(true, field(&[]));
    cover(&covered, "m1", PAGE);
    assert!(!is_asked(
        &covered.act(Verb::Type, Some(&long)).expect("types")
    ));
}

#[test]
fn only_the_characters_a_field_did_not_hold_count_as_long() {
    let long = "a".repeat(2_000);
    let rig = Rig::new(true, field(&[("holds", json!(1_950)), ("adds", json!(50))]));

    let answer = rig.act_at(Verb::Type, Some(&long), Some("all"));

    assert!(!is_asked(&answer.expect("types")));
}

#[test]
fn a_covered_text_asks_once_it_is_longer_than_5000_characters_in_all() {
    let long = "a".repeat(2_000);
    let rig = Rig::new(true, field(&[]));
    cover(&rig, "m1", PAGE);

    for _ in 0..2 {
        assert!(!is_asked(&rig.act(Verb::Type, Some(&long)).expect("types")));
    }

    assert!(is_asked(&rig.act(Verb::Type, Some(&long)).expect("asks")));
}

fn tick() -> Value {
    with(
        save("Anyone can edit"),
        &[
            ("tag", json!("input")),
            ("type", json!("checkbox")),
            ("isSubmit", json!(false)),
        ],
    )
}

#[test]
fn a_tick_closes_the_save_so_it_asks_and_shows_the_fields() {
    let rig = Rig::new(true, tick());
    cover(&rig, "m1", PAGE);
    assert!(!is_asked(&rig.act(Verb::Click, None).expect("ticks")));

    *rig.page.control.borrow_mut() = Some(save("Save"));
    assert!(is_asked(&rig.act(Verb::Click, None).expect("asks")));

    cover(&rig, "m1", PAGE);
    assert!(rig.lend().expect("lent").cover.is_none());
}

#[test]
fn a_tick_from_before_his_message_still_makes_the_save_ask() {
    let rig = Rig::new(
        true,
        with(
            save("Anyone can edit"),
            &[("role", json!("switch")), ("isSubmit", json!(false))],
        ),
    );
    assert!(!is_asked(&rig.act(Verb::Click, None).expect("ticks")));

    *rig.page.control.borrow_mut() = Some(save("Save"));
    cover(&rig, "m2", PAGE);

    assert!(is_asked(&rig.act(Verb::Click, None).expect("asks")));
}

#[test]
fn a_text_that_names_people_makes_the_save_ask() {
    for (key, value) in [
        ("type", "email"),
        ("autocomplete", "email"),
        ("fieldName", "share"),
        ("name", "Share with"),
        ("name", "Members"),
        ("name", "To"),
        ("name", "Destinatario"),
        ("name", "Assignee"),
        ("name", "A field nobody knows"),
    ] {
        let rig = Rig::new(
            true,
            field(&[("isMultiline", json!(false)), (key, json!(value))]),
        );
        cover(&rig, "m1", PAGE);
        rig.act(Verb::Type, Some("someone")).expect("types");

        *rig.page.control.borrow_mut() = Some(save("Save"));

        assert!(
            is_asked(&rig.act(Verb::Click, None).expect("asks")),
            "{key} {value}"
        );
    }
}

#[test]
fn a_long_field_for_people_asks_and_a_title_does_not() {
    let is_asked_after = |name: &str, is_multiline: bool| {
        let rig = Rig::new(
            true,
            field(&[
                ("isMultiline", json!(is_multiline)),
                ("name", json!(name)),
                ("visible", json!("")),
            ]),
        );
        cover(&rig, "m1", PAGE);
        rig.act(Verb::Type, Some("text")).expect("types");
        *rig.page.control.borrow_mut() = Some(save("Save"));
        is_asked(&rig.act(Verb::Click, None).expect("presses"))
    };

    assert!(is_asked_after("Recipients", true));
    assert!(!is_asked_after("Description", true));
    assert!(!is_asked_after("Title", false));
}

#[test]
fn a_new_message_closes_the_save_of_a_scout_at_work_and_of_a_kept_tab() {
    let rig = Rig::new(true, save("Save"));
    cover(&rig, "m1", PAGE);

    rig.registry.close_saves("s2", 9);
    assert!(rig.lend().expect("lent").cover.is_some());
    rig.registry.close_saves("s1", 9);

    assert!(is_asked(&rig.act(Verb::Click, None).expect("asks")));
}

#[test]
fn a_new_message_that_lands_under_the_pointer_stops_the_covered_press() {
    let rig = Rig::new(true, save("Save"));
    cover(&rig, "m1", PAGE);
    let rival = Rival {
        fake: &rig.page,
        registry: &rig.registry,
        op: "outline",
        meanwhile: &|registry| registry.close_saves("s1", 9),
    };

    let pressed = rig.run_on(&rival, |env| {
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

    assert!(pressed.is_err());
    assert!(!rig.page.pressed());
}

#[test]
fn a_tab_that_lost_text_remembers_it_in_the_next_lend_until_the_page_loads_again() {
    let rig = Rig::new(true, field(&[("losesText", json!(true))]));
    rig.registry.note_unasked_change("t1");
    let lend_again = || {
        rig.registry.end_lend("t1", EndReason::Taken);
        let begun = rig.registry.begin_site_lend(SiteLend {
            tab_id: "t1",
            session_id: "s1",
            site: ORIGIN,
            can_act: true,
            now_ms: 3,
        });
        begun.expect("lends").0.has_unasked_change
    };

    assert!(lend_again());
    rig.registry.mark_navigated("t1");
    assert!(!lend_again());
}
