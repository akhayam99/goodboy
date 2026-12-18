use std::sync::{Arc, Mutex, MutexGuard};

use self::turn::{Kind, Turnstile};
use super::link::{CommandReply, CommandRequest, HelperLauncher, HelperLink, LinkError};
use super::model::ModelManager;
use super::wire::{FailureReason, WireHeard, WireUtterance};
use crate::meeting_recorder::engine::{AudioWindow, EngineError, TranscriptionEngine, Utterance};

mod turn;

pub(crate) const ROOM_MEASURED: bool = false;
pub(crate) const AUTO_LANGUAGE: &str = "auto";
const STOPPED: &str = "Speech engine stopped";
const MAX_ATTEMPTS: usize = 2;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum SpeakerState {
    Waiting,
    Loaded,
    Off,
}

struct Running {
    link: Box<dyn HelperLink>,
    speaker: SpeakerState,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub(crate) enum TurnsFault {
    Unavailable,
    Failed(String),
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub(crate) enum CommandFault {
    NotReady,
    Superseded,
    Failed(String),
}

pub(crate) struct WhisperEngine {
    model: ModelManager,
    speaker: Option<ModelManager>,
    launcher: Arc<dyn HelperLauncher>,
    language: Mutex<String>,
    heard_language: Mutex<Option<String>>,
    helper: Mutex<Option<Running>>,
    turnstile: Turnstile,
    can_hear_room: bool,
}

pub(crate) fn is_language_code(value: &str) -> bool {
    value == AUTO_LANGUAGE
        || (value.len() == 2
            && value
                .chars()
                .all(|character| character.is_ascii_lowercase()))
}

fn utterances_of(wire: Vec<WireUtterance>) -> Vec<Utterance> {
    wire.into_iter()
        .map(|utterance| Utterance {
            start_ms: utterance.start_ms,
            end_ms: utterance.end_ms,
            text: utterance.text,
        })
        .collect()
}

fn lock<T>(mutex: &Mutex<T>) -> MutexGuard<'_, T> {
    mutex
        .lock()
        .unwrap_or_else(|poisoned| poisoned.into_inner())
}

impl WhisperEngine {
    pub(crate) fn new(model: ModelManager, launcher: Arc<dyn HelperLauncher>) -> Self {
        WhisperEngine {
            model,
            speaker: None,
            launcher,
            language: Mutex::new(AUTO_LANGUAGE.to_string()),
            heard_language: Mutex::new(None),
            helper: Mutex::new(None),
            turnstile: Turnstile::default(),
            can_hear_room: ROOM_MEASURED,
        }
    }

    #[cfg(test)]
    pub(crate) fn with_room(mut self, can_hear_room: bool) -> Self {
        self.can_hear_room = can_hear_room;
        self
    }

    pub(crate) fn with_speaker(mut self, speaker: ModelManager) -> Self {
        self.speaker = Some(speaker);
        self
    }

    fn sync_speaker(&self, running: &mut Running) {
        if running.speaker != SpeakerState::Waiting {
            return;
        }
        let Some(speaker) = self.speaker.as_ref() else {
            running.speaker = SpeakerState::Off;
            return;
        };
        if !speaker.is_ready() {
            return;
        }
        let path = match speaker.verified_path() {
            Ok(path) => path,
            Err(fault) => {
                log::warn!(
                    "[transcribe] speaker_model_unusable reason={}",
                    fault.message
                );
                running.speaker = SpeakerState::Off;
                return;
            }
        };
        running.speaker = match running.link.load_speaker(&path, self.can_hear_room) {
            Ok(()) => SpeakerState::Loaded,
            Err(error) => {
                log::warn!(
                    "[transcribe] speaker_model_refused reason={}",
                    describe(&error)
                );
                SpeakerState::Off
            }
        };
    }

    pub(crate) fn speaker_turns(&self) -> Result<WireHeard, TurnsFault> {
        let mut slot = lock(&self.helper);
        let Some(running) = slot.as_mut() else {
            return Err(TurnsFault::Unavailable);
        };
        if running.speaker != SpeakerState::Loaded {
            return Err(TurnsFault::Unavailable);
        }
        match running.link.turns() {
            Ok(turns) => Ok(turns),
            Err(LinkError::Gone(message)) => {
                *slot = None;
                Err(TurnsFault::Failed(format!("{STOPPED}: {message}")))
            }
            Err(LinkError::Refused {
                reason: FailureReason::NotLoaded | FailureReason::Unsupported,
                ..
            }) => Err(TurnsFault::Unavailable),
            Err(LinkError::Refused { message, .. }) => Err(TurnsFault::Failed(message)),
        }
    }

    pub(crate) fn warm(&self) {
        if !self.is_ready() {
            return;
        }
        let _ = self.on_helper(|_| Ok::<(), LinkError>(()));
    }

    pub(crate) fn set_language(&self, language: &str) {
        *lock(&self.language) = language.to_string();
    }

    pub(crate) fn language(&self) -> String {
        lock(&self.language).clone()
    }

    pub(crate) fn shutdown(&self) {
        *lock(&self.helper) = None;
    }

    fn started(&self) -> Result<Running, EngineError> {
        let path = self
            .model
            .verified_path()
            .map_err(|fault| EngineError::Failed(fault.message))?;
        let mut link = self
            .launcher
            .launch()
            .map_err(|error| EngineError::Failed(describe(&error)))?;
        match link.load(&path) {
            Ok(()) => Ok(Running {
                link,
                speaker: SpeakerState::Waiting,
            }),
            Err(LinkError::Refused {
                reason: FailureReason::BadModel,
                ..
            }) => Err(EngineError::Failed(self.model.report_corrupt().message)),
            Err(error) => Err(EngineError::Failed(describe(&error))),
        }
    }
}

fn describe(error: &LinkError) -> String {
    match error {
        LinkError::Gone(message) => format!("{STOPPED}: {message}"),
        LinkError::Refused { message, .. } => format!("{STOPPED}: {message}"),
    }
}

impl TranscriptionEngine for WhisperEngine {
    fn is_ready(&self) -> bool {
        self.model.is_ready() && self.launcher.is_present()
    }

    fn take_language(&self) -> Option<String> {
        lock(&self.heard_language).take()
    }

    fn transcribe(&self, window: &AudioWindow) -> Result<Vec<Utterance>, EngineError> {
        if !self.is_ready() {
            return Err(EngineError::NotReady);
        }
        let language = self.language();
        let Ok(_turn) = self.turnstile.wait(Kind::Meeting) else {
            return Err(EngineError::Failed(STOPPED.to_string()));
        };
        let reply = self.on_helper(|running| {
            self.sync_speaker(running);
            running.link.transcribe(window, &language)
        })?;
        if reply.language.is_some() {
            *lock(&self.heard_language) = reply.language;
        }
        Ok(utterances_of(reply.utterances))
    }
}

impl WhisperEngine {
    pub(crate) fn transcribe_command(
        &self,
        request: CommandRequest,
    ) -> Result<CommandReply, CommandFault> {
        if !self.is_ready() {
            return Err(CommandFault::NotReady);
        }
        let kind = match request.is_partial {
            true => Kind::Partial,
            false => Kind::Final,
        };
        let Ok(_turn) = self.turnstile.wait(kind) else {
            return Err(CommandFault::Superseded);
        };
        self.on_helper(|running| running.link.command(&request))
            .map_err(|error| match error {
                EngineError::NotReady => CommandFault::NotReady,
                EngineError::Failed(message) => CommandFault::Failed(message),
            })
    }

    fn on_helper<T>(
        &self,
        mut call: impl FnMut(&mut Running) -> Result<T, LinkError>,
    ) -> Result<T, EngineError> {
        let mut slot = lock(&self.helper);
        let mut last = EngineError::Failed(STOPPED.to_string());
        for _ in 0..MAX_ATTEMPTS {
            if slot.is_none() {
                *slot = Some(self.started()?);
            }
            let Some(running) = slot.as_mut() else {
                return Err(last);
            };
            match call(running) {
                Ok(reply) => return Ok(reply),
                Err(LinkError::Gone(message)) => {
                    *slot = None;
                    last = EngineError::Failed(format!("{STOPPED}: {message}"));
                }
                Err(LinkError::Refused {
                    reason: FailureReason::BadModel,
                    ..
                }) => {
                    *slot = None;
                    return Err(EngineError::Failed(self.model.report_corrupt().message));
                }
                Err(LinkError::Refused {
                    reason: FailureReason::NotLoaded,
                    ..
                }) => {
                    *slot = None;
                    last = EngineError::Failed(format!("{STOPPED}: the model was not loaded"));
                }
                Err(LinkError::Refused { message, .. }) => {
                    return Err(EngineError::Failed(format!("{STOPPED}: {message}")));
                }
            }
        }
        Err(last)
    }
}

#[cfg(test)]
mod tests;
