mod calls;
pub(crate) mod commands;
mod core;
mod events;
mod link;
mod manifest;
mod mic_watch;
mod output;
mod player;
mod silence;
mod voices;
mod wire;

use std::sync::mpsc::{channel, Receiver, RecvTimeoutError};
use std::sync::Arc;
use std::time::Instant;

use serde::Serialize;
use tauri::AppHandle;

use self::core::{Core, Msg, Ports, Post, Remote, Said};
use crate::local_model::{installed_manager, InstalledParams};
use crate::proc::engine_helper::{bundled_helper, HelperCommand};
use crate::util::MessageError;
use link::{Launcher, ProcessLauncher};
use manifest::is_language_code;
use output::Output;
use player::Player;
use silence::{Silence, Silent};
use voices::{plan_of, Installed, VoiceStatus, VoiceStore, WORDING};

const HELPER_NAME: &str = "goodboy-speak";
const HELPER_OVERRIDE: &str = "GOODBOY_SPEAK_HELPER";
const MODEL_DIR_PREFIX: &str = "reply-voice";
const UNSUPPORTED: &str = "The reply voice needs a Mac with Apple silicon and a macOS that says which apps use the microphone.";

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "kebab-case")]
pub(crate) enum Support {
    Supported,
    Unsupported,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct ReplyStatus {
    pub support: Support,
    pub voices: Vec<VoiceStatus>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub silence: Option<Silent>,
}

pub(crate) struct VoiceReply {
    remote: Option<Remote>,
    voices: VoiceStore,
    silence: Arc<Silence>,
}

pub(crate) fn support_of(os: &str, arch: &str, can_tell_mic: bool) -> Support {
    match os == "macos" && arch == "aarch64" && can_tell_mic {
        true => Support::Supported,
        false => Support::Unsupported,
    }
}

fn run(mut core: Core, inbox: Receiver<Msg>) {
    let started = Instant::now();
    loop {
        let heard = match core.wait(started.elapsed()) {
            Some(wait) => inbox.recv_timeout(wait),
            None => inbox.recv().map_err(|_| RecvTimeoutError::Disconnected),
        };
        let msg = match heard {
            Ok(Msg::Shutdown) | Err(RecvTimeoutError::Disconnected) => return,
            Ok(msg) => msg,
            Err(RecvTimeoutError::Timeout) => Msg::Tick,
        };
        core.handle(msg, started.elapsed());
    }
}

#[cfg(target_os = "macos")]
fn system_output() -> Box<dyn Output> {
    Box::new(output::system::SystemOutput)
}

#[cfg(not(target_os = "macos"))]
fn system_output() -> Box<dyn Output> {
    Box::new(output::NoOutput)
}

fn installed(app: &AppHandle, is_helper_present: bool) -> VoiceStore {
    let listed = match manifest::current() {
        Ok(manifest) => manifest.voices,
        Err(message) => {
            log::warn!("[speak] voices_unavailable reason={message}");
            Vec::new()
        }
    };
    let voices = listed
        .into_iter()
        .map(|voice| {
            let model = installed_manager(InstalledParams {
                folder: format!("{MODEL_DIR_PREFIX}-{}", voice.language),
                plan: plan_of(&voice, is_helper_present),
                wording: WORDING,
                events: Arc::new(events::TauriVoiceEvents {
                    app: app.clone(),
                    language: voice.language.clone(),
                    voice: voice.voice.clone(),
                }),
            });
            Installed {
                language: voice.language,
                voice: voice.voice,
                model,
            }
        })
        .collect();
    VoiceStore::new(voices)
}

fn started(app: &AppHandle) -> VoiceReply {
    let launcher = Arc::new(ProcessLauncher::new(HelperCommand {
        program: bundled_helper(HELPER_NAME, HELPER_OVERRIDE),
        args: Vec::new(),
    }));
    let voices = installed(app, launcher.is_present());
    voices.restore();
    let (sender, inbox) = channel();
    let post: Post = Arc::new(move |msg| sender.send(msg).is_ok());
    let notify = Arc::clone(&post);
    let player = Arc::new(Player::new(Box::new(move |played| {
        notify(Msg::Played(played));
    })));
    let silence = Arc::new(Silence::default());
    let ports = Ports {
        voices: Box::new(voices.clone()),
        events: Box::new(events::TauriReplyEvents(app.clone())),
        launcher,
        output: system_output(),
        player: Arc::clone(&player),
        mic: Box::new(mic_watch::SystemMicWatch(app.clone())),
        silence: Arc::clone(&silence),
        post: Arc::clone(&post),
    };
    let spawned = std::thread::Builder::new()
        .name("voice-reply".to_string())
        .spawn(move || run(Core::new(ports), inbox));
    let remote = match spawned {
        Ok(_) => Some(Remote { player, post }),
        Err(error) => {
            log::warn!("[speak] reply_voice_not_started reason={error}");
            None
        }
    };
    VoiceReply {
        remote,
        voices,
        silence,
    }
}

pub(crate) fn start(app: &AppHandle) -> VoiceReply {
    match support_of(
        std::env::consts::OS,
        std::env::consts::ARCH,
        mic_watch::can_tell(),
    ) {
        Support::Supported => started(app),
        Support::Unsupported => VoiceReply {
            remote: None,
            voices: VoiceStore::default(),
            silence: Arc::default(),
        },
    }
}

fn refused(message: &str) -> MessageError {
    MessageError::Refused(message.to_string())
}

impl VoiceReply {
    pub(crate) fn status(&self) -> ReplyStatus {
        let support = match self.remote {
            Some(_) => Support::Supported,
            None => Support::Unsupported,
        };
        ReplyStatus {
            support,
            voices: self.voices.statuses(),
            silence: self.silence.last(),
        }
    }

    pub(crate) fn speak(&self, said: Said) -> Result<(), MessageError> {
        let Some(remote) = self.remote.as_ref() else {
            return Err(refused(UNSUPPORTED));
        };
        if said.reply_id.is_empty() {
            return Err(refused("a spoken reply needs its id"));
        }
        if !is_language_code(&said.language) {
            return Err(refused("a language is a two letter code such as it or en"));
        }
        match remote.speak(said) {
            true => Ok(()),
            false => Err(MessageError::Failed(
                "the reply voice is not running".to_string(),
            )),
        }
    }

    pub(crate) fn stop(&self, window_label: &str) {
        if let Some(remote) = self.remote.as_ref() {
            remote.stop(window_label);
        }
    }

    pub(crate) fn hush(&self) {
        if let Some(remote) = self.remote.as_ref() {
            remote.hush();
        }
    }

    pub(crate) fn ms_to_quiet(&self) -> Option<i64> {
        self.remote.as_ref()?.player.ms_to_quiet()
    }

    pub(crate) fn shutdown(&self) {
        if let Some(remote) = self.remote.as_ref() {
            remote.shutdown();
        }
    }

    fn voice(&self, language: &str) -> Result<&Installed, MessageError> {
        if self.remote.is_none() {
            return Err(refused(UNSUPPORTED));
        }
        self.voices
            .find(language)
            .ok_or_else(|| refused("no voice speaks this language"))
    }

    fn status_of(&self, language: &str) -> Result<VoiceStatus, MessageError> {
        self.voices
            .status(language)
            .ok_or_else(|| refused("no voice speaks this language"))
    }

    pub(crate) fn download(&self, languages: &[String]) -> Result<Vec<VoiceStatus>, MessageError> {
        for language in languages {
            self.voice(language)?;
        }
        self.voices.download(languages);
        Ok(self.voices.statuses())
    }

    pub(crate) fn cancel_downloads(&self) -> Result<Vec<VoiceStatus>, MessageError> {
        if self.remote.is_none() {
            return Err(refused(UNSUPPORTED));
        }
        self.voices.cancel_downloads();
        Ok(self.voices.statuses())
    }

    pub(crate) fn remove(&self, language: &str) -> Result<VoiceStatus, MessageError> {
        let voice = self.voice(language)?;
        if let Some(remote) = self.remote.as_ref() {
            remote.forget(language);
        }
        voice.model.remove();
        self.status_of(language)
    }
}

#[cfg(test)]
mod tests;
