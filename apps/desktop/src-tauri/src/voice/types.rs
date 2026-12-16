use serde::Serialize;

use crate::meeting_recorder::capture::SAMPLE_RATE;

pub(crate) const MAX_CAPTURE_SECONDS: usize = 30;
pub(crate) const MAX_CAPTURE_SAMPLES: usize = MAX_CAPTURE_SECONDS * SAMPLE_RATE as usize;
pub(crate) const MIN_SPEECH_SAMPLES: usize = SAMPLE_RATE as usize * 3 / 10;
pub(crate) const MAX_MUTED_INTERVALS: usize = 256;
pub(crate) const AUTO_LANGUAGE: &str = "auto";
pub(crate) const LANGUAGES: [&str; 6] = [AUTO_LANGUAGE, "it", "en", "es", "fr", "de"];
pub(crate) const FALLBACK_PARTIAL_LANGUAGE: &str = "en";
pub(crate) const MAX_VOCABULARY_WORDS: usize = 96;
pub(crate) const MAX_VOCABULARY_CHARS: usize = 64;
pub(crate) const PARTIAL_EVERY_MS: u64 = 700;
pub(crate) const LEVEL_EVERY_MS: i64 = 100;
const LEVEL_GAIN: f32 = 4.0;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "lowercase")]
pub(crate) enum MicState {
    Ready,
    Listening,
    Working,
    Blocked,
    Downloading,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "lowercase")]
pub(crate) enum MicPermission {
    Granted,
    #[cfg(target_os = "macos")]
    Denied,
    #[cfg(target_os = "macos")]
    Undetermined,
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

#[derive(Debug, Clone, Copy, PartialEq, Serialize)]
pub(crate) struct LevelPayload {
    pub level: f32,
}

pub(crate) fn level_of(samples: &[f32]) -> f32 {
    if samples.is_empty() {
        return 0.0;
    }
    let power = samples.iter().map(|sample| sample * sample).sum::<f32>() / samples.len() as f32;
    let level = (power.sqrt() * LEVEL_GAIN).sqrt().min(1.0);
    (level * 100.0).round() / 100.0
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

#[derive(Debug, Clone, PartialEq, Eq)]
pub(crate) enum Unheard {
    Superseded,
    Failed(String),
}

pub(crate) fn vocabulary_of(words: Vec<String>) -> Vec<String> {
    words
        .into_iter()
        .map(|word| {
            word.trim()
                .chars()
                .take(MAX_VOCABULARY_CHARS)
                .collect::<String>()
        })
        .filter(|word| !word.is_empty())
        .take(MAX_VOCABULARY_WORDS)
        .collect()
}

pub(crate) fn partial_language(chosen: &str, heard: Option<&str>) -> String {
    if chosen != AUTO_LANGUAGE {
        return chosen.to_string();
    }
    heard
        .filter(|language| is_voice_language(language) && *language != AUTO_LANGUAGE)
        .unwrap_or(FALLBACK_PARTIAL_LANGUAGE)
        .to_string()
}

pub(crate) fn is_voice_language(value: &str) -> bool {
    LANGUAGES.contains(&value)
}
