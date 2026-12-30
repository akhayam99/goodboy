use serde_json::{Map, Value};
use thiserror::Error;

use super::CreatedIssue;
use crate::integrations::failure::{HostFailure, HostFailureKind};

const MAX_REASON: usize = 240;
const SPOKEN_REASON: &str = "/extensions/userPresentableMessage";
const REASON_KEYS: [&str; 5] = [
    "errorMessages",
    "error_description",
    "message",
    "errors",
    "error",
];
const READ_ONLY_MARKERS: [&str; 7] = [
    "insufficient_scope",
    "insufficient scope",
    "scope does not match",
    "missing required scope",
    "invalid scope",
    "resource not accessible",
    "read-only",
];

#[derive(Debug, Clone, PartialEq, Eq, Error)]
pub enum NewIssueError {
    #[error("A task from here is already on its way.")]
    Busy,
    #[error("{} is already there.", .0.key)]
    AlreadyMade(CreatedIssue),
    #[error("{0}")]
    ReadOnly(String),
    #[error("{0}")]
    BadKey(String),
    #[error("{0}")]
    Denied(String),
    #[error("{0}")]
    RateLimited(String),
    #[error("{0}")]
    Refused(String),
    #[error("{0}")]
    Unreachable(String),
    #[error("{0}")]
    Unconfirmed(String),
}

impl NewIssueError {
    pub(crate) fn kind(&self) -> &'static str {
        match self {
            NewIssueError::Busy => "busy",
            NewIssueError::AlreadyMade(_) => "already_made",
            NewIssueError::ReadOnly(_) => "read_only",
            NewIssueError::BadKey(_) => "bad_key",
            NewIssueError::Denied(_) => "denied",
            NewIssueError::RateLimited(_) => "rate_limited",
            NewIssueError::Refused(_) => "refused",
            NewIssueError::Unreachable(_) => "unreachable",
            NewIssueError::Unconfirmed(_) => "unconfirmed",
        }
    }

    pub(crate) fn of_failure(failure: Option<HostFailure>, message: &str) -> Self {
        let Some(failure) = failure else {
            return NewIssueError::Unconfirmed(reason_of(message));
        };
        let detail = failure.detail.as_deref().unwrap_or(message);
        let reason = reason_of(detail);
        match failure.kind {
            HostFailureKind::BadCredentials | HostFailureKind::Denied if is_read_only(detail) => {
                NewIssueError::ReadOnly(reason)
            }
            HostFailureKind::BadCredentials => NewIssueError::BadKey(reason),
            HostFailureKind::Denied => NewIssueError::Denied(reason),
            HostFailureKind::NotFound => NewIssueError::Refused(reason),
            HostFailureKind::RateLimited => NewIssueError::RateLimited(reason),
            HostFailureKind::Network | HostFailureKind::Timeout => {
                NewIssueError::Unconfirmed(reason)
            }
            HostFailureKind::Failed => match failure.status {
                Some(status) if (400..500).contains(&status) => NewIssueError::Refused(reason),
                _ => NewIssueError::Unconfirmed(reason),
            },
        }
    }

    pub(crate) fn before_the_write(self) -> Self {
        match self {
            NewIssueError::Unconfirmed(reason) => NewIssueError::Unreachable(reason),
            other => other,
        }
    }
}

impl serde::Serialize for NewIssueError {
    fn serialize<S: serde::Serializer>(&self, serializer: S) -> Result<S::Ok, S::Error> {
        let mut map = Map::new();
        map.insert("kind".to_string(), Value::from(self.kind()));
        map.insert("message".to_string(), Value::from(self.to_string()));
        if let NewIssueError::AlreadyMade(issue) = self {
            map.insert("key".to_string(), Value::from(issue.key.as_str()));
            map.insert("url".to_string(), Value::from(issue.url.as_str()));
            map.insert(
                "isPersonLost".to_string(),
                Value::from(issue.is_person_lost),
            );
        }
        Value::Object(map).serialize(serializer)
    }
}

pub(crate) fn is_read_only(detail: &str) -> bool {
    let detail = detail.to_lowercase();
    READ_ONLY_MARKERS
        .iter()
        .any(|marker| detail.contains(marker))
}

fn text_in(value: &Value) -> Option<String> {
    match value {
        Value::String(text) => Some(text.trim().to_string()).filter(|text| !text.is_empty()),
        Value::Array(items) => items.iter().find_map(text_in),
        Value::Object(map) => value
            .pointer(SPOKEN_REASON)
            .and_then(text_in)
            .or_else(|| {
                REASON_KEYS
                    .iter()
                    .find_map(|key| map.get(*key).and_then(text_in))
            })
            .or_else(|| {
                map.iter().find_map(|(name, held)| match held {
                    Value::String(_) | Value::Array(_) => {
                        text_in(held).map(|text| format!("{name}: {text}"))
                    }
                    _ => None,
                })
            }),
        _ => None,
    }
}

pub(crate) fn reason_of(detail: &str) -> String {
    let said = serde_json::from_str::<Value>(detail)
        .ok()
        .and_then(|value| text_in(&value))
        .unwrap_or_else(|| detail.trim().to_string());
    let line = said.split_whitespace().collect::<Vec<_>>().join(" ");
    line.chars().take(MAX_REASON).collect()
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::integrations::failure::failure_of_status;

    fn kind_of(status: u16, detail: &str) -> &'static str {
        NewIssueError::of_failure(Some(failure_of_status(status, None, detail)), detail).kind()
    }

    #[test]
    fn a_clear_no_and_a_doubt_are_told_apart() {
        for (status, kind) in [
            (400, "refused"),
            (404, "refused"),
            (422, "refused"),
            (401, "bad_key"),
            (403, "denied"),
            (429, "rate_limited"),
            (500, "unconfirmed"),
            (503, "unconfirmed"),
        ] {
            assert_eq!(kind_of(status, "no"), kind, "{status}");
        }
        assert_eq!(NewIssueError::of_failure(None, "odd").kind(), "unconfirmed");
    }

    #[test]
    fn a_key_that_only_reads_is_named() {
        for (status, detail) in [
            (403, r#"{"error":"insufficient_scope","scope":"api"}"#),
            (401, r#"{"message":"Unauthorized; scope does not match"}"#),
            (403, "Resource not accessible by personal access token"),
        ] {
            assert_eq!(kind_of(status, detail), "read_only", "{detail}");
        }
    }

    #[test]
    fn a_reason_is_the_sentence_inside_the_answer() {
        for (detail, reason) in [
            (
                r#"{"message":{"title":["is too long"]}}"#,
                "title: is too long",
            ),
            (r#"{"message":"403 Forbidden"}"#, "403 Forbidden"),
            (
                r#"{"errorMessages":[],"errors":{"customfield_1":"Area is required."}}"#,
                "customfield_1: Area is required.",
            ),
            (
                r#"[{"message":"Forbidden","extensions":{"code":"X"}}]"#,
                "Forbidden",
            ),
            (
                r#"[{"message":"Bad","extensions":{"userPresentableMessage":"Say more"}}]"#,
                "Say more",
            ),
            ("  plain\n text ", "plain text"),
        ] {
            assert_eq!(reason_of(detail), reason);
        }
        assert_eq!(reason_of(&"a".repeat(900)).len(), MAX_REASON);
    }

    #[test]
    fn a_doubt_before_the_write_is_no_doubt() {
        let silent = NewIssueError::Unconfirmed("late".to_string()).before_the_write();
        assert_eq!(silent.kind(), "unreachable");
        assert_eq!(NewIssueError::Busy.before_the_write().kind(), "busy");
    }

    #[test]
    fn a_task_that_is_there_carries_its_key_on_the_wire() {
        let wire = serde_json::to_value(NewIssueError::AlreadyMade(CreatedIssue {
            key: "LED-231".to_string(),
            url: "link/LED-231".to_string(),
            is_person_lost: true,
        }))
        .expect("wire");
        assert_eq!(wire["kind"], "already_made");
        assert_eq!(wire["key"], "LED-231");
        assert_eq!(wire["url"], "link/LED-231");
        assert_eq!(wire["isPersonLost"], true);
        assert_eq!(wire["message"], "LED-231 is already there.");
    }
}
