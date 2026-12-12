use std::sync::Arc;

use super::diarize::{
    match_speakers, DiarizeError, Diarizer, Heard, MatchParams, Outcome, SpeakerTurn,
};
use super::engine::{TurnsFault, WhisperEngine};
use super::speaker_store::SpeakerStore;
use super::wire::WireTurn;
use crate::meeting_recorder::engine::{AudioWindow, EngineError, TranscriptionEngine, Utterance};

pub(crate) trait SpeakersEvents: Send + Sync {
    fn matched(&self, capture_id: &str, speakers: usize);
}

pub(crate) struct HelperDiarizer {
    engine: Arc<WhisperEngine>,
}

impl HelperDiarizer {
    pub(crate) fn new(engine: Arc<WhisperEngine>) -> Self {
        HelperDiarizer { engine }
    }
}

impl Diarizer for HelperDiarizer {
    fn turns(&self, _capture_id: &str) -> Result<Heard, DiarizeError> {
        let turns_of = |wire: Vec<WireTurn>| -> Vec<SpeakerTurn> {
            wire.into_iter()
                .map(|turn| SpeakerTurn {
                    start_ms: turn.start_ms,
                    end_ms: turn.end_ms,
                    speaker: turn.speaker,
                })
                .collect()
        };
        match self.engine.speaker_turns() {
            Ok(heard) if heard.turns.is_empty() && heard.room.is_empty() => {
                Err(DiarizeError::TooShort)
            }
            Ok(heard) => Ok(Heard {
                turns: turns_of(heard.turns),
                room: turns_of(heard.room),
            }),
            Err(TurnsFault::Unavailable) => Err(DiarizeError::Unavailable),
            Err(TurnsFault::Failed(message)) => Err(DiarizeError::Failed(message)),
        }
    }
}

struct Finisher {
    diarizer: Arc<dyn Diarizer>,
    store: Arc<dyn SpeakerStore>,
    events: Arc<dyn SpeakersEvents>,
}

impl Finisher {
    fn run(&self, capture_id: &str) -> Outcome {
        let outcome = match_speakers(MatchParams {
            capture_id,
            diarizer: self.diarizer.as_ref(),
            store: self.store.as_ref(),
        });
        match &outcome {
            Outcome::Matched { speakers } => {
                log::info!("[transcribe] speakers_matched speakers={speakers}");
                self.events.matched(capture_id, *speakers);
            }
            Outcome::Kept(error) => {
                log::info!("[transcribe] speakers_kept reason={error:?}");
            }
            Outcome::StoreFailed(message) => {
                log::warn!("[transcribe] speakers_store_failed reason={message}");
            }
            Outcome::Dropped => {
                log::info!("[transcribe] speakers_dropped");
            }
        }
        outcome
    }
}

pub(crate) struct CallTurns {
    engine: Arc<dyn TranscriptionEngine>,
    finisher: Arc<Finisher>,
}

pub(crate) struct CallTurnsParams {
    pub engine: Arc<dyn TranscriptionEngine>,
    pub diarizer: Arc<dyn Diarizer>,
    pub store: Arc<dyn SpeakerStore>,
    pub events: Arc<dyn SpeakersEvents>,
}

impl CallTurns {
    pub(crate) fn new(params: CallTurnsParams) -> Self {
        CallTurns {
            engine: params.engine,
            finisher: Arc::new(Finisher {
                diarizer: params.diarizer,
                store: params.store,
                events: params.events,
            }),
        }
    }

    #[cfg(test)]
    pub(crate) fn finish_now(&self, capture_id: &str) -> Outcome {
        self.finisher.run(capture_id)
    }
}

impl TranscriptionEngine for CallTurns {
    fn is_ready(&self) -> bool {
        self.engine.is_ready()
    }

    fn transcribe(&self, window: &AudioWindow) -> Result<Vec<Utterance>, EngineError> {
        self.engine.transcribe(window)
    }

    fn take_language(&self) -> Option<String> {
        self.engine.take_language()
    }

    fn call_ended(&self, meeting_key: &str) {
        self.engine.call_ended(meeting_key);
        let finisher = Arc::clone(&self.finisher);
        let capture_id = meeting_key.to_string();
        let spawned = std::thread::Builder::new()
            .name("transcribe-speakers".to_string())
            .spawn(move || {
                finisher.run(&capture_id);
            });
        if let Err(error) = spawned {
            log::warn!("[transcribe] speakers_not_started reason={error}");
        }
    }
}

#[cfg(test)]
mod tests;
