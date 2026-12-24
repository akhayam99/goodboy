use std::sync::Arc;

use serde::Serialize;

use super::core::{VoiceFault, VoicePaths, Voices};
use super::manifest::Voice;
use crate::local_model::manager::{ModelManager, ModelSnapshot, Plan, Wording};
use crate::local_model::queue::DownloadQueue;

pub(crate) const NO_VOICE: &str = "no_voice";
pub(crate) const NOT_DOWNLOADED: &str = "voice_not_downloaded";
pub(crate) const NOT_IN_BUILD: &str = "The reply voice is not part of this build.";

pub(crate) const WORDING: Wording = Wording {
    noun: "voice",
    damaged: "The voice is damaged. Download it again.",
    thread: "speak-voice",
};

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct VoiceStatus {
    pub language: String,
    pub voice: String,
    pub model: ModelSnapshot,
}

#[derive(Clone)]
pub(crate) struct Installed {
    pub language: String,
    pub voice: String,
    pub model: ModelManager,
}

#[derive(Clone, Default)]
pub(crate) struct VoiceStore {
    voices: Arc<Vec<Installed>>,
    downloads: DownloadQueue,
}

pub(crate) fn plan_of(voice: &Voice, is_helper_present: bool) -> Plan {
    let model = voice.voice.clone();
    if !is_helper_present {
        return Plan::NotOffered {
            model,
            message: NOT_IN_BUILD.to_string(),
        };
    }
    if let Err(message) = voice.validate() {
        return Plan::NotOffered { model, message };
    }
    if !voice.is_published {
        return Plan::Unpublished { model };
    }
    Plan::Files {
        model,
        specs: voice.specs(),
    }
}

impl Installed {
    fn status(&self) -> VoiceStatus {
        VoiceStatus {
            language: self.language.clone(),
            voice: self.voice.clone(),
            model: self.model.snapshot(),
        }
    }
}

impl VoiceStore {
    pub(crate) fn new(voices: Vec<Installed>) -> Self {
        VoiceStore {
            voices: Arc::new(voices),
            downloads: DownloadQueue::default(),
        }
    }

    pub(crate) fn find(&self, language: &str) -> Option<&Installed> {
        self.voices.iter().find(|voice| voice.language == language)
    }

    pub(crate) fn statuses(&self) -> Vec<VoiceStatus> {
        self.voices.iter().map(Installed::status).collect()
    }

    pub(crate) fn status(&self, language: &str) -> Option<VoiceStatus> {
        self.find(language).map(Installed::status)
    }

    pub(crate) fn download(&self, languages: &[String]) {
        let models = languages
            .iter()
            .filter_map(|language| self.find(language))
            .map(|voice| voice.model.clone())
            .collect();
        self.downloads.begin(models);
    }

    pub(crate) fn cancel_downloads(&self) {
        for voice in self.voices.iter() {
            voice.model.cancel();
        }
    }

    pub(crate) fn restore(&self) {
        for voice in self.voices.iter() {
            voice.model.restore();
        }
    }
}

impl Voices for VoiceStore {
    fn paths(&self, language: &str) -> Result<VoicePaths, VoiceFault> {
        let Some(voice) = self.find(language) else {
            return Err(VoiceFault {
                reason: NO_VOICE,
                message: format!("no voice speaks {language}"),
            });
        };
        let paths = voice.model.verified_paths().map_err(|fault| VoiceFault {
            reason: NOT_DOWNLOADED,
            message: fault.message,
        })?;
        let [model, tokenizer, speaker] = <[_; 3]>::try_from(paths).map_err(|_| VoiceFault {
            reason: NOT_DOWNLOADED,
            message: "the voice does not have its three files".to_string(),
        })?;
        Ok(VoicePaths {
            model,
            tokenizer,
            voice: speaker,
        })
    }

    fn report_damaged(&self, language: &str) {
        if let Some(voice) = self.find(language) {
            voice.model.report_corrupt();
        }
    }
}

#[cfg(test)]
mod tests;
