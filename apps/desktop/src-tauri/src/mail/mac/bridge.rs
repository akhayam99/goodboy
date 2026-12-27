use std::time::Duration;

use serde::Serialize;

use crate::mail::error::MailError;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "lowercase")]
pub(crate) enum MacAccess {
    Ready,
    Closed,
    Unasked,
    Denied,
    Unsupported,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(crate) enum MacScript {
    Accounts,
    Boxes,
    Newest,
    Mails,
    Open,
    Draft,
}

impl MacScript {
    pub(crate) fn text(self) -> &'static str {
        match self {
            MacScript::Accounts => include_str!("scripts/accounts.applescript"),
            MacScript::Boxes => include_str!("scripts/boxes.applescript"),
            MacScript::Newest => include_str!("scripts/newest.applescript"),
            MacScript::Mails => include_str!("scripts/mails.applescript"),
            MacScript::Open => include_str!("scripts/open.applescript"),
            MacScript::Draft => include_str!("scripts/draft.applescript"),
        }
    }
}

pub(crate) struct MacAsk {
    pub script: MacScript,
    pub args: Vec<String>,
    pub limit: Duration,
}

pub(crate) trait MacMail: Send + Sync {
    fn access(&self) -> MacAccess;
    fn wake(&self) -> Result<bool, MailError>;
    fn run(&self, ask: &MacAsk) -> Result<String, MailError>;
}

pub(crate) fn denied() -> MailError {
    MailError::MacDenied("macOS didn't allow the use of Mail".to_string())
}

pub(crate) fn silent() -> MailError {
    MailError::MacMail("Mail didn't answer".to_string())
}

pub(crate) fn closed() -> MailError {
    MailError::MacClosed("Mail is closed".to_string())
}

pub(crate) fn fault_of(stderr: &str) -> MailError {
    let has = |code: &str| stderr.contains(&format!("({code})"));
    if has("-1743") {
        return denied();
    }
    if has("-600") || has("-609") {
        return closed();
    }
    if has("-1712") {
        return MailError::Timeout("Mail".to_string());
    }
    if has("-1728") || has("-1719") {
        return MailError::MacGone("Mail doesn't have this account any more".to_string());
    }
    silent()
}
