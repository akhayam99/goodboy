use thiserror::Error;

#[derive(Debug, Error, PartialEq, Eq)]
pub(crate) enum VoiceError {
    #[error("the microphone is blocked for Goodboy")]
    Denied,
    #[error("another window is using the microphone")]
    BusyInOtherWindow,
    #[error("the speech model is still downloading")]
    ModelDownloading,
    #[error("a meeting is being recorded")]
    MeetingRecording,
    #[error("the microphone is held for a command")]
    Holding,
    #[error("{0}")]
    Unavailable(String),
    #[error("this capture is not live")]
    UnknownCapture,
    #[error("the capture ended before the microphone opened")]
    Cancelled,
    #[error("a language is auto, it, en, es, fr or de")]
    InvalidLanguage,
    #[error("this capture belongs to another window")]
    WrongWindow,
    #[error("{0}")]
    Failed(String),
}

impl VoiceError {
    pub(crate) fn kind(&self) -> &'static str {
        match self {
            VoiceError::Denied => "denied",
            VoiceError::BusyInOtherWindow => "busy_in_other_window",
            VoiceError::ModelDownloading => "model_downloading",
            VoiceError::MeetingRecording => "meeting_recording",
            VoiceError::Holding => "holding",
            VoiceError::Unavailable(_) => "unavailable",
            VoiceError::UnknownCapture => "unknown_capture",
            VoiceError::Cancelled => "cancelled",
            VoiceError::InvalidLanguage => "invalid_language",
            VoiceError::WrongWindow => "wrong_window",
            VoiceError::Failed(_) => "failed",
        }
    }
}

crate::util::impl_error_serialize!(VoiceError);

#[cfg(test)]
mod tests {
    use super::VoiceError;
    use crate::integrations::http::test_support::assert_error_shape;

    #[test]
    fn every_error_serializes_to_a_kind_and_a_message() {
        for (error, kind) in [
            (VoiceError::Denied, "denied"),
            (VoiceError::BusyInOtherWindow, "busy_in_other_window"),
            (VoiceError::ModelDownloading, "model_downloading"),
            (VoiceError::MeetingRecording, "meeting_recording"),
            (VoiceError::Holding, "holding"),
            (VoiceError::Unavailable("no".to_string()), "unavailable"),
            (VoiceError::UnknownCapture, "unknown_capture"),
            (VoiceError::Cancelled, "cancelled"),
            (VoiceError::InvalidLanguage, "invalid_language"),
            (VoiceError::WrongWindow, "wrong_window"),
            (VoiceError::Failed("lost".to_string()), "failed"),
        ] {
            assert_error_shape(&error, kind);
        }
    }
}
