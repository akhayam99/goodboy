use serde::Serialize;

use crate::meeting_recorder::capture::SAMPLE_RATE;

pub(crate) const MAX_CAPTURE_SECONDS: usize = 30;
pub(crate) const MAX_CAPTURE_SAMPLES: usize = MAX_CAPTURE_SECONDS * SAMPLE_RATE as usize;
pub(crate) const MIN_SPEECH_SAMPLES: usize = SAMPLE_RATE as usize * 3 / 10;
pub(crate) const MAX_MUTED_INTERVALS: usize = 256;
pub(crate) const AUTO_LANGUAGE: &str = "auto";
pub(crate) const LANGUAGES: [&str; 6] = [AUTO_LANGUAGE, "it", "en", "es", "fr", "de"];

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "lowercase")]
pub(crate) enum MicState {
    Ready,
    Listening,
    Working,
    Blocked,
    Downloading,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct StartedCapture {
    pub capture_id: String,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct TranscriptPayload {
    pub capture_id: String,
    pub text: String,
    pub language: String,
    pub is_final: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub error: Option<String>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
pub(crate) struct MicStatePayload {
    pub state: MicState,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
#[cfg_attr(not(test), allow(dead_code))]
pub(crate) struct MutedInterval {
    pub started_at_ms: i64,
    pub ended_at_ms: i64,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub(crate) enum Readiness {
    Ready,
    Downloading,
    Unavailable(String),
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub(crate) struct Spoken {
    pub text: String,
    pub language: Option<String>,
}

pub(crate) fn is_voice_language(value: &str) -> bool {
    LANGUAGES.contains(&value)
}
