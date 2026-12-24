#[cfg(any(target_os = "macos", test))]
mod call_audio;
pub(crate) mod capture;
mod capture_move;
pub(crate) mod commands;
pub(crate) mod download;
pub(crate) mod engine;
mod error;
pub(crate) mod events;
mod failures;
mod line_removal;
#[cfg(target_os = "macos")]
mod mac_backend;
pub(crate) mod presence;
mod recorder;
#[cfg(any(target_os = "macos", test))]
mod resample;
pub(crate) mod state;
mod store;
#[cfg(any(target_os = "macos", test))]
mod tap_watch;
pub(crate) mod transcript;
mod watchdog;
mod windower;

use std::sync::Arc;

use tauri::AppHandle;

pub(crate) use recorder::Recorder;

pub(crate) fn platform_backend() -> Arc<dyn capture::CaptureBackend> {
    #[cfg(target_os = "macos")]
    {
        Arc::new(mac_backend::MacBackend)
    }
    #[cfg(not(target_os = "macos"))]
    {
        Arc::new(capture::UnavailableBackend)
    }
}

fn saved_transcripts() -> Arc<dyn transcript::TranscriptStore> {
    let store = store::SqliteTranscript::new(store::open_database);
    match store.reconcile(crate::util::now_ms()) {
        Ok(0) => {}
        Ok(count) => log::info!("[meeting_recorder] captures_reconciled count={count}"),
        Err(error) => log::warn!("[meeting_recorder] captures_not_reconciled reason={error:?}"),
    }
    Arc::new(store)
}

pub(crate) fn start_presence(app: &AppHandle) -> presence::PresenceService {
    let service = presence::PresenceService::new(
        presence::system_reader(),
        Arc::new(events::TauriEvents(app.clone())),
    );
    presence::spawn(service.clone());
    service
}

pub(crate) fn start_recorder(
    app: &AppHandle,
    engine: Arc<dyn engine::TranscriptionEngine>,
) -> Recorder {
    let recorder = Recorder::new(
        platform_backend(),
        engine,
        saved_transcripts(),
        Arc::new(events::TauriEvents(app.clone())),
    );
    watchdog::spawn(app.clone(), recorder.clone());
    recorder
}
