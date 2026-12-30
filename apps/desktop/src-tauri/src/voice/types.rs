use serde::{Deserialize, Serialize};

use crate::meeting_recorder::capture::SAMPLE_RATE;
use crate::transcribe::link::LanguageWords;

pub(crate) const MAX_CAPTURE_SECONDS: usize = 30;
pub(crate) const MAX_CAPTURE_SAMPLES: usize = MAX_CAPTURE_SECONDS * SAMPLE_RATE as usize;
pub(crate) const MAX_HOLD_MS: i64 = 35_000;
pub(crate) const HOLD_CHECK_MS: u64 = 1_000;
pub(crate) const MIN_SPEECH_SAMPLES: usize = SAMPLE_RATE as usize * 3 / 10;
pub(crate) const MAX_MUTED_INTERVALS: usize = 256;
pub(crate) const AUTO_LANGUAGE: &str = "auto";
pub(crate) const LANGUAGES: [&str; 6] = [AUTO_LANGUAGE, "it", "en", "es", "fr", "de"];
pub(crate) const MAX_VOCABULARY_WORDS: usize = 128;
pub(crate) const MAX_VOCABULARY_CHARS: usize = 64;
pub(crate) const MAX_AWAITED: usize = 8;
pub(crate) const LAST_WORDS_MS: u64 = 260;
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
    pub committed: String,
    pub pending_words: String,
    pub language: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub settled: Option<String>,
    pub is_final: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub phrase: Option<PhraseInfo>,
    #[serde(skip_serializing_if = "std::ops::Not::not")]
    pub is_over_reply: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub error: Option<String>,
}

pub(crate) const LISTEN_QUIET_MS: i64 = 60_000;
pub(crate) const LISTEN_WORDLESS_MS: i64 = 10_000;
pub(crate) const LISTEN_STEP_MS: u64 = 100;
pub(crate) const LISTEN_WAIT_CAP_MS: i64 = 300_000;
pub(crate) const LISTEN_HOLD_SETTLE_MS: i64 = 400;

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct PhraseInfo {
    pub id: String,
    pub started_at_ms: i64,
    pub ended_at_ms: i64,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub(crate) struct StartedListening {
    pub listen_id: String,
    pub is_new: bool,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct ListeningStarted {
    pub listen_id: String,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "lowercase")]
pub(crate) enum ListenState {
    Listening,
    Paused,
    Stopped,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "snake_case")]
pub(crate) enum ListenStop {
    Quiet,
    Stopped,
    Blocked,
    DeviceLost,
    Moved,
    Meeting,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct ListenStatePayload {
    pub listen_id: String,
    pub state: ListenState,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub reason: Option<ListenStop>,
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
    pub settled: Option<String>,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub(crate) enum Unheard {
    Superseded,
    Failed(String),
}

#[derive(Debug, Clone, Default, PartialEq, Eq, Deserialize)]
pub(crate) struct Vocabulary {
    pub names: Vec<String>,
    #[serde(default)]
    pub words: LanguageWords,
}

#[derive(Debug, Clone, PartialEq, Eq, Deserialize)]
pub(crate) struct LanguageHints {
    pub offered: Vec<String>,
    pub settled: Option<String>,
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

pub(crate) fn words_of(words: LanguageWords) -> LanguageWords {
    words
        .into_iter()
        .filter(|(language, _)| is_spoken_language(language))
        .map(|(language, list)| (language, vocabulary_of(list)))
        .collect()
}

pub(crate) fn is_spoken_language(value: &str) -> bool {
    value != AUTO_LANGUAGE && is_voice_language(value)
}

pub(crate) fn is_voice_language(value: &str) -> bool {
    LANGUAGES.contains(&value)
}
