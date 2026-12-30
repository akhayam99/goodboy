use std::io::{BufRead, BufReader, Read};
use std::process::Command;
use std::sync::{Arc, Condvar, Mutex, MutexGuard, OnceLock};
use std::time::{Duration, Instant};

use serde::Serialize;

use super::{GithubError, GH_BIN, NETWORK_MARKERS};
use crate::live_child::{self, LiveChild, LiveChildRegistry};
use crate::proc::tree::Road;

const VERIFICATION_URL: &str = "https://github.com/login/device";
const CODE_WAIT: Duration = Duration::from_secs(30);
const CODE_LIFE: Duration = Duration::from_secs(16 * 60);
const TAIL_LINES: usize = 12;
const EXTRA_RIGHTS: &[&str] = &["workflow", "repo"];

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum SignInOutcome {
    Done,
    Expired,
    Denied,
    OtherAccount,
    NoAnswer,
    Failed,
    Cancelled,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SignInCode {
    pub run_id: String,
    pub code: String,
    pub url: String,
    pub is_shared: bool,
}

struct Run {
    id: String,
    code: Option<String>,
    outcome: Option<SignInOutcome>,
    holders: usize,
}

#[derive(Default)]
pub(crate) struct SignInDesk {
    run: Mutex<Option<Run>>,
    changed: Condvar,
    live: LiveChildRegistry,
}

fn desk() -> &'static Arc<SignInDesk> {
    static DESK: OnceLock<Arc<SignInDesk>> = OnceLock::new();
    DESK.get_or_init(|| Arc::new(SignInDesk::default()))
}

fn is_code(word: &str) -> bool {
    let bytes = word.as_bytes();
    bytes.len() == 9
        && bytes[4] == b'-'
        && bytes
            .iter()
            .enumerate()
            .all(|(index, byte)| index == 4 || byte.is_ascii_uppercase() || byte.is_ascii_digit())
}

fn code_in(line: &str) -> Option<String> {
    line.split(|letter: char| !(letter.is_ascii_alphanumeric() || letter == '-'))
        .find(|word| is_code(word))
        .map(str::to_string)
}

fn outcome_of(exit_code: Option<i32>, tail: &[String]) -> SignInOutcome {
    if exit_code == Some(0) {
        return SignInOutcome::Done;
    }
    let said = tail.join("\n").to_lowercase();
    if said.contains("access_denied") {
        return SignInOutcome::Denied;
    }
    if said.contains("received credentials for") {
        return SignInOutcome::OtherAccount;
    }
    if said.contains("expired_token") || said.contains("deadline exceeded") {
        return SignInOutcome::Expired;
    }
    if NETWORK_MARKERS.iter().any(|marker| said.contains(marker)) {
        return SignInOutcome::NoAnswer;
    }
    SignInOutcome::Failed
}

fn checked_right(right: Option<String>) -> Result<Option<String>, GithubError> {
    match right {
        Some(right) if !EXTRA_RIGHTS.contains(&right.as_str()) => Err(GithubError::Validation(
            "this right is not one GitHub is asked for".to_string(),
        )),
        right => Ok(right),
    }
}

fn sign_in_command(binary: &str, right: Option<&str>) -> Command {
    let mut command = crate::path_env::command(binary);
    match right {
        Some(right) => command.args([
            "auth",
            "refresh",
            "--hostname",
            "github.com",
            "--scopes",
            right,
        ]),
        None => command.args([
            "auth",
            "login",
            "--hostname",
            "github.com",
            "--git-protocol",
            "https",
            "--skip-ssh-key",
            "--web",
        ]),
    };
    command
        .env("GH_PROMPT_DISABLED", "1")
        .env("NO_COLOR", "1")
        .env_remove("GH_TOKEN")
        .env_remove("GITHUB_TOKEN");
    command
}

impl SignInDesk {
    fn locked(&self) -> MutexGuard<'_, Option<Run>> {
        self.run
            .lock()
            .unwrap_or_else(|poisoned| poisoned.into_inner())
    }

    fn note(&self, run_id: &str, change: impl FnOnce(&mut Run)) {
        if let Some(run) = self.locked().as_mut().filter(|run| run.id == run_id) {
            change(run);
        }
        self.changed.notify_all();
    }

    fn follow(
        self: &Arc<Self>,
        run_id: String,
        live: LiveChild,
        stderr: impl Read + Send + 'static,
    ) {
        let desk = Arc::clone(self);
        std::thread::spawn(move || {
            let mut tail: Vec<String> = Vec::new();
            for line in BufReader::new(stderr).lines().map_while(Result::ok) {
                if let Some(code) = code_in(&line) {
                    desk.note(&run_id, |run| run.code = Some(code));
                }
                tail.push(line);
                if tail.len() > TAIL_LINES {
                    tail.remove(0);
                }
            }
            let exit_code = live_child::wait_and_remove(&live, &desk.live, &run_id).code;
            desk.note(&run_id, |run| {
                run.outcome.get_or_insert(outcome_of(exit_code, &tail));
            });
        });
    }

    fn join_running(&self) -> Option<String> {
        let mut held = self.locked();
        let run = held.as_mut().filter(|run| run.outcome.is_none())?;
        run.holders += 1;
        Some(run.id.clone())
    }

    fn code_of(&self, run_id: &str, is_shared: bool) -> Result<SignInCode, GithubError> {
        let deadline = Instant::now() + CODE_WAIT;
        let mut held = self.locked();
        loop {
            let Some(run) = held.as_ref().filter(|run| run.id == run_id) else {
                return Err(GithubError::Cancelled);
            };
            if let Some(code) = &run.code {
                return Ok(SignInCode {
                    run_id: run_id.to_string(),
                    code: code.clone(),
                    url: VERIFICATION_URL.to_string(),
                    is_shared,
                });
            }
            let left = deadline.saturating_duration_since(Instant::now());
            if run.outcome.is_some() || left.is_zero() {
                return Err(GithubError::SignIn);
            }
            held = self
                .changed
                .wait_timeout(held, left)
                .unwrap_or_else(|poisoned| poisoned.into_inner())
                .0;
        }
    }

    pub(crate) fn start(self: &Arc<Self>, mut command: Command) -> Result<SignInCode, GithubError> {
        if let Some(run_id) = self.join_running() {
            return self.code_of(&run_id, true);
        }
        let run_id = crate::util::uuid_v4();
        let mut child = crate::proc::probe::spawn(&mut command).map_err(|error| {
            if error.kind() == std::io::ErrorKind::NotFound {
                return GithubError::NotFound;
            }
            GithubError::Spawn(error)
        })?;
        if let Some(mut stdout) = child.stdout.take() {
            std::thread::spawn(move || std::io::copy(&mut stdout, &mut std::io::sink()));
        }
        let stderr = child.stderr.take();
        let live = LiveChild::new(child.on(Road::Shell));
        live_child::register(&self.live, &run_id, &live);
        *self.locked() = Some(Run {
            id: run_id.clone(),
            code: None,
            outcome: None,
            holders: 1,
        });
        if let Some(stderr) = stderr {
            self.follow(run_id.clone(), live, stderr);
        }
        let found = self.code_of(&run_id, false);
        if found.is_err() {
            self.release(&run_id);
        }
        found
    }

    pub(crate) fn wait(&self, run_id: &str) -> SignInOutcome {
        let deadline = Instant::now() + CODE_LIFE;
        let mut held = self.locked();
        loop {
            let Some(run) = held.as_ref().filter(|run| run.id == run_id) else {
                return SignInOutcome::Cancelled;
            };
            if let Some(outcome) = run.outcome {
                return outcome;
            }
            let left = deadline.saturating_duration_since(Instant::now());
            if left.is_zero() {
                live_child::kill_one(&self.live, run_id);
                return SignInOutcome::Expired;
            }
            held = self
                .changed
                .wait_timeout(held, left)
                .unwrap_or_else(|poisoned| poisoned.into_inner())
                .0;
        }
    }

    pub(crate) fn release(&self, run_id: &str) {
        let mut held = self.locked();
        if let Some(run) = held.as_mut().filter(|run| run.id == run_id) {
            run.holders = run.holders.saturating_sub(1);
            if run.holders == 0 && run.outcome.is_none() {
                run.outcome = Some(SignInOutcome::Cancelled);
                live_child::kill_one(&self.live, run_id);
            }
        }
        drop(held);
        self.changed.notify_all();
    }

    fn stop(&self) {
        self.locked().take();
        live_child::shutdown(&self.live);
        self.changed.notify_all();
    }
}

pub(crate) fn shutdown() {
    desk().stop();
}

#[tauri::command]
pub async fn gh_sign_in_start(right: Option<String>) -> Result<SignInCode, GithubError> {
    let right = checked_right(right)?;
    tauri::async_runtime::spawn_blocking(move || {
        desk().start(sign_in_command(GH_BIN, right.as_deref()))
    })
    .await
    .map_err(|error| GithubError::Spawn(std::io::Error::other(error.to_string())))?
}

#[tauri::command]
pub async fn gh_sign_in_wait(run_id: String) -> SignInOutcome {
    tauri::async_runtime::spawn_blocking(move || desk().wait(&run_id))
        .await
        .unwrap_or(SignInOutcome::Failed)
}

#[tauri::command]
pub async fn gh_sign_in_cancel(run_id: String) {
    let _ = tauri::async_runtime::spawn_blocking(move || desk().release(&run_id)).await;
}

#[cfg(test)]
#[path = "sign_in_tests.rs"]
mod tests;
