use serde_json::{json, Value};

use super::*;
use crate::browser::act::controls::{controls, ControlsAnswer, Listing};
use crate::browser::act::facts::Control;
use crate::browser::act::never::{never, Never, NeverParams};
use crate::browser::act::rule::{needs_ask, AskParams};
use crate::browser::act::wire::Ask;
use crate::browser::lend::EndReason;
use crate::browser::registry::Arrival;
use crate::query_bridge::protocol::{BridgeError, AWAY, NOT_LENT};

fn read(control: Value) -> Control {
    serde_json::from_value(control).expect("reads")
}

fn asks_in(control: Value, verb: Verb, lang: &str) -> bool {
    needs_ask(AskParams {
        control: &read(control),
        verb,
        origin: ORIGIN,
        lang,
    })
}

fn asks(control: Value) -> bool {
    let is_click_ask = asks_in(control.clone(), Verb::Click, "en");
    assert_eq!(asks_in(control, Verb::Enter, "en"), is_click_ask);
    is_click_ask
}

fn entry(role: &str, name: &str) -> Value {
    with(
        control(name),
        &[("tag", json!("li")), ("role", json!(role))],
    )
}

fn opener(name: &str, carriers: Value) -> Value {
    with(
        control(name),
        &[
            ("tag", json!("span")),
            ("hasPopup", json!(true)),
            ("carriers", carriers),
        ],
    )
}

fn submit(name: &str) -> Value {
    with(
        control(name),
        &[
            ("isSubmit", json!(true)),
            ("form", form("post", "https://acme.test/x", true, json!([]))),
        ],
    )
}

fn route(name: &str, raw: &str) -> Value {
    with(
        link(name, &format!("https://acme.test/app{raw}")),
        &[("hrefRaw", json!(raw))],
    )
}

fn ask_of(control: Value) -> Ask {
    let rig = Rig::new(true, control);
    rig.act(Verb::Click, None).expect("asks");
    rig.lend().expect("lent").act.ask.expect("an ask")
}

fn submenu(name: &str) -> Value {
    with(entry("menuitem", name), &[("hasPopup", json!(true))])
}

fn menu_link(name: &str, path: &str) -> Value {
    with(
        link(name, &format!("https://acme.test{path}")),
        &[("role", json!("menuitem"))],
    )
}

fn option_in_form(name: &str) -> Value {
    with(
        entry("option", name),
        &[("form", form("post", "https://acme.test/x", true, json!([])))],
    )
}

#[test]
fn a_menu_item_that_neither_opens_nor_leads_somewhere_asks() {
    for name in [
        "Move to trash",
        "Close as not planned",
        "Share",
        "Make public",
        "Block user",
        "Last 7 days",
        "Delete",
        "",
    ] {
        assert!(asks(entry("menuitem", name)), "{name}");
    }
}

#[test]
fn an_option_that_applies_on_pick_asks() {
    for name in ["Owner", "Public", "Last 7 days"] {
        assert!(asks(entry("option", name)), "{name}");
    }
    let filter = form("get", "https://acme.test/x", false, json!([]));
    let hooked = with(option_in_form("Owner"), &[("hasHook", json!(true))]);
    let unsent = with(entry("option", "Owner"), &[("form", filter)]);
    assert!(asks(hooked));
    assert!(asks(unsent));
}

#[test]
fn an_option_of_a_form_not_sent_acts_at_once_unless_it_is_risky() {
    assert!(!asks(option_in_form("Owner")));
    for name in ["Delete", "Move to trash", ""] {
        assert!(asks(option_in_form(name)), "{name}");
    }
}

#[test]
fn opening_a_menu_a_tab_an_accordion_or_a_route_acts_at_once() {
    let tab = with(control("Members"), &[("role", json!("tab"))]);
    let accordion = with(control("Details"), &[("tag", json!("summary"))]);
    for control in [
        opener("More actions", json!([])),
        submenu("More"),
        menu_link("Billing", "/billing"),
        tab,
        accordion,
        route("Members", "#/members"),
    ] {
        assert!(!asks(control.clone()), "{control}");
    }
}

#[test]
fn a_menu_item_with_a_risky_word_asks_even_when_it_opens_or_leads_somewhere() {
    for name in [
        "Move to trash",
        "Close as not planned",
        "Share",
        "Make public",
        "Block user",
        "Lock conversation",
        "Make owner",
        "Suspend",
        "Mark as spam",
        "Assign to me",
    ] {
        assert!(asks(submenu(name)), "{name}");
        assert!(asks(menu_link(name, "/orders/7")), "{name}");
    }
}

#[test]
fn a_path_or_a_plain_link_never_asks_for_a_word_of_the_menu_list() {
    assert!(!asks(menu_link("Billing", "/order/share/report")));
    assert!(!asks(link("Report", "https://acme.test/orders/7")));
}

#[test]
fn a_menu_item_asks_on_a_page_in_a_language_we_have_no_words_for() {
    assert!(asks_in(submenu("Meer"), Verb::Click, "nl"));
    assert!(asks_in(option_in_form("Betaald"), Verb::Click, "nl"));
    assert!(!asks_in(submenu("Esporta"), Verb::Click, "it-IT"));
}

#[test]
fn a_menu_item_that_sends_or_stands_for_another_control_is_judged_as_that_first() {
    let sends = with(submit("Next"), &[("role", json!("menuitem"))]);
    let label = with(submenu("Next"), &[("tag", json!("label"))]);
    let forwarded = with(option_in_form("Next"), &[("isForwarded", json!(true))]);
    let hooked = with(
        link("Next", "https://acme.test/next"),
        &[("role", json!("menuitem")), ("hasHook", json!(true))],
    );
    for control in [sends, label, forwarded, hooked] {
        assert!(asks(control.clone()), "{control}");
    }
}

#[test]
fn a_menu_item_around_or_inside_what_asks_still_asks() {
    let button = with(
        control("Archive"),
        &[("carriers", json!([submenu("More")]))],
    );
    let inside = |carrier| {
        with(
            entry("menuitem", "Details"),
            &[("carriers", json!([carrier]))],
        )
    };
    assert!(asks(button));
    assert!(asks(inside(submit("Send payout"))));
    assert!(asks(inside(link(
        "Next",
        "https://acme.test/orders/delete"
    ))));
    assert!(asks(inside(control("Archive"))));
    assert!(!asks(inside(link("Next", "https://acme.test/orders"))));
}

#[test]
fn the_never_list_comes_before_a_menu_item() {
    let away = with(
        link("Docs", "https://northwind.test/x"),
        &[("role", json!("menuitem"))],
    );
    let disabled = with(entry("option", "Paid"), &[("isDisabled", json!(true))]);
    for (control, expected) in [(away, Never::LeavesOrigin), (disabled, Never::Disabled)] {
        let blocked = never(NeverParams {
            control: &read(control),
            verb: Verb::Click,
            origin: ORIGIN,
            is_passkey_busy: false,
        });
        assert_eq!(blocked, Some(expected));
    }
}

#[test]
fn a_route_link_acts_at_once_and_a_bare_fragment_still_asks() {
    assert!(!asks(route("Reports", "#/reports/weekly")));
    for raw in ["#", "#top", "#!/reports"] {
        assert!(asks(route("Reports", raw)), "{raw}");
    }
}

#[test]
fn a_route_link_follows_every_other_link_rule() {
    let plain = route("Reports", "#/reports");
    for control in [
        route("Delete", "#/reports"),
        route("Next", "#/reports/7/delete"),
        with(plain.clone(), &[("hasHook", json!(true))]),
        with(plain.clone(), &[("target", json!("panel"))]),
    ] {
        assert!(asks(control.clone()), "{control}");
    }
    assert!(!asks_in(plain, Verb::Click, "nl"));
}

#[test]
fn an_opener_inside_another_opener_acts_at_once() {
    let summary = with(control("Details"), &[("tag", json!("summary"))]);
    let branch = with(
        opener("Projects", json!([])),
        &[("role", json!("treeitem"))],
    );
    for carrier in [summary, branch] {
        assert!(!asks(opener("More", json!([carrier]))));
    }
}

#[test]
fn an_opener_inside_another_opener_asks_when_either_name_is_risky() {
    assert!(asks(opener("Delete", json!([opener("More", json!([]))]))));
    assert!(asks(opener("More", json!([opener("Delete", json!([]))]))));
}

#[test]
fn enter_in_a_field_is_not_judged_by_what_is_around_it() {
    let search = |carrier| {
        with(
            control("Search orders"),
            &[
                ("tag", json!("input")),
                ("type", json!("search")),
                ("isEditable", json!(true)),
                ("carriers", json!([carrier])),
            ],
        )
    };
    let combobox = with(
        control(""),
        &[("tag", json!("div")), ("role", json!("combobox"))],
    );
    assert!(!asks_in(search(combobox), Verb::Enter, "en"));
    let outside = read(search(link("Docs", "https://northwind.test/x")));
    let blocked = |verb| {
        never(NeverParams {
            control: &outside,
            verb,
            origin: ORIGIN,
            is_passkey_busy: false,
        })
    };
    assert_eq!(blocked(Verb::Enter), None);
    assert_eq!(blocked(Verb::Click), Some(Never::LeavesOrigin));
}

#[test]
fn the_ask_for_a_link_says_where_it_goes() {
    for (href, to) in [
        ("https://acme.test/logout", "/logout"),
        ("https://acme.test/orders?do=remove", "/orders?do=remove"),
        ("https://acme.test/orders#/7/delete", "/orders#/7/delete"),
        ("https://acme.test/orders#!/sign-out", "/orders#!/sign-out"),
    ] {
        assert_eq!(ask_of(link("Details", href)).to.as_deref(), Some(to));
        let tab = with(
            control("Details"),
            &[
                ("role", json!("tab")),
                ("carriers", json!([link("Details", href)])),
            ],
        );
        assert_eq!(ask_of(tab).to.as_deref(), Some(to));
    }
}

#[test]
fn the_ask_for_a_link_that_stays_on_the_page_names_no_address() {
    let stays = with(
        link("Delete", "https://acme.test/orders#top"),
        &[("hrefRaw", json!("#top"))],
    );
    assert_eq!(ask_of(stays).to, None);
    assert_eq!(ask_of(control("Archive")).to, None);
}

fn list(rig: &Rig, page: &dyn Page) -> Result<ControlsAnswer, BridgeError> {
    rig.run_on(page, |env| {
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
}

#[test]
fn controls_reads_the_page_only_once_its_load_ended() {
    let rig = Rig::new(true, control("Save"));
    *rig.page.loads_for.borrow_mut() = 5;

    let answer = list(&rig, &rig.page).expect("lists");

    assert_eq!(answer.controls.len(), 1);
    assert!(!*rig.page.did_read_while_loading.borrow());
}

#[test]
fn controls_reads_a_page_that_never_stops_loading_after_ten_seconds() {
    let rig = Rig::new(true, control("Save"));
    *rig.page.is_loading.borrow_mut() = true;

    assert!(list(&rig, &rig.page).is_ok());

    assert_eq!(*rig.page.rested_ms.borrow(), 10_000);
}

#[test]
fn controls_stops_waiting_when_the_lend_ended_changed_or_went_away() {
    type Meanwhile = fn(&BrowserRegistry);
    let taken: Meanwhile = |registry| registry.end_lend("t1", EndReason::Taken);
    let newer: Meanwhile = |registry| {
        registry.update_lend("t1", |lend| lend.generation += 1);
    };
    let away: Meanwhile = |registry| {
        registry.note_arrival(Arrival {
            tab_id: "t1",
            url: "https://northwind.test/",
        });
    };
    for (meanwhile, code) in [(taken, NOT_LENT), (newer, NOT_LENT), (away, AWAY)] {
        let rig = Rig::new(true, control("Save"));
        *rig.page.is_loading.borrow_mut() = true;
        let page = Rival {
            fake: &rig.page,
            registry: &rig.registry,
            op: "loading",
            meanwhile: &meanwhile,
        };

        let error = list(&rig, &page).expect_err("refused");

        assert_eq!(error.code.as_deref(), Some(code));
        assert!(rig.page.ops().is_empty());
        assert!(*rig.page.rested_ms.borrow() < 1_000);
    }
}
