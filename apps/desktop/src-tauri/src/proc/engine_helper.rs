use std::io::{self, Read};
use std::path::PathBuf;
use std::process::{ChildStdin, ChildStdout};

use crate::aux_spawn::{tag_spawn, SpawnKind, SpawnTag};
use crate::proc::ledger::{self, LedgerContext};
use crate::proc::program::program;
use crate::proc::spawn::{spawn_command, StdinMode};
use crate::proc::tree::Started;

#[derive(Debug, Clone, PartialEq, Eq)]
pub(crate) struct HelperCommand {
    pub program: PathBuf,
    pub args: Vec<String>,
}

#[cfg(debug_assertions)]
fn overridden(variable: &str) -> Option<PathBuf> {
    std::env::var_os(variable).map(PathBuf::from)
}

#[cfg(not(debug_assertions))]
fn overridden(_variable: &str) -> Option<PathBuf> {
    None
}

fn beside(exe: Option<PathBuf>, name: &str) -> PathBuf {
    exe.and_then(|exe| exe.parent().map(|dir| dir.join(name)))
        .unwrap_or_else(|| PathBuf::from(name))
}

pub(crate) fn bundled_helper(name: &str, override_variable: &str) -> PathBuf {
    if let Some(path) = overridden(override_variable) {
        return path;
    }
    beside(std::env::current_exe().ok(), name)
}

pub(crate) struct HelperProcess {
    child: Started,
    stdin: Option<ChildStdin>,
    stdout: Option<ChildStdout>,
    tag: SpawnTag,
}

fn drain(mut stderr: impl Read + Send + 'static) {
    let drained = std::thread::Builder::new()
        .name("engine-helper-stderr".to_string())
        .spawn(move || {
            let _ = io::copy(&mut stderr, &mut io::sink());
        });
    if let Err(error) = drained {
        log::warn!("[transcribe] helper_stderr_not_drained reason={error}");
    }
}

pub(crate) fn start_helper(helper: &HelperCommand) -> io::Result<HelperProcess> {
    let mut command = program(&helper.program);
    command.args(&helper.args);
    let tag = tag_spawn(&mut command, SpawnKind::Probe);
    let mut child = spawn_command(&mut command, StdinMode::Piped)?;
    let stdin = child.stdin.take();
    let pipes = crate::proc::spawn::take_pipes(child)?;
    let pid = pipes.child.id();
    ledger::record(&tag, pid, LedgerContext::from_command(&command));
    drain(pipes.stderr);
    Ok(HelperProcess {
        child: pipes.child,
        stdin,
        stdout: Some(pipes.stdout),
        tag,
    })
}

impl HelperProcess {
    pub(crate) fn take_stdout(&mut self) -> Option<ChildStdout> {
        self.stdout.take()
    }

    pub(crate) fn stdin(&mut self) -> Option<&mut ChildStdin> {
        self.stdin.as_mut()
    }

    #[cfg(all(test, unix))]
    pub(crate) fn pid(&self) -> u32 {
        self.child.id()
    }

    pub(crate) fn stop(&mut self) {
        self.stdin = None;
        crate::logging::note_kill_failure("speech engine helper", self.child.kill());
        let _ = self.child.wait();
        ledger::forget(&self.tag.id);
    }
}

impl Drop for HelperProcess {
    fn drop(&mut self) {
        self.stop();
    }
}

#[cfg(all(test, unix))]
mod tests {
    use std::io::{Read, Write};

    use super::*;
    use crate::proc::reap::unix::test_support::is_gone;

    fn cat() -> HelperCommand {
        HelperCommand {
            program: PathBuf::from("/bin/cat"),
            args: Vec::new(),
        }
    }

    #[test]
    fn the_helper_echoes_what_it_is_sent() {
        let mut process = start_helper(&cat()).expect("start cat");
        process
            .stdin()
            .expect("stdin")
            .write_all(b"hello")
            .expect("write");
        let mut stdout = process.take_stdout().expect("stdout");
        let mut seen = [0_u8; 5];
        stdout.read_exact(&mut seen).expect("read");
        assert_eq!(&seen, b"hello");
    }

    #[test]
    fn the_helper_is_in_the_ledger_while_it_runs_and_gone_after_stop() {
        let mut process = start_helper(&cat()).expect("start cat");
        let spawn_id = process.tag.id.clone();
        assert!(ledger::holds(&spawn_id));
        let pid = process.pid();
        process.stop();
        assert!(!ledger::holds(&spawn_id));
        assert!(is_gone(pid));
    }

    #[test]
    fn dropping_the_handle_ends_the_process() {
        let process = start_helper(&cat()).expect("start cat");
        let pid = process.pid();
        drop(process);
        assert!(is_gone(pid));
    }

    #[test]
    fn a_bundled_helper_sits_beside_the_app_binary() {
        let exe = PathBuf::from("/Applications/Acme.app/Contents/MacOS/acme");
        assert_eq!(
            beside(Some(exe), "goodboy-transcribe"),
            PathBuf::from("/Applications/Acme.app/Contents/MacOS/goodboy-transcribe")
        );
        assert_eq!(
            beside(None, "goodboy-transcribe"),
            PathBuf::from("goodboy-transcribe")
        );
    }

    #[test]
    fn a_missing_program_is_an_error() {
        let missing = HelperCommand {
            program: PathBuf::from("/nonexistent/goodboy-transcribe"),
            args: Vec::new(),
        };
        assert!(start_helper(&missing).is_err());
    }
}
