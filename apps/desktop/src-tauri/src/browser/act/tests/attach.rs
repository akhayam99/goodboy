use std::fs;
use std::path::PathBuf;
use std::sync::{Arc, Mutex};

use serde_json::{json, Value};

use super::*;
use crate::browser::act::acts::{answer, Answer, Answering};
use crate::browser::act::desk::DeskRefusal;
use crate::browser::act::facts::Verb;
use crate::browser::act::files::Roots;
use crate::browser::act::folder::Folder;
use crate::browser::act::gate::Refusal;
use crate::browser::act::grant::{Grant, Picking};
use crate::browser::act::step::{reason_of, StepOutcome, StepReason, StepWhat};
use crate::browser::act::wait::{poll_once, settled_value, Poll};
use crate::browser::act::wire::AskEnd;
use crate::browser::lend::EndReason;
use crate::query_bridge::protocol::{BridgeError, ACT_REFUSED, AWAY};

fn file_field() -> Value {
    with(
        control("Statement"),
        &[("tag", json!("input")), ("type", json!("file"))],
    )
}

struct Bench {
    rig: Rig,
    folder: PathBuf,
    roots: Arc<Mutex<Roots>>,
}

impl Bench {
    fn new(control: Value) -> Self {
        let folder = std::env::temp_dir().join(format!("goodboy-act-{}", rand::random::<u64>()));
        fs::create_dir_all(&folder).expect("folder");
        Self {
            rig: Rig::new(true, control),
            roots: Arc::new(Mutex::new(Roots {
                folders: vec![Folder::held(&folder).expect("a folder")],
                ..Roots::default()
            })),
            folder,
        }
    }

    fn write(&self, name: &str, body: &str) -> PathBuf {
        let path = self.folder.join(name);
        fs::write(&path, body).expect("file");
        path
    }

    fn attach(&self, paths: &[PathBuf]) -> Result<Answer, BridgeError> {
        let held = Arc::clone(&self.roots);
        let grant = Grant::new(move || Some(held.lock().expect("roots").clone()));
        self.rig.run(|env| {
            act(
                env,
                &actor(),
                Request {
                    tab_id: "t1",
                    verb: Verb::Attach,
                    reference: "e1",
                    text: None,
                    option: None,
                    to: None,
                    files: Some(Picking {
                        grant: &grant,
                        paths,
                    }),
                },
            )
        })
    }

    fn asked(&self, paths: &[PathBuf]) -> String {
        match self.attach(paths).expect("asks") {
            Answer::Asked(id) => id,
            other => panic!("expected an ask, got {other:?}"),
        }
    }

    fn answer_on(
        &self,
        page: &dyn Page,
        ask_id: &str,
        is_allowed: bool,
    ) -> Result<(), DeskRefusal> {
        self.rig.run_on(page, |env| {
            answer(
                env,
                Answering {
                    tab_id: "t1",
                    session_id: "s1",
                    ask_id,
                    is_allowed,
                },
            )
        })
    }

    fn say(&self, ask_id: &str, is_allowed: bool) {
        self.answer_on(&self.rig.page, ask_id, is_allowed)
            .expect("answers");
    }

    fn waited(&self, ask_id: &str) -> Value {
        let polled = poll_once(Poll {
            registry: &self.rig.registry,
            tab_id: "t1",
            session_id: "s1",
            ask_id,
            turn: None,
        });
        settled_value(Some(polled), ask_id).expect("an answer")
    }

    fn sent(&self) -> usize {
        let ops = self.rig.page.ops();
        ops.iter().filter(|op| *op == "attach").count()
    }
}

impl Drop for Bench {
    fn drop(&mut self) {
        let _ = fs::remove_dir_all(&self.folder);
    }
}

fn is_asked(answer: &Answer) -> bool {
    matches!(answer, Answer::Asked(_))
}

#[test]
fn asks_once_for_all_files_and_names_each_one() {
    let bench = Bench::new(file_field());
    let paths = [
        bench.write("report.pdf", "report"),
        bench.write("shot.png", "shot"),
    ];

    bench.asked(&paths);

    let ask = bench.rig.lend().expect("lent").act.ask.expect("an ask");
    let name = bench
        .folder
        .file_name()
        .expect("a name")
        .to_string_lossy()
        .into_owned();
    assert_eq!(ask.kind, Verb::Attach);
    assert_eq!(ask.label, "Statement");
    assert_eq!(
        ask.text.as_deref(),
        Some(format!("report.pdf, 6 bytes, in {name}\nshot.png, 4 bytes, in {name}").as_str())
    );
    assert_eq!(bench.sent(), 0);
    assert!(!bench.rig.page.ops().contains(&"stage".to_string()));
}

#[test]
fn a_yes_sends_the_files_in_pieces_and_the_step_holds_only_names() {
    let bench = Bench::new(file_field());
    let path = bench.write("report.pdf", &"a".repeat(2_500_000));

    let ask_id = bench.asked(&[path]);
    bench.say(&ask_id, true);

    let ops = bench.rig.page.ops();
    assert_eq!(ops.iter().filter(|op| *op == "stage").count(), 3);
    assert_eq!(bench.sent(), 1);
    let steps = bench.rig.events.steps.borrow();
    assert_eq!(steps[0].step.what, StepWhat::Attach);
    assert_eq!(steps[0].step.label.as_deref(), Some("Statement"));
    assert_eq!(steps[0].step.files, vec!["report.pdf"]);
    assert_eq!(steps[0].outcome, StepOutcome::Done);
    assert!(!steps[0].is_save);
    let folder = bench.folder.to_string_lossy();
    let wire = serde_json::to_string(&*steps).expect("encodes");
    assert!(!wire.contains(folder.as_ref()));
}

#[test]
fn files_the_page_turned_down_are_a_failed_step_and_the_agent_hears_why() {
    let bench = Bench::new(file_field());
    *bench.rig.page.landed.borrow_mut() =
        Some(json!({ "isTouched": true, "message": "That file is too large" }));
    let ask_id = bench.asked(&[bench.write("report.pdf", "report")]);

    bench.say(&ask_id, true);

    let answer = bench.waited(&ask_id);
    assert_eq!(answer["state"], "stuck");
    assert_eq!(answer["why"], "the page says: That file is too large");
    let steps = bench.rig.events.steps.borrow();
    assert_eq!(steps[0].outcome, StepOutcome::Failed);
    assert_eq!(steps[0].reason, Some(StepReason::FileTurnedDown));
    assert_eq!(bench.sent(), 1);
    let lend = bench.rig.lend().expect("lent");
    assert_eq!((lend.act.last_act, lend.act.now), (None, None));
}

#[test]
fn a_hidden_field_the_page_ignores_is_told_as_it_is_and_never_filled_twice() {
    let bench = Bench::new(file_field());
    *bench.rig.page.landed.borrow_mut() = Some(json!({ "isHeld": true }));
    let ask_id = bench.asked(&[bench.write("report.pdf", "report")]);

    bench.say(&ask_id, true);

    let answer = bench.waited(&ask_id);
    assert_eq!(answer["state"], "stuck");
    assert!(answer["why"].to_string().contains("did not react"));
    let ops = bench.rig.page.ops();
    assert_eq!(ops.iter().filter(|op| *op == "attach").count(), 1);
    assert!(bench.rig.page.offered.borrow().is_empty());
    let steps = bench.rig.events.steps.borrow();
    assert_eq!(steps[0].outcome, StepOutcome::Failed);
    assert_eq!(steps[0].reason, Some(StepReason::UploadUnfinished));
}

#[test]
fn a_field_in_sight_that_holds_the_files_is_attached() {
    let bench = Bench::new(file_field());
    *bench.rig.page.landed.borrow_mut() = Some(json!({ "isHeld": true, "isOnView": true }));
    let ask_id = bench.asked(&[bench.write("report.pdf", "report")]);

    bench.say(&ask_id, true);

    assert_eq!(bench.waited(&ask_id)["state"], "attached");
}

#[test]
fn an_upload_with_no_end_is_waited_for_and_never_called_attached() {
    let bench = Bench::new(file_field());
    *bench.rig.page.landed.borrow_mut() = Some(json!({ "pending": 1, "isTouched": true }));
    let ask_id = bench.asked(&[bench.write("report.pdf", "report")]);

    bench.say(&ask_id, true);

    assert_eq!(bench.waited(&ask_id)["state"], "uploading");
    let steps = bench.rig.events.steps.borrow();
    assert_eq!(steps[0].reason, Some(StepReason::StillUploading));
    assert!(*bench.rig.page.rested_ms.borrow() >= 50_000);
}

#[test]
fn a_lend_taken_back_while_the_page_uploads_ends_the_step() {
    let bench = Bench::new(file_field());
    *bench.rig.page.landed.borrow_mut() = Some(json!({ "pending": 1, "isTouched": true }));
    let ask_id = bench.asked(&[bench.write("report.pdf", "report")]);
    let rival = Rival {
        fake: &bench.rig.page,
        registry: &bench.rig.registry,
        op: "landed",
        meanwhile: &|registry| registry.end_lend("t1", EndReason::Taken),
    };

    let _ = bench.answer_on(&rival, &ask_id, true);

    let looks = bench.rig.page.ops();
    assert_eq!(looks.iter().filter(|op| *op == "landed").count(), 1);
    let steps = bench.rig.events.steps.borrow();
    assert_eq!(steps[0].outcome, StepOutcome::Ended);
}

fn chooser_button(name: &str) -> Value {
    with(control(name), &[("visible", json!(name))])
}

#[test]
fn a_button_that_opens_a_chooser_gets_the_approved_files_and_no_bytes_go_through_the_page() {
    let bench = Bench::new(chooser_button("Add files"));
    *bench.rig.page.way.borrow_mut() = "chooser";
    *bench.rig.page.chosen.borrow_mut() = Chosen::Given;
    *bench.rig.page.landed.borrow_mut() = Some(json!({ "isTouched": true, "shown": 1 }));
    let ask_id = bench.asked(&[bench.write("report.pdf", "report")]);
    assert!(bench.rig.page.offered.borrow().is_empty());

    bench.say(&ask_id, true);

    assert_eq!(bench.rig.page.offered.borrow().len(), 1);
    assert_eq!(*bench.rig.page.offered_to.borrow(), "https://acme.test");
    assert!(bench.rig.page.offered.borrow()[0].exists());
    assert!(!bench.rig.page.ops().contains(&"stage".to_string()));
    assert_eq!(bench.waited(&ask_id)["state"], "attached");
}

#[test]
fn a_button_of_the_closed_list_is_never_pressed_to_reach_a_file_field() {
    for name in ["Delete files", "Pay and upload", "Share files"] {
        let bench = Bench::new(chooser_button(name));
        *bench.rig.page.way.borrow_mut() = "chooser";
        let path = bench.write("report.pdf", "report");

        let error = bench.attach(&[path]).expect_err(name);

        assert_eq!(error.code.as_deref(), Some("act_refused"), "{name}");
        assert!(bench.rig.page.offered.borrow().is_empty(), "{name}");
        assert_eq!(bench.sent(), 0, "{name}");
    }
}

#[test]
fn a_no_sends_nothing() {
    let bench = Bench::new(file_field());
    let ask_id = bench.asked(&[bench.write("report.pdf", "report")]);

    bench.say(&ask_id, false);

    assert_eq!(bench.sent(), 0);
}

#[test]
fn a_file_that_changed_between_the_question_and_the_yes_is_not_sent_and_asks_again() {
    let bench = Bench::new(file_field());
    let path = bench.write("report.pdf", "report");
    let ask_id = bench.asked(std::slice::from_ref(&path));
    bench.write("report.pdf", "other!");

    bench.say(&ask_id, true);

    assert_eq!(bench.sent(), 0);
    let lend = bench.rig.lend().expect("lent");
    assert_eq!(lend.act.ask_end, Some(AskEnd::Failed));
    let steps = bench.rig.events.steps.borrow().clone();
    assert_eq!(steps[0].reason, Some(StepReason::FileRefused));
    assert!(is_asked(&bench.attach(&[path]).expect("asks again")));
}

#[test]
fn a_folder_closed_or_given_to_another_project_while_the_question_waits_sends_nothing() {
    let closed: fn(&mut Roots) = |roots| roots.folders.clear();
    let given: fn(&mut Roots) = |roots| {
        let inner = roots.folders[0].real.join("payments-api");
        roots.others.push(inner);
    };
    for change in [closed, given] {
        let bench = Bench::new(file_field());
        fs::create_dir_all(bench.folder.join("payments-api")).expect("folder");
        let path = bench.write("payments-api/report.pdf", "report");
        let ask_id = bench.asked(std::slice::from_ref(&path));
        change(&mut bench.roots.lock().expect("roots"));

        bench.say(&ask_id, true);

        assert_eq!(bench.sent(), 0);
        let steps = bench.rig.events.steps.borrow();
        assert_eq!(steps[0].reason, Some(StepReason::FileRefused));
    }
}

#[test]
fn a_page_with_no_file_field_says_so_in_the_step() {
    let bench = Bench::new(file_field());
    let path = bench.write("report.pdf", "report");
    bench
        .rig
        .page
        .fails
        .borrow_mut()
        .push(("fits".into(), "no_file_field".into()));

    assert!(bench.attach(&[path]).is_err());

    let steps = bench.rig.events.steps.borrow();
    assert_eq!(steps[0].reason, Some(StepReason::NoFileField));
    let refs = Refusal::NoFileField(vec!["e4".into()]);
    assert_eq!(reason_of(&refs), Some(StepReason::NotFileField));
}

#[test]
fn a_refused_file_asks_nothing_and_says_which_one_in_the_step() {
    let bench = Bench::new(file_field());
    let path = bench.write("id_rsa", "text");

    let error = bench.attach(&[path]).expect_err("refused");

    assert_eq!(error.code.as_deref(), Some(ACT_REFUSED));
    assert!(error.message.starts_with("id_rsa: "));
    assert!(!error
        .message
        .contains(bench.folder.to_string_lossy().as_ref()));
    let steps = bench.rig.events.steps.borrow();
    assert_eq!(steps[0].reason, Some(StepReason::FileRefused));
    assert_eq!(steps[0].step.files, vec!["id_rsa"]);
    assert!(!bench.rig.page.ops().contains(&"fits".to_string()));
}

#[test]
fn a_field_that_does_not_fit_is_said_before_anyone_is_asked() {
    for (error, says, reason) in [
        ("too_many", "takes one file", StepReason::OneFileOnly),
        ("not_accepted", "this kind of file", StepReason::FileRefused),
        ("no_file_field", "takes no file", StepReason::NoFileField),
    ] {
        let bench = Bench::new(file_field());
        let path = bench.write("report.pdf", "report");
        bench
            .rig
            .page
            .fails
            .borrow_mut()
            .push(("fits".into(), error.into()));

        let refused = bench.attach(&[path]).expect_err("refused");

        assert!(refused.message.contains(says), "{}", refused.message);
        assert_eq!(bench.rig.events.steps.borrow()[0].reason, Some(reason));
        assert!(bench.rig.lend().expect("lent").act.ask.is_none());
    }
}

#[test]
fn only_attach_reaches_a_file_input() {
    for verb in [Verb::Click, Verb::Enter, Verb::Type, Verb::Choose] {
        let bench = Bench::new(file_field());
        assert!(bench.rig.act(verb, Some("text")).is_err(), "{verb:?}");
        assert!(!bench.rig.page.pressed(), "{verb:?}");
    }
}

#[test]
fn a_sign_in_page_a_tab_away_and_a_form_to_another_site_take_no_file() {
    let mut signing = Bench::new(file_field());
    signing.rig.page.has_password = true;
    let path = signing.write("report.pdf", "report");
    assert!(signing.attach(&[path]).is_err());

    let away = Bench::new(file_field());
    *away.rig.page.live.borrow_mut() = "https://other.test/orders".into();
    let path = away.write("report.pdf", "report");
    assert_eq!(code_of(away.attach(&[path])).as_deref(), Some(AWAY));

    let leaving = Bench::new(with(
        file_field(),
        &[(
            "form",
            form("post", "https://other.test/x", true, json!([])),
        )],
    ));
    let path = leaving.write("report.pdf", "report");
    assert!(leaving.attach(&[path]).is_err());

    for bench in [signing, away, leaving] {
        assert_eq!(bench.sent(), 0);
        assert!(!bench.rig.page.ops().contains(&"fits".to_string()));
    }
}

#[test]
fn a_tab_that_left_or_a_lend_taken_back_while_pieces_travel_gets_no_file() {
    let bench = Bench::new(file_field());
    let path = bench.write("report.pdf", "report");
    let ask_id = bench.asked(&[path]);
    let rival = Rival {
        fake: &bench.rig.page,
        registry: &bench.rig.registry,
        op: "stage",
        meanwhile: &|registry| {
            registry.update_lend("t1", |lend| lend.act.can_act = false);
        },
    };

    let _ = bench.answer_on(&rival, &ask_id, true);

    assert_eq!(bench.sent(), 0);
    assert!(bench.rig.page.ops().contains(&"unstage".to_string()));
}

#[test]
fn a_covered_field_or_one_that_hides_behind_its_label_still_takes_a_file() {
    let bench = Bench::new(with(file_field(), &[("isCovered", json!(true))]));
    let path = bench.write("report.pdf", "report");

    assert!(is_asked(&bench.attach(&[path]).expect("asks")));
}

#[test]
fn copies_that_no_chooser_took_are_removed_at_once() {
    for (chosen, said) in [
        (Chosen::NotOpened, "opened no file field"),
        (Chosen::OneOnly, "one file"),
        (
            Chosen::OtherSite("https://northwind.test".into()),
            "another site, https://northwind.test",
        ),
    ] {
        let bench = Bench::new(chooser_button("Add files"));
        *bench.rig.page.way.borrow_mut() = "chooser";
        *bench.rig.page.chosen.borrow_mut() = chosen;
        let ask_id = bench.asked(&[bench.write("report.pdf", "report")]);

        bench.say(&ask_id, true);

        let offered = bench.rig.page.offered.borrow();
        assert_eq!(offered.len(), 1);
        assert!(!offered[0].exists(), "{said}");
        assert_eq!(bench.sent(), 1, "{said}");
    }
}

#[test]
fn a_button_inside_a_sign_in_frame_is_never_pressed_for_a_file() {
    let bench = Bench::new(with(
        chooser_button("Add files"),
        &[("frames", json!(["https://acme.test/login"]))],
    ));
    *bench.rig.page.way.borrow_mut() = "chooser";
    let path = bench.write("report.pdf", "report");

    let error = bench.attach(&[path]).expect_err("a sign in");

    assert!(error.message.contains("sign in page"), "{}", error.message);
    assert_eq!(bench.sent(), 0);
}
