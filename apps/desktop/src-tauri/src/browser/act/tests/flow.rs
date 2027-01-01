use serde_json::json;

use super::*;
use crate::browser::act::acts::{act, answer, log_line, Answer, Answering, Request};
use crate::browser::act::desk::Resolution;
use crate::browser::act::facts::Verb;
use crate::browser::act::wait::{poll_once, Poll, Polled};
use crate::browser::act::wire::AskCause;

#[test]
fn a_same_origin_link_is_clicked_at_once_with_the_facts_it_was_read_with() {
    let rig = Rig::new(true, link("Orders", "https://acme.test/orders"));

    let answer = rig.act(Verb::Click, None).expect("acts");

    assert!(matches!(answer, Answer::Done(_)));
    let calls = rig.page.calls.borrow();
    assert_eq!(calls[0].0, "facts");
    assert_eq!(calls[1].0, "outline");
    assert_eq!(calls[2].0, "click");
    assert_eq!(
        calls[2].1,
        rig.page
            .control
            .borrow()
            .as_ref()
            .expect("a control")
            .to_string()
    );
    drop(calls);
    let last = rig.lend().expect("lent").act.last_act.expect("noted");
    assert_eq!(
        (last.kind, last.label.as_str(), last.text),
        (Verb::Click, "Orders", None)
    );
}

#[test]
fn a_button_asks_and_presses_nothing_until_the_person_says_yes() {
    let rig = Rig::new(true, control("Send invoice"));

    let answer = rig.act(Verb::Click, None).expect("asks");

    assert_eq!(answer, Answer::Asked("ask-1".into()));
    assert!(!rig.page.pressed());
    let ask = rig
        .lend()
        .expect("lent")
        .act
        .ask
        .expect("an ask on the line");
    assert_eq!(
        (ask.label.as_str(), ask.kind),
        ("Send invoice", Verb::Click)
    );
}

#[test]
fn a_yes_presses_what_was_asked_and_the_waiter_hears_done_once() {
    let rig = Rig::new(true, control("Send invoice"));
    rig.act(Verb::Click, None).expect("asks");

    rig.run(|env| {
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
    .expect("answers");

    assert_eq!(rig.page.ops(), vec!["facts", "outline", "click"]);
    let polled = poll_once(Poll {
        registry: &rig.registry,
        tab_id: "t1",
        session_id: "s1",
        ask_id: "ask-1",
        turn: None,
    });
    assert!(matches!(polled, Polled::Settled(ref value) if value["state"] == "done"));
    assert_eq!(rig.lend().expect("lent").act.ask, None);
    assert_eq!(
        rig.lend().expect("lent").act.last_act.expect("noted").label,
        "Send invoice"
    );
}

#[test]
fn a_no_presses_nothing_and_the_waiter_hears_refused() {
    let rig = Rig::new(true, control("Send invoice"));
    rig.act(Verb::Click, None).expect("asks");

    rig.run(|env| {
        answer(
            env,
            Answering {
                tab_id: "t1",
                session_id: "s1",
                ask_id: "ask-1",
                is_allowed: false,
            },
        )
    })
    .expect("answers");

    assert!(!rig.page.pressed());
    let polled = poll_once(Poll {
        registry: &rig.registry,
        tab_id: "t1",
        session_id: "s1",
        ask_id: "ask-1",
        turn: None,
    });
    assert_eq!(polled, Polled::Settled(json!({ "state": "refused" })));
}

#[test]
fn a_yes_after_the_page_changed_presses_nothing_and_ends_the_ask() {
    let rig = Rig::new(true, control("Send invoice"));
    rig.act(Verb::Click, None).expect("asks");
    *rig.page.control.borrow_mut() = Some(control("Delete everything"));

    rig.run(|env| {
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
    .expect("answers");

    assert_eq!(rig.page.ops(), vec!["facts", "outline"]);
    assert_eq!(rig.lend().expect("lent").act.last_act, None);
    let polled = poll_once(Poll {
        registry: &rig.registry,
        tab_id: "t1",
        session_id: "s1",
        ask_id: "ask-1",
        turn: None,
    });
    assert_eq!(polled, Polled::Settled(json!({ "state": "ended" })));
}

#[test]
fn the_ask_says_how_many_fields_of_a_long_form_it_does_not_show() {
    let submit = with(
        control("Save all"),
        &[
            ("isSubmit", json!(true)),
            (
                "form",
                json!({
                    "method": "post",
                    "action": "https://acme.test/bulk",
                    "hasSubmit": true,
                    "fields": [{ "label": "Line 0", "value": "v0" }],
                    "more": 11,
                }),
            ),
        ],
    );
    let rig = Rig::new(true, submit);
    rig.act(Verb::Click, None).expect("asks");
    let ask = rig.lend().expect("lent").act.ask.expect("an ask");
    assert_eq!(ask.fields.len(), 1);
    assert_eq!(ask.more_fields, 11);
}

#[test]
fn the_ask_lists_the_visible_fields_of_the_form_and_a_changed_field_presses_nothing() {
    let submit = with(
        control("Send invoice"),
        &[
            ("isSubmit", json!(true)),
            (
                "form",
                form(
                    "post",
                    "https://acme.test/invoices",
                    true,
                    json!([{ "label": "Customer", "value": "Acme" }, { "label": "Amount", "value": "4200" }]),
                ),
            ),
        ],
    );
    let rig = Rig::new(true, submit.clone());
    rig.act(Verb::Click, None).expect("asks");
    let fields = rig.lend().expect("lent").act.ask.expect("an ask").fields;
    assert_eq!(fields.len(), 2);
    assert_eq!(
        (fields[1].label.as_str(), fields[1].value.as_str()),
        ("Amount", "4200")
    );

    let mut tampered = submit;
    tampered["form"]["fields"][1]["value"] = json!("999999");
    *rig.page.control.borrow_mut() = Some(tampered);
    rig.run(|env| {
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
    .expect("answers");

    assert_eq!(rig.lend().expect("lent").act.last_act, None);
}

#[test]
fn an_old_or_unknown_ask_is_refused_when_answered() {
    let rig = Rig::new(true, control("Send invoice"));
    rig.act(Verb::Click, None).expect("asks");

    let result = rig.run(|env| {
        answer(
            env,
            Answering {
                tab_id: "t1",
                session_id: "s1",
                ask_id: "ask-0",
                is_allowed: true,
            },
        )
    });

    assert!(result.is_err());
    assert!(rig.lend().expect("lent").act.ask.is_some());
}

#[test]
fn typing_in_a_textarea_outside_a_form_asks_and_shows_the_full_text() {
    let area = with(
        control("Comment"),
        &[
            ("tag", json!("textarea")),
            ("isEditable", json!(true)),
            ("isMultiline", json!(true)),
        ],
    );
    let rig = Rig::new(true, area);

    let answer = rig.act(Verb::Type, Some("Looks good to me")).expect("asks");

    assert_eq!(answer, Answer::Asked("ask-1".into()));
    let ask = rig.lend().expect("lent").act.ask.expect("an ask");
    assert_eq!(ask.text.as_deref(), Some("Looks good to me"));
    assert!(!rig.page.pressed());
}

#[test]
fn typing_in_a_form_with_a_submit_control_types_at_once_and_the_line_says_what() {
    let field = with(
        control("Customer"),
        &[
            ("tag", json!("input")),
            ("type", json!("text")),
            ("isEditable", json!(true)),
            ("form", form("post", "https://acme.test/x", true, json!([]))),
        ],
    );
    let rig = Rig::new(true, field);

    rig.act(Verb::Type, Some("Northwind 42")).expect("types");

    let last = rig.lend().expect("lent").act.last_act.expect("noted");
    assert_eq!(last.kind, Verb::Type);
    assert_eq!(last.label, "Customer");
    assert_eq!(last.text.as_deref(), Some("Northwind 42"));
}

#[test]
fn an_act_that_moved_the_tab_to_another_origin_is_noted_and_answers_away() {
    let rig = Rig::new(true, link("Orders", "https://acme.test/orders"));
    *rig.page.live_after_act.borrow_mut() = Some("https://northwind.test/".into());

    let code = code_of(rig.act(Verb::Click, None));

    assert_eq!(code.as_deref(), Some("away"));
    let last = rig.lend().expect("lent").act.last_act.expect("noted");
    assert_eq!(last.label, "Orders");
}

#[test]
fn scroll_acts_at_once_without_a_control_and_is_noted_on_the_line() {
    let rig = Rig::new(true, control("Save"));

    let answer = rig
        .run(|env| {
            act(
                env,
                &actor(),
                Request {
                    tab_id: "t1",
                    verb: Verb::Scroll,
                    reference: "",
                    text: None,
                    option: None,
                    to: Some("down"),
                    files: None,
                },
            )
        })
        .expect("scrolls");

    assert!(matches!(answer, Answer::Done(_)));
    assert_eq!(
        rig.lend().expect("lent").act.last_act.expect("noted").kind,
        Verb::Scroll
    );
}

#[test]
fn the_act_log_line_names_the_run_session_tab_origin_and_kind_and_nothing_else() {
    let line = log_line("run-7", "s1", "t1", ORIGIN, Verb::Type);

    assert_eq!(
        line,
        "[browser] lend_act run=run-7 session=s1 tab=t1 origin=https://acme.test kind=type"
    );
}

#[test]
fn keeps_a_forged_run_id_from_adding_log_lines() {
    let line = log_line(
        "run\n[browser] lend_act password=hunter2",
        "s1",
        "t1",
        ORIGIN,
        Verb::Click,
    );

    assert_eq!(line.lines().count(), 1);
    assert!(!line.contains("password="));
}

#[test]
fn an_unfinished_ask_resolution_is_not_a_done_act() {
    let rig = Rig::new(true, control("Send invoice"));
    rig.act(Verb::Click, None).expect("asks");

    rig.registry.update_lend("t1", |lend| {
        lend.desk().resolve("ask-1", Resolution::Ended);
    });

    assert_eq!(rig.lend().expect("lent").act.last_act, None);
}

fn field_in_a_form(tag: &str, kind: &str, is_multiline: bool) -> serde_json::Value {
    with(
        control("Comment"),
        &[
            ("tag", json!(tag)),
            ("type", json!(kind)),
            ("isEditable", json!(true)),
            ("isMultiline", json!(is_multiline)),
            ("form", form("post", "https://acme.test/x", true, json!([]))),
        ],
    )
}

fn say_yes(rig: &Rig) {
    rig.run(|env| {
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
    .expect("answers");
    rig.registry.update_lend("t1", |lend| lend.pending = None);
}

#[test]
fn a_long_text_asks_even_in_a_form_with_a_submit_control() {
    let rig = Rig::new(true, field_in_a_form("textarea", "", true));

    let short = rig.act(Verb::Type, Some(&"é".repeat(200))).expect("types");
    assert!(matches!(short, Answer::Done(_)));

    let long = rig.act(Verb::Type, Some(&"é".repeat(201))).expect("asks");
    assert_eq!(long, Answer::Asked("ask-1".into()));
    let ask = rig.lend().expect("lent").act.ask.expect("an ask");
    assert_eq!(ask.label, "Comment");
    assert_eq!(ask.text.map(|text| text.chars().count()), Some(201));
}

#[test]
fn many_short_texts_ask_once_they_pass_a_thousand_characters_in_one_lend() {
    let rig = Rig::new(true, field_in_a_form("input", "text", false));
    let text = "a".repeat(200);
    for _ in 0..5 {
        let answer = rig.act(Verb::Type, Some(&text)).expect("types");
        assert!(matches!(answer, Answer::Done(_)));
    }

    let sixth = rig.act(Verb::Type, Some("b")).expect("asks");
    assert_eq!(sixth, Answer::Asked("ask-1".into()));

    say_yes(&rig);
    let after = rig.act(Verb::Type, Some(&text)).expect("types");
    assert!(matches!(after, Answer::Done(_)));
}

#[test]
fn a_yes_to_another_question_does_not_restart_the_count() {
    let rig = Rig::new(true, field_in_a_form("input", "text", false));
    let text = "a".repeat(200);
    for _ in 0..4 {
        rig.act(Verb::Type, Some(&text)).expect("types");
    }
    *rig.page.control.borrow_mut() = Some(with(
        field_in_a_form("input", "text", false),
        &[("name", json!("")), ("form", json!(null))],
    ));
    assert_eq!(
        rig.act(Verb::Type, Some("c")).expect("asks"),
        Answer::Asked("ask-1".into())
    );
    say_yes(&rig);

    *rig.page.control.borrow_mut() = Some(field_in_a_form("input", "text", false));
    rig.act(Verb::Type, Some(&text)).expect("types");
    assert_eq!(
        rig.act(Verb::Type, Some("d")).expect("asks"),
        Answer::Asked("ask-1".into())
    );
}

#[test]
fn a_search_box_never_asks_for_length_and_a_long_field_that_says_search_does() {
    let rig = Rig::new(true, field_in_a_form("input", "search", false));
    for _ in 0..8 {
        let answer = rig.act(Verb::Type, Some(&"a".repeat(200))).expect("types");
        assert!(matches!(answer, Answer::Done(_)));
    }

    *rig.page.control.borrow_mut() = Some(with(
        field_in_a_form("textarea", "", true),
        &[("role", json!("searchbox"))],
    ));
    let long = rig.act(Verb::Type, Some(&"a".repeat(201))).expect("asks");
    assert_eq!(long, Answer::Asked("ask-1".into()));
}

fn holding(text: &str) -> serde_json::Value {
    with(
        field_in_a_form("textarea", "", true),
        &[
            ("value", json!(text)),
            ("holds", json!(text.chars().count())),
            ("whole", json!(text)),
        ],
    )
}

#[test]
fn a_text_too_long_to_read_whole_is_replaced_only_after_a_yes() {
    let long = "a".repeat(64_000);
    let rig = Rig::new(
        true,
        with(
            holding(&long),
            &[("holds", json!(600_000)), ("value", json!("a"))],
        ),
    );

    let asked = rig
        .act_at(Verb::Type, Some("Northwind 42"), Some("all"))
        .expect("asks");
    assert_eq!(asked, Answer::Asked("ask-1".into()));
    assert!(!rig.page.pressed());
}

#[test]
fn a_field_that_holds_text_is_left_alone_until_the_agent_says_add_or_replace() {
    let rig = Rig::new(true, holding("The old description"));

    let refused = rig
        .act(Verb::Type, Some("Northwind 42"))
        .expect_err("refused");
    assert!(refused.message.contains("--add"), "{}", refused.message);
    assert!(refused.message.contains("--replace"), "{}", refused.message);
    assert!(!rig.page.pressed());

    for to in ["end", "all"] {
        let answer = rig
            .act_at(Verb::Type, Some("Northwind 42"), Some(to))
            .expect("types");
        assert!(matches!(answer, Answer::Done(_)), "{to}");
    }
}

#[test]
fn a_blank_text_never_empties_a_field_by_itself_and_emptying_on_purpose_asks() {
    let rig = Rig::new(true, holding("The old description"));

    for (text, to) in [
        ("", None),
        ("\n", None),
        ("  \n", Some("end")),
        ("", Some("end")),
    ] {
        assert!(rig.act_at(Verb::Type, Some(text), to).is_err(), "{text:?}");
    }
    assert!(!rig.page.pressed());

    let asked = rig
        .act_at(Verb::Type, Some("\n"), Some("all"))
        .expect("asks");
    assert_eq!(asked, Answer::Asked("ask-1".into()));
    let ask = rig.lend().expect("lent").act.ask.expect("an ask");
    assert!(ask.is_replacing);
    assert!(!rig.page.pressed());
}

#[test]
fn an_empty_field_has_nothing_to_empty() {
    let rig = Rig::new(true, field_in_a_form("textarea", "", true));

    assert!(rig.act_at(Verb::Type, Some(""), Some("all")).is_err());
    assert_eq!(rig.lend().expect("lent").act.ask, None);
}

#[test]
fn typing_answers_with_what_the_field_holds_after() {
    let rig = Rig::new(true, field_in_a_form("textarea", "", true));

    let Answer::Done(done) = rig.act(Verb::Type, Some("Northwind 42")).expect("types") else {
        panic!("typed at once");
    };

    let field = done.field.expect("a field");
    assert_eq!(field.text, "Northwind 42");
    assert!(field.is_as_typed);
}

#[test]
fn a_field_that_holds_only_a_picture_is_never_written_over_in_silence() {
    let picture = with(
        field_in_a_form("div", "", true),
        &[("holdsMore", json!(true)), ("isEditable", json!(true))],
    );
    let rig = Rig::new(true, picture);

    assert!(rig.act(Verb::Type, Some("Seen on Acme")).is_err());
    assert!(!rig.page.pressed());
    let asked = rig
        .act_at(Verb::Type, Some("Seen on Acme"), Some("all"))
        .expect("asks");
    assert_eq!(asked, Answer::Asked("ask-1".into()));
    assert!(!rig.page.pressed());
}

#[test]
fn the_mask_of_a_hidden_value_is_never_written_over_the_real_one() {
    let rig = Rig::new(
        true,
        with(
            holding("Staging\npassword: hunter2hunter2"),
            &[("whole", json!("Staging\npassword: hunter2hunter2"))],
        ),
    );

    let refused = rig
        .act_at(Verb::Type, Some("Staging\npassword: ***"), Some("all"))
        .expect_err("refused");
    assert!(refused.message.contains("***"), "{}", refused.message);
    let asked = rig
        .act_at(Verb::Type, Some("Staging"), Some("all"))
        .expect("asks");
    assert_eq!(asked, Answer::Asked("ask-1".into()));
    assert!(!rig.page.pressed());
}

#[test]
fn a_text_nobody_can_see_empties_a_field_only_after_a_yes() {
    let rig = Rig::new(true, holding("The old description"));

    assert!(rig
        .act_at(Verb::Type, Some("\u{feff}"), Some("end"))
        .is_err());
    let asked = rig
        .act_at(Verb::Type, Some("\u{200b}"), Some("all"))
        .expect("asks");
    assert_eq!(asked, Answer::Asked("ask-1".into()));
    assert!(!rig.page.pressed());
}

#[test]
fn a_page_that_moves_on_while_it_is_written_is_done_and_not_slow() {
    let rig = Rig::new(true, field_in_a_form("textarea", "", true));
    let lost = LostAnswer(&rig.page, &rig.registry);

    let answer = rig
        .run_on(&lost, |env| {
            act(
                env,
                &actor(),
                Request {
                    tab_id: "t1",
                    verb: Verb::Type,
                    reference: "e1",
                    text: Some("Northwind 42"),
                    option: None,
                    to: None,
                    files: None,
                },
            )
        })
        .expect("done");

    let Answer::Done(done) = answer else {
        panic!("typed at once");
    };
    assert!(done.is_changed);
    assert!(done.is_unread);
    assert!(rig.lend().expect("lent").act.last_act.is_some());
}

struct LostAnswer<'a>(&'a Fake, &'a BrowserRegistry);

impl Page for LostAnswer<'_> {
    fn run(&self, script: &Script<'_>) -> Result<String, MessageError> {
        let answer = self.0.run(script);
        if script.op != "type" {
            return answer;
        }
        self.1.mark_navigated("t1");
        Err(MessageError::Failed("page-text-unavailable".into()))
    }

    fn live_url(&self) -> Option<Url> {
        self.0.live_url()
    }

    fn is_loading(&self) -> bool {
        self.0.is_loading()
    }

    fn rest(&self, step: Duration) {
        self.0.rest(step);
    }
}

#[test]
fn only_the_characters_a_field_did_not_hold_count_as_long() {
    let long = "a".repeat(2_000);
    let long_field = |adds: usize| {
        with(
            field_in_a_form("textarea", "", true),
            &[
                ("holds", json!(1_950)),
                ("whole", json!("a".repeat(1_950))),
                ("adds", json!(adds)),
            ],
        )
    };
    let is_asked = |adds: usize| {
        let rig = Rig::new(true, long_field(adds));
        let answer = rig.act_at(Verb::Type, Some(&long), Some("all"));
        matches!(answer.expect("types or asks"), Answer::Asked(_))
    };

    assert!(!is_asked(50));
    assert!(is_asked(2_000));
}

#[test]
fn an_act_on_its_way_stops_when_the_cover_ends_under_it() {
    let rig = Rig::new(true, control("Save changes"));
    rig.registry
        .update_lend("t1", |lend| lend.is_covered = true);
    let lowered = CoverEnds(&rig.page, &rig.registry);

    let answer = rig.run_on(&lowered, |env| {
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

    assert!(answer.is_err());
    assert!(!rig.page.pressed());
    assert_eq!(
        rig.act(Verb::Click, None).expect("asks"),
        Answer::Asked("ask-1".into())
    );
}

struct CoverEnds<'a>(&'a Fake, &'a BrowserRegistry);

impl Page for CoverEnds<'_> {
    fn run(&self, script: &Script<'_>) -> Result<String, MessageError> {
        let answer = self.0.run(script);
        if script.op == "outline" {
            self.1.end_cover_of(&["s1".to_string()]);
        }
        answer
    }

    fn live_url(&self) -> Option<Url> {
        self.0.live_url()
    }

    fn is_loading(&self) -> bool {
        self.0.is_loading()
    }

    fn rest(&self, step: Duration) {
        self.0.rest(step);
    }
}

#[test]
fn going_on_runs_on_a_plain_page_and_says_why_it_asks_near_money() {
    let reading = |money: &str| {
        with(
            control("Continue"),
            &[(
                "reading",
                json!({ "says": format!("Step 2 of 5 {money}"), "money": money }),
            )],
        )
    };
    let covered = |control: Value| {
        let rig = Rig::new(true, control);
        rig.registry
            .update_lend("t1", |lend| lend.is_covered = true);
        rig
    };

    let plain = covered(reading(""));
    assert!(matches!(plain.act(Verb::Click, None), Ok(Answer::Done(_))));

    let total = covered(reading("Total 240 EUR"));
    assert!(matches!(total.act(Verb::Click, None), Ok(Answer::Asked(_))));
    assert!(!total.page.pressed());
    let lend = total.lend().expect("a lend");
    assert_eq!(
        lend.act.ask.expect("an ask").because,
        Some(AskCause::Money("Total 240 EUR".into()))
    );
    assert!(lend.pending.expect("a pending").planned.is_page_read);
}
