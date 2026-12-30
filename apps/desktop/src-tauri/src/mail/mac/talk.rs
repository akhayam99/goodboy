use std::time::Duration;

use super::bridge::MacScript;

#[cfg_attr(not(target_os = "macos"), allow(dead_code))]
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash)]
pub(crate) enum TalkFault {
    Mail(i32),
    TimedOut,
    NotStarted,
    NoAnswer,
    Absent,
}

#[cfg_attr(not(target_os = "macos"), allow(dead_code))]
const TRIED_ON: &[u32] = &[27];

#[cfg_attr(not(target_os = "macos"), allow(dead_code))]
fn major_of(version: &str) -> Option<u32> {
    version.split('.').next()?.parse().ok()
}

#[cfg(target_os = "macos")]
mod helper {
    use std::path::{Path, PathBuf};
    use std::process::Command;
    use std::sync::{LazyLock, Mutex};
    use std::time::Instant;

    use goodboy_mail_wire::caller::is_signed_as;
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
            MacScript::Alive => Verb::Alive,
            MacScript::Accounts => Verb::Accounts,
            MacScript::Boxes => Verb::Boxes,
            MacScript::Fetch => Verb::Fetch,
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

    pub(super) fn status_said_by(app: &Path, rule: &str, limit: Duration) -> Option<i32> {
        if !is_signed_as(app, rule) {
            return None;
        }
        let mut command = Command::new(app.join("Contents/MacOS/goodboy-mail"));
        command.arg("--status");
        let said = probe::run(command, Instant::now() + limit).ok()?;
        if said.code != Some(0) {
            return None;
        }
        said.stdout.trim().parse().ok()
    }

    pub(crate) fn own_status(limit: Duration) -> Option<i32> {
        status_said_by(&shipped()?, &mail_rule(), limit)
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
    fn the_major_version_is_the_first_number() {
        assert_eq!(major_of("27.2"), Some(27));
        assert_eq!(major_of("27"), Some(27));
        assert_eq!(major_of("26.4.1"), Some(26));
        assert_eq!(major_of(""), None);
    }

    #[cfg(target_os = "macos")]
    struct Folder(std::path::PathBuf);

    #[cfg(target_os = "macos")]
    impl Folder {
        fn new(name: &str) -> Self {
            let path =
                std::env::temp_dir().join(format!("goodboy-mail-{name}-{}", std::process::id()));
            std::fs::create_dir_all(&path).unwrap();
            Self(path)
        }
    }

    #[cfg(target_os = "macos")]
    impl Drop for Folder {
        fn drop(&mut self) {
            let _ = std::fs::remove_dir_all(&self.0);
        }
    }

    #[cfg(target_os = "macos")]
    fn app_that_says(folder: &std::path::Path, script: &str) -> std::path::PathBuf {
        use std::os::unix::fs::PermissionsExt;
        let app = folder.join("Goodboy Mail.app");
        let programs = app.join("Contents/MacOS");
        std::fs::create_dir_all(&programs).unwrap();
        let info = "<plist version=\"1.0\"><dict><key>CFBundleIdentifier</key><string>test.goodboy.status</string><key>CFBundleExecutable</key><string>goodboy-mail</string><key>CFBundlePackageType</key><string>APPL</string></dict></plist>";
        std::fs::write(app.join("Contents/Info.plist"), info).unwrap();
        let program = programs.join("goodboy-mail");
        std::fs::write(&program, script).unwrap();
        std::fs::set_permissions(&program, std::fs::Permissions::from_mode(0o755)).unwrap();
        let signed = std::process::Command::new("/usr/bin/codesign")
            .args(["--force", "--sign", "-"])
            .arg(&app)
            .output()
            .unwrap();
        assert!(signed.status.success(), "{:?}", signed.stderr);
        app
    }

    #[cfg(target_os = "macos")]
    #[test]
    fn a_helper_is_run_only_after_its_signature_is_checked() {
        use super::helper::status_said_by;
        let folder = Folder::new("checked");
        let ran = folder.0.join("ran");
        let script = format!("#!/bin/sh\ntouch '{}'\necho -1744\n", ran.display());
        let app = app_that_says(&folder.0, &script);
        let limit = Duration::from_secs(5);
        let ours = goodboy_mail_wire::rule::mail_rule();
        assert_eq!(status_said_by(&app, &ours, limit), None);
        assert!(!ran.exists());
        let test_rule = "identifier \"test.goodboy.status\"";
        assert_eq!(status_said_by(&app, test_rule, limit), Some(-1744));
        assert!(ran.exists());
    }

    #[cfg(target_os = "macos")]
    #[test]
    fn a_helper_that_fails_says_nothing_even_when_it_wrote_a_number() {
        use super::helper::status_said_by;
        let folder = Folder::new("failing");
        let app = app_that_says(&folder.0, "#!/bin/sh\necho -1744\nexit 3\n");
        let test_rule = "identifier \"test.goodboy.status\"";
        assert_eq!(
            status_said_by(&app, test_rule, Duration::from_secs(5)),
            None
        );
    }

    #[test]
    fn a_build_without_the_signed_helper_offers_nothing() {
        assert!(!is_offered());
        assert_eq!(own_status(Duration::from_secs(1)), None);
        end();
    }
}
