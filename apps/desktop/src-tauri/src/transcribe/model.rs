use std::path::PathBuf;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex, MutexGuard};
use std::time::Duration;

use serde::Serialize;

use super::manifest::Manifest;
use super::offer::Offer;
use crate::meeting_recorder::download::{
    discard_part, download, length_of_part, verify, DownloadError, ModelSource, ModelSpec, Progress,
};

const DISK_MARGIN_BYTES: u64 = 256 * 1024 * 1024;
const MAX_ATTEMPTS: usize = 3;
const RETRY_DELAYS: [Duration; 2] = [Duration::from_secs(3), Duration::from_secs(12)];

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "kebab-case")]
pub(crate) enum ModelState {
    NotOffered,
    Unpublished,
    Idle,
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

pub(crate) struct ModelParams {
    pub dir: PathBuf,
    pub manifest: Result<Manifest, String>,
    pub offer: Offer,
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
    spec: Option<ModelSpec>,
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

pub(crate) fn low_disk_message(needed_bytes: u64) -> String {
    format!(
        "Not enough free space for the speech model ({} MB needed). Free some space, then retry.",
        needed_bytes / (1024 * 1024) + 1
    )
}

struct Start {
    state: ModelState,
    message: Option<String>,
    spec: Option<ModelSpec>,
    model: String,
}

fn declined(message: String, model: String) -> Start {
    Start {
        state: ModelState::NotOffered,
        message: Some(message),
        spec: None,
        model,
    }
}

fn start_of(params: &ModelParams) -> Start {
    let manifest = match &params.manifest {
        Ok(manifest) => manifest,
        Err(message) => return declined(message.clone(), String::new()),
    };
    let model = manifest.model.clone();
    if let Offer::No(reason) = params.offer {
        return declined(reason.to_string(), model);
    }
    if let Err(message) = manifest.validate() {
        return declined(message, model);
    }
    if !manifest.is_published {
        return Start {
            state: ModelState::Unpublished,
            message: Some("The speech model is not published yet.".to_string()),
            spec: None,
            model,
        };
    }
    Start {
        state: ModelState::Idle,
        message: None,
        spec: Some(manifest.spec()),
        model,
    }
}

fn failure_of(error: &DownloadError) -> (FailureKind, String) {
    match error {
        DownloadError::Network(_) => (
            FailureKind::Network,
            "The speech model download did not finish. Check your connection, then retry."
                .to_string(),
        ),
        DownloadError::ChecksumMismatch | DownloadError::SizeMismatch => (
            FailureKind::Checksum,
            "The speech model failed its integrity check. Retry downloads it again.".to_string(),
        ),
        DownloadError::Io(detail) => (
            FailureKind::Disk,
            format!("The speech model was not saved: {detail}"),
        ),
        DownloadError::BadSpec(detail) => (FailureKind::Disk, detail.clone()),
        DownloadError::Cancelled => (
            FailureKind::Network,
            "The download was cancelled.".to_string(),
        ),
    }
}

impl Shared {
    fn lock(&self) -> MutexGuard<'_, Inner> {
        self.inner
            .lock()
            .unwrap_or_else(|poisoned| poisoned.into_inner())
    }

    fn snapshot_in(&self, inner: &Inner) -> ModelSnapshot {
        ModelSnapshot {
            revision: inner.revision,
            state: inner.state,
            model: self.model.clone(),
            size_bytes: self.spec.as_ref().map_or(0, |spec| spec.size_bytes),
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
        inner.is_running = matches!(state, ModelState::Verifying | ModelState::Downloading);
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

    fn progress(&self, progress: &Progress, last_percent: &mut u64) {
        let percent = progress.done_bytes * 100 / progress.total_bytes.max(1);
        if percent == *last_percent {
            return;
        }
        *last_percent = percent;
        self.set(ModelState::Downloading, progress.done_bytes, None, None);
    }

    fn fail(&self, failure: FailureKind, message: String) {
        self.set(ModelState::Failed, 0, Some(failure), Some(message));
    }

    fn check_space(&self, spec: &ModelSpec) -> Result<(), ()> {
        let kept = length_of_part(&self.dir, spec);
        let needed = spec.size_bytes.saturating_sub(kept) + DISK_MARGIN_BYTES;
        let Some(free) = self.disk.free_bytes(&self.dir) else {
            return Ok(());
        };
        if free >= needed {
            return Ok(());
        }
        self.fail(FailureKind::LowDisk, low_disk_message(needed));
        Err(())
    }

    fn fetch(&self, spec: &ModelSpec) {
        let mut last_percent = u64::MAX;
        for attempt in 1..=MAX_ATTEMPTS {
            self.set(
                ModelState::Downloading,
                length_of_part(&self.dir, spec),
                None,
                None,
            );
            let outcome = download(
                &self.dir,
                spec,
                self.source.as_ref(),
                &mut |progress| self.progress(&progress, &mut last_percent),
                &|| self.is_cancelled.load(Ordering::SeqCst),
            );
            match outcome {
                Ok(_) => return self.set(ModelState::Ready, spec.size_bytes, None, None),
                Err(DownloadError::Cancelled) => {
                    discard_part(&self.dir, spec);
                    return self.set(
                        ModelState::Idle,
                        0,
                        None,
                        Some("The download was cancelled.".to_string()),
                    );
                }
                Err(DownloadError::Network(_)) if attempt < MAX_ATTEMPTS => {
                    self.pause.wait(RETRY_DELAYS[attempt - 1]);
                }
                Err(error) => {
                    let (kind, message) = failure_of(&error);
                    return self.fail(kind, message);
                }
            }
        }
    }

    fn run(&self) {
        let Some(spec) = self.spec.clone() else {
            return;
        };
        if verify(&self.dir, &spec).is_ok() {
            return self.set(ModelState::Ready, spec.size_bytes, None, None);
        }
        if self.check_space(&spec).is_ok() {
            self.fetch(&spec);
        }
    }
}

impl ModelManager {
    pub(crate) fn new(params: ModelParams) -> Self {
        let start = start_of(&params);
        ModelManager {
            shared: Arc::new(Shared {
                dir: params.dir,
                model: start.model,
                spec: start.spec,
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

    pub(crate) fn begin(&self) -> ModelSnapshot {
        let shared = &self.shared;
        let started = {
            let mut inner = shared.lock();
            let can_start = matches!(inner.state, ModelState::Idle | ModelState::Failed);
            let should_start = can_start && !inner.is_running && shared.spec.is_some();
            should_start.then(|| shared.apply(&mut inner, ModelState::Verifying, 0, None, None))
        };
        let Some(snapshot) = started else {
            return self.snapshot();
        };
        shared.is_cancelled.store(false, Ordering::SeqCst);
        shared.events.publish(&snapshot);
        let worker = Arc::clone(shared);
        let spawned = std::thread::Builder::new()
            .name("transcribe-model".to_string())
            .spawn(move || worker.run());
        if let Err(error) = spawned {
            shared.fail(
                FailureKind::Disk,
                format!("The speech model download did not start: {error}"),
            );
        }
        self.snapshot()
    }

    pub(crate) fn cancel(&self) -> ModelSnapshot {
        let is_downloading = self.shared.lock().state == ModelState::Downloading;
        if is_downloading {
            self.shared.is_cancelled.store(true, Ordering::SeqCst);
        }
        self.snapshot()
    }

    pub(crate) fn verified_path(&self) -> Result<PathBuf, ModelFault> {
        let Some(spec) = self.shared.spec.as_ref() else {
            return Err(ModelFault {
                message: "The speech model is not available.".to_string(),
            });
        };
        if !self.is_ready() {
            return Err(ModelFault {
                message: "The speech model is not ready.".to_string(),
            });
        }
        if verify(&self.shared.dir, spec).is_err() {
            return Err(self.report_corrupt());
        }
        Ok(self.shared.dir.join(&spec.file_name))
    }

    pub(crate) fn report_corrupt(&self) -> ModelFault {
        let message = "Speech engine stopped: the model is damaged. Retry downloads it again.";
        if let Some(spec) = self.shared.spec.as_ref() {
            let _ = std::fs::remove_file(self.shared.dir.join(&spec.file_name));
        }
        self.shared.fail(FailureKind::Corrupt, message.to_string());
        ModelFault {
            message: message.to_string(),
        }
    }
}

#[cfg(test)]
mod tests;
