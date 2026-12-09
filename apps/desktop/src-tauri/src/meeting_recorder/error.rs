use thiserror::Error;

use super::transcript::StoreError;

#[derive(Debug, Error, PartialEq, Eq)]
pub(crate) enum RecorderError {
    #[error("{0}")]
    Refused(String),
    #[error("the transcription model is not installed yet")]
    EngineNotReady,
    #[error("{0}")]
    Failed(String),
}

impl RecorderError {
    pub(crate) fn kind(&self) -> &'static str {
        match self {
            RecorderError::Refused(_) => "refused",
            RecorderError::EngineNotReady => "engine_not_ready",
            RecorderError::Failed(_) => "failed",
        }
    }
}

impl From<StoreError> for RecorderError {
    fn from(error: StoreError) -> Self {
        match error {
            StoreError::MeetingGone => {
                RecorderError::Refused("this meeting was deleted".to_string())
            }
            StoreError::Refused(reason) => RecorderError::Refused(reason.to_string()),
            StoreError::Failed(reason) => {
                RecorderError::Failed(format!("the transcript store failed: {reason}"))
            }
        }
    }
}

crate::util::impl_error_serialize!(RecorderError);

#[cfg(test)]
mod tests {
    use super::RecorderError;
    use crate::integrations::http::test_support::assert_error_shape;

    #[test]
    fn every_error_serializes_to_a_kind_and_a_message() {
        for (error, kind) in [
            (RecorderError::Refused("busy".to_string()), "refused"),
            (RecorderError::EngineNotReady, "engine_not_ready"),
            (RecorderError::Failed("lost".to_string()), "failed"),
        ] {
            assert_error_shape(&error, kind);
        }
    }
}
