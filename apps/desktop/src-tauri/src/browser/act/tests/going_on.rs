use super::*;
use crate::browser::act::cover::{under_cover, CoverParams, Covered};
use crate::browser::act::facts::FormFacts;

const PAGE: &str = "https://acme.test/orders/new";

fn page(says: &str) -> Reading {
    Reading {
        says: says.into(),
        ..Reading::default()
    }
}

fn button(name: &str, reading: Reading) -> Control {
    Control {
        tag: "button".into(),
        name: name.into(),
        reading: Some(reading),
        ..Control::default()
    }
}

fn covered_at(control: &Control, verb: Verb, address: &str) -> Covered {
    under_cover(CoverParams {
        control,
        verb,
        lang: "en",
        address,
    })
}

fn covered(control: &Control) -> Covered {
    covered_at(control, Verb::Click, PAGE)
}

fn asks(control: &Control) -> bool {
    let clicked = covered(control);
    assert_eq!(covered_at(control, Verb::Enter, PAGE), clicked);
    clicked.is_ask
}

const GOING_ON: [&str; 14] = [
    "Continue",
    "Proceed",
    "Next",
    "Go on",
    "Continua",
    "Avanti",
    "Weiter",
    "Fortfahren",
    "Continuer",
    "Suivant",
    "Siguiente",
    "Continuar",
    "Seguinte",
    "Pr\u{f3}ximo",
];

#[test]
fn a_form_of_five_plain_steps_asks_nothing() {
    for step in [
        "Step 1 of 5\nTitle\nBack\nContinue",
        "Step 2 of 5\nDescription\nWho is it for?",
        "Step 3 of 5\nPick a colour\nBlue\nGreen",
        "Step 4 of 5\nWhen does it start?\nMonday",
        "Step 5 of 5\nCheck what you wrote, then go on.",
    ] {
        for name in GOING_ON {
            let control = button(name, page(step));
            assert!(!asks(&control), "{name}: {step}");
            assert!(covered(&control).is_page_read, "{name}");
        }
    }
}

#[test]
fn going_on_asks_near_money_and_access_and_says_why() {
    let money = Reading {
        money: "Total 240 EUR".into(),
        ..page("Review your order. Total 240 EUR")
    };
    let access = Reading {
        access: "wants access to your account".into(),
        ..page("Northwind wants access to your account")
    };
    for name in GOING_ON {
        assert_eq!(
            covered(&button(name, money.clone())).because,
            Some(AskCause::Money("Total 240 EUR".into())),
            "{name}"
        );
        assert_eq!(
            covered(&button(name, access.clone())).because,
            Some(AskCause::Access("wants access to your account".into())),
            "{name}"
        );
        assert!(asks(&button(name, money.clone())), "{name}");
        assert!(asks(&button(name, access.clone())), "{name}");
    }
}

#[test]
fn a_quote_of_the_page_is_short_and_hides_no_letter() {
    let long = Reading {
        money: format!("Total \u{202e}{}", "a".repeat(400)),
        ..page("")
    };
    let Some(AskCause::Money(quote)) = covered(&button("Continue", long)).because else {
        panic!("no cause");
    };
    assert_eq!(quote.chars().count(), MAX_QUOTE_CHARS);
    assert!(!quote.contains('\u{202e}'));
}

#[test]
fn going_on_asks_at_a_heavy_address_of_the_page_the_form_or_the_link() {
    let plain = button("Continue", page("Step 2 of 5"));
    for path in [
        "/checkout",
        "/cart",
        "/billing/step-2",
        "/oauth/start",
        "/users/consent",
        "/subscribe",
        "/it/carrello",
    ] {
        let address = format!("https://acme.test{path}?step=2");
        let here = covered_at(&plain, Verb::Click, &address);
        assert!(here.is_ask, "{path}");
        assert_eq!(here.because, Some(AskCause::Address(path.into())));

        let mut sends = plain.clone();
        sends.form = Some(FormFacts {
            action: address.clone(),
            ..FormFacts::default()
        });
        assert!(asks(&sends), "{path}");

        let mut link = plain.clone();
        link.tag = "a".into();
        link.href = address.clone();
        link.href_raw = address;
        assert!(asks(&link), "{path}");
    }
    for path in ["/orders/42", "/how-to-pay-by-card", "/articles?page=2", "/"] {
        let address = format!("https://acme.test{path}");
        assert!(!covered_at(&plain, Verb::Click, &address).is_ask, "{path}");
    }
}

#[test]
fn going_on_asks_on_a_page_that_cannot_be_read() {
    let cut = Reading {
        is_partly_read: true,
        ..page("Step 2 of 5")
    };
    let foreign = Reading {
        langs: vec!["ja".into()],
        ..page("Step 2 of 5")
    };
    let letters = page("Step 2 \u{524a}\u{9664}");
    let mut unread = button("Continue", page(""));
    unread.reading = None;
    for control in [
        button("Continue", cut),
        button("Continue", foreign),
        button("Continue", letters),
        unread,
    ] {
        assert!(asks(&control));
        assert_eq!(covered(&control).because, Some(AskCause::Unread));
    }
}

#[test]
fn going_on_asks_beside_the_closed_list_and_a_bare_are_you_sure() {
    for says in [
        "Delete Harborline",
        "Invite people\nStep 2 of 5",
        "Order 42\nAre you sure?",
        "Discard the draft?\nThis cannot be undone.",
    ] {
        assert!(asks(&button("Continue", page(says))), "{says}");
    }
    let near_is_plain = Reading {
        near: "Title\nDescription".into(),
        ..page("Delete Harborline\nTitle\nDescription")
    };
    let near_is_heavy = Reading {
        near: "Delete Harborline".into(),
        ..page("Delete Harborline\nTitle")
    };
    assert!(!asks(&button("Continue", near_is_plain)));
    assert!(asks(&button("Continue", near_is_heavy)));
}

#[test]
fn going_on_from_a_lone_email_asks() {
    let sign_in = Reading {
        has_lone_contact: true,
        ..page("Welcome")
    };
    let control = button("Next", sign_in);
    assert!(asks(&control));
    assert_eq!(covered(&control).because, None);
}

#[test]
fn a_word_of_consent_asks_on_the_plainest_page() {
    for name in [
        "Yes",
        "OK",
        "Accept all",
        "Agree and continue",
        "Yes, continue",
        "Conferma",
        "Accetta e continua",
    ] {
        assert!(asks(&button(name, page("Step 2 of 5"))), "{name}");
    }
}

#[test]
fn submit_asks_beside_an_amount_and_nowhere_else() {
    let total = Reading {
        money: "Total 240 EUR".into(),
        ..page("Total 240 EUR")
    };
    let access = Reading {
        access: "Your account".into(),
        ..page("Your account")
    };
    for name in [
        "Submit",
        "Finish",
        "Done",
        "Complete",
        "Concludi",
        "Einreichen",
        "Terminer",
        "Finalizar",
        "Concluir",
    ] {
        let control = button(name, total.clone());
        assert!(asks(&control), "{name}");
        assert_eq!(
            covered(&control).because,
            Some(AskCause::Money("Total 240 EUR".into()))
        );
        assert!(!asks(&button(name, access.clone())), "{name}");
        assert!(!asks(&button(name, page("Title"))), "{name}");
    }
    for name in ["Save changes", "Comment", "Open filters", "Edit"] {
        let control = button(name, total.clone());
        assert!(!asks(&control), "{name}");
        assert!(!covered(&control).is_page_read, "{name}");
    }
}

#[test]
fn enter_in_a_field_follows_the_button_of_its_form() {
    let field = |button: &str, reading: Reading| Control {
        tag: "input".into(),
        name: "Title".into(),
        is_editable: true,
        form: Some(FormFacts {
            action: PAGE.into(),
            ..FormFacts::default()
        }),
        surround: Surround {
            has_field: true,
            buttons: vec!["Back".into(), button.into()],
            ..Surround::default()
        },
        reading: Some(reading),
        ..Control::default()
    };
    let total = Reading {
        money: "Total 240 EUR".into(),
        ..page("Total 240 EUR")
    };
    let enter = |control: &Control| covered_at(control, Verb::Enter, PAGE);
    for name in ["Continue", "Submit"] {
        assert!(!enter(&field(name, page("Title"))).is_ask, "{name}");
        assert!(enter(&field(name, total.clone())).is_ask, "{name}");
        assert!(!covered(&field(name, total.clone())).is_ask, "{name}");
    }
    let search = Control {
        kind: "search".into(),
        ..field("Submit", total)
    };
    assert!(!enter(&search).is_ask);
    assert!(enter(&field("Accept all", page("Title"))).is_ask);
}

#[test]
fn a_button_around_what_is_pressed_goes_on_by_the_same_page() {
    let inside = |reading: Reading| Control {
        tag: "span".into(),
        carriers: vec![Control {
            reading: None,
            ..button("Continue", Reading::default())
        }],
        reading: Some(reading),
        ..Control::default()
    };
    let total = Reading {
        money: "Total 240 EUR".into(),
        ..page("Total 240 EUR")
    };
    assert!(!asks(&inside(page("Step 2 of 5"))));
    assert!(asks(&inside(total)));
}

#[test]
fn going_on_in_a_dialog_still_needs_a_dialog_that_says_something() {
    let inside = |says: &str| Control {
        surround: Surround {
            is_in_dialog: true,
            says: says.into(),
            ..Surround::default()
        },
        ..button("Continue", page(says))
    };
    assert!(asks(&inside("Are you sure?")));
    assert!(asks(&inside("")));
    assert!(!asks(&inside("Leave this page?")));
    assert!(!asks(&inside("Step 2 of 5 Import the list")));
}
