use std::ffi::{OsStr, OsString};
use std::io::Write;
use std::path::{Path, PathBuf};
use std::process::{Child, Command, ExitStatus, Stdio};
use std::sync::mpsc;
use std::time::{Duration, Instant};

const NON_INTERACTIVE_EDITOR: &str = "true";
const BATCH_SSH_COMMAND: &str = "ssh -oBatchMode=yes";
const DENY_EXT_PROTOCOL: [&str; 2] = ["-c", "protocol.ext.allow=never"];
pub(crate) const END_OF_OPTIONS: &str = "--end-of-options";
const NO_TEXTCONV: &str = "--no-textconv";
const NO_DIFF_PROGRAMS: [&str; 2] = ["--no-ext-diff", NO_TEXTCONV];
const DIFF_VERBS: [&str; 6] = [
    "diff",
    "diff-tree",
    "diff-index",
    "diff-files",
    "log",
    "show",
];
const INHERITED_REPO_ENV: [&str; 3] = ["GIT_DIR", "GIT_WORK_TREE", "GIT_INDEX_FILE"];
const NETWORK_VERBS: [&str; 8] = [
    "fetch",
    "push",
    "pull",
    "ls-remote",
    "clone",
    "submodule",
    "lfs",
    "remote",
];
const READ_VERBS: [&str; 24] = [
    "status",
    "diff",
    "diff-tree",
    "diff-index",
    "diff-files",
    "log",
    "show",
    "show-ref",
    "rev-parse",
    "rev-list",
    "ls-files",
    "ls-tree",
    "cat-file",
    "for-each-ref",
    "merge-base",
    "describe",
    "blame",
    "grep",
    "name-rev",
    "check-ignore",
    "count-objects",
    "cherry",
    "shortlog",
    "reflog",
];
const KILL_GRACE: Duration = Duration::from_secs(1);
const CANCEL_POLL: Duration = Duration::from_millis(25);

pub(crate) const READ_TIMEOUT: Duration = Duration::from_secs(180);
pub(crate) const WRITE_TIMEOUT: Duration = Duration::from_secs(600);
pub(crate) const NETWORK_TIMEOUT: Duration = Duration::from_secs(1800);

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(crate) enum GitClass {
    Read,
    Write,
    Network,
}

impl GitClass {
    pub(crate) fn of_verb(verb: Option<&str>) -> Self {
        match verb {
            Some(verb) if NETWORK_VERBS.contains(&verb) => GitClass::Network,
            Some(verb) if READ_VERBS.contains(&verb) => GitClass::Read,
            _ => GitClass::Write,
        }
    }

    pub(crate) fn deadline(self) -> Duration {
        match self {
            GitClass::Read => READ_TIMEOUT,
            GitClass::Write => WRITE_TIMEOUT,
            GitClass::Network => NETWORK_TIMEOUT,
        }
    }
}

#[derive(Debug, thiserror::Error)]
pub(crate) enum GitError {
    #[error("{0}")]
    Spawn(#[from] std::io::Error),
    #[error("git {args} timed out after {secs}s")]
    Timeout {
        args: String,
        secs: u64,
        class: GitClass,
    },
    #[error("{message}")]
    Failed { message: String },
    #[error("git was stopped before it finished")]
    Cancelled,
    #[error("invalid utf-8 in git output")]
    InvalidUtf8,
}

impl GitError {
    fn kind(&self) -> &'static str {
        match self {
            GitError::Spawn(_) => "spawn",
            GitError::Timeout { .. } => "timeout",
            GitError::Failed { .. } => "failed",
            GitError::Cancelled => "cancelled",
            GitError::InvalidUtf8 => "invalid_utf8",
        }
    }
}

crate::util::impl_error_serialize!(GitError);

impl From<GitError> for std::io::Error {
    fn from(error: GitError) -> Self {
        match error {
            GitError::Spawn(inner) => inner,
            GitError::Timeout { .. } => std::io::Error::new(std::io::ErrorKind::TimedOut, error),
            other => std::io::Error::other(other),
        }
    }
}

#[derive(Debug)]
pub(crate) struct GitOutput {
    pub(crate) status: ExitStatus,
    pub(crate) stdout: Vec<u8>,
    pub(crate) stderr: Vec<u8>,
    pub(crate) input_error: Option<std::io::Error>,
}

impl GitOutput {
    pub(crate) fn success(&self) -> bool {
        self.status.success()
    }

    pub(crate) fn stdout_lossy(&self) -> String {
        String::from_utf8_lossy(&self.stdout).into_owned()
    }

    pub(crate) fn stderr_redacted(&self) -> String {
        crate::worktree::redact_credentials(&String::from_utf8_lossy(&self.stderr))
    }
}

pub(crate) fn run_with_timeout(command: Command, timeout: Duration) -> Result<GitOutput, GitError> {
    run_cancellable(command, timeout, None)
}

pub(crate) fn run_cancellable(
    command: Command,
    timeout: Duration,
    cancel_id: Option<&str>,
) -> Result<GitOutput, GitError> {
    let label = command.get_program().to_string_lossy().into_owned();
    execute(command, None, timeout, cancel_id).ok_or_timeout(label, timeout, GitClass::Network)
}

pub(crate) struct Git {
    binary: OsString,
    args: Vec<OsString>,
    cwd: Option<PathBuf>,
    envs: Vec<(OsString, OsString)>,
    removed: Vec<OsString>,
    login_env: bool,
    batch_auth: bool,
    push_block: bool,
    index_file: Option<PathBuf>,
    timeout: Option<Duration>,
    input: Option<Vec<u8>>,
    cancel_id: Option<String>,
}

impl Git {
    pub(crate) fn new() -> Self {
        Self::with_binary("git")
    }

    pub(crate) fn with_binary(binary: impl AsRef<OsStr>) -> Self {
        Self {
            binary: binary.as_ref().to_os_string(),
            args: Vec::new(),
            cwd: None,
            envs: Vec::new(),
            removed: Vec::new(),
            login_env: false,
            batch_auth: false,
            push_block: false,
            index_file: None,
            timeout: None,
            input: None,
            cancel_id: None,
        }
    }

    pub(crate) fn arg(mut self, arg: impl AsRef<OsStr>) -> Self {
        self.args.push(arg.as_ref().to_os_string());
        self
    }

    pub(crate) fn args<I, S>(mut self, args: I) -> Self
    where
        I: IntoIterator<Item = S>,
        S: AsRef<OsStr>,
    {
        self.args
            .extend(args.into_iter().map(|arg| arg.as_ref().to_os_string()));
        self
    }

    pub(crate) fn cwd(mut self, cwd: impl AsRef<Path>) -> Self {
        self.cwd = Some(cwd.as_ref().to_path_buf());
        self
    }

    pub(crate) fn env(mut self, key: impl AsRef<OsStr>, value: impl AsRef<OsStr>) -> Self {
        self.envs
            .push((key.as_ref().to_os_string(), value.as_ref().to_os_string()));
        self
    }

    pub(crate) fn env_remove(mut self, key: impl AsRef<OsStr>) -> Self {
        self.removed.push(key.as_ref().to_os_string());
        self
    }

    pub(crate) fn login_env(mut self) -> Self {
        self.login_env = true;
        self
    }

    pub(crate) fn index_file(mut self, path: impl AsRef<Path>) -> Self {
        self.index_file = Some(path.as_ref().to_path_buf());
        self
    }

    pub(crate) fn english(self) -> Self {
        self.env("LC_ALL", "C")
    }

    pub(crate) fn batch_auth(mut self) -> Self {
        self.batch_auth = true;
        self
    }

    #[cfg(test)]
    pub(crate) fn push_block(mut self) -> Self {
        self.push_block = true;
        self
    }

    pub(crate) fn timeout(mut self, timeout: Duration) -> Self {
        self.timeout = Some(timeout);
        self
    }

    pub(crate) fn cancel_id(mut self, id: Option<&str>) -> Self {
        self.cancel_id = id.map(str::to_string);
        self
    }

    pub(crate) fn input(mut self, input: impl Into<Vec<u8>>) -> Self {
        self.input = Some(input.into());
        self
    }

    fn label(&self) -> String {
        self.args
            .iter()
            .map(|arg| arg.to_string_lossy())
            .collect::<Vec<_>>()
            .join(" ")
    }

    fn verb_index(&self) -> Option<usize> {
        let mut args = self
            .args
            .iter()
            .map(|arg| arg.to_string_lossy())
            .enumerate();
        while let Some((index, arg)) = args.next() {
            if arg == "-c" || arg == "-C" {
                args.next();
                continue;
            }
            if arg.starts_with('-') {
                continue;
            }
            return Some(index);
        }
        None
    }

    fn verb(&self) -> Option<String> {
        self.verb_index()
            .map(|index| self.args[index].to_string_lossy().into_owned())
    }

    fn args_without_diff_programs(&self) -> Vec<OsString> {
        let mut args = self.args.clone();
        let Some(index) = self.verb_index() else {
            return args;
        };
        let verb = args[index].to_string_lossy().into_owned();
        if DIFF_VERBS.contains(&verb.as_str()) {
            args.splice(index + 1..index + 1, NO_DIFF_PROGRAMS.map(OsString::from));
        }
        if verb == "blame" {
            args.insert(index + 1, OsString::from(NO_TEXTCONV));
        }
        args
    }

    fn slow_label(&self) -> String {
        match self.verb() {
            Some(verb) if is_subcommand_name(&verb) => format!("git {verb}"),
            _ => "git".to_string(),
        }
    }

    fn class(&self) -> GitClass {
        GitClass::of_verb(self.verb().as_deref())
    }

    fn effective_timeout(&self) -> Duration {
        self.timeout.unwrap_or_else(|| self.class().deadline())
    }

    fn build(&self) -> Command {
        let binary = self.binary.to_string_lossy();
        let mut command = match self.login_env {
            true => crate::path_env::command_with_login_env(&binary),
            false => crate::path_env::command(&binary),
        };
        command
            .env("GIT_TERMINAL_PROMPT", "0")
            .env("GIT_EDITOR", NON_INTERACTIVE_EDITOR)
            .env("GIT_SEQUENCE_EDITOR", NON_INTERACTIVE_EDITOR);
        if self.batch_auth {
            command
                .env("GIT_ASKPASS", "")
                .env("SSH_ASKPASS", "")
                .env("GIT_SSH_COMMAND", BATCH_SSH_COMMAND);
        }
        for (key, value) in &self.envs {
            command.env(key, value);
        }
        for key in self.removed.iter().map(OsString::as_os_str) {
            command.env_remove(key);
        }
        for key in INHERITED_REPO_ENV {
            command.env_remove(key);
        }
        if let Some(index) = &self.index_file {
            command.env("GIT_INDEX_FILE", index);
        }
        if self.push_block {
            crate::turn::apply_push_block(&mut command);
        }
        command.args(DENY_EXT_PROTOCOL);
        if let Some(cwd) = &self.cwd {
            let git_use = match self.class() {
                GitClass::Read => crate::repo_trust::GitUse::Look,
                _ => crate::repo_trust::GitUse::Write,
            };
            let overrides = crate::repo_trust::untrusted_git_config(cwd, git_use);
            command.args(overrides.args).envs(overrides.envs);
        }
        command.args(self.args_without_diff_programs());
        if let Some(cwd) = &self.cwd {
            command.current_dir(cwd);
        }
        command
    }

    pub(crate) fn output(self) -> Result<GitOutput, GitError> {
        let timeout = self.effective_timeout();
        let class = self.class();
        let label = crate::worktree::redact_credentials(&self.label());
        let slow_label = self.slow_label();
        let command = self.build();
        crate::logging::timed(&slow_label, || {
            execute(command, self.input, timeout, self.cancel_id.as_deref())
                .ok_or_timeout(label, timeout, class)
                .map_err(explain_missing_git)
        })
    }

    pub(crate) fn stdout(self) -> Result<String, GitError> {
        let label = self.label();
        let output = self.output()?;
        if !output.success() {
            let message = format!("git {label} failed: {}", output.stderr_redacted());
            return Err(GitError::Failed {
                message: message.trim().to_string(),
            });
        }
        String::from_utf8(output.stdout).map_err(|_| GitError::InvalidUtf8)
    }

    pub(crate) fn into_command(self) -> Command {
        self.build()
    }

    pub(crate) fn spawn_streaming(self) -> std::io::Result<Child> {
        let mut command = self.build();
        command
            .stdin(Stdio::piped())
            .stdout(Stdio::piped())
            .stderr(Stdio::null());
        command.spawn()
    }
}

pub(crate) const GIT_MISSING_ON_WINDOWS: &str =
    "Git was not found. Install Git for Windows from git-scm.com, then restart Goodboy.";

fn explain_missing_git(error: GitError) -> GitError {
    if !cfg!(windows) {
        return error;
    }
    match error {
        GitError::Spawn(inner) if inner.kind() == std::io::ErrorKind::NotFound => GitError::Spawn(
            std::io::Error::new(std::io::ErrorKind::NotFound, GIT_MISSING_ON_WINDOWS),
        ),
        other => other,
    }
}

fn is_forbidden_ref_char(c: char) -> bool {
    matches!(c, '~' | '^' | ':' | '?' | '*' | '[' | '\\') || c.is_ascii_control()
}

pub(crate) fn ref_argument_problem(name: &str) -> Option<&'static str> {
    if name.is_empty() {
        return Some("empty");
    }
    if name.chars().any(char::is_whitespace) {
        return Some("whitespace");
    }
    if name.chars().any(is_forbidden_ref_char) {
        return Some("character");
    }
    if name.contains("..") {
        return Some("double-dot");
    }
    if name.contains("@{") {
        return Some("at-brace");
    }
    if name == "@" {
        return Some("lone-at");
    }
    if name.starts_with('-') {
        return Some("starts-with-dash");
    }
    None
}

fn is_subcommand_name(verb: &str) -> bool {
    verb.len() <= 24 && verb.chars().all(|c| c.is_ascii_alphanumeric() || c == '-')
}

enum Executed {
    Done(Result<GitOutput, std::io::Error>),
    TimedOut,
    Cancelled,
}

impl Executed {
    fn ok_or_timeout(
        self,
        label: String,
        timeout: Duration,
        class: GitClass,
    ) -> Result<GitOutput, GitError> {
        match self {
            Executed::Done(result) => result.map_err(GitError::Spawn),
            Executed::Cancelled => Err(GitError::Cancelled),
            Executed::TimedOut => Err(GitError::Timeout {
                args: label,
                secs: timeout.as_secs(),
                class,
            }),
        }
    }
}

fn execute(
    command: Command,
    input: Option<Vec<u8>>,
    timeout: Duration,
    cancel_id: Option<&str>,
) -> Executed {
    execute_honouring(
        command,
        input,
        timeout,
        cancel_id,
        crate::process_group::CAN_TERMINATE,
    )
}

fn execute_honouring(
    mut command: Command,
    input: Option<Vec<u8>>,
    timeout: Duration,
    cancel_id: Option<&str>,
    can_terminate: bool,
) -> Executed {
    crate::process_group::isolate(&mut command);
    command
        .stdin(match input {
            Some(_) => Stdio::piped(),
            None => Stdio::null(),
        })
        .stdout(Stdio::piped())
        .stderr(Stdio::piped());
    let mut child = match command.spawn() {
        Ok(child) => child,
        Err(error) => return Executed::Done(Err(error)),
    };
    let pid = child.id();
    let stdin = child.stdin.take();
    let (sender, receiver) = mpsc::channel();
    std::thread::spawn(move || {
        let writer = match (stdin, input) {
            (Some(mut pipe), Some(bytes)) => {
                Some(std::thread::spawn(move || pipe.write_all(&bytes)))
            }
            _ => None,
        };
        let waited = child.wait_with_output();
        let input_error = writer
            .and_then(|handle| handle.join().ok())
            .and_then(Result::err);
        let _ = sender.send(waited.map(|output| GitOutput {
            status: output.status,
            stdout: output.stdout,
            stderr: output.stderr,
            input_error,
        }));
    });
    let deadline = Instant::now() + timeout;
    loop {
        let remaining = deadline.saturating_duration_since(Instant::now());
        let slice = match cancel_id {
            Some(_) if can_terminate => remaining.min(CANCEL_POLL),
            _ => remaining,
        };
        match receiver.recv_timeout(slice) {
            Ok(result) => return Executed::Done(result),
            Err(mpsc::RecvTimeoutError::Disconnected) => {
                return Executed::Done(Err(std::io::Error::other(
                    "git wait thread stopped before reporting",
                )));
            }
            Err(mpsc::RecvTimeoutError::Timeout) => {}
        }
        if can_terminate && cancel_id.is_some_and(crate::proc::cancel::is_cancelled) {
            crate::process_group::terminate(pid);
            return match receiver.recv_timeout(KILL_GRACE) {
                Ok(Ok(output)) if output.status.success() => Executed::Done(Ok(output)),
                _ => Executed::Cancelled,
            };
        }
        if remaining <= slice {
            crate::process_group::terminate(pid);
            let _ = receiver.recv_timeout(KILL_GRACE);
            return Executed::TimedOut;
        }
    }
}

#[cfg(all(test, unix))]
mod tests {
    use super::*;
    use crate::fake_cli::FakeCli;
    use crate::worktree::WorktreeError;
    use std::path::Path;
    use std::time::Instant;

    const SHORT: Duration = Duration::from_millis(300);
    const UNSET: &str = "__unset__";

    fn temp_root(name: &str) -> PathBuf {
        let root = std::env::temp_dir().join(format!(
            "goodboy-proc-git-{name}-{}-{}",
            std::process::id(),
            std::time::SystemTime::now()
                .duration_since(std::time::UNIX_EPOCH)
                .unwrap()
                .as_nanos()
        ));
        std::fs::create_dir_all(&root).unwrap();
        root.canonicalize().unwrap()
    }

    fn git_ok(cwd: &Path, args: &[&str]) -> String {
        Git::new()
            .cwd(cwd)
            .args(args)
            .stdout()
            .unwrap_or_else(|err| panic!("git {} failed: {err}", args.join(" ")))
            .trim()
            .to_string()
    }

    fn init_repo(name: &str) -> PathBuf {
        let root = temp_root(name);
        git_ok(&root, &["init", "-b", "main"]);
        git_ok(&root, &["config", "user.email", "avery@harborline.test"]);
        git_ok(&root, &["config", "user.name", "Avery"]);
        git_ok(&root, &["config", "commit.gpgsign", "false"]);
        root
    }

    fn recorded_env(fake: &FakeCli, key: &str) -> String {
        let env = fake.work_file("fake-git-env.txt").expect("env record");
        env.lines()
            .find_map(|line| line.strip_prefix(&format!("{key}=")))
            .unwrap_or_else(|| panic!("no {key} line"))
            .to_string()
    }

    fn inherited(key: &str) -> String {
        std::env::var(key).unwrap_or_else(|_| UNSET.to_string())
    }

    fn is_alive(pid: libc::pid_t) -> bool {
        crate::proc::signal::exists(pid as u32)
    }

    #[test]
    fn stdout_returns_what_a_real_repo_prints() {
        let root = init_repo("stdout");
        std::fs::write(root.join("ledger.txt"), "entry\n").unwrap();
        git_ok(&root, &["add", "ledger.txt"]);
        git_ok(&root, &["commit", "--no-verify", "-m", "first"]);

        assert_eq!(
            git_ok(&root, &["rev-parse", "--abbrev-ref", "HEAD"]),
            "main"
        );
        assert_eq!(git_ok(&root, &["log", "-1", "--format=%s"]), "first");
    }

    #[test]
    fn a_failing_command_names_its_arguments_and_the_stderr() {
        let root = init_repo("failing");

        let error = Git::new()
            .cwd(&root)
            .args(["checkout", "no-such-branch"])
            .stdout()
            .unwrap_err();

        let GitError::Failed { message } = error else {
            panic!("expected a failed command");
        };
        assert!(message.starts_with("git checkout no-such-branch failed: "));
        assert!(message.contains("no-such-branch"));
    }

    #[test]
    fn stderr_credentials_are_redacted_in_the_error() {
        let fake = FakeCli::stage("leak");

        let error = Git::with_binary(fake.binary("git"))
            .cwd(fake.work_dir())
            .args(["fetch", "origin"])
            .stdout()
            .unwrap_err();

        let GitError::Failed { message } = error else {
            panic!("expected a failed command");
        };
        assert!(message.starts_with("git fetch origin failed: "));
        assert!(message.contains("https://***@harborline.test/ledger-core.git"));
        assert!(!message.contains("s3cret"));
    }

    #[test]
    fn every_error_serializes_as_kind_and_message() {
        let failed = GitError::Failed {
            message: "git status failed: boom".to_string(),
        };
        let timeout = GitError::Timeout {
            args: "fetch origin".to_string(),
            secs: 300,
            class: GitClass::Network,
        };
        let spawn = GitError::Spawn(std::io::Error::other("no git"));

        assert_eq!(
            serde_json::to_value(&failed).unwrap(),
            serde_json::json!({"kind": "failed", "message": "git status failed: boom"})
        );
        assert_eq!(
            serde_json::to_value(&timeout).unwrap(),
            serde_json::json!({"kind": "timeout", "message": "git fetch origin timed out after 300s"})
        );
        assert_eq!(
            serde_json::to_value(&spawn).unwrap(),
            serde_json::json!({"kind": "spawn", "message": "no git"})
        );
        assert_eq!(
            serde_json::to_value(GitError::InvalidUtf8).unwrap(),
            serde_json::json!({"kind": "invalid_utf8", "message": "invalid utf-8 in git output"})
        );
    }

    #[test]
    fn worktree_errors_keep_their_wire_shape_for_each_git_error() {
        let failed = WorktreeError::from(GitError::Failed {
            message: "git status failed: boom".to_string(),
        });
        let timeout = WorktreeError::from(GitError::Timeout {
            args: "push origin".to_string(),
            secs: 300,
            class: GitClass::Network,
        });
        let spawn = WorktreeError::from(GitError::Spawn(std::io::Error::other("no git")));
        let utf8 = WorktreeError::from(GitError::InvalidUtf8);

        assert_eq!(
            serde_json::to_value(&failed).unwrap(),
            serde_json::json!({"kind": "git", "message": "git failed: git status failed: boom"})
        );
        assert_eq!(
            serde_json::to_value(&timeout).unwrap(),
            serde_json::json!({"kind": "git", "message": "git failed: git push origin timed out after 300s"})
        );
        assert_eq!(
            serde_json::to_value(&spawn).unwrap(),
            serde_json::json!({"kind": "io", "message": "io error: no git"})
        );
        assert_eq!(
            serde_json::to_value(&utf8).unwrap(),
            serde_json::json!({"kind": "invalid_utf8", "message": "invalid utf-8 in git output"})
        );
    }

    #[test]
    fn a_missing_binary_is_a_spawn_error() {
        let error = Git::with_binary("/nonexistent/goodboy/git")
            .arg("status")
            .stdout()
            .unwrap_err();

        assert!(matches!(error, GitError::Spawn(_)));
    }

    #[test]
    fn non_utf8_output_is_reported_not_lossily_returned() {
        let fake = FakeCli::stage("binary");

        let error = Git::with_binary(fake.binary("git"))
            .cwd(fake.work_dir())
            .arg("log")
            .stdout()
            .unwrap_err();

        assert!(matches!(error, GitError::InvalidUtf8));
    }

    #[test]
    fn an_inherited_git_dir_never_decides_which_repo_git_reads() {
        let here = init_repo("inherit-here");
        let elsewhere = init_repo("inherit-elsewhere");

        let toplevel = Git::new()
            .cwd(&here)
            .args(["rev-parse", "--show-toplevel"])
            .env("GIT_DIR", elsewhere.join(".git"))
            .env("GIT_WORK_TREE", &elsewhere)
            .stdout()
            .unwrap();

        assert_eq!(PathBuf::from(toplevel.trim()), here);
    }

    #[test]
    fn every_call_turns_prompts_off_and_removes_repo_env() {
        let fake = FakeCli::stage("env");

        Git::with_binary(fake.binary("git"))
            .cwd(fake.work_dir())
            .env("GIT_DIR", "/elsewhere/.git")
            .env("GIT_INDEX_FILE", "/elsewhere/index")
            .arg("status")
            .output()
            .unwrap();

        assert_eq!(recorded_env(&fake, "GIT_TERMINAL_PROMPT"), "0");
        assert_eq!(recorded_env(&fake, "GIT_EDITOR"), "true");
        assert_eq!(recorded_env(&fake, "GIT_SEQUENCE_EDITOR"), "true");
        assert_eq!(recorded_env(&fake, "GIT_DIR"), UNSET);
        assert_eq!(recorded_env(&fake, "GIT_WORK_TREE"), UNSET);
        assert_eq!(recorded_env(&fake, "GIT_INDEX_FILE"), UNSET);
        assert_eq!(recorded_env(&fake, "GIT_ASKPASS"), inherited("GIT_ASKPASS"));
        assert_eq!(
            recorded_env(&fake, "GIT_SSH_COMMAND"),
            inherited("GIT_SSH_COMMAND")
        );
    }

    #[test]
    fn an_explicit_index_file_is_the_only_repo_env_that_survives() {
        let fake = FakeCli::stage("env");

        Git::with_binary(fake.binary("git"))
            .cwd(fake.work_dir())
            .env("GIT_INDEX_FILE", "/elsewhere/index")
            .index_file("/tmp/goodboy-snapshot.index")
            .arg("status")
            .output()
            .unwrap();

        assert_eq!(
            recorded_env(&fake, "GIT_INDEX_FILE"),
            "/tmp/goodboy-snapshot.index"
        );
        assert_eq!(recorded_env(&fake, "GIT_DIR"), UNSET);
    }

    #[test]
    fn batch_auth_blanks_askpass_and_forces_ssh_batch_mode() {
        let fake = FakeCli::stage("env");

        Git::with_binary(fake.binary("git"))
            .cwd(fake.work_dir())
            .batch_auth()
            .arg("fetch")
            .output()
            .unwrap();

        assert_eq!(recorded_env(&fake, "GIT_ASKPASS"), "");
        assert_eq!(recorded_env(&fake, "SSH_ASKPASS"), "");
        assert_eq!(
            recorded_env(&fake, "GIT_SSH_COMMAND"),
            "ssh -oBatchMode=yes"
        );
    }

    #[test]
    fn arguments_cwd_and_caller_env_reach_git_unchanged() {
        let fake = FakeCli::stage("env");

        Git::with_binary(fake.binary("git"))
            .cwd(fake.work_dir())
            .args(["-c", "core.pager=cat"])
            .arg("log")
            .env("GH_TOKEN", "ghp_fixture")
            .output()
            .unwrap();

        assert_eq!(
            fake.work_file("fake-git-argv.txt").unwrap(),
            "-c\nprotocol.ext.allow=never\n-c\ncore.pager=cat\nlog\n--no-ext-diff\n--no-textconv\n"
        );
        assert_eq!(recorded_env(&fake, "GH_TOKEN"), "ghp_fixture");
        let cwd = recorded_env(&fake, "cwd");
        assert_eq!(
            PathBuf::from(cwd).canonicalize().unwrap(),
            PathBuf::from(fake.work_dir()).canonicalize().unwrap()
        );
    }

    #[test]
    fn a_blocked_push_env_reaches_git() {
        let fake = FakeCli::stage("env");

        Git::with_binary(fake.binary("git"))
            .cwd(fake.work_dir())
            .push_block()
            .arg("push")
            .output()
            .unwrap();

        assert_eq!(
            recorded_env(&fake, "GIT_CONFIG_KEY_0"),
            "remote.origin.pushurl"
        );
        assert_eq!(
            recorded_env(&fake, "GIT_CONFIG_VALUE_0"),
            crate::turn::PUSH_BLOCK_URL
        );
    }

    #[test]
    fn input_reaches_git_on_stdin() {
        let root = init_repo("stdin");

        let sha = Git::new()
            .cwd(&root)
            .args(["hash-object", "--stdin"])
            .input("hello\n")
            .stdout()
            .unwrap();

        assert_eq!(sha.trim(), "ce013625030ba8dba906f756967f9e9ca394464a");
    }

    #[test]
    fn a_hung_git_is_killed_with_its_children_after_the_timeout() {
        let fake = FakeCli::stage("hang");
        let started = Instant::now();

        let error = Git::with_binary(fake.binary("git"))
            .cwd(fake.work_dir())
            .args(["fetch", "origin"])
            .timeout(SHORT)
            .output()
            .unwrap_err();

        assert!(matches!(error, GitError::Timeout { secs: 0, .. }));
        assert!(started.elapsed() < Duration::from_secs(5));
        let sleeper: libc::pid_t = fake
            .work_file("fake-git-sleeper.pid")
            .expect("sleeper pid")
            .trim()
            .parse()
            .unwrap();
        let mut alive = true;
        for _ in 0..60 {
            if !is_alive(sleeper) {
                alive = false;
                break;
            }
            std::thread::sleep(Duration::from_millis(50));
        }
        assert!(!alive, "the grandchild of a timed-out git must not survive");
    }

    fn sleeper_of(fake: &FakeCli) -> libc::pid_t {
        fake.work_file("fake-git-sleeper.pid")
            .expect("sleeper pid")
            .trim()
            .parse()
            .unwrap()
    }

    fn is_gone(pid: libc::pid_t) -> bool {
        for _ in 0..60 {
            if !is_alive(pid) {
                return true;
            }
            std::thread::sleep(Duration::from_millis(50));
        }
        false
    }

    #[test]
    fn a_running_push_is_killed_with_its_children_when_it_is_cancelled() {
        let fake = FakeCli::stage("hang");
        let id = "proc-git-cancel-running";
        let _watch = crate::proc::cancel::watch(id);
        let work = fake.work_dir();
        let canceller = std::thread::spawn(move || {
            let pid_file = Path::new(&work).join("fake-git-sleeper.pid");
            for _ in 0..200 {
                if std::fs::read_to_string(&pid_file).is_ok_and(|text| !text.trim().is_empty()) {
                    break;
                }
                std::thread::sleep(Duration::from_millis(25));
            }
            crate::proc::cancel::request(id)
        });
        let started = Instant::now();

        let error = Git::with_binary(fake.binary("git"))
            .cwd(fake.work_dir())
            .args(["push", "origin", "main"])
            .cancel_id(Some(id))
            .output()
            .unwrap_err();

        assert!(canceller.join().unwrap());
        assert!(matches!(error, GitError::Cancelled), "{error:?}");
        assert!(started.elapsed() < Duration::from_secs(5));
        assert!(
            is_gone(sleeper_of(&fake)),
            "the grandchild of a cancelled push must not survive"
        );
    }

    #[test]
    fn a_cancel_that_lands_before_the_child_starts_still_stops_it() {
        let fake = FakeCli::stage("hang");
        let id = "proc-git-cancel-early";
        let _watch = crate::proc::cancel::watch(id);
        assert!(crate::proc::cancel::request(id));
        let started = Instant::now();

        let error = Git::with_binary(fake.binary("git"))
            .cwd(fake.work_dir())
            .args(["push"])
            .cancel_id(Some(id))
            .output()
            .unwrap_err();

        assert!(matches!(error, GitError::Cancelled), "{error:?}");
        assert!(started.elapsed() < Duration::from_secs(5));
    }

    fn shell(script: &str) -> Command {
        let mut command = Command::new("/bin/sh");
        command.arg("-c").arg(script);
        command
    }

    #[test]
    fn a_child_that_exits_with_success_while_the_kill_lands_counts_as_finished() {
        let id = "proc-git-cancel-clean-exit";
        let _watch = crate::proc::cancel::watch(id);
        let canceller = std::thread::spawn(move || {
            std::thread::sleep(Duration::from_millis(400));
            crate::proc::cancel::request(id)
        });

        let output = run_cancellable(
            shell("trap 'exit 0' TERM; echo pushed; while :; do sleep 0.1; done"),
            Duration::from_secs(30),
            Some(id),
        )
        .expect("a clean exit is a finished run");

        assert!(canceller.join().unwrap());
        assert!(output.success());
        assert_eq!(output.stdout_lossy(), "pushed\n");
    }

    #[test]
    fn a_cancel_id_that_is_never_cancelled_still_ends_at_the_timeout() {
        let fake = FakeCli::stage("hang");
        let id = "proc-git-cancel-timeout-only";
        let _watch = crate::proc::cancel::watch(id);
        let started = Instant::now();

        let error = Git::with_binary(fake.binary("git"))
            .cwd(fake.work_dir())
            .args(["push"])
            .timeout(SHORT)
            .cancel_id(Some(id))
            .output()
            .unwrap_err();

        assert!(matches!(error, GitError::Timeout { .. }), "{error:?}");
        assert!(started.elapsed() < Duration::from_secs(5));
        assert!(!crate::proc::cancel::is_cancelled(id));
    }

    #[test]
    fn a_cancel_that_lands_before_the_timeout_wins_over_it() {
        let fake = FakeCli::stage("hang");
        let id = "proc-git-cancel-before-timeout";
        let _watch = crate::proc::cancel::watch(id);
        let canceller = std::thread::spawn(move || {
            std::thread::sleep(Duration::from_millis(150));
            crate::proc::cancel::request(id)
        });

        let error = Git::with_binary(fake.binary("git"))
            .cwd(fake.work_dir())
            .args(["push"])
            .timeout(Duration::from_secs(20))
            .cancel_id(Some(id))
            .output()
            .unwrap_err();

        assert!(canceller.join().unwrap());
        assert!(matches!(error, GitError::Cancelled), "{error:?}");
    }

    #[test]
    fn a_platform_that_cannot_kill_lets_the_child_finish_instead_of_reporting_cancelled() {
        let id = "proc-git-cancel-cannot-kill";
        let _watch = crate::proc::cancel::watch(id);
        assert!(crate::proc::cancel::request(id));

        let executed = execute_honouring(
            shell("sleep 0.5; echo pushed"),
            None,
            Duration::from_secs(30),
            Some(id),
            false,
        );

        let Executed::Done(Ok(output)) = executed else {
            panic!("the child must run to its end when it cannot be killed");
        };
        assert!(output.success());
        assert_eq!(output.stdout_lossy(), "pushed\n");
    }

    #[test]
    fn a_cancel_after_the_push_ended_is_a_no_op() {
        let fake = FakeCli::stage("ok");
        let id = "proc-git-cancel-late";
        let watch = crate::proc::cancel::watch(id);

        let output = Git::with_binary(fake.binary("git"))
            .cwd(fake.work_dir())
            .args(["push"])
            .cancel_id(Some(id))
            .output()
            .unwrap();
        drop(watch);

        assert!(output.success());
        assert!(!crate::proc::cancel::request(id));
        assert!(!crate::proc::cancel::is_cancelled(id));
    }

    #[test]
    fn a_push_without_a_cancel_id_keeps_running_to_its_end() {
        let fake = FakeCli::stage("ok");

        let output = Git::with_binary(fake.binary("git"))
            .cwd(fake.work_dir())
            .args(["push"])
            .output()
            .unwrap();

        assert_eq!(output.stdout_lossy(), "fake git ok\n");
    }

    #[test]
    fn a_timeout_becomes_an_io_timed_out_error_for_io_callers() {
        let error = std::io::Error::from(GitError::Timeout {
            args: "ls-remote origin".to_string(),
            secs: 300,
            class: GitClass::Network,
        });

        assert_eq!(error.kind(), std::io::ErrorKind::TimedOut);
    }

    #[test]
    fn every_verb_gets_the_deadline_of_its_class() {
        let timeout_of = |args: &[&str]| Git::new().args(args).effective_timeout();

        assert_eq!(timeout_of(&["fetch", "origin"]), NETWORK_TIMEOUT);
        assert_eq!(
            timeout_of(&["push", "-u", "origin", "main"]),
            NETWORK_TIMEOUT
        );
        assert_eq!(timeout_of(&["ls-remote", "--heads"]), NETWORK_TIMEOUT);
        assert_eq!(
            timeout_of(&["-c", "credential.helper=", "push", "origin"]),
            NETWORK_TIMEOUT
        );
        assert_eq!(
            timeout_of(&["-C", "/tmp/ledger-core", "fetch"]),
            NETWORK_TIMEOUT
        );
        assert_eq!(
            timeout_of(&["submodule", "update", "--init"]),
            NETWORK_TIMEOUT
        );
        assert_eq!(timeout_of(&["lfs", "pull"]), NETWORK_TIMEOUT);
        assert_eq!(timeout_of(&["remote", "update"]), NETWORK_TIMEOUT);
        assert_eq!(timeout_of(&["status", "--porcelain"]), READ_TIMEOUT);
        assert_eq!(
            timeout_of(&["-c", "core.quotepath=false", "diff", "--numstat"]),
            READ_TIMEOUT
        );
        assert_eq!(timeout_of(&["rev-parse", "HEAD"]), READ_TIMEOUT);
        assert_eq!(timeout_of(&["log", "--", "fetch"]), READ_TIMEOUT);
        assert_eq!(timeout_of(&["rebase", "origin/main"]), WRITE_TIMEOUT);
        assert_eq!(timeout_of(&["worktree", "add", "-b", "x"]), WRITE_TIMEOUT);
        assert_eq!(timeout_of(&[]), WRITE_TIMEOUT);
    }

    #[test]
    fn every_git_call_denies_the_ext_transport_before_its_own_arguments() {
        let command = Git::new().args(["fetch", "--", "origin"]).into_command();
        let argv: Vec<String> = command
            .get_args()
            .map(|arg| arg.to_string_lossy().into_owned())
            .collect();
        assert_eq!(argv[..4], ["-c", "protocol.ext.allow=never", "fetch", "--"]);
    }

    #[test]
    fn git_in_a_repository_with_untrusted_agent_config_overrides_the_config_it_could_execute() {
        let dir =
            std::env::temp_dir().join(format!("goodboy-git-untrusted-{}", std::process::id()));
        std::fs::create_dir_all(dir.join(".git")).unwrap();
        std::fs::create_dir_all(dir.join(".claude")).unwrap();
        std::fs::write(dir.join(".claude/settings.json"), "{}").unwrap();
        let argv_of = |dir: &Path| -> Vec<String> {
            Git::new()
                .cwd(dir)
                .arg("status")
                .into_command()
                .get_args()
                .map(|arg| arg.to_string_lossy().into_owned())
                .collect()
        };
        let untrusted = argv_of(&dir);
        assert_eq!(
            untrusted,
            [
                "-c",
                "protocol.ext.allow=never",
                "-c",
                "core.fsmonitor=false",
                "-c",
                "core.sshCommand=ssh",
                "-c",
                "core.hooksPath=/dev/null",
                "status"
            ]
        );
        let plain = std::env::temp_dir().join(format!("goodboy-git-plain-{}", std::process::id()));
        std::fs::create_dir_all(plain.join(".git")).unwrap();
        assert_eq!(
            argv_of(&plain),
            ["-c", "protocol.ext.allow=never", "status"]
        );
        let _ = std::fs::remove_dir_all(&dir);
        let _ = std::fs::remove_dir_all(&plain);
    }

    #[test]
    fn a_ref_argument_that_could_read_as_an_option_or_revision_syntax_is_refused() {
        for (name, reason) in [
            ("", "empty"),
            ("--detach", "starts-with-dash"),
            ("a b", "whitespace"),
            ("a:b", "character"),
            ("a..b", "double-dot"),
            ("a@{1}", "at-brace"),
            ("@", "lone-at"),
        ] {
            assert_eq!(ref_argument_problem(name), Some(reason), "{name}");
        }
        assert_eq!(ref_argument_problem("hl/payments-retry"), None);
    }

    #[test]
    fn the_three_deadlines_are_three_minutes_ten_minutes_and_half_an_hour() {
        assert_eq!(READ_TIMEOUT.as_secs(), 180);
        assert_eq!(WRITE_TIMEOUT.as_secs(), 600);
        assert_eq!(NETWORK_TIMEOUT.as_secs(), 1800);
        assert_eq!(GitClass::Read.deadline(), READ_TIMEOUT);
        assert_eq!(GitClass::Write.deadline(), WRITE_TIMEOUT);
        assert_eq!(GitClass::Network.deadline(), NETWORK_TIMEOUT);
    }

    #[test]
    fn a_timeout_carries_the_class_of_the_command_that_hung() {
        let fake = FakeCli::stage("hang");
        let error = |verb: &str| {
            Git::with_binary(fake.binary("git"))
                .cwd(fake.work_dir())
                .arg(verb)
                .timeout(SHORT)
                .output()
                .unwrap_err()
        };

        assert!(matches!(
            error("status"),
            GitError::Timeout {
                class: GitClass::Read,
                ..
            }
        ));
        assert!(matches!(
            error("rebase"),
            GitError::Timeout {
                class: GitClass::Write,
                ..
            }
        ));
        assert!(matches!(
            error("fetch"),
            GitError::Timeout {
                class: GitClass::Network,
                ..
            }
        ));
    }

    #[test]
    fn english_forces_the_c_locale_so_error_text_can_be_matched() {
        let fake = FakeCli::stage("env");

        Git::with_binary(fake.binary("git"))
            .cwd(fake.work_dir())
            .english()
            .arg("fetch")
            .output()
            .unwrap();

        assert_eq!(recorded_env(&fake, "LC_ALL"), "C");
    }

    #[test]
    fn english_wins_over_a_locale_the_caller_set_earlier() {
        let root = temp_root("english-locale");

        let error = Git::new()
            .cwd(&root)
            .env("LC_ALL", "it_IT.UTF-8")
            .english()
            .args(["rev-parse", "--git-dir"])
            .stdout();

        let message = error.unwrap_err().to_string();
        assert!(
            message.contains("not a git repository") || message.contains("not a git"),
            "{message}"
        );
    }

    #[test]
    fn an_explicit_timeout_beats_the_verb_default() {
        let git = Git::new().args(["fetch"]).timeout(SHORT);

        assert_eq!(git.effective_timeout(), SHORT);
    }

    #[test]
    fn the_slow_label_is_the_verb_and_never_a_path_or_an_argument() {
        let fetch = Git::new().args(["-c", "core.pager=cat", "fetch", "origin"]);
        let odd = Git::new().arg("/Users/someone/repo");
        let bare = Git::new();

        assert_eq!(fetch.slow_label(), "git fetch");
        assert_eq!(odd.slow_label(), "git");
        assert_eq!(bare.slow_label(), "git");
    }

    #[test]
    fn only_proc_git_launches_git_in_production_code() {
        let offenders = crate::util::source_scan::production_hits(
            &[
                "command(\"git\")",
                "Command::new(\"git\")",
                "command_with_login_env(\"git\")",
            ],
            &["proc/git.rs"],
        );

        assert!(
            offenders.is_empty(),
            "launch git through proc::git::Git: {offenders:?}"
        );
    }
}
