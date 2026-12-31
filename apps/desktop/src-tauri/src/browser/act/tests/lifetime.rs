use super::*;
use crate::browser::act::acts::{act, answer, Actor, Answering, Request};
use crate::browser::act::controls::{controls, ControlsAnswer, Listing};
use crate::browser::act::desk::DeskRefusal;
use crate::browser::act::wire::AskEnd;
use crate::browser::lend::EndReason;
use crate::query_bridge::protocol::{BridgeError, ACT_REFUSED, NOT_LENT};
use crate::query_bridge::{TurnId, TurnProcess};

fn lend_again(registry: &BrowserRegistry) {
    registry.end_lend("t1", EndReason::Taken);
    registry
        .begin_lend(LendRequest {
            tab_id: "t1",
            session_id: "s1",
            origin: ORIGIN,
            navigation: 0,
            now_ms: 2,
        })
        .expect("lends again");
    registry.update_lend("t1", |lend| lend.act.can_act = true);
}

fn click_on(rig: &Rig, page: &dyn Page, turn: Option<TurnId>) -> Result<Answer, BridgeError> {
    rig.run_on(page, |env| {
        act(
            env,
            &Actor { turn, ..actor() },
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
}

fn yes_on(rig: &Rig, page: &dyn Page) -> Result<(), DeskRefusal> {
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
}

fn controls_on(rig: &Rig, page: &dyn Page) -> Result<ControlsAnswer, BridgeError> {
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
fn a_plan_read_under_an_old_lend_neither_asks_nor_presses_under_a_new_one() {
    for found in [
        control("Send invoice"),
        link("Orders", "https://acme.test/orders"),
    ] {
        let rig = Rig::new(true, found);
        let rival = Rival {
            fake: &rig.page,
            registry: &rig.registry,
            op: "facts",
            meanwhile: &lend_again,
        };

        let result = click_on(&rig, &rival, None);

        assert_eq!(code_of(result).as_deref(), Some(NOT_LENT));
        assert_eq!(rig.page.ops(), vec!["facts"]);
        let lend = rig.lend().expect("the new lend stays");
        assert_eq!(lend.act.ask, None);
        assert_eq!(lend.act.last_act, None);
    }
}

#[test]
fn a_press_that_ends_after_a_new_lend_leaves_no_note_on_it() {
    let rig = Rig::new(true, link("Orders", "https://acme.test/orders"));
    let rival = Rival {
        fake: &rig.page,
        registry: &rig.registry,
        op: "click",
        meanwhile: &lend_again,
    };

    click_on(&rig, &rival, None).expect("acts");

    assert_eq!(rig.lend().expect("lent").act.last_act, None);
}

#[test]
fn a_yes_of_an_old_lend_that_left_the_site_does_not_end_a_new_one() {
    let rig = Rig::new(true, control("Send invoice"));
    click_on(&rig, &rig.page, None).expect("asks");
    let leave_and_lend_again = |registry: &BrowserRegistry| {
        *rig.page.live.borrow_mut() = "https://northwind.test/".into();
        lend_again(registry);
    };
    let rival = Rival {
        fake: &rig.page,
        registry: &rig.registry,
        op: "click",
        meanwhile: &leave_and_lend_again,
    };

    yes_on(&rig, &rival).expect("answers");

    let lend = rig.lend().expect("the new lend stays");
    assert_eq!(lend.act.ask_end, None);
}

#[test]
fn a_turn_that_ended_while_the_page_was_read_opens_no_ask_and_presses_nothing() {
    for (pid, found) in [
        (4_100_001, control("Send invoice")),
        (4_100_002, link("Orders", "https://acme.test/orders")),
    ] {
        let rig = Rig::new(true, found);
        let (turn, process) = TurnProcess::of_test(pid);
        let process = RefCell::new(Some(process));
        let rival = Rival {
            fake: &rig.page,
            registry: &rig.registry,
            op: "facts",
            meanwhile: &|_| drop(process.borrow_mut().take()),
        };

        let result = click_on(&rig, &rival, Some(turn));

        assert_eq!(code_of(result).as_deref(), Some(ACT_REFUSED));
        assert!(!rig.page.pressed());
        assert_eq!(rig.lend().expect("lent").act.ask, None);
    }
}

#[test]
fn a_yes_to_an_ask_of_a_turn_that_ended_presses_nothing_and_says_the_lead_stopped_waiting() {
    let rig = Rig::new(true, control("Send invoice"));
    let (turn, process) = TurnProcess::of_test(4_100_003);
    click_on(&rig, &rig.page, Some(turn)).expect("asks");
    drop(process);

    let result = yes_on(&rig, &rig.page);

    assert!(result.is_err());
    assert_eq!(rig.page.ops(), vec!["facts"]);
    let lend = rig.lend().expect("lent");
    assert_eq!(lend.act.ask, None);
    assert_eq!(lend.act.ask_end, Some(AskEnd::TurnEnded));
}

#[test]
fn a_turn_that_ends_during_the_outline_of_a_yes_presses_nothing() {
    let rig = Rig::new(true, control("Send invoice"));
    let (turn, process) = TurnProcess::of_test(4_100_004);
    click_on(&rig, &rig.page, Some(turn)).expect("asks");
    let process = RefCell::new(Some(process));
    let rival = Rival {
        fake: &rig.page,
        registry: &rig.registry,
        op: "outline",
        meanwhile: &|_| drop(process.borrow_mut().take()),
    };

    yes_on(&rig, &rival).expect("answers");

    assert!(!rig.page.pressed());
    assert_eq!(
        rig.lend().expect("lent").act.ask_end,
        Some(AskEnd::TurnEnded)
    );
}

#[test]
fn a_password_field_that_shows_up_right_before_the_act_presses_nothing_and_shows_on_the_line() {
    for op in ["outline", "click"] {
        for found in [
            control("Send invoice"),
            link("Orders", "https://acme.test/orders"),
        ] {
            let rig = Rig::new(true, found);
            rig.page
                .fails
                .borrow_mut()
                .push((op.into(), "sign_in".into()));

            if let Ok(Answer::Asked(_)) = click_on(&rig, &rig.page, None) {
                yes_on(&rig, &rig.page).expect("answers");
            }

            let lend = rig.lend().expect("lent");
            assert_eq!(lend.act.last_act, None);
            assert!(lend.act.is_at_sign_in, "{op}");
        }
    }
}

#[test]
fn controls_lists_a_lent_page() {
    let rig = Rig::new(true, control("Save"));

    let answer = controls_on(&rig, &rig.page).expect("reads");

    assert_eq!(answer.controls.len(), 1);
    assert_eq!(answer.url, "https://acme.test/orders");
    assert!(rig.lend().expect("lent").last_read.is_some());
}

#[test]
fn controls_drops_what_it_read_when_the_lend_was_taken_back_or_made_again() {
    let take_back = |registry: &BrowserRegistry| registry.end_lend("t1", EndReason::Taken);
    for meanwhile in [&take_back as &dyn Fn(&BrowserRegistry), &lend_again] {
        let rig = Rig::new(true, control("Save"));
        let rival = Rival {
            fake: &rig.page,
            registry: &rig.registry,
            op: "controls",
            meanwhile,
        };

        let error = controls_on(&rig, &rival).expect_err("refused");

        assert_eq!(error.code.as_deref(), Some(NOT_LENT));
        assert!(rig.lend().is_none_or(|lend| lend.last_read.is_none()));
    }
}

#[test]
fn controls_drops_what_it_read_when_the_tab_left_the_site_during_the_read() {
    let left = Rig::new(true, control("Save"));
    let leave = |_: &BrowserRegistry| {
        *left.page.live.borrow_mut() = "https://northwind.test/".into();
    };
    let rival = Rival {
        fake: &left.page,
        registry: &left.registry,
        op: "controls",
        meanwhile: &leave,
    };
    let mut elsewhere = Rig::new(true, control("Save"));
    elsewhere.page.page_url = "https://northwind.test/".into();

    let results = [
        controls_on(&left, &rival),
        controls_on(&elsewhere, &elsewhere.page),
    ];

    for result in results {
        let error = result.expect_err("refused");
        assert_eq!(error.code.as_deref(), Some("away"));
    }
    for rig in [&left, &elsewhere] {
        assert_eq!(rig.lend().expect("lent").last_read, None);
    }
}

#[test]
fn controls_drops_what_it_read_when_the_tab_navigated_during_the_read() {
    let rig = Rig::new(true, control("Save"));
    let navigate = |registry: &BrowserRegistry| {
        registry.mark_navigated("t1");
    };
    let rival = Rival {
        fake: &rig.page,
        registry: &rig.registry,
        op: "controls",
        meanwhile: &navigate,
    };

    assert!(controls_on(&rig, &rival).is_err());
    assert_eq!(rig.lend().expect("lent").last_read, None);
}
