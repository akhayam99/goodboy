use std::io::{Cursor, Read};
use std::path::{Path, PathBuf};
use std::sync::mpsc::{channel, Receiver, Sender};
use std::sync::{Arc, Mutex};
use std::time::Duration;

use sha2::{Digest, Sha256};

use super::DownloadQueue;
use crate::local_model::manager::{
    DiskProbe, FailureKind, ModelEvents, ModelManager, ModelParams, ModelSnapshot, ModelState,
    Pause, Plan, Wording,
};
use crate::meeting_recorder::download::{DownloadError, Fetched, ModelSource, ModelSpec};

const VOICE_BYTES: usize = 20_000;
const MARGIN: u64 = 256 * 1024 * 1024;
const PATIENCE: Duration = Duration::from_secs(20);
const WORDING: Wording = Wording {
    noun: "voice",
    damaged: "The voice is damaged. Download it again.",
    thread: "queue-test",
};

fn body_of(url: &str) -> Vec<u8> {
    url.bytes().cycle().take(VOICE_BYTES).collect()
}

struct Gated {
    inner: Cursor<Vec<u8>>,
    gate: Option<Arc<Mutex<Receiver<()>>>>,
}

impl Read for Gated {
    fn read(&mut self, out: &mut [u8]) -> std::io::Result<usize> {
        if let Some(gate) = self.gate.take() {
            let _ = gate.lock().expect("gate").recv_timeout(PATIENCE);
        }
        self.inner.read(out)
    }
}

struct Source {
    asked: Sender<String>,
    gate: Arc<Mutex<Receiver<()>>>,
    broken: Option<&'static str>,
}

impl ModelSource for Source {
    fn fetch(&self, url: &str, from: u64) -> Result<Fetched, DownloadError> {
        let _ = self.asked.send(url.to_string());
        let wanted = match self.broken.is_some_and(|name| url.ends_with(name)) {
            true => vec![0; VOICE_BYTES],
            false => body_of(url),
        };
        let mut inner = Cursor::new(wanted);
        inner.set_position(from);
        Ok(Fetched {
            offset: from,
            body: Box::new(Gated {
                inner,
                gate: Some(Arc::clone(&self.gate)),
            }),
        })
    }
}

struct Seen {
    language: &'static str,
    states: Sender<(&'static str, ModelState)>,
}

impl ModelEvents for Seen {
    fn publish(&self, snapshot: &ModelSnapshot) {
        let _ = self.states.send((self.language, snapshot.state));
    }
}

struct Disk {
    free: u64,
    asked: Arc<Mutex<usize>>,
}

impl DiskProbe for Disk {
    fn free_bytes(&self, _dir: &Path) -> Option<u64> {
        *self.asked.lock().expect("disk") += 1;
        Some(self.free)
    }
}

struct NoPause;

impl Pause for NoPause {
    fn wait(&self, _delay: Duration) {}
}

struct Scratch(PathBuf);

impl Drop for Scratch {
    fn drop(&mut self) {
        let _ = std::fs::remove_dir_all(&self.0);
    }
}

struct Rig {
    _scratch: Scratch,
    models: Vec<ModelManager>,
    queue: DownloadQueue,
    asked: Receiver<String>,
    states: Receiver<(&'static str, ModelState)>,
    open: Sender<()>,
    probes: Arc<Mutex<usize>>,
}

struct RigParams {
    free: u64,
    broken: Option<&'static str>,
}

const PLENTY: RigParams = RigParams {
    free: u64::MAX,
    broken: None,
};

fn rig(params: RigParams) -> Rig {
    let root = std::env::temp_dir().join(format!(
        "goodboy-model-queue-{:016x}",
        rand::random::<u64>()
    ));
    let (asked_sender, asked) = channel();
    let (state_sender, states) = channel();
    let (open, gate) = channel();
    let probes = Arc::new(Mutex::new(0));
    let source = Arc::new(Source {
        asked: asked_sender,
        gate: Arc::new(Mutex::new(gate)),
        broken: params.broken,
    });
    let models = ["it", "en", "de"]
        .into_iter()
        .map(|language| {
            let url = format!("https://github.com/acme/ledger-core/releases/{language}");
            let body = body_of(&url);
            ModelManager::new(ModelParams {
                dir: root.join(language),
                plan: Plan::Files {
                    model: language.to_string(),
                    specs: vec![ModelSpec {
                        file_name: "model.bin".to_string(),
                        sha256: format!("{:x}", Sha256::digest(&body)),
                        size_bytes: body.len() as u64,
                        url,
                    }],
                },
                wording: WORDING,
                source: source.clone(),
                events: Arc::new(Seen {
                    language,
                    states: state_sender.clone(),
                }),
                disk: Arc::new(Disk {
                    free: params.free,
                    asked: Arc::clone(&probes),
                }),
                pause: Arc::new(NoPause),
            })
        })
        .collect();
    Rig {
        _scratch: Scratch(root),
        models,
        queue: DownloadQueue::default(),
        asked,
        states,
        open,
        probes,
    }
}

impl Rig {
    fn next_asked(&self) -> String {
        let url = self.asked.recv_timeout(PATIENCE).expect("a request");
        url.rsplit('/').next().unwrap_or_default().to_string()
    }

    fn until(&self, language: &str, state: ModelState) {
        loop {
            let seen = self.states.recv_timeout(PATIENCE).expect("a state");
            if seen == (language, state) {
                return;
            }
        }
    }

    fn states_now(&self) -> Vec<ModelState> {
        self.models
            .iter()
            .map(|model| model.snapshot().state)
            .collect()
    }

    fn probes(&self) -> usize {
        *self.probes.lock().expect("probes")
    }
}

#[test]
fn languages_download_one_after_the_other_with_one_disk_check() {
    let rig = rig(PLENTY);
    rig.queue.begin(rig.models.clone());
    for (index, language) in ["it", "en", "de"].into_iter().enumerate() {
        assert_eq!(rig.next_asked(), language);
        let waiting = rig.states_now().split_off(index + 1);
        assert!(waiting.iter().all(|state| *state == ModelState::Queued));
        assert!(rig.asked.try_recv().is_err());
        rig.open.send(()).expect("open");
        rig.until(language, ModelState::Ready);
    }
    assert_eq!(rig.probes(), 1);
}

#[test]
fn a_disk_with_room_for_one_but_not_for_all_starts_none() {
    let rig = rig(RigParams {
        free: MARGIN + VOICE_BYTES as u64 * 2,
        broken: None,
    });
    rig.queue.begin(rig.models.clone());
    rig.until("de", ModelState::Failed);
    for model in &rig.models {
        let snapshot = model.snapshot();
        assert_eq!(snapshot.failure, Some(FailureKind::LowDisk));
    }
    assert!(rig.asked.try_recv().is_err());
    assert_eq!(rig.probes(), 1);
}

#[test]
fn a_cancel_stops_the_one_on_its_way_and_every_one_after_it() {
    let rig = rig(PLENTY);
    rig.queue.begin(rig.models.clone());
    assert_eq!(rig.next_asked(), "it");
    for model in &rig.models {
        model.cancel();
    }
    assert_eq!(
        rig.states_now().split_off(1),
        vec![ModelState::Idle, ModelState::Idle]
    );
    rig.open.send(()).expect("open");
    rig.until("it", ModelState::Idle);
    rig.queue.begin(vec![rig.models[1].clone()]);
    assert_eq!(rig.next_asked(), "en");
    rig.open.send(()).expect("open");
    rig.until("en", ModelState::Ready);
}

#[test]
fn one_that_fails_does_not_hold_back_the_next() {
    let rig = rig(RigParams {
        free: u64::MAX,
        broken: Some("it"),
    });
    rig.open.send(()).expect("open");
    rig.open.send(()).expect("open");
    rig.queue.begin(rig.models[..2].to_vec());
    rig.until("en", ModelState::Ready);
    assert_eq!(
        rig.models[0].snapshot().failure,
        Some(FailureKind::Checksum)
    );
}

#[test]
fn a_language_added_later_waits_for_the_one_on_its_way() {
    let rig = rig(PLENTY);
    rig.queue.begin(vec![rig.models[0].clone()]);
    assert_eq!(rig.next_asked(), "it");
    rig.queue.begin(vec![rig.models[2].clone()]);
    assert_eq!(rig.models[2].snapshot().state, ModelState::Queued);
    assert!(rig.asked.try_recv().is_err());
    rig.open.send(()).expect("open");
    assert_eq!(rig.next_asked(), "de");
    rig.open.send(()).expect("open");
    rig.until("de", ModelState::Ready);
}
