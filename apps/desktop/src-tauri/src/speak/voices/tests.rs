use std::io::Cursor;
use std::path::{Path, PathBuf};
use std::sync::Arc;
use std::time::Duration;

use sha2::{Digest, Sha256};

use super::{plan_of, Installed, VoiceStore, NOT_DOWNLOADED, NOT_IN_BUILD, NO_VOICE, WORDING};
use crate::local_model::manager::{
    DiskProbe, ModelEvents, ModelManager, ModelParams, ModelSnapshot, ModelState, Pause, Plan,
};
use crate::meeting_recorder::download::{DownloadError, Fetched, ModelSource};
use crate::speak::core::Voices;
use crate::speak::manifest::{current, Voice, VoiceFile};
use crate::util::wire_shape::assert_wire_value;

struct Quiet;

impl ModelEvents for Quiet {
    fn publish(&self, _snapshot: &ModelSnapshot) {}
}

impl DiskProbe for Quiet {
    fn free_bytes(&self, _dir: &Path) -> Option<u64> {
        None
    }
}

impl Pause for Quiet {
    fn wait(&self, _delay: Duration) {}
}

fn body_of(url: &str) -> Vec<u8> {
    url.bytes().cycle().take(5_000).collect()
}

struct ByAddress;

impl ModelSource for ByAddress {
    fn fetch(&self, url: &str, from: u64) -> Result<Fetched, DownloadError> {
        let mut body = Cursor::new(body_of(url));
        body.set_position(from);
        Ok(Fetched {
            offset: from,
            body: Box::new(body),
        })
    }
}

fn file(name: &str) -> VoiceFile {
    let url = format!("https://github.com/acme/ledger-core/releases/download/models-v1/{name}");
    let body = body_of(&url);
    VoiceFile {
        file_name: name.to_string(),
        sha256: format!("{:x}", Sha256::digest(&body)),
        size_bytes: body.len() as u64,
        url,
    }
}

fn published() -> Voice {
    Voice {
        language: "it".to_string(),
        voice: "giovanni".to_string(),
        model: file("model.safetensors"),
        speaker: file("giovanni.safetensors"),
        tokenizer: file("tokenizer.json"),
        license_file_name: "LICENSE.txt".to_string(),
        license_url: "https://github.com/acme/ledger-core/releases/download/models-v1/l.txt"
            .to_string(),
        is_published: true,
    }
}

struct Scratch(PathBuf);

impl Drop for Scratch {
    fn drop(&mut self) {
        let _ = std::fs::remove_dir_all(&self.0);
    }
}

fn store() -> (VoiceStore, Scratch) {
    let dir = std::env::temp_dir().join(format!("goodboy-voices-{:016x}", rand::random::<u64>()));
    let voice = published();
    let model = ModelManager::new(ModelParams {
        dir: dir.clone(),
        plan: plan_of(&voice, true),
        wording: WORDING,
        source: Arc::new(ByAddress),
        events: Arc::new(Quiet),
        disk: Arc::new(Quiet),
        pause: Arc::new(Quiet),
    });
    let installed = Installed {
        language: voice.language,
        voice: voice.voice,
        model,
    };
    (VoiceStore::new(vec![installed]), Scratch(dir))
}

fn downloaded(store: &VoiceStore) {
    let model = &store.find("it").expect("the voice").model;
    model.begin();
    for _ in 0..4_000 {
        if model.is_ready() {
            return;
        }
        std::thread::sleep(Duration::from_millis(5));
    }
    panic!("the voice did not download: {:?}", model.snapshot());
}

#[test]
fn french_is_unpublished_and_asks_no_network() {
    let manifest = current().expect("the manifest parses");
    let french = manifest
        .voices
        .iter()
        .find(|voice| voice.language == "fr")
        .expect("french is listed");
    assert_eq!(
        plan_of(french, true),
        Plan::Unpublished {
            model: "estelle".to_string()
        }
    );
}

#[test]
fn a_build_without_the_helper_does_not_offer_the_voice() {
    assert_eq!(
        plan_of(&published(), false),
        Plan::NotOffered {
            model: "giovanni".to_string(),
            message: NOT_IN_BUILD.to_string()
        }
    );
}

#[test]
fn a_published_voice_is_three_files_and_a_wrong_one_is_not_offered() {
    let plan = plan_of(&published(), true);
    assert!(matches!(&plan, Plan::Files { specs, .. } if specs.len() == 3));
    let mut wrong = published();
    wrong.speaker.sha256 = "abc".to_string();
    assert!(matches!(plan_of(&wrong, true), Plan::NotOffered { .. }));
}

#[test]
fn a_language_with_no_voice_is_a_fault_with_a_name() {
    let (store, _scratch) = store();
    let fault = store.paths("en").expect_err("no english voice");
    assert_eq!(fault.reason, NO_VOICE);
}

#[test]
fn a_voice_that_was_not_downloaded_has_no_paths() {
    let (store, _scratch) = store();
    let fault = store.paths("it").expect_err("not downloaded");
    assert_eq!(fault.reason, NOT_DOWNLOADED);
    assert_eq!(fault.message, "The voice is not ready.");
}

#[test]
fn a_downloaded_voice_gives_its_model_its_tokenizer_and_its_speaker() {
    let (store, scratch) = store();
    downloaded(&store);
    let paths = store.paths("it").expect("paths");
    assert_eq!(paths.model, scratch.0.join("model.safetensors"));
    assert_eq!(paths.tokenizer, scratch.0.join("tokenizer.json"));
    assert_eq!(paths.voice, scratch.0.join("giovanni.safetensors"));
}

#[test]
fn a_damaged_voice_is_removed_and_fails_until_it_is_downloaded_again() {
    let (store, scratch) = store();
    downloaded(&store);
    store.report_damaged("it");
    let status = store.status("it").expect("status");
    assert_eq!(status.model.state, ModelState::Failed);
    assert_eq!(
        status.model.message.as_deref(),
        Some("The voice is damaged. Download it again.")
    );
    assert!(!scratch.0.join("model.safetensors").exists());
    downloaded(&store);
    assert!(store.paths("it").is_ok());
}

#[test]
fn the_voice_status_wire_shape_is_camel_case() {
    let (store, _scratch) = store();
    assert_eq!(store.statuses().len(), 1);
    assert_wire_value(
        &store.status("it").expect("status"),
        serde_json::json!({
            "language": "it",
            "voice": "giovanni",
            "model": {
                "revision": 0,
                "state": "idle",
                "model": "giovanni",
                "sizeBytes": 15_000,
                "doneBytes": 0,
                "failure": null,
                "message": null
            }
        }),
    );
    assert!(store.status("en").is_none());
}
