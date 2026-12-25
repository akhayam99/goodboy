use std::collections::VecDeque;
use std::io::{Cursor, Read};
use std::path::{Path, PathBuf};
use std::sync::mpsc::{channel, Receiver, Sender};
use std::sync::{Arc, Mutex};
use std::time::Duration;

use sha2::{Digest, Sha256};

use super::{
    DiskProbe, FailureKind, ModelEvents, ModelManager, ModelParams, ModelSnapshot, ModelState,
    Pause, Plan, Wording, RETRY_DELAYS,
};
use crate::meeting_recorder::download::{DownloadError, Fetched, ModelSource, ModelSpec};
use crate::util::wire_shape::assert_wire_value;

const MODEL_BYTES: usize = 300_000;
const FILE_NAME: &str = "ggml-harborline-turbo.bin";
const VOICE_NAME: &str = "northwind-voice.bin";
const VOICE_BYTES: usize = 40_000;
const FEW: u64 = 1_000;
const MANY: u64 = 10_000_000_000;
const WORDING: Wording = Wording {
    noun: "speech model",
    damaged: "Speech engine stopped: the model is damaged. Retry downloads it again.",
    thread: "model-manager-test",
};

fn bytes() -> Vec<u8> {
    (0..MODEL_BYTES).map(|index| (index % 251) as u8).collect()
}

fn sha_of(data: &[u8]) -> String {
    format!("{:x}", Sha256::digest(data))
}

fn spec_for(data: &[u8]) -> ModelSpec {
    ModelSpec {
        file_name: FILE_NAME.to_string(),
        url: "https://github.com/acme/ledger-core/releases/download/models-v1/m.bin".to_string(),
        sha256: sha_of(data),
        size_bytes: data.len() as u64,
    }
}

fn voice_spec() -> ModelSpec {
    let data = &bytes()[..VOICE_BYTES];
    ModelSpec {
        file_name: VOICE_NAME.to_string(),
        url: "https://github.com/acme/ledger-core/releases/download/models-v1/v.bin".to_string(),
        sha256: sha_of(data),
        size_bytes: data.len() as u64,
    }
}

fn plan_for(data: &[u8]) -> Plan {
    Plan::Files {
        model: "large-v3-turbo".to_string(),
        specs: vec![spec_for(data)],
    }
}

struct Scratch(PathBuf);

impl Scratch {
    fn new() -> Self {
        let dir = std::env::temp_dir().join(format!(
            "goodboy-model-manager-{:016x}",
            rand::random::<u64>()
        ));
        std::fs::create_dir_all(&dir).expect("scratch dir");
        Scratch(dir)
    }

    fn path(&self) -> &Path {
        &self.0
    }

    fn model(&self) -> PathBuf {
        self.0.join(FILE_NAME)
    }

    fn part(&self) -> PathBuf {
        self.0.join(format!("{FILE_NAME}.part"))
    }
}

impl Drop for Scratch {
    fn drop(&mut self) {
        let _ = std::fs::remove_dir_all(&self.0);
    }
}

enum Step {
    Serve,
    Cut(usize),
    Fail(&'static str),
    Missing,
    Hold(Arc<Mutex<Receiver<()>>>),
    ThenCancel(Arc<Mutex<Option<ModelManager>>>),
}

struct Body {
    inner: Cursor<Vec<u8>>,
    limit: usize,
    served: usize,
    gate: Option<Arc<Mutex<Receiver<()>>>>,
    cancel: Option<Arc<Mutex<Option<ModelManager>>>>,
}

impl Read for Body {
    fn read(&mut self, out: &mut [u8]) -> std::io::Result<usize> {
        if let Some(gate) = self.gate.take() {
            let _ = gate.lock().expect("lock").recv();
        }
        if let Some(cancel) = self.cancel.take() {
            if let Some(manager) = cancel.lock().expect("lock").as_ref() {
                manager.cancel();
            }
        }
        if self.served >= self.limit {
            return Ok(0);
        }
        let room = (self.limit - self.served).min(out.len()).min(4_096);
        let read = self.inner.read(&mut out[..room])?;
        self.served += read;
        Ok(read)
    }
}

struct FakeSource {
    data: Vec<u8>,
    steps: Mutex<VecDeque<Step>>,
    offsets: Mutex<Vec<u64>>,
}

impl FakeSource {
    fn serving(data: Vec<u8>, steps: Vec<Step>) -> Arc<Self> {
        Arc::new(FakeSource {
            data,
            steps: Mutex::new(steps.into()),
            offsets: Mutex::new(Vec::new()),
        })
    }

    fn offsets(&self) -> Vec<u64> {
        self.offsets.lock().expect("lock").clone()
    }
}

impl ModelSource for FakeSource {
    fn fetch(&self, _url: &str, from: u64) -> Result<Fetched, DownloadError> {
        self.offsets.lock().expect("lock").push(from);
        let step = self
            .steps
            .lock()
            .expect("lock")
            .pop_front()
            .unwrap_or(Step::Serve);
        let whole = match _url.ends_with("v.bin") {
            true => VOICE_BYTES,
            false => self.data.len(),
        };
        let mut limit = whole - from as usize;
        let mut gate = None;
        let mut cancel = None;
        match step {
            Step::Serve => {}
            Step::Cut(bytes) => limit = limit.min(bytes),
            Step::Missing => return Err(DownloadError::Missing),
            Step::Fail(message) => return Err(DownloadError::Network(message.to_string())),
            Step::Hold(receiver) => gate = Some(receiver),
            Step::ThenCancel(manager) => cancel = Some(manager),
        }
        let mut inner = Cursor::new(self.data.clone());
        inner.set_position(from);
        Ok(Fetched {
            offset: from,
            body: Box::new(Body {
                inner,
                limit,
                served: 0,
                gate,
                cancel,
            }),
        })
    }
}

#[derive(Default)]
struct Events(Mutex<Vec<ModelSnapshot>>);

impl Events {
    fn all(&self) -> Vec<ModelSnapshot> {
        self.0.lock().expect("lock").clone()
    }
}

impl ModelEvents for Events {
    fn publish(&self, snapshot: &ModelSnapshot) {
        self.0.lock().expect("lock").push(snapshot.clone());
    }
}

struct Disk(Mutex<Option<u64>>);

impl DiskProbe for Disk {
    fn free_bytes(&self, _dir: &Path) -> Option<u64> {
        *self.0.lock().expect("lock")
    }
}

#[derive(Default)]
struct Pauses(Mutex<Vec<Duration>>);

impl Pause for Pauses {
    fn wait(&self, delay: Duration) {
        self.0.lock().expect("lock").push(delay);
    }
}

struct Rig {
    scratch: Scratch,
    manager: ModelManager,
    source: Arc<FakeSource>,
    events: Arc<Events>,
    disk: Arc<Disk>,
    pauses: Arc<Pauses>,
}

fn rig_with(plan: Plan, steps: Vec<Step>, free: u64) -> Rig {
    let scratch = Scratch::new();
    let source = FakeSource::serving(bytes(), steps);
    let events = Arc::new(Events::default());
    let disk = Arc::new(Disk(Mutex::new(Some(free))));
    let pauses = Arc::new(Pauses::default());
    let manager = ModelManager::new(ModelParams {
        dir: scratch.path().to_path_buf(),
        plan,
        wording: WORDING,
        source: source.clone(),
        events: events.clone(),
        disk: disk.clone(),
        pause: pauses.clone(),
    });
    Rig {
        scratch,
        manager,
        source,
        events,
        disk,
        pauses,
    }
}

fn rig(steps: Vec<Step>) -> Rig {
    rig_with(plan_for(&bytes()), steps, MANY)
}

fn pair_rig(steps: Vec<Step>) -> Rig {
    let plan = Plan::Files {
        model: "it".to_string(),
        specs: vec![spec_for(&bytes()), voice_spec()],
    };
    rig_with(plan, steps, MANY)
}

fn settled(manager: &ModelManager) -> ModelSnapshot {
    for _ in 0..4_000 {
        let snapshot = manager.snapshot();
        let is_busy = matches!(
            snapshot.state,
            ModelState::Verifying | ModelState::Downloading
        );
        let has_started = snapshot.revision > 0;
        if has_started && !is_busy {
            return snapshot;
        }
        std::thread::sleep(Duration::from_millis(5));
    }
    panic!("the model manager did not settle: {:?}", manager.snapshot());
}

#[test]
fn a_fresh_install_downloads_verifies_and_is_ready() {
    let rig = rig(vec![]);
    assert_eq!(rig.manager.snapshot().state, ModelState::Idle);
    rig.manager.begin();
    let snapshot = settled(&rig.manager);
    assert_eq!(snapshot.state, ModelState::Ready);
    assert_eq!(snapshot.done_bytes, MODEL_BYTES as u64);
    assert!(rig.manager.is_ready());
    assert_eq!(std::fs::read(rig.scratch.model()).expect("model"), bytes());
    assert!(!rig.scratch.part().exists());
    assert_eq!(rig.source.offsets(), vec![0]);
}

#[test]
fn the_events_run_up_in_order_and_end_ready() {
    let rig = rig(vec![]);
    rig.manager.begin();
    settled(&rig.manager);
    let events = rig.events.all();
    let revisions: Vec<u64> = events.iter().map(|snapshot| snapshot.revision).collect();
    let mut sorted = revisions.clone();
    sorted.sort_unstable();
    assert_eq!(revisions, sorted);
    assert_eq!(events.first().map(|s| s.state), Some(ModelState::Verifying));
    assert_eq!(events.last().map(|s| s.state), Some(ModelState::Ready));
    let done: Vec<u64> = events
        .iter()
        .filter(|snapshot| snapshot.state == ModelState::Downloading)
        .map(|snapshot| snapshot.done_bytes)
        .collect();
    assert!(done.windows(2).all(|pair| pair[0] <= pair[1]));
    assert!(events.len() <= 120);
}

#[test]
fn an_installed_valid_model_is_ready_without_a_request() {
    let rig = rig(vec![]);
    std::fs::write(rig.scratch.model(), bytes()).expect("write");
    rig.manager.begin();
    assert_eq!(settled(&rig.manager).state, ModelState::Ready);
    assert!(rig.source.offsets().is_empty());
}

#[test]
fn a_truncated_installed_model_is_downloaded_again() {
    let rig = rig(vec![]);
    std::fs::write(rig.scratch.model(), &bytes()[..1_000]).expect("write");
    rig.manager.begin();
    assert_eq!(settled(&rig.manager).state, ModelState::Ready);
    assert_eq!(std::fs::read(rig.scratch.model()).expect("model"), bytes());
}

#[test]
fn an_unpublished_manifest_never_asks_the_network() {
    let plan = Plan::Unpublished {
        model: "large-v3-turbo".to_string(),
    };
    let rig = rig_with(plan, vec![], MANY);
    let snapshot = rig.manager.begin();
    assert_eq!(snapshot.state, ModelState::Unpublished);
    assert_eq!(
        snapshot.message.as_deref(),
        Some("The speech model is not published yet.")
    );
    assert!(rig.source.offsets().is_empty());
    assert!(rig.manager.verified_path().is_err());
    assert_eq!(rig.manager.remove().state, ModelState::Unpublished);
}

#[test]
fn a_system_that_is_not_offered_says_why_and_never_asks_the_network() {
    let plan = Plan::NotOffered {
        model: "large-v3-turbo".to_string(),
        message: "Meeting transcripts need macOS.".to_string(),
    };
    let rig = rig_with(plan, vec![], MANY);
    let snapshot = rig.manager.begin();
    assert_eq!(snapshot.state, ModelState::NotOffered);
    assert_eq!(
        snapshot.message.as_deref(),
        Some("Meeting transcripts need macOS.")
    );
    assert!(rig.source.offsets().is_empty());
}

#[test]
fn a_set_of_files_downloads_one_after_the_other_with_one_count() {
    let rig = pair_rig(vec![]);
    let total = (MODEL_BYTES + VOICE_BYTES) as u64;
    assert_eq!(rig.manager.snapshot().size_bytes, total);
    rig.manager.begin();
    let snapshot = settled(&rig.manager);
    assert_eq!(snapshot.state, ModelState::Ready);
    assert_eq!(snapshot.done_bytes, total);
    let done: Vec<u64> = rig
        .events
        .all()
        .iter()
        .filter(|snapshot| snapshot.state == ModelState::Downloading)
        .map(|snapshot| snapshot.done_bytes)
        .collect();
    assert!(done.windows(2).all(|pair| pair[0] <= pair[1]));
    assert!(done.iter().any(|bytes| *bytes > MODEL_BYTES as u64));
    assert_eq!(
        rig.manager.verified_paths(),
        Ok(vec![
            rig.scratch.model(),
            rig.scratch.path().join(VOICE_NAME)
        ])
    );
}

#[test]
fn a_set_asks_only_for_the_file_that_is_missing() {
    let rig = pair_rig(vec![]);
    std::fs::write(rig.scratch.model(), bytes()).expect("write");
    rig.manager.begin();
    assert_eq!(settled(&rig.manager).state, ModelState::Ready);
    assert_eq!(rig.source.offsets(), vec![0]);
    assert!(rig.scratch.path().join(VOICE_NAME).exists());
}

#[test]
fn a_set_that_fails_on_its_second_file_keeps_the_first_and_resumes() {
    let rig = pair_rig(vec![
        Step::Serve,
        Step::Cut(10_000),
        Step::Fail("offline"),
        Step::Fail("offline"),
    ]);
    rig.manager.begin();
    let failed = settled(&rig.manager);
    assert_eq!(failed.failure, Some(FailureKind::Network));
    assert!(rig.scratch.model().exists());
    rig.manager.begin();
    assert_eq!(settled(&rig.manager).state, ModelState::Ready);
    assert_eq!(rig.source.offsets().last().copied(), Some(10_000));
}

#[test]
fn remove_deletes_every_file_and_a_later_start_downloads_again() {
    let rig = pair_rig(vec![]);
    rig.manager.begin();
    settled(&rig.manager);
    let removed = rig.manager.remove();
    assert_eq!(removed.state, ModelState::Idle);
    assert_eq!(removed.done_bytes, 0);
    let left: Vec<_> = std::fs::read_dir(rig.scratch.path())
        .expect("dir")
        .collect();
    assert!(left.is_empty());
    assert!(rig.manager.verified_paths().is_err());
    rig.manager.begin();
    assert_eq!(settled(&rig.manager).state, ModelState::Ready);
    assert_eq!(rig.source.offsets(), vec![0, 0, 0, 0]);
}

#[test]
fn restore_takes_files_already_on_disk_and_never_asks_the_network() {
    let rig = pair_rig(vec![]);
    std::fs::write(rig.scratch.model(), bytes()).expect("write");
    rig.manager.restore();
    std::thread::sleep(Duration::from_millis(200));
    assert_eq!(rig.manager.snapshot().state, ModelState::Idle);
    let voice = &bytes()[..VOICE_BYTES];
    std::fs::write(rig.scratch.path().join(VOICE_NAME), voice).expect("write");
    rig.manager.restore();
    assert_eq!(settled(&rig.manager).state, ModelState::Ready);
    assert!(rig.source.offsets().is_empty());
    assert_eq!(rig.events.all().len(), 1);
}

#[test]
fn remove_waits_for_a_running_download_to_be_cancelled() {
    let (release, gate): (Sender<()>, Receiver<()>) = channel();
    let rig = rig(vec![Step::Hold(Arc::new(Mutex::new(gate)))]);
    rig.manager.begin();
    for _ in 0..4_000 {
        if rig.manager.snapshot().state == ModelState::Downloading {
            break;
        }
        std::thread::sleep(Duration::from_millis(5));
    }
    assert_eq!(rig.manager.remove().state, ModelState::Downloading);
    release.send(()).expect("release");
    assert_eq!(settled(&rig.manager).state, ModelState::Ready);
    assert!(rig.scratch.model().exists());
}

#[test]
fn too_little_disk_fails_with_a_plain_line_and_a_retry_after_space_is_freed() {
    let rig = rig(vec![]);
    *rig.disk.0.lock().expect("lock") = Some(FEW);
    rig.manager.begin();
    let failed = settled(&rig.manager);
    assert_eq!(failed.state, ModelState::Failed);
    assert_eq!(failed.failure, Some(FailureKind::LowDisk));
    assert!(failed
        .message
        .as_deref()
        .is_some_and(|message| message.contains("free space")));
    assert!(rig.source.offsets().is_empty());
    *rig.disk.0.lock().expect("lock") = Some(MANY);
    rig.manager.begin();
    assert_eq!(settled(&rig.manager).state, ModelState::Ready);
}

#[test]
fn the_disk_check_counts_what_a_part_file_already_holds() {
    let rig = rig(vec![]);
    std::fs::write(rig.scratch.part(), &bytes()[..200_000]).expect("part");
    *rig.disk.0.lock().expect("lock") = Some(256 * 1024 * 1024 + 100_000);
    rig.manager.begin();
    assert_eq!(settled(&rig.manager).state, ModelState::Ready);
    assert_eq!(rig.source.offsets(), vec![200_000]);
}

#[test]
fn an_unknown_free_space_does_not_block_the_download() {
    let rig = rig(vec![]);
    *rig.disk.0.lock().expect("lock") = None;
    rig.manager.begin();
    assert_eq!(settled(&rig.manager).state, ModelState::Ready);
}

#[test]
fn a_dropped_connection_resumes_from_the_part_and_waits_before_asking_again() {
    let rig = rig(vec![Step::Cut(120_000)]);
    rig.manager.begin();
    assert_eq!(settled(&rig.manager).state, ModelState::Ready);
    assert_eq!(rig.source.offsets(), vec![0, 120_000]);
    assert_eq!(*rig.pauses.0.lock().expect("lock"), vec![RETRY_DELAYS[0]]);
}

#[test]
fn an_expired_link_is_asked_again_and_the_download_finishes() {
    let rig = rig(vec![Step::Fail("the download link expired (HTTP 403)")]);
    rig.manager.begin();
    assert_eq!(settled(&rig.manager).state, ModelState::Ready);
    assert_eq!(rig.source.offsets(), vec![0, 0]);
}

#[test]
fn a_file_the_server_does_not_have_fails_at_once_and_never_blames_the_network() {
    let rig = rig(vec![Step::Missing]);
    rig.manager.begin();
    let failed = settled(&rig.manager);
    assert_eq!(failed.state, ModelState::Failed);
    assert_eq!(failed.failure, Some(FailureKind::Missing));
    assert_eq!(rig.source.offsets(), vec![0]);
    assert!(rig.pauses.0.lock().expect("lock").is_empty());
}

#[test]
fn an_offline_machine_fails_after_the_attempts_and_a_retry_resumes() {
    let rig = rig(vec![
        Step::Cut(90_000),
        Step::Fail("offline"),
        Step::Fail("offline"),
    ]);
    rig.manager.begin();
    let failed = settled(&rig.manager);
    assert_eq!(failed.state, ModelState::Failed);
    assert_eq!(failed.failure, Some(FailureKind::Network));
    assert!(rig.scratch.part().exists());
    assert_eq!(rig.pauses.0.lock().expect("lock").len(), 2);
    rig.manager.begin();
    assert_eq!(settled(&rig.manager).state, ModelState::Ready);
    assert_eq!(rig.source.offsets().last().copied(), Some(90_000));
}

#[test]
fn a_wrong_checksum_deletes_the_part_and_a_retry_downloads_again() {
    let mut wrong = bytes();
    wrong[10] ^= 0xff;
    let scratch = Scratch::new();
    let source = FakeSource::serving(wrong, vec![]);
    let manager = ModelManager::new(ModelParams {
        dir: scratch.path().to_path_buf(),
        plan: plan_for(&bytes()),
        wording: WORDING,
        source: source.clone(),
        events: Arc::new(Events::default()),
        disk: Arc::new(Disk(Mutex::new(Some(MANY)))),
        pause: Arc::new(Pauses::default()),
    });
    manager.begin();
    let failed = settled(&manager);
    assert_eq!(failed.failure, Some(FailureKind::Checksum));
    assert!(!scratch.part().exists());
    assert!(!scratch.model().exists());
    assert_eq!(source.offsets(), vec![0]);
    manager.begin();
    assert_eq!(settled(&manager).failure, Some(FailureKind::Checksum));
    assert_eq!(source.offsets(), vec![0, 0]);
}

#[test]
fn cancel_deletes_the_part_and_a_later_start_downloads_from_zero() {
    let rig = rig(vec![]);
    let handle = Arc::new(Mutex::new(Some(rig.manager.clone())));
    *rig.source.steps.lock().expect("lock") = vec![Step::ThenCancel(handle)].into();
    rig.manager.begin();
    let cancelled = settled(&rig.manager);
    assert_eq!(cancelled.state, ModelState::Idle);
    assert!(!rig.scratch.part().exists());
    assert_eq!(
        cancelled.message.as_deref(),
        Some("The download was cancelled.")
    );
    rig.manager.begin();
    assert_eq!(settled(&rig.manager).state, ModelState::Ready);
    assert_eq!(rig.source.offsets(), vec![0, 0]);
}

#[test]
fn a_second_window_starting_the_same_download_waits_on_the_first() {
    let (release, gate): (Sender<()>, Receiver<()>) = channel();
    let rig = rig(vec![Step::Hold(Arc::new(Mutex::new(gate)))]);
    rig.manager.begin();
    for _ in 0..4_000 {
        if rig.manager.snapshot().state == ModelState::Downloading
            && !rig.source.offsets().is_empty()
        {
            break;
        }
        std::thread::sleep(Duration::from_millis(5));
    }
    let second = rig.manager.begin();
    assert_eq!(second.state, ModelState::Downloading);
    release.send(()).expect("release");
    assert_eq!(settled(&rig.manager).state, ModelState::Ready);
    assert_eq!(rig.source.offsets(), vec![0]);
}

#[test]
fn a_ready_model_is_hashed_again_before_every_load() {
    let rig = rig(vec![]);
    rig.manager.begin();
    settled(&rig.manager);
    assert_eq!(rig.manager.verified_path(), Ok(rig.scratch.model()));
    let mut tampered = bytes();
    tampered[5] ^= 0x01;
    std::fs::write(rig.scratch.model(), tampered).expect("tamper");
    let fault = rig.manager.verified_path().expect_err("tampered");
    assert!(fault.message.contains("damaged"));
    let snapshot = rig.manager.snapshot();
    assert_eq!(snapshot.state, ModelState::Failed);
    assert_eq!(snapshot.failure, Some(FailureKind::Corrupt));
    assert!(!rig.scratch.model().exists());
}

#[test]
fn a_corrupt_report_is_cured_by_retry_and_downloads_again() {
    let rig = rig(vec![]);
    rig.manager.begin();
    settled(&rig.manager);
    rig.manager.report_corrupt();
    assert_eq!(rig.manager.snapshot().failure, Some(FailureKind::Corrupt));
    rig.manager.begin();
    assert_eq!(settled(&rig.manager).state, ModelState::Ready);
    assert_eq!(rig.source.offsets(), vec![0, 0]);
}

#[test]
fn a_model_that_is_not_ready_has_no_verified_path() {
    let rig = rig(vec![]);
    assert!(rig.manager.verified_path().is_err());
}

#[test]
fn the_snapshot_wire_shape_is_camel_case_with_kebab_states() {
    let rig = rig(vec![]);
    let snapshot = rig.manager.snapshot();
    assert_wire_value(
        &snapshot,
        serde_json::json!({
            "revision": 0,
            "state": "idle",
            "model": "large-v3-turbo",
            "sizeBytes": MODEL_BYTES,
            "doneBytes": 0,
            "failure": null,
            "message": null
        }),
    );
    assert_wire_value(
        &ModelSnapshot {
            revision: 3,
            state: ModelState::Failed,
            model: "large-v3-turbo".to_string(),
            size_bytes: 10,
            done_bytes: 0,
            failure: Some(FailureKind::LowDisk),
            message: Some("Not enough free space".to_string()),
        },
        serde_json::json!({
            "revision": 3,
            "state": "failed",
            "model": "large-v3-turbo",
            "sizeBytes": 10,
            "doneBytes": 0,
            "failure": "low-disk",
            "message": "Not enough free space"
        }),
    );
}
