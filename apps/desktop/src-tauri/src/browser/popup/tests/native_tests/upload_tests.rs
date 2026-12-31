use std::path::PathBuf;

use base64::engine::general_purpose::STANDARD;
use base64::Engine as _;
use serde_json::{json, Value};

use super::upload_site_tests::{serve, UploadSite};
use super::*;

const PICTURE: &str = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";
pub(super) const NAMES: [&str; 2] = ["one.png", "two.png"];
const EDITOR: &str = "Description";
const ADD: &str = "Paste, drop, or click to add files";

struct Bench<'a> {
    probe: &'a Probe,
    sites: Arc<UploadSite>,
    folder: PathBuf,
}

struct Try<'a> {
    query: &'a str,
    target: &'a str,
    names: &'a [&'a str],
}

struct Tried {
    answer: Result<Value, BridgeError>,
    text: String,
    taken: Value,
    trail: String,
    took: Duration,
}

pub(super) fn lend_wide<'a>(probe: &'a Probe, site: &str, address: &str) -> Scout<'a> {
    let tab = probe.open("upload", address);
    let request = SiteLend {
        tab_id: &tab,
        session_id: "upload",
        site,
        can_act: true,
        now_ms: now_ms(),
    };
    let wide = StartAs {
        start: Some(LendStart::Hand),
        is_covered: true,
    };
    probe
        .registry()
        .begin_site_lend(request, wide)
        .expect("lent");
    Scout {
        probe,
        tab,
        session: "upload",
    }
}

impl Bench<'_> {
    fn lent(&self, query: &str) -> Scout<'_> {
        let address = format!("{}/request-77?{query}", self.sites.site);
        lend_wide(self.probe, &self.sites.site, &address)
    }

    fn try_it(
        &self,
        Try {
            query,
            target,
            names,
        }: Try<'_>,
    ) -> Tried {
        lock_or_recover(&self.sites.heard).clear();
        let scout = self.lent(query);
        let reference = scout.ref_of(target);
        let begun = Instant::now();
        let answer = scout.attach(&reference, &self.folder, names);
        let took = begun.elapsed();
        let read = |script: &str| self.probe.eval(&scout.tab, script);
        let tried = Tried {
            answer,
            text: read("about.value").as_str().unwrap_or_default().to_string(),
            taken: read("taken"),
            trail: read("trail.join(' ')").to_string(),
            took,
        };
        self.probe.end("upload");
        println!(
            "{query} {target}: {:?} in {:?}, {}",
            tried.answer, tried.took, tried.trail
        );
        tried
    }

    fn heard(&self, line: &str) -> usize {
        lock_or_recover(&self.sites.heard)
            .iter()
            .filter(|heard| heard.line.starts_with(line))
            .count()
    }
}

fn ways_of(tried: &Tried) -> Vec<String> {
    let rows = tried.taken.as_array().cloned().unwrap_or_default();
    let mut ways: Vec<String> = rows
        .iter()
        .map(|row| {
            let word = |at: usize| row[at].as_str().unwrap_or_default().to_string();
            format!("{} {}", word(0), word(1))
        })
        .collect();
    ways.sort();
    ways
}

fn an_upload_ends_whatever_the_page_offers(bench: &Bench<'_>) {
    for (query, target, way) in [
        ("by=fetch", ADD, "field"),
        ("by=xhr", ADD, "field"),
        ("by=fetch", EDITOR, "field"),
        ("hidden", EDITOR, "field"),
        ("hidden", ADD, "field"),
        ("mute", EDITOR, "drop"),
        ("bare", EDITOR, "drop"),
    ] {
        let tried = bench.try_it(Try {
            query,
            target,
            names: &NAMES,
        });

        let answer = tried.answer.as_ref().expect("answers");
        assert_eq!(answer["state"], "attached", "{query}: {answer}");
        assert_eq!(
            ways_of(&tried),
            NAMES.map(|name| format!("{way} {name}")),
            "{query}"
        );
        assert!(!tried.text.contains("Uploading"), "{query}: {}", tried.text);
        assert_eq!(tried.text.matches("](/assets/42)").count(), 2, "{query}");
        assert_eq!(bench.heard("POST /bucket"), 2, "{query}");
    }
    println!("ok every file reached the page once, by its own field first");
}

fn an_upload_that_fails_says_why(bench: &Bench<'_>) {
    for (query, why) in [
        ("end=refused", "POST /policy answered 422"),
        ("end=broken", "/bucket answered 503"),
        ("end=says", "one.png is too large for this page"),
    ] {
        let tried = bench.try_it(Try {
            query,
            target: ADD,
            names: &NAMES[..1],
        });

        let answer = tried.answer.as_ref().expect("answers");
        assert_eq!(answer["state"], "stuck", "{query}: {answer}");
        let said = answer["why"].as_str().expect("a reason");
        assert!(said.contains(why), "{query}: {said}");
        assert_eq!(ways_of(&tried), ["field one.png"], "{query}: once");
        assert!(tried.took < Duration::from_secs(12), "{:?}", tried.took);
    }
    println!("ok a failed upload is named with its request or the words of the page");
}

fn a_button_that_opens_no_chooser_says_so(bench: &Bench<'_>) {
    for (query, why) in [
        ("mute", "opened no file field"),
        ("single", "takes one file"),
    ] {
        let tried = bench.try_it(Try {
            query,
            target: ADD,
            names: &NAMES,
        });

        let error = tried.answer.expect_err("nothing to hand it to");
        assert!(error.message.contains(why), "{error:?}");
        assert_eq!(tried.taken, json!([]), "{query}");
    }
    println!("ok a button without a chooser and a chooser for one file take nothing");
}

fn a_press_opens_no_panel_and_names_the_way(bench: &Bench<'_>) {
    let scout = bench.lent("press");
    let error = scout.click(&scout.ref_of(ADD)).expect_err("no panel");

    assert!(error.message.contains("Run attach"), "{error:?}");
    assert_eq!(bench.probe.eval(&scout.tab, "taken"), json!([]));
    bench.probe.end("upload");
    println!("ok a press of the Scout opens no file panel and is told to attach");
}

fn taking_the_tab_back_ends_the_wait(bench: &Bench<'_>) {
    lock_or_recover(&bench.sites.heard).clear();
    let scout = bench.lent("end=silent");
    let reference = scout.ref_of(ADD);
    let (answer, waited) = std::thread::scope(|scope| {
        let sending = scope.spawn(|| scout.attach(&reference, &bench.folder, &NAMES[..1]));
        wait_for("the upload under way", || {
            (bench.heard("POST /bucket") == 1).then_some(())
        });
        std::thread::sleep(QUIET);
        let lend = bench.probe.registry().lend_of(&scout.tab).expect("lent");
        assert_eq!(lend.act.now.expect("a live step").files, ["one.png"]);
        let taken_at = Instant::now();
        bench
            .probe
            .registry()
            .end_lend(&scout.tab, EndReason::Taken);
        (sending.join().expect("ended"), taken_at.elapsed())
    });

    assert!(answer.is_err(), "{answer:?}");
    assert!(waited < Duration::from_secs(2), "{waited:?}");
    bench.probe.end("upload");
    println!("ok taking the tab back in the middle of an upload wins at once");
}

fn a_drop_with_no_effect_is_a_paste_only_when_asked_again(bench: &Bench<'_>) {
    for query in ["bare&entry", "bare&deaf"] {
        let scout = bench.lent(query);
        let reference = scout.ref_of(EDITOR);
        let hand = || scout.attach(&reference, &bench.folder, &NAMES[..1]);

        let error = hand().expect_err("nothing came of the drop");
        assert!(error.message.contains("attach it once more"), "{error:?}");
        assert_eq!(bench.probe.eval(&scout.tab, "taken"), json!([]), "{query}");

        assert_eq!(hand().expect("answers")["state"], "attached", "{query}");
        let taken = bench.probe.eval(&scout.tab, "taken");
        assert_eq!(taken.as_array().map(Vec::len), Some(1), "{query}: {taken}");
        assert_eq!(taken[0][0], "paste", "{query}");
        bench.probe.end("upload");
    }
    println!("ok a drop that did nothing is tried as a paste by a second attach alone");
}

pub(super) fn two_pictures() -> PathBuf {
    let folder = std::env::temp_dir().join(format!("goodboy-upload-{}", uuid_v4()));
    std::fs::create_dir_all(&folder).expect("folder");
    for name in NAMES {
        let picture = STANDARD.decode(PICTURE).expect("a picture");
        std::fs::write(folder.join(name), picture).expect("file");
    }
    folder
}

pub(super) fn drive_uploads(probe: &Probe) {
    let bench = Bench {
        probe,
        sites: serve(),
        folder: two_pictures(),
    };
    a_drop_with_no_effect_is_a_paste_only_when_asked_again(&bench);
    an_upload_ends_whatever_the_page_offers(&bench);
    an_upload_that_fails_says_why(&bench);
    a_button_that_opens_no_chooser_says_so(&bench);
    a_press_opens_no_panel_and_names_the_way(&bench);
    taking_the_tab_back_ends_the_wait(&bench);
    let _ = std::fs::remove_dir_all(&bench.folder);
}
