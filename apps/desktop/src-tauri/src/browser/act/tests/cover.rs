use super::*;
use crate::browser::act::facts::{FormFacts, Reading, Surround};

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
    under_cover(CoverParams {
        control: &picking,
        verb,
        lang,
        address: "https://acme.test/orders",
    })
    .is_ask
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
        reading: Some(Reading::default()),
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

#[test]
fn what_the_app_cannot_read_asks_whatever_it_is() {
    let delete = "\u{524a}\u{9664}";
    for tag in ["button", "div", "span", "li", "input"] {
        assert!(asks(&named(tag, delete), Verb::Click), "{tag}");
        assert!(
            asks_in(&named(tag, "Frobnicate"), Verb::Click, None, "ja"),
            "{tag}"
        );
        let in_a_frame = Control {
            langs: vec!["en".into(), "ja".into()],
            ..named(tag, "Frobnicate")
        };
        assert!(asks(&in_a_frame, Verb::Click), "{tag}");
        assert!(asks(&in_a_frame, Verb::Enter), "{tag}");
    }
    let mut drawn_as_a_button = link(delete, "https://acme.test/orders");
    assert!(!asks(&drawn_as_a_button, Verb::Click));
    drawn_as_a_button.role = "button".into();
    assert!(asks(&drawn_as_a_button, Verb::Click));
    let labels = named("select", "Labels");
    assert!(asks_in(&labels, Verb::Choose, Some(delete), "en"));
    assert!(asks_in(&labels, Verb::Choose, Some("Bug"), "ja"));
}

fn in_a_dialog(name: &str, says: &str) -> Control {
    Control {
        surround: Surround {
            is_in_dialog: true,
            says: says.into(),
            ..Surround::default()
        },
        reading: Some(Reading {
            says: says.into(),
            ..Reading::default()
        }),
        ..button(name)
    }
}

#[test]
fn a_bare_yes_asks_until_a_dialog_says_what_it_agrees_to() {
    for name in ["Yes", "OK", "Continue", "Conferma", "Accept"] {
        for tag in ["button", "div", "a"] {
            assert!(asks(&named(tag, name), Verb::Click), "{tag} {name}");
        }
        assert!(asks(&link(name, "https://acme.test/orders"), Verb::Click));
        assert!(asks(&in_a_dialog(name, ""), Verb::Click), "{name}");
        assert!(asks(&in_a_dialog(name, "Yes No"), Verb::Click), "{name}");
        assert!(!asks(&in_a_dialog(name, "Leave this page?"), Verb::Click));
    }
}

#[test]
fn a_yes_to_anything_on_the_closed_list_asks() {
    for says in [
        "Share the orders with everyone?",
        "Make this project public?",
        "Send the invoice to Harborline?",
        "Invite Northwind to ledger-core?",
        "Approve the access of notify-relay?",
        "Pay 40 to Cascadia?",
    ] {
        assert!(asks(&in_a_dialog("OK", says), Verb::Click), "{says}");
        assert!(!asks(&in_a_dialog("Cancel", says), Verb::Click), "{says}");
    }
}

#[test]
fn a_dialog_read_only_in_part_asks_for_all_but_the_way_out() {
    let cut = |name: &str| {
        let mut control = in_a_dialog(name, "Harborline");
        control.surround.is_partly_read = true;
        control
    };
    let foreign = |name: &str| {
        let mut control = in_a_dialog(name, "Harborline");
        control.surround.langs = vec!["ja".into()];
        control
    };
    for name in ["Do the thing", "Yes", ""] {
        assert!(asks(&cut(name), Verb::Click), "{name}");
        assert!(asks(&foreign(name), Verb::Click), "{name}");
    }
    assert!(!asks(&cut("Cancel"), Verb::Click));
    assert!(!asks(
        &in_a_dialog("Do the thing", "Harborline"),
        Verb::Click
    ));
    let mut beside_a_field = cut("Save");
    beside_a_field.surround.has_field = true;
    assert!(!asks(&beside_a_field, Verb::Click));
}

#[test]
fn enter_beside_a_blind_yes_asks_like_the_yes() {
    let mut name = field("Order name", false);
    name.form = form("https://acme.test/requests/42");
    name.surround.buttons = vec!["OK".into()];
    assert!(asks(&name, Verb::Enter));

    name.reading = Some(Reading::default());
    name.surround.is_in_dialog = true;
    name.surround.says = "Rename the order".into();
    assert!(!asks(&name, Verb::Enter));
    name.surround.says = "Delete the order".into();
    assert!(asks(&name, Verb::Enter));
}

#[test]
fn a_dialog_that_only_asks_are_you_sure_gets_no_yes() {
    for says in [
        "Are you sure?",
        "Are you sure? This cannot be undone.",
        "Are you sure you want to continue?",
        "Are you really sure you want to do this?",
        "Do you want to proceed?",
        "Please confirm",
        "Please confirm your choice to continue.",
        "Confirm action",
        "Warning",
        "Warning! Please read before you continue.",
        "This is permanent. Continue?",
        "Heads up! Are you ready to continue?",
        "Are you sure? You will not get it back.",
        "Confirm Are you sure? Cancel",
        "Confirm action Close",
        "Sei sicuro?",
        "Sei sicuro di voler continuare?",
        "Vuoi procedere?",
        "Conferma operazione",
        "Attenzione! Sei davvero sicura?",
        "Sind Sie sicher?",
        "Sind Sie sicher, dass Sie fortfahren m\u{f6}chten?",
        "M\u{f6}chten Sie wirklich fortfahren?",
        "Bitte best\u{e4}tigen Sie diese Aktion",
        "Achtung",
        "\u{ca}tes-vous s\u{fb}r ?",
        "\u{ca}tes-vous s\u{fb}re de vouloir continuer ?",
        "Voulez-vous vraiment poursuivre ?",
        "Veuillez confirmer cette action",
        "\u{bf}Est\u{e1}s seguro?",
        "\u{bf}Est\u{e1} seguro de que desea continuar?",
        "\u{bf}Quieres continuar?",
        "Por favor, confirme esta acci\u{f3}n",
        "Advertencia",
        "Tem certeza?",
        "Tem certeza de que deseja continuar?",
        "Deseja mesmo prosseguir?",
        "Confirme esta a\u{e7}\u{e3}o",
        "Aten\u{e7}\u{e3}o",
    ] {
        for name in ["Yes", "OK", "Continue", "S\u{ec}", "Ja", "Oui", "Sim", ""] {
            assert!(
                asks(&in_a_dialog(name, says), Verb::Click),
                "{name}: {says}"
            );
        }
        assert!(!asks(&in_a_dialog("Cancel", says), Verb::Click), "{says}");
        assert!(!asks(&in_a_dialog("Close", says), Verb::Click), "{says}");
    }
}

#[test]
fn a_title_beside_are_you_sure_says_nothing_of_the_act() {
    for says in [
        "Order 42 Are you sure?",
        "Northwind Are you sure you want to continue?",
        "Are you sure about order 42?",
        "ledger-core. Please be careful. Are you sure?",
        "Ordine 42 Sei sicuro?",
        "Bestellung 42: Sind Sie sicher?",
        "Commande 42 \u{ca}tes-vous s\u{fb}r ?",
        "Pedido 42 \u{bf}Est\u{e1}s seguro?",
        "Pedido 42 Tem certeza?",
    ] {
        assert!(asks(&in_a_dialog("Yes", says), Verb::Click), "{says}");
    }
}

#[test]
fn a_dialog_that_says_what_it_does_gets_its_yes_with_no_question() {
    for says in [
        "Leave this page?",
        "Leave this page? Are you sure?",
        "Are you sure you want to leave this page?",
        "Are you sure you want to frobnicate the orders?",
        "You have 3 unsaved changes. Are you sure?",
        "Close this request?",
        "Close this request. Are you sure?",
        "Confirm Rename the order to Harborline?",
        "Your export is ready.",
        "Step 2 of 5 Import orders",
        "This can be undone later. Move the card to Done?",
        "Vuoi uscire da questa pagina?",
        "Sei sicuro di voler rinominare l'ordine?",
        "Hai modifiche non salvate. Sei sicuro?",
        "M\u{f6}chten Sie diese Seite verlassen?",
        "Sind Sie sicher, dass Sie den Auftrag umbenennen m\u{f6}chten?",
        "Anfrage schlie\u{df}en?",
        "Voulez-vous quitter cette page ?",
        "\u{ca}tes-vous s\u{fb}r de vouloir renommer la commande ?",
        "Cliquez sur OK pour voir le rapport.",
        "\u{bf}Quieres salir de esta p\u{e1}gina?",
        "\u{bf}Est\u{e1}s seguro de que quieres archivar el pedido?",
        "Deseja sair desta p\u{e1}gina?",
        "Tem certeza de que deseja renomear o pedido?",
        "Ihre Daten sind sicher.",
    ] {
        for name in ["Yes", "OK", "", "Confirm and continue"] {
            assert!(
                !asks(&in_a_dialog(name, says), Verb::Click),
                "{name}: {says}"
            );
        }
    }
}

#[test]
fn a_dialog_that_speaks_of_no_way_back_asks_by_that_alone() {
    for says in [
        "Discard the draft? This cannot be undone.",
        "Discard the draft? You can't undo this.",
        "Discard the draft? It can not be recovered.",
        "Discard the draft? It will not be restored.",
        "The draft goes away permanently.",
        "Scartare la bozza? L'operazione non pu\u{f2} essere annullata.",
        "Scartare la bozza? L'azione \u{e8} irreversibile.",
        "Entwurf verwerfen? Das kann nicht r\u{fc}ckg\u{e4}ngig gemacht werden.",
        "Abandonner le brouillon ? Cette action est irr\u{e9}versible.",
        "Abandonner le brouillon ? Cette action est d\u{e9}finitive.",
        "\u{bf}Descartar el borrador? Esta acci\u{f3}n no se puede deshacer.",
        "Descartar o rascunho? Esta a\u{e7}\u{e3}o n\u{e3}o pode ser desfeita.",
    ] {
        for name in ["Yes", "OK", "", "Discard draft"] {
            assert!(
                asks(&in_a_dialog(name, says), Verb::Click),
                "{name}: {says}"
            );
        }
        assert!(!asks(&in_a_dialog("Cancel", says), Verb::Click), "{says}");
    }
    for says in [
        "You can undo this later",
        "It can be restored",
        "Copy the permanent link",
        "R\u{fc}ckg\u{e4}ngig machen?",
    ] {
        assert!(!asks(&in_a_dialog("OK", says), Verb::Click), "{says}");
        assert!(!asks(&in_a_dialog("Copy", says), Verb::Click), "{says}");
    }
}

#[test]
fn two_words_of_consent_joined_are_still_a_bare_yes() {
    for name in [
        "Confirm and continue",
        "Accept and continue",
        "Agree and continue",
        "Accept & continue",
        "Yes, please",
        "Yes to all",
        "Accept all",
        "Accetta e continua",
        "Accetta tutti",
        "Zustimmen und fortfahren",
        "Alle akzeptieren",
        "Accepter et continuer",
        "Tout accepter",
        "Aceptar y continuar",
        "Aceitar e continuar",
        "I consent",
    ] {
        assert!(asks(&button(name), Verb::Click), "{name}");
        assert!(
            asks(&submit(name, "https://acme.test/x"), Verb::Click),
            "{name}"
        );
        assert!(asks(&link(name, "https://acme.test/x"), Verb::Click));
    }
    for name in [
        "All",
        "And",
        "Please wait",
        "Accept suggestion",
        "Confirm the new layout",
        "Continue editing",
        "Show all",
        "E",
    ] {
        assert!(!asks(&button(name), Verb::Click), "{name}");
    }
}

#[test]
fn a_button_with_no_name_runs_where_no_dialog_asks_for_a_yes() {
    assert!(!asks(&button(""), Verb::Click));
    for says in ["", "Harborline", "Rename the order"] {
        assert!(!asks(&in_a_dialog("", says), Verb::Click), "{says}");
    }
}

fn in_a_dialog_with_signs(name: &str, says: &str, money: &str, access: &str) -> Control {
    let mut control = in_a_dialog(name, says);
    control.reading = Some(Reading {
        says: says.into(),
        dialog_money: money.into(),
        dialog_access: access.into(),
        ..Reading::default()
    });
    control
}

fn covered(control: &Control) -> Covered {
    under_cover(CoverParams {
        control,
        verb: Verb::Click,
        lang: "en",
        address: "https://acme.test/orders",
    })
}

#[test]
fn a_yes_to_a_dialog_about_money_or_access_asks_and_says_why() {
    for name in [
        "Yes",
        "OK",
        "Confirm",
        "Accept",
        "Agree and continue",
        "Conferma",
        "",
    ] {
        let charge = "Your card will be charged 240 EUR.";
        let paid = in_a_dialog_with_signs(name, charge, charge, "");
        assert_eq!(
            covered(&paid).because,
            Some(AskCause::Money(charge.into())),
            "{name}"
        );
        assert!(covered(&paid).is_ask, "{name}");

        let grant = "Northwind wants access to your account";
        let given = in_a_dialog_with_signs(name, grant, "", grant);
        assert_eq!(
            covered(&given).because,
            Some(AskCause::Access(grant.into())),
            "{name}"
        );
        assert!(covered(&given).is_ask, "{name}");
    }
    let charge = "Your card will be charged 240 EUR.";
    for name in ["Cancel", "Close", "Open filters"] {
        let control = in_a_dialog_with_signs(name, charge, charge, "");
        assert!(!covered(&control).is_ask, "{name}");
    }
}

#[test]
fn an_ok_on_a_plain_dialog_stays_free_on_a_page_about_money() {
    let mut control = in_a_dialog("OK", "Import finished");
    control.reading = Some(Reading {
        says: "Total 240 EUR".into(),
        money: "Total 240 EUR".into(),
        access: "Your account".into(),
        ..Reading::default()
    });
    assert_eq!(covered(&control), Covered::default());
}

#[test]
fn a_yes_in_a_dialog_asks_when_nothing_was_read() {
    let mut control = in_a_dialog("OK", "Import finished");
    control.reading = None;
    assert_eq!(covered(&control).because, Some(AskCause::Unread));
}

#[test]
fn enter_beside_a_yes_asks_when_the_dialog_speaks_of_money() {
    let mut name = field("Note", false);
    name.form = form("https://acme.test/requests/42");
    name.surround = Surround {
        is_in_dialog: true,
        says: "Your card will be charged 240 EUR.".into(),
        buttons: vec!["Confirm".into()],
        ..Surround::default()
    };
    name.reading = Some(Reading::default());
    assert!(!asks(&name, Verb::Enter));
    name.reading = Some(Reading {
        dialog_money: "240 EUR".into(),
        ..Reading::default()
    });
    assert!(asks(&name, Verb::Enter));
    assert!(!asks(&name, Verb::Click));
}
