use std::io::BufWriter;
use std::path::Path;
use std::sync::mpsc::{channel, Receiver, RecvTimeoutError};
use std::time::Duration;

use super::wire::{
    read_response, write_request, FailureReason, Request, Response, WireChannel, WireHeard,
    WireUtterance,
};
use crate::meeting_recorder::capture::Channel;
use crate::meeting_recorder::engine::AudioWindow;
use crate::proc::engine_helper::{start_helper, HelperCommand, HelperProcess};

pub(crate) const DECODE_TIMEOUT: Duration = Duration::from_secs(300);
pub(crate) const LOAD_TIMEOUT: Duration = Duration::from_secs(120);
pub(crate) const COMMAND_TIMEOUT: Duration = Duration::from_secs(20);

#[derive(Debug, Clone, PartialEq, Eq)]
pub(crate) enum LinkError {
    Gone(String),
    Refused {
        reason: FailureReason,
        message: String,
    },
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub(crate) struct Reply {
    pub language: Option<String>,
    pub utterances: Vec<WireUtterance>,
}

pub(crate) type LanguageWords = std::collections::BTreeMap<String, Vec<String>>;

#[derive(Debug, Clone, PartialEq)]
pub(crate) struct CommandRequest {
    pub samples: Vec<f32>,
    pub language: String,
    pub vocabulary: Vec<String>,
    pub words: LanguageWords,
    pub offered: Vec<String>,
    pub settled: Option<String>,
    pub is_partial: bool,
}

#[derive(Debug, Clone, PartialEq)]
pub(crate) struct CommandReply {
    pub text: String,
    pub language: Option<String>,
    pub language_probability: f32,
    pub settled: Option<String>,
}

fn no_command() -> LinkError {
    LinkError::Refused {
        reason: FailureReason::Unsupported,
        message: "this speech engine has no command mode".to_string(),
    }
}

fn no_speakers() -> LinkError {
    LinkError::Refused {
        reason: FailureReason::Unsupported,
        message: "this speech engine has no speaker model".to_string(),
    }
}

pub(crate) trait HelperLink: Send {
    fn load(&mut self, model_path: &Path) -> Result<(), LinkError>;

    fn transcribe(&mut self, window: &AudioWindow, language: &str) -> Result<Reply, LinkError>;

    fn command(&mut self, _request: &CommandRequest) -> Result<CommandReply, LinkError> {
        Err(no_command())
    }

    fn load_speaker(&mut self, _model_path: &Path, _can_hear_room: bool) -> Result<(), LinkError> {
        Err(no_speakers())
    }

    fn turns(&mut self) -> Result<WireHeard, LinkError> {
        Err(no_speakers())
    }
}

pub(crate) trait HelperLauncher: Send + Sync {
    fn is_present(&self) -> bool;

    fn launch(&self) -> Result<Box<dyn HelperLink>, LinkError>;
}

enum Inbox {
    Frame(Response),
    Closed,
}

pub(crate) struct ProcessLink {
    process: HelperProcess,
    inbox: Receiver<Inbox>,
    next_id: u64,
    decode_timeout: Duration,
    load_timeout: Duration,
}

pub(crate) struct ProcessLauncher {
    command: HelperCommand,
    decode_timeout: Duration,
    load_timeout: Duration,
}

impl ProcessLauncher {
    pub(crate) fn new(command: HelperCommand) -> Self {
        ProcessLauncher {
            command,
            decode_timeout: DECODE_TIMEOUT,
            load_timeout: LOAD_TIMEOUT,
        }
    }

    #[cfg(test)]
    pub(crate) fn with_timeouts(mut self, decode: Duration, load: Duration) -> Self {
        self.decode_timeout = decode;
        self.load_timeout = load;
        self
    }
}

fn wire_channel(channel: Channel) -> WireChannel {
    match channel {
        Channel::Mic => WireChannel::Mic,
        Channel::System => WireChannel::System,
    }
}

fn read_frames(mut stdout: impl std::io::Read, sender: std::sync::mpsc::Sender<Inbox>) {
    loop {
        match read_response(&mut stdout) {
            Ok(Some(response)) => {
                if sender.send(Inbox::Frame(response)).is_err() {
                    return;
                }
            }
            Ok(None) | Err(_) => {
                let _ = sender.send(Inbox::Closed);
                return;
            }
        }
    }
}

impl HelperLauncher for ProcessLauncher {
    fn is_present(&self) -> bool {
        self.command.program.is_file()
    }

    fn launch(&self) -> Result<Box<dyn HelperLink>, LinkError> {
        let mut process = start_helper(&self.command).map_err(|error| {
            LinkError::Gone(format!("the speech engine did not start: {error}"))
        })?;
        let Some(stdout) = process.take_stdout() else {
            return Err(LinkError::Gone(
                "the speech engine has no output".to_string(),
            ));
        };
        let (sender, inbox) = channel();
        let reader = std::thread::Builder::new()
            .name("engine-helper-reader".to_string())
            .spawn(move || read_frames(stdout, sender));
        if let Err(error) = reader {
            return Err(LinkError::Gone(format!(
                "the speech engine reader did not start: {error}"
            )));
        }
        Ok(Box::new(ProcessLink {
            process,
            inbox,
            next_id: 1,
            decode_timeout: self.decode_timeout,
            load_timeout: self.load_timeout,
        }))
    }
}

impl ProcessLink {
    fn call(
        &mut self,
        request: &Request,
        samples: &[f32],
        timeout: Duration,
    ) -> Result<Response, LinkError> {
        let id = request.id();
        let written = {
            let Some(stdin) = self.process.stdin() else {
                return Err(LinkError::Gone(
                    "the speech engine has no input".to_string(),
                ));
            };
            let mut writer = BufWriter::new(stdin);
            write_request(&mut writer, request, samples)
        };
        if let Err(error) = written {
            self.process.stop();
            return Err(LinkError::Gone(format!(
                "the speech engine stopped: {error}"
            )));
        }
        loop {
            match self.inbox.recv_timeout(timeout) {
                Ok(Inbox::Frame(response)) if response.id() == id => return Ok(response),
                Ok(Inbox::Frame(_)) => {}
                Ok(Inbox::Closed) | Err(RecvTimeoutError::Disconnected) => {
                    self.process.stop();
                    return Err(LinkError::Gone("the speech engine stopped".to_string()));
                }
                Err(RecvTimeoutError::Timeout) => {
                    self.process.stop();
                    return Err(LinkError::Gone(
                        "the speech engine stopped answering".to_string(),
                    ));
                }
            }
        }
    }

    fn take_id(&mut self) -> u64 {
        let id = self.next_id;
        self.next_id += 1;
        id
    }
}

impl HelperLink for ProcessLink {
    fn load(&mut self, model_path: &Path) -> Result<(), LinkError> {
        let request = Request::Load {
            id: self.take_id(),
            model_path: model_path.to_string_lossy().into_owned(),
        };
        match self.call(&request, &[], self.load_timeout)? {
            Response::Loaded { .. } => Ok(()),
            Response::Failed {
                reason, message, ..
            } => Err(LinkError::Refused { reason, message }),
            _ => Err(LinkError::Gone(
                "the speech engine answered out of turn".to_string(),
            )),
        }
    }

    fn transcribe(&mut self, window: &AudioWindow, language: &str) -> Result<Reply, LinkError> {
        let request = Request::Transcribe {
            id: self.take_id(),
            channel: wire_channel(window.channel),
            start_ms: window.start_ms,
            language: language.to_string(),
            sample_count: window.samples.len() as u32,
        };
        match self.call(&request, &window.samples, self.decode_timeout)? {
            Response::Utterances {
                language,
                utterances,
                ..
            } => Ok(Reply {
                language,
                utterances,
            }),
            Response::Failed {
                reason, message, ..
            } => Err(LinkError::Refused { reason, message }),
            _ => Err(LinkError::Gone(
                "the speech engine answered out of turn".to_string(),
            )),
        }
    }

    fn command(&mut self, request: &CommandRequest) -> Result<CommandReply, LinkError> {
        let wire = Request::Command {
            id: self.take_id(),
            language: request.language.clone(),
            sample_count: request.samples.len() as u32,
            vocabulary: request.vocabulary.clone(),
            words: request.words.clone(),
            offered: request.offered.clone(),
            settled: request.settled.clone(),
            is_partial: request.is_partial,
        };
        match self.call(
            &wire,
            &request.samples,
            self.decode_timeout.min(COMMAND_TIMEOUT),
        )? {
            Response::CommandText {
                text,
                language,
                language_probability,
                settled,
                ..
            } => Ok(CommandReply {
                text,
                language,
                language_probability,
                settled,
            }),
            Response::Failed {
                reason, message, ..
            } => Err(LinkError::Refused { reason, message }),
            _ => Err(LinkError::Gone(
                "the speech engine answered out of turn".to_string(),
            )),
        }
    }

    fn load_speaker(&mut self, model_path: &Path, can_hear_room: bool) -> Result<(), LinkError> {
        let request = Request::LoadSpeaker {
            id: self.take_id(),
            model_path: model_path.to_string_lossy().into_owned(),
            can_hear_room,
        };
        match self.call(&request, &[], self.load_timeout)? {
            Response::SpeakerLoaded { .. } => Ok(()),
            Response::Failed {
                reason, message, ..
            } => Err(LinkError::Refused { reason, message }),
            _ => Err(LinkError::Gone(
                "the speech engine answered out of turn".to_string(),
            )),
        }
    }

    fn turns(&mut self) -> Result<WireHeard, LinkError> {
        let request = Request::Turns { id: self.take_id() };
        match self.call(&request, &[], self.decode_timeout)? {
            Response::Turns { turns, room, .. } => Ok(WireHeard { turns, room }),
            Response::Failed {
                reason, message, ..
            } => Err(LinkError::Refused { reason, message }),
            _ => Err(LinkError::Gone(
                "the speech engine answered out of turn".to_string(),
            )),
        }
    }
}

#[cfg(all(test, unix))]
mod tests;
