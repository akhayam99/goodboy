use std::path::PathBuf;

use serde_json::Value;

use super::upload_site_tests::{serve, UploadSite};
use super::upload_tests::{lend_wide, two_pictures, NAMES};
use super::*;

const ADD: &str = "Add files";

struct Ways<'a> {
    probe: &'a Probe,
    sites: Arc<UploadSite>,
    folder: PathBuf,
}

struct Seen {
    answer: Result<Value, String>,
    took: Duration,
    taken: usize,
    stored: usize,
    text: Value,
}

impl Ways<'_> {
    fn try_kind(&self, kind: &str) -> Seen {
        lock_or_recover(&self.sites.heard).clear();
        let address = format!("{}/ways?kind={kind}", self.sites.site);
        let scout = lend_wide(self.probe, &self.sites.site, &address);
        let begun = Instant::now();
        let answer = scout
            .find_ref(ADD)
            .ok_or_else(|| "not listed".to_string())
            .and_then(|reference| {
                scout
                    .attach(&reference, &self.folder, &NAMES)
                    .map_err(|error| error.message)
            });
        let took = begun.elapsed();
        std::thread::sleep(QUIET);
        let taken = self.probe.eval(&scout.tab, "taken");
        let trail = self.probe.eval(&scout.tab, "trail");
        let text = self.probe.eval(
            &scout.tab,
            "document.querySelector('textarea')?.value ?? ''",
        );
        let stored = lock_or_recover(&self.sites.heard)
            .iter()
            .filter(|heard| heard.line.starts_with("PUT /bucket"))
            .count();
        self.probe.end("upload");
        println!("way {kind}: {answer:?} in {took:?}, taken {taken}, stored {stored}, {trail}");
        Seen {
            answer,
            took,
            taken: taken.as_array().map_or(0, Vec::len),
            stored,
            text,
        }
    }
}

fn every_file_reaches_the_page_and_the_answer_says_so(ways: &Ways<'_>) {
    for (kind, stored) in [
        ("pressed", 2),
        ("busy", 2),
        ("beside", 2),
        ("react", 2),
        ("worker", 2),
        ("relay", 2),
        ("chunks", 6),
        ("send", 0),
        ("menuitem", 2),
        ("div", 2),
        ("link", 2),
        ("late", 2),
        ("active", 2),
        ("folder", 2),
    ] {
        let seen = ways.try_kind(kind);
        let answer = seen.answer.expect(kind);
        assert_eq!(answer["state"], "attached", "{kind}: {answer}");
        assert_eq!(answer["next"], Value::Null, "{kind}: its names show");
        assert_eq!((seen.taken, seen.stored), (2, stored), "{kind}: once");
    }
}

fn a_page_that_ignores_the_files_is_never_called_attached(ways: &Ways<'_>) {
    for (kind, reason) in [
        ("deaf", "did not react"),
        ("trusted", "did not react"),
        ("refused", "too large"),
    ] {
        let seen = ways.try_kind(kind);
        let answer = seen.answer.expect(kind);
        assert_eq!(answer["state"], "stuck", "{kind}: {answer}");
        let why = answer["why"].as_str().unwrap_or_default();
        assert!(why.contains(reason), "{kind}: {why}");
        assert_eq!((seen.taken, seen.stored), (0, 0), "{kind}");
    }
}

const LOOSE_RUNS: usize = 20;

fn an_input_that_nobody_holds_keeps_its_files(ways: &Ways<'_>) {
    let kept = (0..LOOSE_RUNS)
        .map(|_| ways.try_kind("loose"))
        .filter(|seen| (seen.taken, seen.stored) == (2, 2))
        .filter(|seen| matches!(&seen.answer, Ok(answer) if answer["state"] == "attached"))
        .count();
    println!("an input outside the document on a busy page: {kept} of {LOOSE_RUNS}");
    assert_eq!(kept, LOOSE_RUNS);
}

const FACE: &str = r#"(() => {
  const frame = document.createElement('iframe');
  document.body.append(frame);
  const faces = [window, frame.contentWindow].map((world) =>
    [[world.HTMLElement.prototype, 'click'], [world.HTMLInputElement.prototype, 'showPicker']].map(([home, key]) => {
      const { value, ...flags } = Object.getOwnPropertyDescriptor(home, key);
      const text = world.Function.prototype.toString.call(value).includes('[native code]');
      return [value.name, value.length, text, flags, Reflect.ownKeys(value).map(String), Reflect.ownKeys(home).map(String).indexOf(key)];
    }),
  );
  frame.remove();
  let thrown = '';
  try { HTMLElement.prototype.click.call({}); } catch (error) { thrown = error.name; }
  return [JSON.stringify(faces[0]), JSON.stringify(faces[1]), thrown];
})()"#;

fn the_page_sees_the_click_it_always_had(ways: &Ways<'_>) {
    let address = format!("{}/ways?kind=pressed", ways.sites.site);
    let scout = lend_wide(ways.probe, &ways.sites.site, &address);
    let faces = ways.probe.eval(&scout.tab, FACE);
    ways.probe.end("upload");

    assert_eq!(faces[0], faces[1]);
    assert_eq!(faces[2], "TypeError");
}

fn an_editor_finds_its_upload_mark_and_keeps_its_own_words(ways: &Ways<'_>) {
    let seen = ways.try_kind("marked");
    let answer = seen.answer.expect("marked");
    assert_eq!(
        seen.text,
        NAMES
            .map(|name| format!("<img alt=\"{name}\" src=\"/assets/42\" />"))
            .join("\n"),
        "{answer}"
    );
    assert_eq!(answer["state"], "attached", "{answer}");
    assert_eq!((seen.taken, seen.stored), (2, 2), "once");
}

fn a_way_that_is_closed_is_refused_with_a_reason(ways: &Ways<'_>) {
    for (kind, why) in [
        ("form", "takes no file"),
        ("later", "opened no file field"),
        ("picker", "opened no file field"),
        ("accept", "does not take this kind"),
        ("one", "takes one file"),
        ("closed", "not listed"),
        ("frame", "not listed"),
    ] {
        let seen = ways.try_kind(kind);
        let said = seen.answer.expect_err(kind);
        assert!(said.contains(why), "{kind}: {said}");
        assert_eq!((seen.taken, seen.stored), (0, 0), "{kind}");
    }
}

const BAR_RUNS: Duration = Duration::from_secs(3);

fn said_of(seen: &Seen) -> String {
    match &seen.answer {
        Ok(answer) => format!("{} {}", answer["state"], answer["why"]),
        Err(message) => message.clone(),
    }
}

pub(super) fn drive_answers(probe: &Probe) {
    let ways = Ways {
        probe,
        sites: serve(),
        folder: two_pictures(),
    };
    let mut wrong = Vec::new();
    for (kind, said, least, kept) in [
        ("elsewhere", "did not react", Duration::ZERO, (0, 0)),
        ("unsent-en", "Could not upload", Duration::ZERO, (0, 0)),
        ("unsent-it", "Impossibile caricare", Duration::ZERO, (0, 0)),
        ("unsent-de", "nicht hochladen", Duration::ZERO, (0, 0)),
        ("unsent-fr", "chec de l'envoi", Duration::ZERO, (0, 0)),
        ("bar", "\"attached\"", BAR_RUNS, (2, 0)),
        ("clock", "\"attached\"", Duration::ZERO, (2, 2)),
        ("void", "takes no file", Duration::ZERO, (0, 0)),
    ] {
        let seen = ways.try_kind(kind);
        let answer = said_of(&seen);
        let is_right =
            answer.contains(said) && seen.took >= least && (seen.taken, seen.stored) == kept;
        if !is_right {
            wrong.push(format!("{kind}: {answer} in {:?}", seen.took));
        }
    }
    let _ = std::fs::remove_dir_all(&ways.folder);
    assert!(wrong.is_empty(), "{wrong:#?}");
}

pub(super) fn drive_ways(probe: &Probe) {
    let ways = Ways {
        probe,
        sites: serve(),
        folder: two_pictures(),
    };
    the_page_sees_the_click_it_always_had(&ways);
    an_input_that_nobody_holds_keeps_its_files(&ways);
    every_file_reaches_the_page_and_the_answer_says_so(&ways);
    a_page_that_ignores_the_files_is_never_called_attached(&ways);
    an_editor_finds_its_upload_mark_and_keeps_its_own_words(&ways);
    a_way_that_is_closed_is_refused_with_a_reason(&ways);
    let _ = std::fs::remove_dir_all(&ways.folder);
}
