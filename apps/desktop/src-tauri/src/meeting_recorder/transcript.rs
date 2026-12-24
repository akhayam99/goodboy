use serde::Serialize;

use super::capture::Channel;
use super::capture_move::{MoveReceipt, MoveRequest};
use super::line_removal::{LineRemoval, RemoveOutcome, RemovedLines};

pub(crate) mod echo_text;
#[cfg(test)]
pub(crate) mod memory;

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct Segment {
    pub channel: Channel,
    pub start_ms: u64,
    pub end_ms: u64,
    pub text: String,
}

impl Segment {
    pub(crate) fn time_key(&self) -> (u64, u64, u8) {
        let channel_rank = match self.channel {
            Channel::Mic => 0,
            Channel::System => 1,
        };
        (self.start_ms, self.end_ms, channel_rank)
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(crate) enum CaptureState {
    Recording,
    Paused,
    Stopping,
    Stopped,
    Failed,
}

impl CaptureState {
    pub(crate) fn as_str(self) -> &'static str {
        match self {
            CaptureState::Recording => "recording",
            CaptureState::Paused => "paused",
            CaptureState::Stopping => "stopping",
            CaptureState::Stopped => "stopped",
            CaptureState::Failed => "failed",
        }
    }

    pub(crate) fn is_over(self) -> bool {
        matches!(self, CaptureState::Stopped | CaptureState::Failed)
    }
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub(crate) enum StoreError {
    MeetingGone,
    Refused(&'static str),
    Failed(String),
}

impl From<rusqlite::Error> for StoreError {
    fn from(error: rusqlite::Error) -> Self {
        StoreError::Failed(error.to_string())
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(crate) enum Written {
    Done,
    Dropped,
}

pub(crate) trait TranscriptStore: Send + Sync {
    fn open(&self, meeting_key: &str, at_ms: i64) -> Result<String, StoreError>;

    fn mark(
        &self,
        capture_id: &str,
        state: CaptureState,
        at_ms: i64,
    ) -> Result<Written, StoreError>;

    fn append(&self, capture_id: &str, segments: Vec<Segment>) -> Result<Written, StoreError>;

    fn abandon(&self, capture_id: &str) -> Result<(), StoreError>;

    fn set_language(
        &self,
        capture_id: &str,
        language: &str,
        at_ms: i64,
    ) -> Result<Written, StoreError>;

    fn segments(&self, meeting_key: &str) -> Result<Vec<Segment>, StoreError>;

    fn count(&self, meeting_key: &str) -> Result<usize, StoreError>;

    fn first_started_at(&self, meeting_key: &str) -> Result<Option<i64>, StoreError>;

    fn move_captures(&self, _request: &MoveRequest) -> Result<MoveReceipt, StoreError> {
        Err(StoreError::Refused("move_unsupported"))
    }

    fn undo_move(&self, _receipt: &MoveReceipt) -> Result<(), StoreError> {
        Err(StoreError::Refused("move_unsupported"))
    }

    fn remove_lines(&self, _request: &LineRemoval) -> Result<RemoveOutcome, StoreError> {
        Err(StoreError::Refused("line_removal_unsupported"))
    }

    fn restore_lines(&self, _removed: &RemovedLines) -> Result<bool, StoreError> {
        Err(StoreError::Refused("line_removal_unsupported"))
    }
}

#[cfg(test)]
mod tests {
    use super::Segment;
    use crate::meeting_recorder::capture::Channel;
    use crate::util::wire_shape::assert_wire_value;

    #[test]
    fn a_segment_wire_shape_is_camel_case() {
        assert_wire_value(
            &Segment {
                channel: Channel::Mic,
                start_ms: 2_000,
                end_ms: 3_000,
                text: "hello".to_string(),
            },
            serde_json::json!({
                "channel": "mic",
                "startMs": 2000,
                "endMs": 3000,
                "text": "hello",
            }),
        );
    }
}
