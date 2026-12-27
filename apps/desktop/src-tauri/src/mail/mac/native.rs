use std::process::Command;
use std::time::{Duration, Instant};

use super::access::access_of;
use super::bridge::{fault_of, silent, MacAccess, MacAsk, MacMail, MacScript};
use super::fault_log::tell;
use super::talk::{end, is_offered, own_status, run, status, was_used, TalkFault};
use crate::mail::error::MailError;
use crate::proc::probe;

const OPEN: &str = "/usr/bin/open";
const OPEN_WAIT: Duration = Duration::from_secs(15);
const OPEN_POLL: Duration = Duration::from_millis(200);
const STATUS_WAIT: Duration = Duration::from_secs(5);

pub(crate) struct NativeMail;

fn absent() -> MailError {
    MailError::Refused("the Mail app exists on macOS only".to_string())
}

fn error_of(script: MacScript, fault: TalkFault) -> MailError {
    match fault {
        TalkFault::Mail(number) => fault_of(script, number),
        TalkFault::TimedOut => MailError::Timeout("Mail".to_string()),
        TalkFault::NotStarted => MailError::MacMail(
            "macOS didn't start the mail helper. Restart the app and try again.".to_string(),
        ),
        TalkFault::NoAnswer => silent(),
        TalkFault::Absent => absent(),
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum OwnVerdict {
    Clean,
    Exposed,
    Unknown,
}

fn own_verdict(status: Option<i32>) -> OwnVerdict {
    match status {
        Some(-1743 | -1744 | -600) => OwnVerdict::Clean,
        Some(0) => OwnVerdict::Exposed,
        _ => OwnVerdict::Unknown,
    }
}

fn access_now() -> Result<MacAccess, MailError> {
    if !is_offered() {
        return Ok(MacAccess::Unsupported);
    }
    match own_verdict(own_status(STATUS_WAIT)) {
        OwnVerdict::Clean => {}
        OwnVerdict::Exposed => {
            end();
            return Ok(MacAccess::Exposed);
        }
        OwnVerdict::Unknown => {
            end();
            return Err(MailError::MacUnchecked(
                "the check of who may use Mail gave no answer".to_string(),
            ));
        }
    }
    status(STATUS_WAIT)
        .map(|status| access_of(Some(status)))
        .map_err(|fault| error_of(MacScript::Accounts, fault))
}

fn has_opened(program: &str, args: &[&str]) -> bool {
    let mut command = Command::new(program);
    command.args(args);
    probe::run(command, Instant::now() + OPEN_WAIT).is_ok_and(|done| done.code == Some(0))
}

pub(crate) fn open_settings(pane: &str) -> Result<(), MailError> {
    match has_opened(OPEN, &[pane]) {
        true => Ok(()),
        false => Err(MailError::Failed("System Settings didn't open".to_string())),
    }
}

fn not_opened() -> MailError {
    MailError::MacMail("Mail didn't open. Open it on this Mac and try again.".to_string())
}

fn open_hidden() -> Result<(), MailError> {
    match has_opened(OPEN, &["-g", "-j", "-b", "com.apple.mail"]) {
        true => Ok(()),
        false => Err(not_opened()),
    }
}

impl MacMail for NativeMail {
    fn access(&self) -> Result<MacAccess, MailError> {
        if is_offered() && !was_used() {
            return Ok(MacAccess::Unasked);
        }
        access_now()
    }

    fn wake(&self) -> Result<bool, MailError> {
        match access_now()? {
            MacAccess::Closed => open_hidden()?,
            MacAccess::Unsupported => return Err(absent()),
            _ => return Ok(false),
        }
        let deadline = Instant::now() + OPEN_WAIT;
        while access_now()? == MacAccess::Closed {
            if Instant::now() >= deadline {
                return Err(not_opened());
            }
            std::thread::sleep(OPEN_POLL);
        }
        Ok(true)
    }

    fn run(&self, ask: &MacAsk) -> Result<String, MailError> {
        run(ask.script, &ask.args, ask.limit)
            .map(|answer| answer.trim().to_string())
            .map_err(|fault| {
                tell(ask.script, fault);
                error_of(ask.script, fault)
            })
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[cfg(unix)]
    #[test]
    fn what_macos_refuses_to_open_is_not_called_open() {
        assert!(has_opened("/bin/sh", &["-c", "exit 0"]));
        assert!(!has_opened("/bin/sh", &["-c", "exit 1"]));
        assert!(!has_opened("/nowhere/open", &[]));
    }

    #[test]
    fn an_unknown_answer_about_goodboy_itself_stops_the_reading() {
        for known in [-1743, -1744, -600] {
            assert_eq!(own_verdict(Some(known)), OwnVerdict::Clean);
        }
        assert_eq!(own_verdict(Some(0)), OwnVerdict::Exposed);
        for unknown in [None, Some(-1), Some(1), Some(-1712)] {
            assert_eq!(own_verdict(unknown), OwnVerdict::Unknown, "{unknown:?}");
        }
    }
}
