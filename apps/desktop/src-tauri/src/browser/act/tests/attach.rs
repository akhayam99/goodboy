use std::fs;
use std::path::PathBuf;

use serde_json::{json, Value};

use super::*;
use crate::browser::act::acts::{answer, Answer, Answering};
use crate::browser::act::cover::Cover;
use crate::browser::act::facts::Verb;
use crate::browser::act::files::{PickParams, Roots};
use crate::browser::act::gate::Refusal;
use crate::browser::act::press_words::SaveKind;
use crate::browser::act::step::{reason_of, StepOutcome, StepReason, StepWhat};
use crate::browser::act::wire::AskEnd;
use crate::browser::site_answers::LendStart;
use crate::query_bridge::protocol::{BridgeError, ACT_REFUSED, AWAY};

const PAGE: &str = "https://acme.test/orders";

fn file_field() -> Value {
    with(
        control("Statement"),
        &[("tag", json!("input")), ("type", json!("file"))],
    )
}

struct Bench {
    rig: Rig,
    folder: PathBuf,
    roots: Roots,
}

impl Bench {
    fn new(control: Value) -> Self {
        let folder = std::env::temp_dir().join(format!("goodboy-act-{}", rand::random::<u64>()));
        fs::create_dir_all(&folder).expect("folder");
        Self {
            rig: Rig::new(true, control),
            roots: Roots {
                folders: vec![folder.clone()],
                ..Roots::default()
            },
            folder,
        }
    }

    fn write(&self, name: &str, body: &str) -> PathBuf {
        let path = self.folder.join(name);
        fs::write(&path, body).expect("file");
        path
    }

    fn attach_on(&self, page: &dyn Page, paths: &[PathBuf]) -> Result<Answer, BridgeError> {
        self.rig.run_on(page, |env| {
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
                    files: Some(PickParams {
                        roots: &self.roots,
                        paths,
                    }),
                },
            )
        })
    }

    fn attach(&self, paths: &[PathBuf]) -> Result<Answer, BridgeError> {
        self.attach_on(&self.rig.page, paths)
    }

    fn asked(&self, paths: &[PathBuf]) -> String {
        match self.attach(paths).expect("asks") {
            Answer::Asked(id) => id,
            other => panic!("expected an ask, got {other:?}"),
        }
    }

    fn say(&self, ask_id: &str, is_allowed: bool) {
        self.rig
            .run(|env| {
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
            .expect("answers");
    }

    fn cover(&self, page: &str, files: &[PathBuf]) {
        self.cover_said_at(page, files, crate::util::now_ms() + 1_000);
    }

    fn cover_said_at(&self, page: &str, files: &[PathBuf], said_at: i64) {
        let lend = self.rig.lend().expect("lent");
        self.rig.registry.note_start(
            &lend,
            Some(LendStart::Level),
            Some(Cover {
                message: "m1".into(),
                kind: SaveKind::Save,
                pages: vec![page.into()],
                files: files
                    .iter()
                    .map(|file| file.to_string_lossy().into_owned())
                    .collect(),
                is_again: false,
                said_at,
            }),
        );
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
fn the_files_of_the_message_go_with_its_save_once_and_leave_the_save_unspent() {
    let bench = Bench::new(file_field());
    let path = bench.write("report.pdf", "report");
    bench.cover(PAGE, std::slice::from_ref(&path));

    assert!(!is_asked(
        &bench.attach(std::slice::from_ref(&path)).expect("attaches")
    ));
    assert!(bench.rig.events.steps.borrow()[0].is_as_asked);
    assert!(is_asked(&bench.attach(&[path]).expect("asks")));

    let saving = bench.rig.registry.spend_cover("s1", "m1");
    assert!(saving, "the save is still there to spend");
}

#[test]
fn a_cover_of_another_page_or_without_every_file_asks() {
    let elsewhere = Bench::new(file_field());
    let path = elsewhere.write("report.pdf", "report");
    elsewhere.cover("https://acme.test/orders/42", std::slice::from_ref(&path));
    assert!(is_asked(&elsewhere.attach(&[path]).expect("asks")));

    let partly = Bench::new(file_field());
    let named = partly.write("report.pdf", "report");
    let other = partly.write("shot.png", "shot");
    partly.cover(PAGE, std::slice::from_ref(&named));
    assert!(is_asked(&partly.attach(&[named, other]).expect("asks")));
}

#[test]
fn a_file_written_again_after_his_message_asks() {
    let bench = Bench::new(file_field());
    let path = bench.write("report.pdf", "report");
    bench.cover_said_at(
        PAGE,
        std::slice::from_ref(&path),
        crate::util::now_ms() - 60_000,
    );

    assert!(is_asked(&bench.attach(&[path]).expect("asks")));
}

#[test]
fn a_field_that_holds_a_file_asks_and_so_does_the_save_after_it() {
    let bench = Bench::new(with(file_field(), &[("losesText", json!(true))]));
    let path = bench.write("report.pdf", "report");
    bench.cover(PAGE, std::slice::from_ref(&path));

    let ask_id = bench.asked(std::slice::from_ref(&path));
    bench.say(&ask_id, true);

    assert_eq!(bench.sent(), 1);
    assert!(bench.rig.lend().expect("lent").has_unasked_change);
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
    for (error, says) in [
        ("too_many", "takes one file"),
        ("not_accepted", "this kind of file"),
        ("no_file_field", "takes no file"),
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
    bench.cover(PAGE, std::slice::from_ref(&path));
    let rival = Rival {
        fake: &bench.rig.page,
        registry: &bench.rig.registry,
        op: "stage",
        meanwhile: &|registry| {
            registry.update_lend("t1", |lend| lend.act.can_act = false);
        },
    };

    assert!(bench.attach_on(&rival, &[path]).is_err());

    assert_eq!(bench.sent(), 0);
    assert!(bench.rig.page.ops().contains(&"unstage".to_string()));
}

#[test]
fn a_covered_field_or_one_that_hides_behind_its_label_still_takes_a_file() {
    let bench = Bench::new(with(file_field(), &[("isCovered", json!(true))]));
    let path = bench.write("report.pdf", "report");

    assert!(is_asked(&bench.attach(&[path]).expect("asks")));
}
