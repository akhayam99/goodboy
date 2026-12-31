use super::*;
use crate::browser::act::facts::FormFacts;

const ORIGIN: &str = "https://acme.test";

fn form(method: &str, action: &str, has_submit: bool) -> Option<FormFacts> {
    Some(FormFacts {
        method: method.into(),
        action: action.into(),
        has_submit,
        target: String::new(),
        fields: vec![],
        more: 0,
    })
}

fn link(name: &str, href: &str) -> Control {
    Control {
        tag: "a".into(),
        name: name.into(),
        href: href.into(),
        href_raw: href.into(),
        ..Control::default()
    }
}

fn button(name: &str) -> Control {
    Control {
        tag: "button".into(),
        name: name.into(),
        ..Control::default()
    }
}

fn input(kind: &str, name: &str) -> Control {
    Control {
        tag: "input".into(),
        kind: kind.into(),
        name: name.into(),
        is_editable: true,
        ..Control::default()
    }
}

fn asks(control: &Control, verb: Verb) -> bool {
    asks_in(control, verb, "en")
}

fn asks_in(control: &Control, verb: Verb, lang: &str) -> bool {
    needs_ask(AskParams {
        control,
        verb,
        origin: ORIGIN,
        lang,
    })
}

#[test]
fn a_same_origin_link_acts_at_once() {
    assert!(!asks(
        &link("Orders", "https://acme.test/orders"),
        Verb::Click
    ));
    assert!(!asks(
        &link("Orders", "https://acme.test/orders"),
        Verb::Enter
    ));
}

#[test]
fn a_link_with_a_risky_name_in_any_of_six_languages_asks() {
    for name in [
        "Delete",
        "Elimina",
        "Löschen",
        "Supprimer",
        "Eliminar",
        "Excluir",
        "Sign out",
        "Esci",
        "Abmelden",
        "Déconnexion",
        "Cerrar sesión",
        "Sair",
        "Pay",
        "Paga",
        "Bezahlen",
        "Payer",
        "Pagar",
        "Publish",
        "Pubblica",
        "Senden",
        "Envoyer",
        "Enviar",
    ] {
        assert!(
            asks(&link(name, "https://acme.test/x"), Verb::Click),
            "{name}"
        );
    }
}

#[test]
fn a_link_whose_path_carries_a_risky_word_asks() {
    for path in [
        "/logout",
        "/sign-out",
        "/invoices/42/delete",
        "/cart/pay",
        "/unsubscribe",
    ] {
        let href = format!("https://acme.test{path}");
        assert!(asks(&link("Next", &href), Verb::Click), "{path}");
    }
}

#[test]
fn a_link_whose_query_or_fragment_carries_a_risky_word_asks() {
    for tail in [
        "/invoices?action=delete",
        "/invoices?id=3&do=remove",
        "/app#/delete/3",
        "/app#!/sign-out",
        "/orders?next=/logout",
    ] {
        let href = format!("https://acme.test{tail}");
        assert!(asks(&link("Next", &href), Verb::Click), "{tail}");
    }
    assert!(!asks(
        &link("Next", "https://acme.test/orders?page=2#top"),
        Verb::Click
    ));
}

#[test]
fn a_bare_or_empty_link_counts_as_a_button_and_asks() {
    let mut bare = link("Menu", "https://acme.test/#");
    bare.href_raw = "#".into();
    let mut empty = link("Menu", "https://acme.test/");
    empty.href_raw = String::new();
    assert!(asks(&bare, Verb::Click));
    assert!(asks(&empty, Verb::Click));
}

#[test]
fn a_link_with_no_name_asks() {
    assert!(asks(&link("", "https://acme.test/orders"), Verb::Click));
}

#[test]
fn a_tab_a_summary_and_an_opener_act_at_once_unless_risky() {
    let tab = Control {
        role: "tab".into(),
        ..button("Invoices")
    };
    let summary = Control {
        tag: "summary".into(),
        ..button("Details")
    };
    let menu = Control {
        has_popup: true,
        ..button("Open filters")
    };
    for control in [&tab, &summary, &menu] {
        assert!(!asks(control, Verb::Click));
    }
    let risky = Control {
        has_popup: true,
        ..button("Delete options")
    };
    assert!(asks(&risky, Verb::Click));
}

#[test]
fn an_opener_that_submits_a_form_asks() {
    let submit = Control {
        has_popup: true,
        is_submit: true,
        form: form("post", "https://acme.test/x", true),
        ..button("More")
    };
    assert!(asks(&submit, Verb::Click));
}

#[test]
fn typing_in_a_form_with_a_submit_control_acts_at_once() {
    let mut customer = input("text", "Customer");
    customer.form = form("post", "https://acme.test/x", true);
    let mut note = Control {
        tag: "textarea".into(),
        is_multiline: true,
        ..customer.clone()
    };
    note.name = "Note".into();
    assert!(!asks(&customer, Verb::Type));
    assert!(!asks(&note, Verb::Type));
}

#[test]
fn typing_in_a_form_without_a_submit_control_asks() {
    let mut customer = input("text", "Customer");
    customer.form = form("post", "https://acme.test/x", false);
    assert!(asks(&customer, Verb::Type));
}

#[test]
fn a_textarea_or_contenteditable_outside_a_form_asks() {
    let area = Control {
        tag: "textarea".into(),
        is_multiline: true,
        ..input("", "Comment")
    };
    let rich = Control {
        tag: "div".into(),
        role: "textbox".into(),
        is_multiline: true,
        ..input("", "Note")
    };
    assert!(asks(&area, Verb::Type));
    assert!(asks(&rich, Verb::Type));
}

#[test]
fn typing_in_a_searchbox_acts_at_once_even_with_no_form() {
    assert!(!asks(&input("search", "Search orders"), Verb::Type));
    let role = Control {
        tag: "div".into(),
        role: "searchbox".into(),
        ..input("", "Search")
    };
    assert!(!asks(&role, Verb::Type));
}

#[test]
fn a_control_with_no_name_asks_for_every_verb() {
    let mut nameless = input("text", "");
    nameless.form = form("get", "https://acme.test/s", true);
    for verb in [Verb::Click, Verb::Type, Verb::Choose, Verb::Enter] {
        assert!(asks(&nameless, verb), "{verb:?}");
    }
}

#[test]
fn choosing_and_ticking_in_a_form_with_a_submit_control_acts_at_once() {
    let mut status = Control {
        tag: "select".into(),
        ..input("", "Status")
    };
    status.form = form("post", "https://acme.test/x", true);
    let mut paid = input("checkbox", "Paid");
    paid.form = status.form.clone();
    assert!(!asks(&status, Verb::Choose));
    assert!(!asks(&paid, Verb::Click));
}

#[test]
fn choosing_and_ticking_outside_such_a_form_asks() {
    let status = Control {
        tag: "select".into(),
        ..input("", "Status")
    };
    let paid = input("checkbox", "Paid");
    let switch = Control {
        role: "switch".into(),
        ..button("Autosave")
    };
    assert!(asks(&status, Verb::Choose));
    assert!(asks(&paid, Verb::Click));
    assert!(asks(&switch, Verb::Click));
}

#[test]
fn enter_in_a_get_form_to_the_same_origin_acts_at_once() {
    let mut query = input("text", "Customer");
    query.form = form("get", "https://acme.test/orders", true);
    assert!(!asks(&query, Verb::Enter));
}

#[test]
fn enter_in_a_post_form_or_a_form_to_another_origin_asks() {
    let mut posted = input("text", "Customer");
    posted.form = form("post", "https://acme.test/orders", true);
    let mut away = input("text", "Customer");
    away.form = form("get", "https://northwind.test/orders", true);
    assert!(asks(&posted, Verb::Enter));
    assert!(asks(&away, Verb::Enter));
}

#[test]
fn enter_in_a_searchbox_acts_at_once_only_outside_a_form_or_in_a_gentle_one() {
    let search = input("search", "Search");
    let mut in_get = input("search", "Search");
    in_get.form = form("get", "https://acme.test/s", false);
    let mut in_post = input("search", "Search");
    in_post.form = form("post", "https://acme.test/s", true);
    assert!(!asks(&search, Verb::Enter));
    assert!(!asks(&in_get, Verb::Enter));
    assert!(asks(&in_post, Verb::Enter));
}

#[test]
fn enter_in_a_chat_box_or_any_text_field_elsewhere_asks() {
    let chat = Control {
        tag: "div".into(),
        role: "textbox".into(),
        is_multiline: true,
        ..input("", "Message")
    };
    assert!(asks(&chat, Verb::Enter));
    assert!(asks(&input("text", "Customer"), Verb::Enter));
}

#[test]
fn enter_on_a_button_or_a_link_follows_the_click_rule() {
    assert!(asks(&button("Archive"), Verb::Enter));
    assert!(!asks(
        &link("Orders", "https://acme.test/orders"),
        Verb::Enter
    ));
    assert!(asks(
        &link("Delete", "https://acme.test/orders"),
        Verb::Enter
    ));
}

#[test]
fn every_other_button_and_every_submit_asks() {
    let submit = Control {
        is_submit: true,
        form: form("post", "https://acme.test/x", true),
        ..button("Save")
    };
    for name in ["Archive", "Comment", "Reply", "Confirm", "Eliminar", "Save"] {
        assert!(asks(&button(name), Verb::Click), "{name}");
    }
    assert!(asks(&submit, Verb::Click));
    assert!(asks(&submit, Verb::Enter));
}

#[test]
fn a_label_is_never_an_opener() {
    let label = Control {
        tag: "label".into(),
        has_popup: true,
        ..button("Show more")
    };
    assert!(asks(&label, Verb::Click));
}

#[test]
fn a_label_of_a_submit_control_asks() {
    let label = Control {
        tag: "label".into(),
        is_submit: true,
        form: form("post", "https://acme.test/x", true),
        ..button("Show more")
    };
    assert!(asks(&label, Verb::Click));
}

#[test]
fn enter_in_a_get_form_whose_action_is_risky_asks() {
    for action in [
        "https://acme.test/logout",
        "https://acme.test/orders/42/delete",
        "https://acme.test/orders?do=remove",
    ] {
        let mut query = input("text", "Customer");
        query.form = form("get", action, true);
        assert!(asks(&query, Verb::Enter), "{action}");
    }
}

#[test]
fn a_link_with_a_hook_asks() {
    let hooked = Control {
        has_hook: true,
        ..link("Orders", "https://acme.test/orders")
    };
    assert!(asks(&hooked, Verb::Click));
    assert!(asks(&hooked, Verb::Enter));
}

#[test]
fn a_link_with_a_named_target_asks_but_self_does_not() {
    let mut named = link("Orders", "https://acme.test/orders");
    named.target = "panel".into();
    let mut own = link("Orders", "https://acme.test/orders");
    own.target = "_self".into();
    assert!(asks(&named, Verb::Click));
    assert!(!asks(&own, Verb::Click));
}

#[test]
fn a_link_that_is_only_a_fragment_or_a_script_asks() {
    for raw in ["#", "", "#orders", "javascript:go()", " JavaScript:go()"] {
        let mut odd = link("Orders", "https://acme.test/orders");
        odd.href_raw = raw.into();
        assert!(asks(&odd, Verb::Click), "{raw}");
    }
}

#[test]
fn every_link_asks_on_a_page_in_a_language_we_have_no_words_for() {
    let plain = link("Orders", "https://acme.test/orders");
    for lang in ["nl", "ja", "pl-PL"] {
        assert!(asks_in(&plain, Verb::Click, lang), "{lang}");
    }
    for lang in ["", "en", "it-IT", "de", "fr-CA", "es_MX", "pt-BR"] {
        assert!(!asks_in(&plain, Verb::Click, lang), "{lang}");
    }
}

#[test]
fn scrolling_never_asks() {
    assert!(!asks(&button("Archive"), Verb::Scroll));
    assert!(!asks(&Control::default(), Verb::Scroll));
}

#[test]
fn a_page_in_a_payments_section_does_not_ask_by_its_path() {
    assert!(!asks(
        &link("Next", "https://acme.test/payments/42"),
        Verb::Click
    ));
    assert!(!asks(
        &link("Next", "https://acme.test/archives"),
        Verb::Click
    ));
    assert!(asks(&link("Next", "https://acme.test/pay"), Verb::Click));
    assert!(asks(
        &link("Archive", "https://acme.test/archive/3"),
        Verb::Click
    ));
    let mut query = input("text", "Customer");
    query.form = form("get", "https://acme.test/payments", true);
    assert!(!asks(&query, Verb::Enter));
}

#[test]
fn a_select_or_a_tick_with_a_hook_asks_even_in_a_form_with_a_submit_control() {
    let mut status = Control {
        tag: "select".into(),
        has_hook: true,
        ..input("", "Status")
    };
    status.form = form("get", "https://acme.test/x", true);
    let mut paid = input("checkbox", "Paid");
    paid.has_hook = true;
    paid.form = status.form.clone();
    assert!(asks(&status, Verb::Choose));
    assert!(asks(&paid, Verb::Click));
}

#[test]
fn a_control_inside_a_label_is_not_an_opener() {
    let inside = Control {
        tag: "span".into(),
        has_popup: true,
        is_forwarded: true,
        kind: "checkbox".into(),
        ..button("Show more")
    };
    assert!(asks(&inside, Verb::Click));
    let tab = Control {
        role: "tab".into(),
        ..inside.clone()
    };
    assert!(asks(&tab, Verb::Click));
}

#[test]
fn an_opener_inside_a_label_of_a_submit_control_asks() {
    let inside = Control {
        tag: "span".into(),
        has_popup: true,
        is_forwarded: true,
        is_submit: true,
        form: form("post", "https://acme.test/x", true),
        ..button("Show more")
    };
    assert!(asks(&inside, Verb::Click));
}

#[test]
fn a_harmless_name_acts_at_once_only_when_eye_and_reader_see_it() {
    for name in [
        "Preview",
        "Back",
        "Edit",
        "Edit description",
        "Show more",
        "Bearbeiten",
    ] {
        assert!(!asks(&button(name), Verb::Click), "{name}");
    }
    let menu = Control {
        tag: "div".into(),
        role: "menuitem".into(),
        ..button("Edit")
    };
    assert!(!asks(&menu, Verb::Click));
    let disguised = Control {
        visible: "Delete".into(),
        ..button("Edit")
    };
    let submit = Control {
        is_submit: true,
        ..button("Preview")
    };
    let away = link("Edit", "https://northwind.test/edit");
    for control in [&disguised, &submit, &away] {
        assert!(asks(control, Verb::Click), "{control:?}");
    }
    for name in ["Edit and send", "Show and delete", "Continue", "Next", "OK"] {
        assert!(asks(&button(name), Verb::Click), "{name}");
    }
    assert!(asks_in(&button("Edit"), Verb::Click, "nl"));
}

#[test]
fn a_click_in_a_text_field_acts_at_once() {
    assert!(!asks(&input("text", "Customer"), Verb::Click));
    assert!(asks(&input("text", ""), Verb::Click));
}

fn beside(control: Control, has_field: bool, buttons: &[&str]) -> Control {
    Control {
        surround: crate::browser::act::facts::Surround {
            has_field,
            is_in_dialog: false,
            buttons: buttons.iter().map(|name| (*name).to_string()).collect(),
        },
        ..control
    }
}

#[test]
fn cancel_acts_at_once_only_beside_a_text_field() {
    for name in ["Cancel", "Annulla"] {
        assert!(asks(&button(name), Verb::Click), "{name}");
        assert!(
            !asks(&beside(button(name), true, &[]), Verb::Click),
            "{name}"
        );
    }
    let order = beside(button("Cancel order"), true, &[]);
    assert!(asks(&order, Verb::Click));
}

#[test]
fn close_acts_at_once_only_in_a_dialog_with_a_text_field() {
    let beside_a_comment = beside(button("Close"), true, &[]);
    let mut in_a_dialog = beside_a_comment.clone();
    in_a_dialog.surround.is_in_dialog = true;

    assert!(asks(&beside_a_comment, Verb::Click));
    assert!(!asks(&in_a_dialog, Verb::Click));
}

#[test]
fn a_link_or_an_opener_that_says_it_saves_or_signs_in_asks() {
    for name in [
        "Save",
        "Post",
        "Submit",
        "Update",
        "Merge",
        "Sign in with SSO",
    ] {
        let shown = Control {
            visible: name.into(),
            ..link("Go on", "https://acme.test/x")
        };
        let tab = Control {
            role: "tab".into(),
            ..button(name)
        };
        let opener = Control {
            has_popup: true,
            ..button(name)
        };
        for control in [&link(name, "https://acme.test/x"), &shown, &tab, &opener] {
            assert!(asks(control, Verb::Click), "{control:?}");
            assert!(asks(control, Verb::Enter), "{control:?}");
        }
    }
    for name in [
        "Reports",
        "Orders",
        "Members",
        "Merge requests",
        "Latest post",
    ] {
        assert!(
            !asks(&link(name, "https://acme.test/x"), Verb::Click),
            "{name}"
        );
    }
}

#[test]
fn a_control_drawn_inside_a_rich_field_is_no_field() {
    let inside = |role: &str, name: &str| Control {
        tag: "span".into(),
        role: role.into(),
        is_editable: true,
        ..button(name)
    };
    let menu = Control {
        has_popup: true,
        ..inside("", "Delete")
    };
    for control in [
        &inside("link", "Publish"),
        &inside("option", "Archive"),
        &menu,
    ] {
        assert!(asks(control, Verb::Click), "{control:?}");
    }
    assert!(!asks(&inside("", "First line"), Verb::Click));
}

#[test]
fn typing_beside_a_button_that_sends_the_text_acts_at_once() {
    let area = Control {
        is_multiline: true,
        ..input("", "Comment")
    };

    assert!(!asks(
        &beside(area.clone(), true, &["Bold", "Comment"]),
        Verb::Type
    ));
    assert!(asks(&beside(area, true, &["Bold", "Close"]), Verb::Type));
}

#[test]
fn a_button_that_takes_text_or_names_its_own_method_or_has_a_cut_name_asks() {
    let typed = Control {
        is_editable: true,
        role: "button".into(),
        ..button("Pay now")
    };
    let hooked = Control {
        has_method: true,
        ..button("Edit")
    };
    let cut = button(&format!("Show {}", "a".repeat(195)));
    let opener = Control {
        role: "tab".into(),
        ..button(&"a".repeat(200))
    };
    for control in [&typed, &hooked, &cut, &opener] {
        assert!(asks(control, Verb::Click), "{control:?}");
    }
}

#[test]
fn a_tab_that_opens_the_page_to_everyone_asks() {
    let tab = |name: &str| Control {
        role: "tab".into(),
        ..button(name)
    };
    for name in [
        "Public",
        "Anyone with the link",
        "Pubblico",
        "\u{d6}ffentlich",
        "Visibile a tutti",
        "Tout le monde",
    ] {
        assert!(asks(&tab(name), Verb::Click), "{name}");
    }
    let seen = Control {
        visible: "Public".into(),
        ..tab("Visibility")
    };
    assert!(asks(&seen, Verb::Click));
    for name in ["All", "Members", "Details", "Tutti"] {
        assert!(!asks(&tab(name), Verb::Click), "{name}");
    }
}
