use tauri::{AppHandle, Manager};

use super::ports::VoiceSpeech;
use super::types::{Readiness, Spoken, Unheard};
use crate::transcribe::engine::{CommandFault, WhisperEngine};
use crate::transcribe::link::CommandRequest;
use crate::transcribe::model::ModelState;
use crate::transcribe::Transcribe;

const NOT_READY: &str = "speech to text is not ready yet";

pub(crate) struct WhisperSpeech {
    app: AppHandle,
}

impl WhisperSpeech {
    pub(crate) fn new(app: AppHandle) -> Self {
        WhisperSpeech { app }
    }
}

pub(crate) fn hear(engine: &WhisperEngine, request: CommandRequest) -> Result<Spoken, Unheard> {
    match engine.transcribe_command(request) {
        Ok(reply) => Ok(Spoken {
            text: reply.text.trim().to_string(),
            language: reply.language,
            settled: reply.settled,
        }),
        Err(CommandFault::Superseded) => Err(Unheard::Superseded),
        Err(CommandFault::NotReady) => Err(Unheard::Failed(NOT_READY.to_string())),
        Err(CommandFault::Failed(message)) => Err(Unheard::Failed(message)),
    }
}

impl VoiceSpeech for WhisperSpeech {
    fn readiness(&self) -> Readiness {
        let Some(transcribe) = self.app.try_state::<Transcribe>() else {
            return Readiness::Unavailable(NOT_READY.to_string());
        };
        let snapshot = transcribe.model().snapshot();
        match snapshot.state {
            ModelState::Ready => Readiness::Ready,
            ModelState::Queued | ModelState::Verifying | ModelState::Downloading => {
                Readiness::Downloading
            }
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

    fn transcribe(&self, request: CommandRequest) -> Result<Spoken, Unheard> {
        let Some(transcribe) = self.app.try_state::<Transcribe>() else {
            return Err(Unheard::Failed(NOT_READY.to_string()));
        };
        hear(transcribe.engine(), request)
    }

    fn warm(&self) {
        let Some(transcribe) = self.app.try_state::<Transcribe>() else {
            return;
        };
        transcribe.engine().warm();
    }
}
