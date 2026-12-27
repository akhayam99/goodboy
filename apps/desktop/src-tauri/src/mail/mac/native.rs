use std::process::Command;
use std::time::{Duration, Instant};

use super::access::access_of;
use super::bridge::{fault_of, silent, MacAccess, MacAsk, MacMail};
use super::talk::{end, is_offered, own_status, run, status, was_used, TalkFault};
use crate::mail::error::MailError;
use crate::proc::probe;

const OPEN_WAIT: Duration = Duration::from_secs(15);
const OPEN_POLL: Duration = Duration::from_millis(200);
const ALLOWED: i32 = 0;
const STATUS_WAIT: Duration = Duration::from_secs(5);

pub(crate) struct NativeMail;

fn absent() -> MailError {
    MailError::Refused("the Mail app exists on macOS only".to_string())
}

fn error_of(fault: TalkFault) -> MailError {
    match fault {
        TalkFault::Mail(number) => fault_of(number),
        TalkFault::TimedOut => MailError::Timeout("Mail".to_string()),
        TalkFault::NotStarted => MailError::MacMail("Goodboy Mail didn't start".to_string()),
        TalkFault::NoAnswer => silent(),
        TalkFault::Absent => absent(),
    }
}

fn access_now() -> Result<MacAccess, MailError> {
    if !is_offered() {
        return Ok(MacAccess::Unsupported);
    }
    if own_status(STATUS_WAIT) == Some(ALLOWED) {
        end();
        return Ok(MacAccess::Exposed);
    }
    status(STATUS_WAIT)
        .map(|status| access_of(Some(status)))
        .map_err(error_of)
}

fn open_hidden() -> Result<(), MailError> {
    let mut command = Command::new("/usr/bin/open");
    command.args(["-g", "-j", "-b", "com.apple.mail"]);
    let done = probe::run(command, Instant::now() + OPEN_WAIT).map_err(|_| silent())?;
    match done.code {
        Some(0) => Ok(()),
        _ => Err(MailError::MacMail("Mail didn't open".to_string())),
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
                return Err(MailError::MacMail("Mail didn't open".to_string()));
            }
            std::thread::sleep(OPEN_POLL);
        }
        Ok(true)
    }

    fn run(&self, ask: &MacAsk) -> Result<String, MailError> {
        run(ask.script, &ask.args, ask.limit)
            .map(|answer| answer.trim().to_string())
            .map_err(error_of)
    }
}
