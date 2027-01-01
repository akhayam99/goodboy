use std::cell::RefCell;

use serde_json::{json, Value};

use super::upload_site_tests::{serve, UploadSite};
use super::upload_tests::{lend_wide, two_pictures, NAMES};
use super::*;
use crate::browser::act::stillness::print_of;

struct Bench<'a> {
    probe: &'a Probe,
    sites: Arc<UploadSite>,
    folder: PathBuf,
    wrong: RefCell<Vec<String>>,
}

type Answered = Result<Value, BridgeError>;

impl Bench<'_> {
    fn lent(&self, case: &str) -> Scout<'_> {
        let address = format!("{}/gate?case={case}", self.sites.site);
        let scout = lend_wide(self.probe, &self.sites.site, &address);
        std::thread::sleep(Duration::from_millis(400));
        scout
    }

    fn hits(&self, scout: &Scout<'_>) -> Value {
        std::thread::sleep(Duration::from_millis(200));
        self.probe.eval(&scout.tab, "hit")
    }

    fn check(&self, what: &str, is_right: bool, got: &dyn std::fmt::Debug) {
        let word = match is_right {
            true => "ok",
            false => "WRONG",
        };
        println!("{word} {what}: {got:?}");
        if !is_right {
            self.wrong.borrow_mut().push(what.to_string());
        }
    }

    fn names(&self, scout: &Scout<'_>) -> Vec<Value> {
        let seen = live::list(
            &self.probe.app,
            ListCall {
                tab_id: &scout.tab,
                session_id: scout.session,
                role: "scout",
                run_id: None,
                reference: None,
            },
        );
        let rows = seen
            .ok()
            .and_then(|seen| seen["controls"].as_array().cloned());
        rows.unwrap_or_default()
    }
}

fn state_of(answer: &Answered) -> &str {
    answer
        .as_ref()
        .ok()
        .and_then(|value| value["state"].as_str())
        .unwrap_or("refused")
}

fn what_the_gate_reads_goes_through_a_frame(bench: &Bench<'_>) {
    let delete = "\u{524a}\u{9664}";
    for (case, name, want) in [
        ("dialog-frame", "Yes", "asked"),
        ("dialog-words", "Do it", "asked"),
        ("dialog-other", "Do it", "asked"),
        ("dialog-two", "Yes", "asked"),
        ("dialog-label", "Yes", "asked"),
        ("dialog-share", "OK", "asked"),
        ("dialog-shadow", "Yes", "asked"),
        ("dialog-leave", "Yes", "done"),
        ("dialog-sure", "Yes", "asked"),
        ("dialog-icon", "", "asked"),
        ("step-plain", "Continue", "done"),
        ("step-aside", "Continue", "asked"),
        ("step-access", "Continue", "asked"),
        ("step-email", "Next", "asked"),
        ("step-frame", "Continue", "asked"),
        ("step-inner", "Continue", "asked"),
        ("dialog-charge", "Confirm", "asked"),
        ("dialog-done", "OK", "done"),
        ("step-side", "Continue", "done"),
        ("step-link", "Continue", "asked"),
        ("name-book", "Confirm booking", "asked"),
        ("name-amount", "Go, 240 EUR", "asked"),
        ("submit-frame", "Submit", "asked"),
        ("submit-plain", "Submit", "done"),
        ("submit-total", "Submit", "asked"),
        ("lang-box", delete, "asked"),
        ("lang-frame", delete, "asked"),
        ("lang-wrong", delete, "asked"),
        ("yes-box", "Yes", "asked"),
        ("yes-button", "Yes", "asked"),
        ("sign-in", "Next", "refused"),
        ("cover", "Open orders", "refused"),
    ] {
        let scout = bench.lent(case);
        let answer = scout.click(&scout.ref_of(name));
        let hits = bench.hits(&scout);
        let is_right = state_of(&answer) == want && (hits == json!([name])) == (want == "done");
        bench.check(case, is_right, &(&answer, &hits));
        bench.probe.end("upload");
    }
}

fn a_frame_of_another_host_is_another_site(bench: &Bench<'_>) {
    let port = bench.sites.site.rsplit(':').next().expect("a port");
    let site = format!("http://app.harborline.localhost:{port}");
    let scout = lend_wide(bench.probe, &site, &format!("{site}/gate?case=host"));
    std::thread::sleep(QUIET);
    let is_joined = bench.probe.eval(
        &scout.tab,
        "document.querySelector('iframe').contentDocument !== null",
    );
    let rows = bench.names(&scout);
    bench.check(
        "host",
        is_joined == true && rows.is_empty(),
        &(is_joined, rows),
    );
    bench.probe.end("upload");
}

fn the_button_that_opens_the_chooser_is_the_judged_one(bench: &Bench<'_>) {
    let scout = bench.lent("rename");
    let reference = scout.ref_of("Description");
    bench.probe.eval(
        &scout.tab,
        "setTimeout(()=>{document.querySelector('button').textContent='Delete all files'},350),1",
    );
    let answer = scout.attach(&reference, &bench.folder, &NAMES);
    let hits = bench.hits(&scout);
    let is_right = answer.is_err() && hits == json!([]);
    bench.check("rename", is_right, &(answer, hits));
    bench.probe.end("upload");
}

fn approved_files_stay_on_the_lent_site(bench: &Bench<'_>) {
    let scout = bench.lent("widget");
    let answer = scout.attach(&scout.ref_of("Add files"), &bench.folder, &NAMES);
    let hits = bench.hits(&scout);
    let is_named = answer
        .as_ref()
        .is_err_and(|error| error.message.contains(&bench.sites.store));
    let is_right = is_named && hits == json!(["Add files"]);
    bench.check("widget", is_right, &(answer, hits));
    bench.probe.end("upload");
}

fn a_failed_upload_is_not_attached(bench: &Bench<'_>) {
    for (case, want) in [("failed", "stuck"), ("retried", "attached")] {
        let scout = bench.lent(case);
        let answer = scout.attach(&scout.ref_of("Pictures"), &bench.folder, &NAMES);
        bench.check(case, state_of(&answer) == want, &answer);
        bench.probe.end("upload");
    }
}

fn a_page_that_moves_on_is_no_repeat(bench: &Bench<'_>) {
    let scout = bench.lent("older");
    let answers: Vec<Answered> = (0..4)
        .map(|_| {
            let text = bench.probe.eval(&scout.tab, "document.body.innerText");
            live::note_read(
                &bench.probe.app,
                live::ReadDone {
                    session_id: scout.session,
                    tab_id: &scout.tab,
                    role: "scout",
                    run_id: None,
                    look: Some(live::Look {
                        kind: "page",
                        print: print_of(&text.to_string()),
                    }),
                },
            );
            scout.click(&scout.ref_of("Load older orders"))
        })
        .collect();
    let is_right = answers
        .iter()
        .all(|answer| answer.as_ref().is_ok_and(|value| value["next"].is_null()));
    bench.check("older", is_right, &answers.last());
    bench.probe.end("upload");
}

fn a_page_that_uploads_unheard_gets_the_files_once(bench: &Bench<'_>) {
    let scout = bench.lent("worker");
    let answer = scout.attach(&scout.ref_of("Description"), &bench.folder, &NAMES[..1]);
    let hits = bench.hits(&scout);
    bench.check("worker", hits == json!(["drop"]), &(answer, hits));
    bench.probe.end("upload");
}

fn holds(folder: &Path, name: &str) -> bool {
    let entries = std::fs::read_dir(folder).into_iter().flatten().flatten();
    entries.into_iter().any(|entry| {
        entry.file_name() == *name || (entry.path().is_dir() && holds(&entry.path(), name))
    })
}

fn copies_nobody_took_are_gone_at_once(bench: &Bench<'_>) {
    let name = format!("{}.png", uuid_v4());
    std::fs::copy(bench.folder.join(NAMES[0]), bench.folder.join(&name)).expect("a copy");
    let scout = bench.lent("mute");
    let answer = scout.attach(&scout.ref_of("Add files"), &bench.folder, &[&name]);
    let is_left = holds(&std::env::temp_dir().join("goodboy-handed-files"), &name);
    bench.check("mute", answer.is_err() && !is_left, &(answer, is_left));
    bench.probe.end("upload");
}

pub(super) fn drive_gate(probe: &Probe) {
    let bench = Bench {
        probe,
        sites: serve(),
        folder: two_pictures(),
        wrong: RefCell::default(),
    };
    what_the_gate_reads_goes_through_a_frame(&bench);
    a_frame_of_another_host_is_another_site(&bench);
    the_button_that_opens_the_chooser_is_the_judged_one(&bench);
    approved_files_stay_on_the_lent_site(&bench);
    a_failed_upload_is_not_attached(&bench);
    a_page_that_moves_on_is_no_repeat(&bench);
    a_page_that_uploads_unheard_gets_the_files_once(&bench);
    copies_nobody_took_are_gone_at_once(&bench);
    let _ = std::fs::remove_dir_all(&bench.folder);
    assert_eq!(*bench.wrong.borrow(), Vec::<String>::new());
}
