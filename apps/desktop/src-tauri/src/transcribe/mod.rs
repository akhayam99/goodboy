pub(crate) mod commands;
pub(crate) mod diarize;
pub(crate) mod engine;
mod events;
pub(crate) mod link;
mod manifest;
pub(crate) mod model;
mod offer;
pub(crate) mod speaker_store;
mod speakers;
mod wire;

use std::sync::Arc;

use tauri::AppHandle;

use crate::local_model::{installed_manager, InstalledParams};
use crate::meeting_recorder::engine::{TranscriptionEngine, UnavailableEngine};
use crate::proc::engine_helper::{bundled_helper, HelperCommand};
use link::{HelperLauncher, ProcessLauncher};
use model::{plan_of, ModelManager, ModelState, WORDING};
use offer::{offer_of, OfferParams};

const HELPER_NAME: &str = "goodboy-transcribe";
const HELPER_OVERRIDE: &str = "GOODBOY_TRANSCRIBE_HELPER";
const MODEL_DIR: &str = "transcribe";
const SPEAKER_MODEL_DIR: &str = "transcribe-speaker";

pub(crate) struct Transcribe {
    model: ModelManager,
    engine: Arc<engine::WhisperEngine>,
    calls: Arc<speakers::CallTurns>,
}

fn open_store_connection() -> Result<rusqlite::Connection, speaker_store::StoreError> {
    let path = crate::db::resolve_db_path()
        .map_err(|error| speaker_store::StoreError(error.to_string()))?;
    crate::db::open_connection(&path).map_err(|error| speaker_store::StoreError(error.to_string()))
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
        self.calls.clone()
    }

    pub(crate) fn shutdown(&self) {
        self.engine.shutdown();
    }
}

pub(crate) fn start(app: &AppHandle) -> Transcribe {
    let launcher = Arc::new(ProcessLauncher::new(HelperCommand {
        program: bundled_helper(HELPER_NAME, HELPER_OVERRIDE),
        args: Vec::new(),
    }));
    let offer = offer_of(OfferParams {
        os: std::env::consts::OS,
        arch: std::env::consts::ARCH,
        is_helper_present: launcher.is_present(),
    });
    let model = installed_manager(InstalledParams {
        folder: MODEL_DIR.to_string(),
        plan: plan_of(manifest::current(), offer),
        wording: WORDING,
        events: Arc::new(events::TauriEvents(app.clone())),
    });
    let speaker = installed_manager(InstalledParams {
        folder: SPEAKER_MODEL_DIR.to_string(),
        plan: plan_of(manifest::speaker(), offer),
        wording: WORDING,
        events: Arc::new(events::LoggedSpeakerModelEvents),
    });
    let engine =
        Arc::new(engine::WhisperEngine::new(model.clone(), launcher).with_speaker(speaker.clone()));
    let calls = Arc::new(speakers::CallTurns::new(speakers::CallTurnsParams {
        engine: engine.clone(),
        diarizer: Arc::new(speakers::HelperDiarizer::new(engine.clone())),
        store: Arc::new(speaker_store::SqliteSpeakerStore::new(
            open_store_connection,
        )),
        events: Arc::new(events::TauriSpeakers(app.clone())),
    }));
    model.begin();
    speaker.begin();
    Transcribe {
        model,
        engine,
        calls,
    }
}
