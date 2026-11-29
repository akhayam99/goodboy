pub(crate) mod commands;
#[cfg_attr(not(test), allow(dead_code))]
pub(crate) mod diarize;
mod engine;
mod events;
mod http;
mod link;
mod manifest;
mod model;
mod offer;
#[cfg_attr(not(test), allow(dead_code))]
pub(crate) mod speaker_store;
mod wire;

use std::path::{Path, PathBuf};
use std::sync::Arc;
use std::time::Duration;

use tauri::AppHandle;

use crate::meeting_recorder::download::{DownloadError, Fetched, ModelSource};
use crate::meeting_recorder::engine::{TranscriptionEngine, UnavailableEngine};
use crate::proc::engine_helper::HelperCommand;
use link::{HelperLauncher, ProcessLauncher};
use model::{DiskProbe, ModelManager, ModelParams, ModelState, Pause};
use offer::{offer_of, OfferParams};

const HELPER_NAME: &str = "goodboy-transcribe";
const MODELS_DIR: &str = "models";
const MODEL_DIR: &str = "transcribe";

pub(crate) struct Transcribe {
    model: ModelManager,
    engine: Arc<engine::WhisperEngine>,
}

struct StorageDisk;

impl DiskProbe for StorageDisk {
    fn free_bytes(&self, dir: &Path) -> Option<u64> {
        crate::storage::disk_free_blocking(dir).free_bytes
    }
}

struct Sleep;

impl Pause for Sleep {
    fn wait(&self, delay: Duration) {
        std::thread::sleep(delay);
    }
}

#[cfg(debug_assertions)]
fn helper_override() -> Option<PathBuf> {
    std::env::var_os("GOODBOY_TRANSCRIBE_HELPER").map(PathBuf::from)
}

#[cfg(not(debug_assertions))]
fn helper_override() -> Option<PathBuf> {
    None
}

fn helper_path() -> PathBuf {
    if let Some(path) = helper_override() {
        return path;
    }
    std::env::current_exe()
        .ok()
        .and_then(|exe| exe.parent().map(|dir| dir.join(HELPER_NAME)))
        .unwrap_or_else(|| PathBuf::from(HELPER_NAME))
}

fn model_dir() -> Result<PathBuf, String> {
    crate::app_paths::data_dir()
        .map(|dir| dir.join(MODELS_DIR).join(MODEL_DIR))
        .map_err(|error| error.to_string())
}

struct NoSource;

impl ModelSource for NoSource {
    fn fetch(&self, _url: &str, _from: u64) -> Result<Fetched, DownloadError> {
        Err(DownloadError::Network(
            "no speech model source is available".to_string(),
        ))
    }
}

struct Setup {
    dir: PathBuf,
    source: Arc<dyn ModelSource>,
    manifest: Result<manifest::Manifest, String>,
}

fn setup() -> Setup {
    let ready = model_dir().and_then(|dir| {
        http::HttpSource::new().map(|source| (dir, Arc::new(source) as Arc<dyn ModelSource>))
    });
    match ready {
        Ok((dir, source)) => Setup {
            dir,
            source,
            manifest: manifest::current(),
        },
        Err(message) => {
            log::warn!("[transcribe] speech_model_unavailable reason={message}");
            Setup {
                dir: PathBuf::new(),
                source: Arc::new(NoSource),
                manifest: Err(message),
            }
        }
    }
}

impl Transcribe {
    pub(crate) fn model(&self) -> &ModelManager {
        &self.model
    }

    pub(crate) fn engine(&self) -> &Arc<engine::WhisperEngine> {
        &self.engine
    }

    pub(crate) fn recorder_engine(&self) -> Arc<dyn TranscriptionEngine> {
        if self.model.snapshot().state == ModelState::NotOffered {
            return Arc::new(UnavailableEngine);
        }
        self.engine.clone()
    }

    pub(crate) fn shutdown(&self) {
        self.engine.shutdown();
    }
}

pub(crate) fn start(app: &AppHandle) -> Transcribe {
    let launcher = Arc::new(ProcessLauncher::new(HelperCommand {
        program: helper_path(),
        args: Vec::new(),
    }));
    let offer = offer_of(OfferParams {
        os: std::env::consts::OS,
        arch: std::env::consts::ARCH,
        is_helper_present: launcher.is_present(),
    });
    let Setup {
        dir,
        source,
        manifest,
    } = setup();
    let model = ModelManager::new(ModelParams {
        dir,
        manifest,
        offer,
        source,
        events: Arc::new(events::TauriEvents(app.clone())),
        disk: Arc::new(StorageDisk),
        pause: Arc::new(Sleep),
    });
    let engine = Arc::new(engine::WhisperEngine::new(model.clone(), launcher));
    model.begin();
    Transcribe { model, engine }
}
