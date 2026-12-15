use std::sync::atomic::{AtomicU64, Ordering};

use tauri::{AppHandle, Manager};

use super::ports::VoiceSpeech;
use super::types::{Readiness, Spoken};
use crate::meeting_recorder::capture::Channel;
use crate::meeting_recorder::engine::{AudioWindow, TranscriptionEngine};
use crate::transcribe::model::ModelState;
use crate::transcribe::Transcribe;

const WINDOW_STEP_MS: u64 = 60_000;

pub(crate) struct WhisperSpeech {
    app: AppHandle,
    clock_ms: AtomicU64,
}

impl WhisperSpeech {
    pub(crate) fn new(app: AppHandle) -> Self {
        WhisperSpeech {
            app,
            clock_ms: AtomicU64::new(0),
        }
    }
}

impl VoiceSpeech for WhisperSpeech {
    fn readiness(&self) -> Readiness {
        let Some(transcribe) = self.app.try_state::<Transcribe>() else {
            return Readiness::Unavailable("speech to text is not ready yet".to_string());
        };
        let snapshot = transcribe.model().snapshot();
        match snapshot.state {
            ModelState::Ready => Readiness::Ready,
            ModelState::Verifying | ModelState::Downloading => Readiness::Downloading,
            ModelState::Idle => {
                transcribe.model().begin();
                Readiness::Downloading
            }
            ModelState::Failed => Readiness::Unavailable(
                snapshot
                    .message
                    .unwrap_or_else(|| "the speech model did not download".to_string()),
            ),
            ModelState::NotOffered | ModelState::Unpublished => {
                Readiness::Unavailable("speech to text is not available on this Mac".to_string())
            }
        }
    }

    fn transcribe(&self, samples: Vec<f32>, _language: &str) -> Result<Spoken, String> {
        let Some(transcribe) = self.app.try_state::<Transcribe>() else {
            return Err("speech to text is not ready yet".to_string());
        };
        let engine = transcribe.engine();
        let start_ms = self.clock_ms.fetch_add(WINDOW_STEP_MS, Ordering::SeqCst);
        let window = AudioWindow {
            channel: Channel::Mic,
            start_ms,
            samples,
        };
        let utterances = engine
            .transcribe(&window)
            .map_err(|error| format!("{error:?}"))?;
        let text = utterances
            .iter()
            .map(|utterance| utterance.text.trim())
            .filter(|text| !text.is_empty())
            .collect::<Vec<_>>()
            .join(" ");
        Ok(Spoken {
            text,
            language: engine.take_language(),
        })
    }
}
