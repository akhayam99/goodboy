pub(crate) mod commands;
mod commit;
mod endpoint;
mod error;
mod events;
mod fn_key;
mod ports;
mod reply_sound;
mod session;
pub(crate) mod types;
pub(crate) mod whisper;

use std::sync::Arc;

use tauri::AppHandle;

pub(crate) use fn_key::{on_focus_changed as fn_key_focus_changed, start as start_fn_key};
pub(crate) use session::Captures;

pub(crate) fn is_meeting_recording(app: &AppHandle) -> bool {
    use crate::meeting_recorder::state::RecorderState;
    use tauri::Manager;
    app.try_state::<crate::meeting_recorder::Recorder>()
        .is_some_and(|recorder| {
            matches!(
                recorder.state().state,
                RecorderState::Recording | RecorderState::Paused
            )
        })
}

pub(crate) fn start(app: &AppHandle) -> Arc<Captures> {
    Captures::new(session::CapturesParams {
        backend: crate::meeting_recorder::platform_backend(),
        speech: Arc::new(whisper::WhisperSpeech::new(app.clone())),
        events: Arc::new(events::TauriVoiceEvents(app.clone())),
        reply: Arc::new(reply_sound::AppReplySound(app.clone())),
        now_ms: crate::util::now_ms,
        is_meeting_recording: {
            let app = app.clone();
            Arc::new(move || is_meeting_recording(&app))
        },
    })
}
