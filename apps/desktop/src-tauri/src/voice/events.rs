use tauri::{AppHandle, Emitter};

use super::ports::VoiceEvents;
use super::types::{MicState, MicStatePayload, TranscriptPayload};

pub(crate) const TRANSCRIPT_EVENT: &str = "voice-transcript";
pub(crate) const MIC_STATE_EVENT: &str = "voice-mic-state";

pub(crate) struct TauriVoiceEvents(pub AppHandle);

impl VoiceEvents for TauriVoiceEvents {
    fn transcript(&self, window_label: &str, payload: &TranscriptPayload) {
        if let Err(error) = self.0.emit_to(window_label, TRANSCRIPT_EVENT, payload) {
            log::warn!("[voice] transcript_event_failed reason={error}");
        }
    }

    fn mic_state(&self, window_label: &str, state: MicState) {
        let payload = MicStatePayload { state };
        if let Err(error) = self.0.emit_to(window_label, MIC_STATE_EVENT, payload) {
            log::warn!("[voice] mic_state_event_failed reason={error}");
        }
    }
}
