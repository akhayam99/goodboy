use super::*;
use crate::browser::act::facts::{FormFacts, Surround};

fn named(tag: &str, name: &str) -> Control {
    Control {
        tag: tag.into(),
        name: name.into(),
        ..Control::default()
    }
}

fn button(name: &str) -> Control {
    named("button", name)
}

fn link(name: &str, href: &str) -> Control {
    Control {
        href: href.into(),
        href_raw: href.into(),
        ..named("a", name)
    }
}

fn field(name: &str, is_multiline: bool) -> Control {
    Control {
        is_editable: true,
        is_multiline,
        ..named("textarea", name)
    }
}

fn form(action: &str) -> Option<FormFacts> {
    Some(FormFacts {
        method: "post".into(),
        action: action.into(),
        has_submit: true,
        ..FormFacts::default()
    })
}

fn submit(name: &str, action: &str) -> Control {
    Control {
        is_submit: true,
        form: form(action),
        ..button(name)
    }
}

fn asks_in(control: &Control, verb: Verb, option: Option<&str>, lang: &str) -> bool {
    let picking = Control {
        picks: option.unwrap_or_default().into(),
        ..control.clone()
    };
    asks_under_cover(CoverParams {
        control: &picking,
        verb,
        lang,
    })
}

fn asks(control: &Control, verb: Verb) -> bool {
    asks_in(control, verb, None, "en")
}

#[test]
fn ordinary_work_runs_with_no_question() {
    for control in [
        button("Edit"),
        button("Edit description"),
        button("Frobnicate"),
        button(""),
        button("Cancel"),
        submit("Save changes", "https://acme.test/requests/42"),
        submit("Comment", "https://acme.test/requests/42/notes"),
        submit("Submit", "https://acme.test/requests/42"),
        field("Description", true),
        link("Orders", "https://acme.test/orders"),
    ] {
        assert!(!asks(&control, Verb::Click), "{}", control.name);
        assert!(!asks(&control, Verb::Attach), "{}", control.name);
        assert!(!asks(&control, Verb::Type), "{}", control.name);
    }
}

#[test]
fn the_second_item_of_a_list_opens_whatever_its_title_says() {
    for title in [
        "How to delete old branches in five minutes",
        "Buy this, not that: a long review of ten things",
        "Pay less, send more: the whole story of ledger-core",
    ] {
        let mut item = link(title, "https://acme.test/watch?v=42");
        item.has_hook = true;
        assert!(!asks(&item, Verb::Click), "{title}");
        assert!(!asks_in(&item, Verb::Click, None, "ja"), "{title}");
    }
}

#[test]
fn the_closed_list_asks_as_a_button_a_submit_and_a_short_link() {
    for name in [
        "Pay now",
        "Delete",
        "Sign in",
        "Merge",
        "Share",
        "Make public",
        "Invite",
        "Send message",
    ] {
        assert!(asks(&button(name), Verb::Click), "{name}");
        assert!(asks(&submit(name, "https://acme.test/x"), Verb::Click));
        assert!(asks(&link(name, "https://acme.test/x"), Verb::Click));
        assert!(asks(&button(name), Verb::Enter), "{name}");
    }
}

#[test]
fn a_name_the_eye_reads_otherwise_than_the_reader_asks_when_either_is_on_the_list() {
    let mut control = button("Save");
    control.visible = "Delete".into();
    assert!(asks(&control, Verb::Click));

    let mut around = button("Continue");
    around.carriers = vec![button("Merge")];
    assert!(asks(&around, Verb::Click));
}

#[test]
fn an_address_that_removes_or_pays_asks_under_any_name() {
    for address in [
        "https://acme.test/items/3/delete",
        "https://acme.test/items?action=delete",
        "https://acme.test/app#/items/3/remove",
        "https://acme.test/checkout",
    ] {
        assert!(asks(&link("Next", address), Verb::Click), "{address}");
        assert!(asks(&submit("Next", address), Verb::Click), "{address}");
    }
}

#[test]
fn a_bare_yes_in_a_box_that_speaks_of_a_removal_asks_and_its_cancel_does_not() {
    let inside = |name: &str, says: &str, has_field: bool| Control {
        surround: Surround {
            is_in_dialog: true,
            has_field,
            says: says.into(),
            ..Surround::default()
        },
        ..button(name)
    };
    let warning = "Are you sure? This will delete the request for good.";

    assert!(asks(&inside("Yes", warning, false), Verb::Click));
    assert!(asks(&inside("", warning, false), Verb::Click));
    assert!(!asks(&inside("Cancel", warning, false), Verb::Click));
    assert!(!asks(
        &inside("Yes", "Leave this page?", false),
        Verb::Click
    ));
    assert!(!asks(&inside("Save", warning, true), Verb::Click));
    assert!(asks(&inside("Confirm", warning, true), Verb::Click));
    assert!(asks(&inside("S\u{ec}", warning, true), Verb::Click));
}

#[test]
fn a_label_asks_for_the_name_of_the_button_it_presses() {
    let mut label = named("label", "Next step");
    label.is_forwarded = true;
    label.pressed = vec!["Delete account".into(), "Next step".into()];
    assert!(asks(&label, Verb::Click));

    label.pressed = vec!["Continue editing".into()];
    assert!(!asks(&label, Verb::Click));
}

#[test]
fn a_link_that_signs_in_or_runs_a_script_asks_by_a_longer_name() {
    let mut item = link("Yes, delete this request", "https://acme.test/orders");
    assert!(!asks(&item, Verb::Click));
    item.has_hook = true;
    assert!(asks(&item, Verb::Click));
    let sign_in = link("Sign in with Cascadia", "https://acme.test/go");
    assert!(asks(&sign_in, Verb::Click));
}

#[test]
fn who_can_see_something_asks_when_picked() {
    let tick = |name: &str| Control {
        kind: "radio".into(),
        ..named("input", name)
    };
    let select = named("select", "Visibility");
    let labels = named("select", "Labels");

    assert!(asks(&tick("Public to everyone"), Verb::Click));
    assert!(!asks(&tick("Weekly"), Verb::Click));
    assert!(asks_in(&select, Verb::Choose, Some("Team"), "en"));
    assert!(asks_in(&labels, Verb::Choose, Some("Public"), "en"));
    assert!(!asks_in(&labels, Verb::Choose, Some("Bug"), "en"));
}

#[test]
fn enter_asks_where_it_may_send_a_message() {
    let mut title = field("Title", false);
    title.form = form("https://acme.test/requests/42");
    title.surround.buttons = vec!["Save".into(), "Cancel".into()];
    let mut chat = title.clone();
    chat.surround.buttons = vec!["Send".into()];

    assert!(!asks(&title, Verb::Enter));
    assert!(asks(&chat, Verb::Enter));
    assert!(asks(&field("Write a message", true), Verb::Enter));
    assert!(!asks(&field("Filter", false), Verb::Enter));
    assert!(asks(&field("Message Anna", false), Verb::Enter));
    let mut commit = field("Commit message", false);
    commit.form = form("https://acme.test/requests/42");
    assert!(!asks(&commit, Verb::Enter));
    commit.name = "Reply to Anna".into();
    assert!(!asks(&commit, Verb::Enter));
}

#[test]
fn a_button_in_a_language_with_no_words_asks_and_a_field_or_a_link_does_not() {
    let page = "ja";

    assert!(asks_in(&button("Frobnicate"), Verb::Click, None, page));
    assert!(!asks_in(&field("Note", true), Verb::Click, None, page));
    assert!(!asks_in(
        &link("Orders", "https://acme.test/orders"),
        Verb::Click,
        None,
        page
    ));
}
