use std::time::{Duration, Instant};

use serde::Serialize;

use crate::mail::error::MailError;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "lowercase")]
pub(crate) enum MacAccess {
    Ready,
    Closed,
    Unasked,
    Denied,
    Exposed,
    Unsupported,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash)]
pub(crate) enum MacScript {
    Alive,
    Accounts,
    Boxes,
    Fetch,
    Newest,
    Mails,
    Open,
    Draft,
}

impl MacScript {
    pub(crate) fn name(self) -> &'static str {
        match self {
            MacScript::Alive => "alive",
            MacScript::Accounts => "accounts",
            MacScript::Boxes => "boxes",
            MacScript::Fetch => "fetch",
            MacScript::Newest => "newest",
            MacScript::Mails => "mails",
            MacScript::Open => "open",
            MacScript::Draft => "draft",
        }
    }
}

pub(crate) struct MacAsk {
    pub script: MacScript,
    pub args: Vec<String>,
    pub limit: Duration,
}

pub(crate) trait MacMail: Send + Sync {
    fn access(&self) -> Result<MacAccess, MailError>;
    fn wake(&self) -> Result<bool, MailError>;
    fn run(&self, ask: &MacAsk) -> Result<String, MailError>;
    fn now(&self) -> Instant {
        Instant::now()
    }
}

pub(crate) fn denied() -> MailError {
    MailError::MacDenied("macOS didn't allow the use of Mail".to_string())
}

pub(crate) fn exposed() -> MailError {
    MailError::MacExposed("agents could use Mail too".to_string())
}

pub(crate) fn blocked_by(access: MacAccess) -> Result<(), MailError> {
    match access {
        MacAccess::Denied => Err(denied()),
        MacAccess::Exposed => Err(exposed()),
        _ => Ok(()),
    }
}

pub(crate) fn silent() -> MailError {
    MailError::MacMail("Mail didn't answer. Open Mail on this Mac and try again.".to_string())
}

pub(crate) fn loading() -> MailError {
    MailError::MacLoading("Mail is still bringing in your mail".to_string())
}

pub(crate) fn folder_gone() -> MailError {
    MailError::MacFolder("Mail didn't find this folder".to_string())
}

pub(crate) fn closed() -> MailError {
    MailError::MacClosed("Mail is closed".to_string())
}

pub(crate) fn busy() -> MailError {
    MailError::MacBusy("Mail is busy. Try again in a few minutes.".to_string())
}

pub(crate) fn fault_of(script: MacScript, number: i32) -> MailError {
    let is_about_the_account = matches!(script, MacScript::Accounts | MacScript::Boxes);
    match number {
        -1743 | -1744 => denied(),
        -600 | -609 => closed(),
        -1712 => MailError::Timeout("Mail".to_string()),
        -1728 | -1719 if is_about_the_account => {
            MailError::MacGone("Mail doesn't have this account any more".to_string())
        }
        -1728 => folder_gone(),
        -1719 => loading(),
        _ => MailError::MacMail(
            "Mail answered with an error. Quit Mail, open it and try again.".to_string(),
        ),
    }
}
