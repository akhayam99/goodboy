use serde::Serialize;

use super::capture::Channel;
use super::error::RecorderError;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "kebab-case")]
pub(crate) enum RecorderState {
    Idle,
    Consenting,
    Recording,
    Paused,
    Stopping,
    Failed,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "kebab-case")]
pub(crate) enum ChannelStatus {
    Off,
    Capturing,
    Denied,
    Unavailable,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "kebab-case")]
pub(crate) enum FailureKind {
    PermissionDenied,
    NotAvailableHere,
    DeviceLost,
    CaptureFailed,
    NoWindow,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) enum SettingsPane {
    Microphone,
    ScreenRecording,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct Failure {
    pub kind: FailureKind,
    pub message: String,
    pub pane: Option<SettingsPane>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "kebab-case")]
pub(crate) enum EngineStatus {
    NotInstalled,
    Ready,
    Failed,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct RecorderSnapshot {
    pub state: RecorderState,
    pub revision: u64,
    pub meeting_key: Option<String>,
    pub elapsed_ms: u64,
    pub mic: ChannelStatus,
    pub system: ChannelStatus,
    pub failure: Option<Failure>,
    pub notice: Option<Failure>,
    pub has_heard_call: bool,
    pub engine: EngineStatus,
    pub segment_count: usize,
    pub is_capture_available: bool,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(crate) struct Channels {
    pub mic: ChannelStatus,
    pub system: ChannelStatus,
}

impl Channels {
    pub(crate) const OFF: Channels = Channels {
        mic: ChannelStatus::Off,
        system: ChannelStatus::Off,
    };

    pub(crate) fn is_capturing_any(&self) -> bool {
        self.mic == ChannelStatus::Capturing || self.system == ChannelStatus::Capturing
    }
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub(crate) struct Live {
    pub channels: Channels,
    pub notice: Option<Failure>,
}

#[derive(Debug, Clone, Copy)]
pub(crate) struct SnapshotExtras {
    pub engine: EngineStatus,
    pub segment_count: usize,
    pub is_capture_available: bool,
}

#[derive(Debug)]
pub(crate) struct Machine {
    state: RecorderState,
    revision: u64,
    meeting_key: Option<String>,
    elapsed_before_ms: u64,
    running_since_ms: Option<i64>,
    channels: Channels,
    failure: Option<Failure>,
    notice: Option<Failure>,
    has_heard_call: bool,
}

fn refuse(action: &str, state: RecorderState) -> RecorderError {
    RecorderError::Refused(format!(
        "{action} is refused while the recorder is {state:?}"
    ))
}

fn no_channel() -> RecorderError {
    RecorderError::Failed("no audio channel is capturing".to_string())
}

fn since(from_ms: Option<i64>, now_ms: i64) -> u64 {
    match from_ms {
        Some(from) => u64::try_from(now_ms.saturating_sub(from)).unwrap_or(0),
        None => 0,
    }
}

impl Machine {
    pub(crate) fn new() -> Self {
        Machine {
            state: RecorderState::Idle,
            revision: 0,
            meeting_key: None,
            elapsed_before_ms: 0,
            running_since_ms: None,
            channels: Channels::OFF,
            failure: None,
            notice: None,
            has_heard_call: false,
        }
    }

    pub(crate) fn state(&self) -> RecorderState {
        self.state
    }

    pub(crate) fn meeting_key(&self) -> Option<&str> {
        self.meeting_key.as_deref()
    }

    pub(crate) fn carried_elapsed_ms(&self, meeting_key: &str) -> u64 {
        let is_retry =
            self.state == RecorderState::Failed && self.meeting_key.as_deref() == Some(meeting_key);
        self.elapsed_before_ms * u64::from(is_retry)
    }

    fn changed(&mut self, state: RecorderState) {
        self.state = state;
        self.revision += 1;
    }

    fn reset(&mut self) {
        self.meeting_key = None;
        self.elapsed_before_ms = 0;
        self.running_since_ms = None;
        self.channels = Channels::OFF;
        self.failure = None;
        self.notice = None;
        self.has_heard_call = false;
        self.changed(RecorderState::Idle);
    }

    pub(crate) fn begin_consent(&mut self, meeting_key: &str) -> Result<(), RecorderError> {
        match self.state {
            RecorderState::Idle | RecorderState::Failed => {
                self.reset();
                self.meeting_key = Some(meeting_key.to_string());
                self.changed(RecorderState::Consenting);
                Ok(())
            }
            other => Err(refuse("ask for consent", other)),
        }
    }

    pub(crate) fn can_start(&self) -> Result<(), RecorderError> {
        match self.state {
            RecorderState::Idle | RecorderState::Consenting | RecorderState::Failed => Ok(()),
            other => Err(refuse("start", other)),
        }
    }

    pub(crate) fn start(
        &mut self,
        meeting_key: &str,
        live: Live,
        now_ms: i64,
    ) -> Result<(), RecorderError> {
        self.can_start()?;
        if !live.channels.is_capturing_any() {
            return Err(no_channel());
        }
        self.elapsed_before_ms = self.carried_elapsed_ms(meeting_key);
        self.meeting_key = Some(meeting_key.to_string());
        self.running_since_ms = Some(now_ms);
        self.channels = live.channels;
        self.notice = live.notice;
        self.failure = None;
        self.has_heard_call = false;
        self.changed(RecorderState::Recording);
        Ok(())
    }

    pub(crate) fn pause(&mut self, now_ms: i64) -> Result<(), RecorderError> {
        match self.state {
            RecorderState::Recording => {
                self.elapsed_before_ms += since(self.running_since_ms, now_ms);
                self.running_since_ms = None;
                self.channels = Channels::OFF;
                self.notice = None;
                self.changed(RecorderState::Paused);
                Ok(())
            }
            other => Err(refuse("pause", other)),
        }
    }

    pub(crate) fn resume(&mut self, live: Live, now_ms: i64) -> Result<(), RecorderError> {
        match self.state {
            RecorderState::Paused if live.channels.is_capturing_any() => {
                self.running_since_ms = Some(now_ms);
                self.channels = live.channels;
                self.notice = live.notice;
                self.changed(RecorderState::Recording);
                Ok(())
            }
            RecorderState::Paused => Err(no_channel()),
            other => Err(refuse("resume", other)),
        }
    }

    pub(crate) fn begin_stop(&mut self, now_ms: i64) -> Result<(), RecorderError> {
        match self.state {
            RecorderState::Recording | RecorderState::Paused => {
                self.elapsed_before_ms += since(self.running_since_ms, now_ms);
                self.running_since_ms = None;
                self.channels = Channels::OFF;
                self.has_heard_call = false;
                self.changed(RecorderState::Stopping);
                Ok(())
            }
            RecorderState::Consenting | RecorderState::Failed => {
                self.reset();
                Ok(())
            }
            other => Err(refuse("stop", other)),
        }
    }

    pub(crate) fn finish_stop(&mut self) -> Result<(), RecorderError> {
        match self.state {
            RecorderState::Stopping => {
                self.reset();
                Ok(())
            }
            other => Err(refuse("finish stopping", other)),
        }
    }

    pub(crate) fn fail(&mut self, failure: Failure, now_ms: i64) {
        self.elapsed_before_ms += since(self.running_since_ms, now_ms);
        self.running_since_ms = None;
        self.channels = Channels::OFF;
        self.notice = None;
        self.has_heard_call = false;
        self.failure = Some(failure);
        self.changed(RecorderState::Failed);
    }

    pub(crate) fn fail_for(&mut self, meeting_key: &str, failure: Failure, now_ms: i64) {
        if self.meeting_key.is_none() {
            self.meeting_key = Some(meeting_key.to_string());
        }
        self.fail(failure, now_ms);
    }

    pub(crate) fn lose_channel(
        &mut self,
        channel: Channel,
        status: ChannelStatus,
        notice: Failure,
    ) -> bool {
        match channel {
            Channel::Mic => self.channels.mic = status,
            Channel::System => self.channels.system = status,
        }
        self.notice = Some(notice);
        self.revision += 1;
        self.channels.is_capturing_any()
    }

    pub(crate) fn note_change(&mut self) {
        self.revision += 1;
    }

    pub(crate) fn note_call_heard(&mut self) -> bool {
        if self.state != RecorderState::Recording || self.has_heard_call {
            return false;
        }
        self.has_heard_call = true;
        self.revision += 1;
        true
    }

    pub(crate) fn snapshot(&self, now_ms: i64, extras: SnapshotExtras) -> RecorderSnapshot {
        RecorderSnapshot {
            state: self.state,
            revision: self.revision,
            meeting_key: self.meeting_key.clone(),
            elapsed_ms: self.elapsed_before_ms + since(self.running_since_ms, now_ms),
            mic: self.channels.mic,
            system: self.channels.system,
            failure: self.failure.clone(),
            notice: self.notice.clone(),
            has_heard_call: self.has_heard_call,
            engine: extras.engine,
            segment_count: extras.segment_count,
            is_capture_available: extras.is_capture_available,
        }
    }
}

#[cfg(test)]
mod tests;
