use std::sync::{Arc, Mutex, MutexGuard};

use super::link::{HelperLauncher, HelperLink, LinkError};
use super::model::ModelManager;
use super::wire::{FailureReason, WireUtterance};
use crate::meeting_recorder::engine::{AudioWindow, EngineError, TranscriptionEngine, Utterance};

pub(crate) const AUTO_LANGUAGE: &str = "auto";
const STOPPED: &str = "Speech engine stopped";
const MAX_ATTEMPTS: usize = 2;

pub(crate) struct WhisperEngine {
    model: ModelManager,
    launcher: Arc<dyn HelperLauncher>,
    language: Mutex<String>,
    helper: Mutex<Option<Box<dyn HelperLink>>>,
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
            launcher,
            language: Mutex::new(AUTO_LANGUAGE.to_string()),
            helper: Mutex::new(None),
        }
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

    fn started(&self) -> Result<Box<dyn HelperLink>, EngineError> {
        let path = self
            .model
            .verified_path()
            .map_err(|fault| EngineError::Failed(fault.message))?;
        let mut link = self
            .launcher
            .launch()
            .map_err(|error| EngineError::Failed(describe(&error)))?;
        match link.load(&path) {
            Ok(()) => Ok(link),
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

    fn transcribe(&self, window: &AudioWindow) -> Result<Vec<Utterance>, EngineError> {
        if !self.is_ready() {
            return Err(EngineError::NotReady);
        }
        let language = self.language();
        let mut slot = lock(&self.helper);
        let mut last = EngineError::Failed(STOPPED.to_string());
        for _ in 0..MAX_ATTEMPTS {
            if slot.is_none() {
                *slot = Some(self.started()?);
            }
            let Some(link) = slot.as_mut() else {
                return Err(last);
            };
            match link.transcribe(window, &language) {
                Ok(reply) => return Ok(utterances_of(reply.utterances)),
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
