use std::process::Command;
use std::sync::Mutex;
use std::time::{Duration, Instant};

use super::access::mail_access;
use super::bridge::{fault_of, silent, MacAccess, MacAsk, MacMail};
use crate::mail::error::MailError;
use crate::proc::probe;
use crate::util::lock_or_recover;

const OPEN_WAIT: Duration = Duration::from_secs(15);
const OPEN_POLL: Duration = Duration::from_millis(200);

static ONE_AT_A_TIME: Mutex<()> = Mutex::new(());

pub(crate) struct NativeMail;

fn absent() -> MailError {
    MailError::Refused("the Mail app exists on macOS only".to_string())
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
    fn access(&self) -> MacAccess {
        mail_access()
    }

    fn wake(&self) -> Result<(), MailError> {
        match mail_access() {
            MacAccess::Closed => open_hidden()?,
            MacAccess::Unsupported => return Err(absent()),
            _ => return Ok(()),
        }
        let deadline = Instant::now() + OPEN_WAIT;
        while mail_access() == MacAccess::Closed {
            if Instant::now() >= deadline {
                return Err(MailError::MacMail("Mail didn't open".to_string()));
            }
            std::thread::sleep(OPEN_POLL);
        }
        Ok(())
    }

    fn run(&self, ask: &MacAsk) -> Result<String, MailError> {
        let _turn = lock_or_recover(&ONE_AT_A_TIME);
        match mail_access() {
            MacAccess::Closed => {
                return Err(MailError::MacMail("Mail is closed".to_string()));
            }
            MacAccess::Unsupported => return Err(absent()),
            _ => {}
        }
        let mut command = Command::new("/usr/bin/osascript");
        command
            .args(["-e", ask.script.text(), "--"])
            .args(&ask.args);
        let done = probe::run(command, Instant::now() + ask.limit).map_err(|_| silent())?;
        if done.timed_out {
            return Err(MailError::Timeout("Mail".to_string()));
        }
        match done.code {
            Some(0) => Ok(done.stdout),
            _ => Err(fault_of(&done.stderr)),
        }
    }
}
