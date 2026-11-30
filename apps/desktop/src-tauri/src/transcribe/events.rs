use serde::Serialize;
use tauri::{AppHandle, Emitter};

use super::model::{ModelEvents, ModelSnapshot, ModelState};
use super::speakers::SpeakersEvents;

pub(crate) const MODEL_EVENT: &str = "transcribe-model";
pub(crate) const SPEAKERS_EVENT: &str = "transcribe-speakers";

pub(crate) struct TauriEvents(pub AppHandle);

impl ModelEvents for TauriEvents {
    fn publish(&self, snapshot: &ModelSnapshot) {
        if let Err(error) = self.0.emit(MODEL_EVENT, snapshot) {
            log::warn!("[transcribe] model_event_failed reason={error}");
        }
    }
}

pub(crate) struct LoggedSpeakerModelEvents;

impl ModelEvents for LoggedSpeakerModelEvents {
    fn publish(&self, snapshot: &ModelSnapshot) {
        if snapshot.state == ModelState::Failed {
            log::warn!(
                "[transcribe] speaker_model_failed kind={:?} reason={}",
                snapshot.failure,
                snapshot.message.as_deref().unwrap_or("")
            );
        }
    }
}

#[derive(Serialize, Clone)]
#[serde(rename_all = "camelCase")]
struct SpeakersMatched<'a> {
    capture_id: &'a str,
    speakers: usize,
}

pub(crate) struct TauriSpeakers(pub AppHandle);

impl SpeakersEvents for TauriSpeakers {
    fn matched(&self, capture_id: &str, speakers: usize) {
        let payload = SpeakersMatched {
            capture_id,
            speakers,
        };
        if let Err(error) = self.0.emit(SPEAKERS_EVENT, payload) {
            log::warn!("[transcribe] speakers_event_failed reason={error}");
        }
    }
}
