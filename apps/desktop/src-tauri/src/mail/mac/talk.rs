use std::time::Duration;

use super::bridge::MacScript;

#[cfg_attr(not(target_os = "macos"), allow(dead_code))]
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(crate) enum TalkFault {
    Mail(i32),
    TimedOut,
    NotStarted,
    NoAnswer,
    Absent,
}

#[cfg_attr(not(target_os = "macos"), allow(dead_code))]
const TRIED_ON: [u32; 1] = [27];

#[cfg_attr(not(target_os = "macos"), allow(dead_code))]
fn major_of(version: &str) -> Option<u32> {
    version.split('.').next()?.parse().ok()
}

#[cfg(target_os = "macos")]
mod helper {
    use std::path::PathBuf;
    use std::process::Command;
    use std::sync::{LazyLock, Mutex};
    use std::time::Instant;

    use goodboy_mail_wire::client::{Line, LineError};
    use goodboy_mail_wire::launch::start;
    use goodboy_mail_wire::message::{Answer, Verb};
    use goodboy_mail_wire::place::{copy_in, ready, shipped_in};
    use goodboy_mail_wire::rule::{mail_rule, APP_ID};

    use super::{major_of, Duration, MacScript, TalkFault, TRIED_ON};
    use crate::app_platform::os_version;
    use crate::proc::probe;
    use crate::util::lock_or_recover;

    static LINE: Mutex<Option<Line>> = Mutex::new(None);

    fn shipped() -> Option<PathBuf> {
        let shipped = shipped_in(&std::env::current_exe().ok()?)?;
        shipped.is_dir().then_some(shipped)
    }

    fn folder() -> Option<PathBuf> {
        let home = std::env::home_dir()?;
        Some(home.join("Library/Application Support").join(APP_ID))
    }

    fn verb_of(script: MacScript) -> Verb {
        match script {
            MacScript::Accounts => Verb::Accounts,
            MacScript::Boxes => Verb::Boxes,
            MacScript::Newest => Verb::Newest,
            MacScript::Mails => Verb::Mails,
            MacScript::Open => Verb::Open,
            MacScript::Draft => Verb::Draft,
        }
    }

    fn fault_of(error: LineError) -> TalkFault {
        match error {
            LineError::TimedOut => TalkFault::TimedOut,
            LineError::Gone => TalkFault::NoAnswer,
            LineError::NotStarted | LineError::NoHello | LineError::OtherVersion => {
                TalkFault::NotStarted
            }
        }
    }

    fn open() -> Result<Line, TalkFault> {
        let (Some(shipped), Some(folder)) = (shipped(), folder()) else {
            return Err(TalkFault::Absent);
        };
        let rule = mail_rule();
        let copy = ready(&shipped, &folder, &rule).map_err(|error| {
            log::warn!("[mail] the mail helper is not ready: {error:?}");
            TalkFault::NotStarted
        })?;
        Line::open(&rule, |name| start(&copy, name)).map_err(|error| {
            log::warn!("[mail] the mail helper did not start: {error:?}");
            fault_of(error)
        })
    }

    fn ask(verb: Verb, args: &[String], limit: Duration) -> Result<Answer, TalkFault> {
        let mut held = lock_or_recover(&LINE);
        let mut line = match held.take().filter(|line| !line.is_gone()) {
            Some(line) => line,
            None => open()?,
        };
        match line.ask(verb, args, limit) {
            Ok(answer) => {
                *held = Some(line);
                Ok(answer)
            }
            Err(error) => {
                line.end();
                Err(fault_of(error))
            }
        }
    }

    fn is_tried_here() -> bool {
        static MAJOR: LazyLock<Option<u32>> = LazyLock::new(|| major_of(&os_version()?));
        MAJOR.is_some_and(|major| TRIED_ON.contains(&major))
    }

    pub(crate) fn is_offered() -> bool {
        is_tried_here() && shipped().is_some()
    }

    pub(crate) fn own_status(limit: Duration) -> Option<i32> {
        let mut command = Command::new(shipped()?.join("Contents/MacOS/goodboy-mail"));
        command.arg("--status");
        let said = probe::run(command, Instant::now() + limit).ok()?;
        said.stdout.trim().parse().ok()
    }

    pub(crate) fn end() {
        if let Some(line) = lock_or_recover(&LINE).take() {
            line.end();
        }
    }

    pub(crate) fn was_used() -> bool {
        lock_or_recover(&LINE).is_some() || folder().is_some_and(|folder| copy_in(&folder).exists())
    }

    pub(crate) fn status(limit: Duration) -> Result<i32, TalkFault> {
        match ask(Verb::State, &[], limit)? {
            Answer::Status(status) => Ok(status),
            _ => Err(TalkFault::NoAnswer),
        }
    }

    pub(crate) fn run(
        script: MacScript,
        args: &[String],
        limit: Duration,
    ) -> Result<String, TalkFault> {
        match ask(verb_of(script), args, limit)? {
            Answer::Text(text) => Ok(text),
            Answer::Fault(number) => Err(TalkFault::Mail(number)),
            Answer::Status(_) | Answer::Refused => Err(TalkFault::NoAnswer),
        }
    }
}

#[cfg(not(target_os = "macos"))]
mod helper {
    use super::{Duration, MacScript, TalkFault};

    pub(crate) fn is_offered() -> bool {
        false
    }

    pub(crate) fn was_used() -> bool {
        false
    }

    pub(crate) fn own_status(_limit: Duration) -> Option<i32> {
        None
    }

    pub(crate) fn end() {}

    pub(crate) fn status(_limit: Duration) -> Result<i32, TalkFault> {
        Err(TalkFault::Absent)
    }

    pub(crate) fn run(
        _script: MacScript,
        _args: &[String],
        _limit: Duration,
    ) -> Result<String, TalkFault> {
        Err(TalkFault::Absent)
    }
}

pub(crate) use helper::{end, is_offered, own_status, run, status, was_used};

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_button_shows_only_where_the_hand_test_passed() {
        assert_eq!(major_of("27.2"), Some(27));
        assert_eq!(major_of("27"), Some(27));
        assert!(!TRIED_ON.contains(&major_of("26.4.1").unwrap()));
        assert_eq!(major_of(""), None);
    }

    #[test]
    fn a_build_without_the_signed_helper_offers_nothing() {
        assert!(!is_offered());
        assert_eq!(own_status(Duration::from_secs(1)), None);
        end();
    }
}
