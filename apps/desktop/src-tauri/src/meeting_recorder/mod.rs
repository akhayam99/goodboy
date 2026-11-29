#[cfg(any(target_os = "macos", test))]
mod call_audio;
pub(crate) mod capture;
pub(crate) mod commands;
#[cfg_attr(not(test), allow(dead_code))]
mod download;
mod engine;
mod error;
mod events;
mod failures;
#[cfg(target_os = "macos")]
mod mac_backend;
mod recorder;
#[cfg(any(target_os = "macos", test))]
mod resample;
mod state;
#[cfg(any(target_os = "macos", test))]
mod tap_watch;
mod transcript;
mod watchdog;
mod windower;

use std::sync::Arc;

use tauri::AppHandle;

pub(crate) use recorder::Recorder;

fn platform_backend() -> Arc<dyn capture::CaptureBackend> {
    #[cfg(target_os = "macos")]
    {
        Arc::new(mac_backend::MacBackend)
    }
    #[cfg(not(target_os = "macos"))]
    {
        Arc::new(capture::UnavailableBackend)
    }
}

pub(crate) fn start_recorder(app: &AppHandle) -> Recorder {
    let recorder = Recorder::new(
        platform_backend(),
        Arc::new(engine::UnavailableEngine),
        Arc::new(transcript::MemoryTranscript::default()),
        Arc::new(events::TauriEvents(app.clone())),
    );
    watchdog::spawn(app.clone(), recorder.clone());
    recorder
}
