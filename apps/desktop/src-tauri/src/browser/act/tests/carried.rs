use serde_json::{json, Value};

use super::*;
use crate::browser::act::controls::{row_of, RowParams};
use crate::browser::act::facts::Control;
use crate::browser::act::never::{never, Never, NeverParams};
use crate::browser::act::rule::{needs_ask, AskParams};
use crate::query_bridge::protocol::ACT_REFUSED;

fn opener(carriers: Value) -> Value {
    with(
        control("More"),
        &[
            ("tag", json!("span")),
            ("visible", json!("More")),
            ("hasPopup", json!(true)),
            ("carriers", carriers),
        ],
    )
}

fn submit(name: &str, action: &str) -> Value {
    with(
        control(name),
        &[
            ("isSubmit", json!(true)),
            (
                "form",
                form(
                    "post",
                    action,
                    true,
                    json!([{ "label": "Customer", "value": "Acme" }]),
                ),
            ),
        ],
    )
}

fn read(control: Value) -> Control {
    serde_json::from_value(control).expect("reads")
}

fn asks(control: &Control, verb: Verb) -> bool {
    needs_ask(AskParams {
        control,
        verb,
        origin: ORIGIN,
        lang: "en",
    })
}

fn blocked(control: &Control, verb: Verb) -> Option<Never> {
    never(NeverParams {
        control,
        verb,
        origin: ORIGIN,
        is_passkey_busy: false,
    })
}

#[test]
fn an_opener_inside_what_asks_asks_for_click_and_enter() {
    for carrier in [
        submit("Send payout", "https://acme.test/payouts"),
        link("Account", "https://acme.test/account/delete"),
        link("Delete", "https://acme.test/orders"),
        with(
            control("Delete"),
            &[("tag", json!("div")), ("role", json!("button"))],
        ),
    ] {
        let carried = read(opener(json!([carrier])));
        assert!(asks(&carried, Verb::Click), "{carried:?}");
        assert!(asks(&carried, Verb::Enter), "{carried:?}");
    }
    assert!(!asks(&read(opener(json!([]))), Verb::Click));
}

#[test]
fn an_opener_inside_a_plain_link_follows_the_link_rule() {
    let plain = link("Orders", "https://acme.test/orders");
    assert!(!asks(&read(opener(json!([plain.clone()]))), Verb::Click));

    let risky = with(opener(json!([plain.clone()])), &[("name", json!("Delete"))]);
    let hooked = with(opener(json!([plain.clone()])), &[("hasHook", json!(true))]);
    let nameless = with(opener(json!([plain.clone()])), &[("name", json!(""))]);
    let of_a_nameless_link = opener(json!([link("", "https://acme.test/orders")]));
    assert!(!asks(&read(of_a_nameless_link), Verb::Click));
    let pressable = with(
        opener(json!([plain])),
        &[("hasPopup", json!(false)), ("role", json!("button"))],
    );
    for carried in [risky, hooked, nameless, pressable] {
        assert!(asks(&read(carried), Verb::Click));
    }
}

#[test]
fn a_plain_link_inside_an_opener_still_acts_at_once() {
    let group = with(control("Orders"), &[("hasPopup", json!(true))]);
    let inside = with(
        link("Orders", "https://acme.test/orders"),
        &[("carriers", json!([group]))],
    );
    assert!(!asks(&read(inside), Verb::Click));
}

#[test]
fn a_tick_inside_a_link_is_judged_as_a_tick_too() {
    let tick = with(
        control("Paid"),
        &[
            ("tag", json!("input")),
            ("type", json!("checkbox")),
            (
                "carriers",
                json!([link("Orders", "https://acme.test/orders")]),
            ),
        ],
    );
    assert!(asks(&read(tick), Verb::Click));
}

#[test]
fn the_strictest_of_two_carriers_wins() {
    let plain = with(
        control("More"),
        &[("tag", json!("div")), ("role", json!("button"))],
    );
    let away = link("Docs", "https://northwind.test/x");
    let near = read(opener(json!([plain.clone(), away.clone()])));
    let far = read(opener(json!([away, plain])));
    assert_eq!(blocked(&near, Verb::Click), Some(Never::LeavesOrigin));
    assert_eq!(blocked(&far, Verb::Click), Some(Never::LeavesOrigin));
}

#[test]
fn the_never_list_applies_to_what_is_around_a_control() {
    let blank = with(
        link("Orders", "https://acme.test/orders"),
        &[("target", json!("_blank"))],
    );
    let download = with(
        link("Orders", "https://acme.test/orders"),
        &[("hasDownload", json!(true))],
    );
    let disabled = with(control("Save"), &[("isDisabled", json!(true))]);
    for (carrier, expected) in [
        (
            link("Docs", "https://northwind.test/x"),
            Never::LeavesOrigin,
        ),
        (blank, Never::LeavesOrigin),
        (download, Never::LeavesOrigin),
        (
            submit("Send", "https://northwind.test/collect"),
            Never::LeavesOrigin,
        ),
        (control("Sign in with a passkey"), Never::Passkey),
        (disabled, Never::Disabled),
    ] {
        let carried = read(opener(json!([carrier])));
        for verb in [Verb::Click, Verb::Enter] {
            assert_eq!(blocked(&carried, verb), Some(expected), "{carried:?}");
        }
    }
}

#[test]
fn typing_presses_nothing_so_what_is_around_the_field_does_not_count() {
    let field = with(
        control("Search"),
        &[
            ("tag", json!("input")),
            ("type", json!("search")),
            ("isEditable", json!(true)),
            (
                "carriers",
                json!([link("Docs", "https://northwind.test/x")]),
            ),
        ],
    );
    let field = read(field);
    assert_eq!(blocked(&field, Verb::Type), None);
    assert!(!asks(&field, Verb::Type));
}

#[test]
fn the_row_says_that_pressing_will_ask_or_can_never_be_done() {
    let row = |carrier| {
        row_of(RowParams {
            control: &read(opener(json!([carrier]))),
            origin: ORIGIN,
            lang: "en",
            is_whole: false,
        })
    };
    let sends = row(submit("Send payout", "https://acme.test/payouts"));
    let leaves = row(link("Docs", "https://northwind.test/x"));

    assert!(sends.asks);
    assert!(!sends.is_disabled);
    assert!(leaves.is_disabled);
}

#[test]
fn the_ask_names_the_button_around_an_opener_with_its_fields_and_address() {
    let carrier = submit("Send payout More", "https://acme.test/payouts");
    let rig = Rig::new(true, opener(json!([carrier])));

    rig.act(Verb::Click, None).expect("asks");

    let ask = rig.lend().expect("lent").act.ask.expect("an ask");
    assert_eq!(ask.label, "Send payout More");
    assert_eq!(ask.also.as_deref(), Some("More"));
    assert_eq!(ask.to.as_deref(), Some("/payouts"));
    assert_eq!(ask.fields[0].label, "Customer");
    assert!(!rig.page.pressed());
}

#[test]
fn the_ask_keeps_its_own_name_when_the_one_around_says_no_more() {
    let rig = Rig::new(
        true,
        opener(json!([submit("more", "https://acme.test/payouts")])),
    );

    rig.act(Verb::Click, None).expect("asks");

    let ask = rig.lend().expect("lent").act.ask.expect("an ask");
    assert_eq!((ask.label.as_str(), ask.also), ("More", None));
}

#[test]
fn an_opener_inside_a_link_to_another_site_presses_nothing() {
    let rig = Rig::new(
        true,
        opener(json!([link("Docs", "https://northwind.test/x")])),
    );

    assert_eq!(
        code_of(rig.act(Verb::Click, None)).as_deref(),
        Some(ACT_REFUSED)
    );
    assert_eq!(rig.page.ops(), vec!["facts"]);
}

#[test]
fn an_act_the_events_already_did_is_noted_and_told_as_a_change() {
    let mut rig = Rig::new(true, link("Orders", "https://acme.test/orders"));
    rig.page.did_react = true;

    let Answer::Done(done) = rig.act(Verb::Click, None).expect("acts") else {
        panic!("not done");
    };

    assert!(done.is_changed);
    assert!(rig.lend().expect("lent").act.last_act.is_some());
}
