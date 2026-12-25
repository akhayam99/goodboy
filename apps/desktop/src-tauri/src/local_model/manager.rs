use std::path::PathBuf;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex, MutexGuard};
use std::time::Duration;

use serde::Serialize;

use crate::meeting_recorder::download::{
    discard_part, download, length_of_part, remove_files, verify, DownloadError, ModelSource,
    ModelSpec, Progress,
};
use crate::util::lock_or_recover;

const DISK_MARGIN_BYTES: u64 = 256 * 1024 * 1024;
const MAX_ATTEMPTS: usize = 3;
const CANCELLED: &str = "The download was cancelled.";
const RETRY_DELAYS: [Duration; 2] = [Duration::from_secs(3), Duration::from_secs(12)];

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "kebab-case")]
pub(crate) enum ModelState {
    NotOffered,
    Unpublished,
    Idle,
    Queued,
    Verifying,
    Downloading,
    Ready,
    Failed,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "kebab-case")]
pub(crate) enum FailureKind {
    LowDisk,
    Network,
    Missing,
    Checksum,
    Corrupt,
    Disk,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct ModelSnapshot {
    pub revision: u64,
    pub state: ModelState,
    pub model: String,
    pub size_bytes: u64,
    pub done_bytes: u64,
    pub failure: Option<FailureKind>,
    pub message: Option<String>,
}

pub(crate) trait ModelEvents: Send + Sync {
    fn publish(&self, snapshot: &ModelSnapshot);
}

pub(crate) trait DiskProbe: Send + Sync {
    fn free_bytes(&self, dir: &std::path::Path) -> Option<u64>;
}

pub(crate) trait Pause: Send + Sync {
    fn wait(&self, delay: Duration);
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub(crate) enum Plan {
    NotOffered {
        model: String,
        message: String,
    },
    Unpublished {
        model: String,
    },
    Files {
        model: String,
        specs: Vec<ModelSpec>,
    },
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(crate) struct Wording {
    pub noun: &'static str,
    pub damaged: &'static str,
    pub thread: &'static str,
}

pub(crate) struct ModelParams {
    pub dir: PathBuf,
    pub plan: Plan,
    pub wording: Wording,
    pub source: Arc<dyn ModelSource>,
    pub events: Arc<dyn ModelEvents>,
    pub disk: Arc<dyn DiskProbe>,
    pub pause: Arc<dyn Pause>,
}

struct Inner {
    state: ModelState,
    done_bytes: u64,
    failure: Option<FailureKind>,
    message: Option<String>,
    revision: u64,
    is_running: bool,
}

struct Shared {
    dir: PathBuf,
    model: String,
    specs: Vec<ModelSpec>,
    wording: Wording,
    source: Arc<dyn ModelSource>,
    events: Arc<dyn ModelEvents>,
    disk: Arc<dyn DiskProbe>,
    pause: Arc<dyn Pause>,
    is_cancelled: AtomicBool,
    inner: Mutex<Inner>,
}

#[derive(Clone)]
pub(crate) struct ModelManager {
    shared: Arc<Shared>,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub(crate) struct ModelFault {
    pub message: String,
}

struct Start {
    state: ModelState,
    message: Option<String>,
    specs: Vec<ModelSpec>,
    model: String,
}

fn start_of(plan: Plan, wording: &Wording) -> Start {
    match plan {
        Plan::NotOffered { model, message } => Start {
            state: ModelState::NotOffered,
            message: Some(message),
            specs: Vec::new(),
            model,
        },
        Plan::Unpublished { model } => Start {
            state: ModelState::Unpublished,
            message: Some(format!("The {} is not published yet.", wording.noun)),
            specs: Vec::new(),
            model,
        },
        Plan::Files { model, specs } => Start {
            state: ModelState::Idle,
            message: None,
            specs,
            model,
        },
    }
}

fn size_of<'a>(specs: impl IntoIterator<Item = &'a ModelSpec>) -> u64 {
    specs.into_iter().map(|spec| spec.size_bytes).sum()
}

impl Shared {
    fn lock(&self) -> MutexGuard<'_, Inner> {
        lock_or_recover(&self.inner)
    }

    fn snapshot_in(&self, inner: &Inner) -> ModelSnapshot {
        ModelSnapshot {
            revision: inner.revision,
            state: inner.state,
            model: self.model.clone(),
            size_bytes: size_of(&self.specs),
            done_bytes: inner.done_bytes,
            failure: inner.failure,
            message: inner.message.clone(),
        }
    }

    fn apply(
        &self,
        inner: &mut Inner,
        state: ModelState,
        done_bytes: u64,
        failure: Option<FailureKind>,
        message: Option<String>,
    ) -> ModelSnapshot {
        inner.revision += 1;
        inner.is_running = matches!(
            state,
            ModelState::Queued | ModelState::Verifying | ModelState::Downloading
        );
        inner.state = state;
        inner.done_bytes = done_bytes;
        inner.failure = failure;
        inner.message = message;
        self.snapshot_in(inner)
    }

    fn set(
        &self,
        state: ModelState,
        done_bytes: u64,
        failure: Option<FailureKind>,
        message: Option<String>,
    ) {
        let snapshot = {
            let mut inner = self.lock();
            self.apply(&mut inner, state, done_bytes, failure, message)
        };
        self.events.publish(&snapshot);
    }

    fn progress(&self, done_bytes: u64, last_percent: &mut u64) {
        let percent = done_bytes * 100 / size_of(&self.specs).max(1);
        if percent == *last_percent {
            return;
        }
        *last_percent = percent;
        self.set(ModelState::Downloading, done_bytes, None, None);
    }

    fn fail(&self, failure: FailureKind, message: String) {
        self.set(ModelState::Failed, 0, Some(failure), Some(message));
    }

    fn low_disk_message(&self, needed_bytes: u64) -> String {
        format!(
            "Not enough free space for the {} ({} MB needed). Free some space, then retry.",
            self.wording.noun,
            needed_bytes / (1024 * 1024) + 1
        )
    }

    fn failure_of(&self, error: &DownloadError) -> (FailureKind, String) {
        let noun = self.wording.noun;
        match error {
            DownloadError::Network(_) => (
                FailureKind::Network,
                format!("The {noun} download did not finish. Check your connection, then retry."),
            ),
            DownloadError::Missing => (
                FailureKind::Missing,
                format!("The {noun} is not available to download right now. Retry later."),
            ),
            DownloadError::ChecksumMismatch | DownloadError::SizeMismatch => (
                FailureKind::Checksum,
                format!("The {noun} failed its integrity check. Retry downloads it again."),
            ),
            DownloadError::Io(detail) => (
                FailureKind::Disk,
                format!("The {noun} was not saved: {detail}"),
            ),
            DownloadError::BadSpec(detail) => (FailureKind::Disk, detail.clone()),
            DownloadError::Cancelled => (FailureKind::Network, CANCELLED.to_string()),
        }
    }

    fn missing(&self) -> Vec<&ModelSpec> {
        self.specs
            .iter()
            .filter(|spec| verify(&self.dir, spec).is_err())
            .collect()
    }

    fn wanted_bytes(&self, missing: &[&ModelSpec]) -> u64 {
        missing
            .iter()
            .map(|spec| {
                spec.size_bytes
                    .saturating_sub(length_of_part(&self.dir, spec))
            })
            .sum()
    }

    fn space_fault(&self, wanted_bytes: u64) -> Option<String> {
        let needed = wanted_bytes + DISK_MARGIN_BYTES;
        let free = self.disk.free_bytes(&self.dir)?;
        (free < needed).then(|| self.low_disk_message(needed))
    }

    fn fetch(&self, spec: &ModelSpec, base_bytes: u64, last_percent: &mut u64) -> Result<(), ()> {
        for attempt in 1..=MAX_ATTEMPTS {
            self.set(
                ModelState::Downloading,
                base_bytes + length_of_part(&self.dir, spec),
                None,
                None,
            );
            let outcome = download(
                &self.dir,
                spec,
                self.source.as_ref(),
                &mut |progress: Progress| {
                    self.progress(base_bytes + progress.done_bytes, last_percent)
                },
                &|| self.is_cancelled.load(Ordering::SeqCst),
            );
            match outcome {
                Ok(_) => return Ok(()),
                Err(DownloadError::Cancelled) => {
                    discard_part(&self.dir, spec);
                    self.set(ModelState::Idle, 0, None, Some(CANCELLED.to_string()));
                    return Err(());
                }
                Err(DownloadError::Network(_)) if attempt < MAX_ATTEMPTS => {
                    self.pause.wait(RETRY_DELAYS[attempt - 1]);
                }
                Err(error) => {
                    let (kind, message) = self.failure_of(&error);
                    self.fail(kind, message);
                    return Err(());
                }
            }
        }
        Err(())
    }

    fn run(&self) {
        let missing = self.missing();
        if !missing.is_empty() {
            if let Some(message) = self.space_fault(self.wanted_bytes(&missing)) {
                return self.fail(FailureKind::LowDisk, message);
            }
        }
        self.fetch_all(missing);
    }

    fn take_turn(&self) {
        let started = {
            let mut inner = self.lock();
            let is_waiting = inner.state == ModelState::Queued;
            is_waiting.then(|| self.apply(&mut inner, ModelState::Verifying, 0, None, None))
        };
        let Some(snapshot) = started else {
            return;
        };
        self.events.publish(&snapshot);
        self.fetch_all(self.missing());
    }

    fn fetch_all(&self, missing: Vec<&ModelSpec>) {
        let total = size_of(&self.specs);
        let mut base_bytes = total - size_of(missing.iter().copied());
        let mut last_percent = u64::MAX;
        for spec in missing {
            if self.fetch(spec, base_bytes, &mut last_percent).is_err() {
                return;
            }
            base_bytes += spec.size_bytes;
        }
        self.set(ModelState::Ready, total, None, None);
    }

    fn adopt(&self) {
        let is_whole = self
            .specs
            .iter()
            .all(|spec| verify(&self.dir, spec).is_ok());
        if !is_whole {
            return;
        }
        let adopted = {
            let mut inner = self.lock();
            let can_adopt = inner.state == ModelState::Idle && !inner.is_running;
            can_adopt.then(|| {
                let total = size_of(&self.specs);
                self.apply(&mut inner, ModelState::Ready, total, None, None)
            })
        };
        if let Some(snapshot) = adopted {
            self.events.publish(&snapshot);
        }
    }

    fn remove_all(&self) {
        for spec in &self.specs {
            remove_files(&self.dir, spec);
        }
    }
}

impl ModelManager {
    pub(crate) fn new(params: ModelParams) -> Self {
        let start = start_of(params.plan, &params.wording);
        ModelManager {
            shared: Arc::new(Shared {
                dir: params.dir,
                model: start.model,
                specs: start.specs,
                wording: params.wording,
                source: params.source,
                events: params.events,
                disk: params.disk,
                pause: params.pause,
                is_cancelled: AtomicBool::new(false),
                inner: Mutex::new(Inner {
                    state: start.state,
                    done_bytes: 0,
                    failure: None,
                    message: start.message,
                    revision: 0,
                    is_running: false,
                }),
            }),
        }
    }

    pub(crate) fn snapshot(&self) -> ModelSnapshot {
        let inner = self.shared.lock();
        self.shared.snapshot_in(&inner)
    }

    pub(crate) fn is_ready(&self) -> bool {
        self.shared.lock().state == ModelState::Ready
    }

    fn start_as(&self, state: ModelState) -> bool {
        let shared = &self.shared;
        let started = {
            let mut inner = shared.lock();
            let can_start = matches!(inner.state, ModelState::Idle | ModelState::Failed);
            let should_start = can_start && !inner.is_running && !shared.specs.is_empty();
            should_start.then(|| {
                shared.is_cancelled.store(false, Ordering::SeqCst);
                shared.apply(&mut inner, state, 0, None, None)
            })
        };
        let Some(snapshot) = started else {
            return false;
        };
        shared.events.publish(&snapshot);
        true
    }

    pub(crate) fn enqueue(&self) -> bool {
        self.start_as(ModelState::Queued)
    }

    pub(crate) fn wanted_bytes(&self) -> u64 {
        self.shared.wanted_bytes(&self.shared.missing())
    }

    pub(crate) fn space_fault(&self, wanted_bytes: u64) -> Option<String> {
        self.shared.space_fault(wanted_bytes)
    }

    pub(crate) fn refuse(&self, failure: FailureKind, message: &str) {
        let refused = {
            let mut inner = self.shared.lock();
            let is_waiting = inner.state == ModelState::Queued;
            is_waiting.then(|| {
                let message = Some(message.to_string());
                self.shared
                    .apply(&mut inner, ModelState::Failed, 0, Some(failure), message)
            })
        };
        if let Some(snapshot) = refused {
            self.shared.events.publish(&snapshot);
        }
    }

    pub(crate) fn take_turn(&self) {
        self.shared.take_turn();
    }

    pub(crate) fn fail_to_start(&self, error: &std::io::Error) {
        let message = format!(
            "The {} download did not start: {error}",
            self.shared.wording.noun
        );
        self.shared.fail(FailureKind::Disk, message);
    }

    pub(crate) fn begin(&self) -> ModelSnapshot {
        let shared = &self.shared;
        if !self.start_as(ModelState::Verifying) {
            return self.snapshot();
        }
        let worker = Arc::clone(shared);
        let spawned = std::thread::Builder::new()
            .name(shared.wording.thread.to_string())
            .spawn(move || worker.run());
        if let Err(error) = spawned {
            self.fail_to_start(&error);
        }
        self.snapshot()
    }

    pub(crate) fn restore(&self) {
        if self.shared.specs.is_empty() {
            return;
        }
        let worker = Arc::clone(&self.shared);
        let spawned = std::thread::Builder::new()
            .name(self.shared.wording.thread.to_string())
            .spawn(move || worker.adopt());
        if let Err(error) = spawned {
            log::warn!("[local-model] restore_not_started reason={error}");
        }
    }

    pub(crate) fn cancel(&self) -> ModelSnapshot {
        let shared = &self.shared;
        let dropped = {
            let mut inner = shared.lock();
            if inner.is_running {
                shared.is_cancelled.store(true, Ordering::SeqCst);
            }
            let is_waiting = inner.state == ModelState::Queued;
            is_waiting.then(|| {
                let message = Some(CANCELLED.to_string());
                shared.apply(&mut inner, ModelState::Idle, 0, None, message)
            })
        };
        if let Some(snapshot) = dropped {
            shared.events.publish(&snapshot);
        }
        self.snapshot()
    }

    pub(crate) fn remove(&self) -> ModelSnapshot {
        let shared = &self.shared;
        let removed = {
            let mut inner = shared.lock();
            let can_remove = !inner.is_running && !shared.specs.is_empty();
            can_remove.then(|| {
                shared.remove_all();
                shared.apply(&mut inner, ModelState::Idle, 0, None, None)
            })
        };
        if let Some(snapshot) = removed {
            shared.events.publish(&snapshot);
        }
        self.snapshot()
    }

    pub(crate) fn verified_paths(&self) -> Result<Vec<PathBuf>, ModelFault> {
        let shared = &self.shared;
        if shared.specs.is_empty() {
            return Err(ModelFault {
                message: format!("The {} is not available.", shared.wording.noun),
            });
        }
        if !self.is_ready() {
            return Err(ModelFault {
                message: format!("The {} is not ready.", shared.wording.noun),
            });
        }
        let is_whole = shared
            .specs
            .iter()
            .all(|spec| verify(&shared.dir, spec).is_ok());
        if !is_whole {
            return Err(self.report_corrupt());
        }
        Ok(shared
            .specs
            .iter()
            .map(|spec| shared.dir.join(&spec.file_name))
            .collect())
    }

    pub(crate) fn verified_path(&self) -> Result<PathBuf, ModelFault> {
        let mut paths = self.verified_paths()?;
        Ok(paths.swap_remove(0))
    }

    pub(crate) fn report_corrupt(&self) -> ModelFault {
        let message = self.shared.wording.damaged;
        self.shared.remove_all();
        self.shared.fail(FailureKind::Corrupt, message.to_string());
        ModelFault {
            message: message.to_string(),
        }
    }
}

#[cfg(test)]
mod tests;
