use super::error::WorktreeError;
use super::git::{git, redact_credentials};
use crate::proc::git::Git;
use std::path::Path;
use std::time::Duration;

const SIGN_DEADLINE: Duration = Duration::from_secs(120);
const REASON_KEPT: usize = 200;
const NO_REASON: &str = "Git gave no reason";

pub(crate) struct TreeCommit<'a> {
    pub(crate) tree: &'a str,
    pub(crate) parent: &'a str,
    pub(crate) message: &'a str,
    pub(crate) author_name: &'a str,
    pub(crate) author_email: &'a str,
    pub(crate) author_date: &'a str,
}

#[derive(Debug, PartialEq, Eq)]
pub(crate) enum Committed {
    Made(String),
    NotSigned { reason: String },
}

pub(crate) fn signs_commits(cwd: &Path) -> bool {
    git(cwd, &["config", "--type=bool", "--get", "commit.gpgSign"])
        .is_ok_and(|value| value.trim() == "true")
}

fn reason_of(stderr: &str) -> String {
    let line = stderr
        .lines()
        .map(str::trim)
        .find(|line| !line.is_empty())
        .unwrap_or(NO_REASON);
    let plain = line
        .trim_start_matches("error: ")
        .trim_start_matches("fatal: ");
    redact_credentials(plain)
        .chars()
        .take(REASON_KEPT)
        .collect()
}

pub(crate) fn commit_as_person(
    cwd: &Path,
    commit: &TreeCommit<'_>,
) -> Result<Committed, WorktreeError> {
    let is_signed = signs_commits(cwd);
    let sign: &[&str] = match is_signed {
        true => &["-S"],
        false => &[],
    };
    let output = Git::new()
        .cwd(cwd)
        .arg("commit-tree")
        .args(sign)
        .args([commit.tree, "-p", commit.parent])
        .env("GIT_AUTHOR_NAME", commit.author_name)
        .env("GIT_AUTHOR_EMAIL", commit.author_email)
        .env("GIT_AUTHOR_DATE", commit.author_date)
        .login_env()
        .timeout(SIGN_DEADLINE)
        .input(commit.message.as_bytes().to_vec())
        .output();
    let output = match output {
        Ok(output) => output,
        Err(error) if is_signed => {
            return Ok(Committed::NotSigned {
                reason: reason_of(&error.to_string()),
            })
        }
        Err(error) => return Err(error.into()),
    };
    if output.success() {
        return Ok(Committed::Made(output.stdout_lossy().trim().to_string()));
    }
    let reason = reason_of(&output.stderr_redacted());
    if is_signed {
        return Ok(Committed::NotSigned { reason });
    }
    Err(WorktreeError::Git { message: reason })
}

#[cfg(test)]
pub(crate) mod tests;
