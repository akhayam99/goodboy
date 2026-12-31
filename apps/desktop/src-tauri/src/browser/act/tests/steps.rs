use serde_json::json;

use super::*;
use crate::browser::act::acts::{answer, Answering};
use crate::browser::act::facts::Verb;
use crate::browser::act::step::{StepNote, StepOutcome, StepReason, StepWhat};

fn only(rig: &Rig) -> StepNote {
    let steps = rig.events.steps.borrow();
    assert_eq!(steps.len(), 1, "{steps:?}");
    steps[0].clone()
}

fn answered(rig: &Rig, is_allowed: bool) {
    rig.run(|env| {
        answer(
            env,
            Answering {
                tab_id: "t1",
                session_id: "s1",
                ask_id: "ask-1",
                is_allowed,
            },
        )
    })
    .expect("answers");
}

#[test]
fn an_act_that_lands_is_one_step_with_the_run_and_the_site_it_was_for() {
    let rig = Rig::new(true, link("Orders", "https://acme.test/orders"));

    rig.act(Verb::Click, None).expect("acts");

    let step = only(&rig);
    assert_eq!(step.step.what, StepWhat::Follow);
    assert_eq!(step.step.label.as_deref(), Some("Orders"));
    assert_eq!(step.outcome, StepOutcome::Done);
    assert_eq!(step.run_id.as_deref(), Some("run-7"));
    assert_eq!(step.site, ORIGIN);
    assert_eq!(rig.lend().expect("lent").act.now, None);
}

#[test]
fn a_page_that_lost_the_control_is_a_failed_step_and_a_wrong_call_is_none() {
    let rig = Rig::new(true, link("Orders", "https://acme.test/orders"));
    rig.page
        .fails
        .borrow_mut()
        .push(("click".into(), "changed".into()));

    rig.act(Verb::Click, None).expect_err("refused");

    let step = only(&rig);
    assert_eq!(
        (step.outcome, step.reason),
        (StepOutcome::Failed, Some(StepReason::Changed))
    );
    assert_eq!(rig.lend().expect("lent").act.now, None);

    let held = with(
        control("Note"),
        &[
            ("tag", json!("textarea")),
            ("isEditable", json!(true)),
            ("holds", json!(4)),
        ],
    );
    let wrong = Rig::new(true, held);
    wrong.act(Verb::Type, Some("x")).expect_err("holds text");
    assert!(wrong.events.steps.borrow().is_empty());
}

struct Deaf<'a> {
    fake: &'a Fake,
    op: &'static str,
}

impl Page for Deaf<'_> {
    fn run(&self, script: &Script<'_>) -> Result<String, MessageError> {
        if script.op == self.op {
            return Err(MessageError::Failed("page-text-unavailable".into()));
        }
        self.fake.run(script)
    }

    fn live_url(&self) -> Option<Url> {
        self.fake.live_url()
    }

    fn is_loading(&self) -> bool {
        false
    }

    fn rest(&self, step: Duration) {
        self.fake.rest(step);
    }
}

#[test]
fn only_a_press_that_got_no_answer_may_have_gone_through() {
    let reason_when_deaf_at = |op: &'static str| {
        let rig = Rig::new(true, link("Orders", "https://acme.test/orders"));
        let deaf = Deaf {
            fake: &rig.page,
            op,
        };
        let pressed = rig.run_on(&deaf, |env| {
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
        pressed.expect_err("no answer");
        only(&rig).reason
    };
    assert_eq!(reason_when_deaf_at("facts"), Some(StepReason::Slow));
    assert_eq!(reason_when_deaf_at("outline"), Some(StepReason::Slow));
    assert_eq!(reason_when_deaf_at("click"), Some(StepReason::NoAnswer));

    let late = Rig::new(true, link("Orders", "https://acme.test/orders"));
    late.page
        .fails
        .borrow_mut()
        .push(("click".into(), "late".into()));
    late.act(Verb::Click, None).expect_err("late");
    assert_eq!(only(&late).reason, Some(StepReason::Slow));
}

#[test]
fn a_button_that_is_off_says_so() {
    let rig = Rig::new(true, with(control("Edit"), &[("isDisabled", json!(true))]));

    rig.act(Verb::Click, None).expect_err("off");

    assert_eq!(only(&rig).reason, Some(StepReason::Disabled));
}

#[test]
fn a_question_is_no_step_until_it_is_answered() {
    let yes = Rig::new(true, control("Send invoice"));
    yes.act(Verb::Click, None).expect("asks");
    assert!(yes.events.steps.borrow().is_empty());
    answered(&yes, true);
    let step = only(&yes);
    assert_eq!((step.outcome, step.is_save), (StepOutcome::Done, true));
    assert!(!step.is_as_asked);
    assert_eq!(yes.lend().expect("lent").act.now, None);

    let no = Rig::new(true, control("Send invoice"));
    no.act(Verb::Click, None).expect("asks");
    answered(&no, false);
    let step = only(&no);
    assert_eq!(step.outcome, StepOutcome::Refused);
    assert_eq!(step.step.label.as_deref(), Some("Send invoice"));
    assert!(!no.page.pressed());
}

#[test]
fn the_step_under_way_is_on_the_lend_while_the_page_works() {
    let rig = Rig::new(true, link("Orders", "https://acme.test/orders"));
    let seen = RefCell::new(None);
    let look = |registry: &BrowserRegistry| {
        *seen.borrow_mut() = registry.lend_of("t1").and_then(|lend| lend.act.now);
    };
    let rival = Rival {
        fake: &rig.page,
        registry: &rig.registry,
        op: "outline",
        meanwhile: &look,
    };

    rig.run_on(&rival, |env| {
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
    })
    .expect("acts");

    let now = seen.borrow().clone().expect("a step under way");
    assert_eq!(now.label.as_deref(), Some("Orders"));
    assert_eq!(now.step_id, only(&rig).step.step_id);
}

#[test]
fn a_tab_taken_back_in_the_middle_ends_the_step() {
    let rig = Rig::new(true, link("Orders", "https://acme.test/orders"));
    let take = |registry: &BrowserRegistry| {
        registry.end_lend("t1", crate::browser::lend::EndReason::Taken);
    };
    let rival = Rival {
        fake: &rig.page,
        registry: &rig.registry,
        op: "outline",
        meanwhile: &take,
    };

    let gone = rig.run_on(&rival, |env| {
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

    assert!(gone.is_err());
    assert_eq!(only(&rig).outcome, StepOutcome::Ended);
}
