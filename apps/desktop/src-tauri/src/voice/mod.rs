pub(crate) mod commands;
mod commit;
mod error;
mod events;
mod ports;
mod session;
pub(crate) mod types;
pub(crate) mod whisper;

use std::sync::Arc;

use tauri::AppHandle;

pub(crate) use session::Captures;

pub(crate) fn start(app: &AppHandle) -> Arc<Captures> {
    Captures::new(session::CapturesParams {
        backend: crate::meeting_recorder::platform_backend(),
        speech: Arc::new(whisper::WhisperSpeech::new(app.clone())),
        events: Arc::new(events::TauriVoiceEvents(app.clone())),
        now_ms: crate::util::now_ms,
    })
}
