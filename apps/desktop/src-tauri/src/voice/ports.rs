use super::types::{MicState, Readiness, Spoken, TranscriptPayload};

pub(crate) trait VoiceEvents: Send + Sync {
    fn transcript(&self, window_label: &str, payload: &TranscriptPayload);

    fn mic_state(&self, window_label: &str, state: MicState);
}

pub(crate) trait VoiceSpeech: Send + Sync {
    fn readiness(&self) -> Readiness;

    fn transcribe(&self, samples: Vec<f32>, language: &str) -> Result<Spoken, String>;
}
