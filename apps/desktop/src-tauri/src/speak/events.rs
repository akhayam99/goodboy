use serde::Serialize;
use tauri::{AppHandle, Emitter};

use super::calls::ReplyNote;
use super::core::{ReplyEvents, ReplyState, Said};
use super::voices::VoiceStatus;
use crate::local_model::manager::{ModelEvents, ModelSnapshot};

pub(crate) const STATE_EVENT: &str = "voice-reply-state";
pub(crate) const MODEL_EVENT: &str = "voice-reply-model";

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct StatePayload<'a> {
    pub reply_id: &'a str,
    pub state: ReplyState,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub reason: Option<&'a str>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub note: Option<&'a ReplyNote>,
}

pub(crate) struct TauriReplyEvents(pub AppHandle);

impl ReplyEvents for TauriReplyEvents {
    fn state(
        &self,
        said: &Said,
        state: ReplyState,
        reason: Option<&str>,
        note: Option<&ReplyNote>,
    ) {
        let payload = StatePayload {
            reply_id: &said.reply_id,
            state,
            reason,
            note,
        };
        if let Err(error) = self.0.emit_to(&said.window_label, STATE_EVENT, payload) {
            log::warn!("[speak] state_event_failed reason={error}");
        }
    }
}

pub(crate) struct TauriVoiceEvents {
    pub app: AppHandle,
    pub language: String,
    pub voice: String,
}

impl ModelEvents for TauriVoiceEvents {
    fn publish(&self, snapshot: &ModelSnapshot) {
        let payload = VoiceStatus {
            language: self.language.clone(),
            voice: self.voice.clone(),
            model: snapshot.clone(),
        };
        if let Err(error) = self.app.emit(MODEL_EVENT, payload) {
            log::warn!("[speak] model_event_failed reason={error}");
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::speak::calls::NoteKind;
    use crate::util::wire_shape::assert_wire_value;

    #[test]
    fn the_state_payload_is_camel_case_and_leaves_out_an_empty_reason() {
        assert_wire_value(
            &StatePayload {
                reply_id: "r1",
                state: ReplyState::Speaking,
                reason: None,
                note: None,
            },
            serde_json::json!({ "replyId": "r1", "state": "speaking" }),
        );
        assert_wire_value(
            &StatePayload {
                reply_id: "r1",
                state: ReplyState::Speaking,
                reason: None,
                note: Some(&ReplyNote {
                    kind: NoteKind::Heard,
                    is_recording: false,
                    is_question: true,
                    app: Some("Acme Meet".to_string()),
                    is_on_speakers: true,
                }),
            },
            serde_json::json!({
                "replyId": "r1",
                "state": "speaking",
                "note": {
                    "kind": "heard",
                    "isRecording": false,
                    "isQuestion": true,
                    "app": "Acme Meet",
                    "isOnSpeakers": true
                }
            }),
        );
        assert_wire_value(
            &StatePayload {
                reply_id: "r1",
                state: ReplyState::Failed,
                reason: Some("no_output_device"),
                note: None,
            },
            serde_json::json!({
                "replyId": "r1",
                "state": "failed",
                "reason": "no_output_device"
            }),
        );
    }
}
