use super::types::{ListenStatePayload, MicState, Readiness, Spoken, TranscriptPayload, Unheard};
use crate::transcribe::link::CommandRequest;

pub(crate) trait VoiceEvents: Send + Sync {
    fn transcript(&self, window_label: &str, payload: &TranscriptPayload);

    fn mic_state(&self, window_label: &str, state: MicState);

    fn level(&self, window_label: &str, level: f32);

    fn listen_state(&self, window_label: &str, payload: &ListenStatePayload);
}

pub(crate) trait ReplySound: Send + Sync {
    fn hush(&self);

    fn ms_to_quiet(&self) -> Option<i64>;
}

pub(crate) trait VoiceSpeech: Send + Sync {
    fn readiness(&self) -> Readiness;

    fn transcribe(&self, request: CommandRequest) -> Result<Spoken, Unheard>;

    fn warm(&self) {}
}
