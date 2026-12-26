#[derive(Debug, thiserror::Error)]
pub(crate) enum SenderFailure {
    #[error("{0}")]
    Refused(String),
    #[error("{0}")]
    Network(String),
    #[error("{0}")]
    Timeout(String),
    #[error("{0}")]
    Failed(String),
}

impl SenderFailure {
    pub(crate) fn kind(&self) -> &'static str {
        match self {
            SenderFailure::Refused(_) => "refused",
            SenderFailure::Network(_) => "network",
            SenderFailure::Timeout(_) => "timeout",
            SenderFailure::Failed(_) => "failed",
        }
    }
}

crate::util::impl_error_serialize!(SenderFailure);

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_failure_crosses_as_a_kind_and_a_message() {
        let json = serde_json::to_value(SenderFailure::Timeout("too slow".into())).unwrap();
        assert_eq!(
            json,
            serde_json::json!({ "kind": "timeout", "message": "too slow" })
        );
    }
}
