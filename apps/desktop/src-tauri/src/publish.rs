use std::path::Path;

use serde::Serialize;
use thiserror::Error;

use crate::folder_git::history::{secret_in_history_line, secrets_in_history, LookedAt};
use crate::github::read_token;
use crate::remote::REMOTE_NAME;
use crate::remote_auth::{run_git_authenticated, run_git_authenticated_within};
use crate::repo::{is_repo_root, is_supported_remote_url};
use crate::worktree::{git, redact_credentials};

const PUBLISH_PROBE_TIMEOUT: std::time::Duration = std::time::Duration::from_secs(30);
const PREVIOUS_ADDRESS: &str = "goodboy.previousorigin";

#[derive(Debug, Error)]
pub enum PublishError {
    #[error("directory not found: {0}")]
    DirNotFound(String),
    #[error("{0} is not a git repository root")]
    NotARepo(String),
    #[error("not a usable git remote url: {0}")]
    InvalidRemote(String),
    #[error("this project already has a different origin: {0}")]
    RemoteExists(String),
    #[error("This folder sends main to more than one address. Keep one, then retry.")]
    ManyAddresses,
    #[error("main is already at {0}, so the address stays")]
    AlreadyOnline(String),
    #[error("git failed: {message}")]
    Git { message: String },
}

crate::util::impl_error_serialize!(PublishError);

impl From<crate::github::GithubError> for PublishError {
    fn from(error: crate::github::GithubError) -> Self {
        PublishError::Git {
            message: error.to_string(),
        }
    }
}

impl PublishError {
    fn kind(&self) -> &'static str {
        match self {
            PublishError::DirNotFound(_) => "dir_not_found",
            PublishError::NotARepo(_) => "not_a_repo",
            PublishError::InvalidRemote(_) => "invalid_remote",
            PublishError::RemoteExists(_) => "remote_exists",
            PublishError::ManyAddresses => "many_addresses",
            PublishError::AlreadyOnline(_) => "already_online",
            PublishError::Git { .. } => "git",
        }
    }
}

#[derive(Debug, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct LinkedRemote {
    pub remote_url: String,
    pub added: bool,
    pub previous_url: Option<String>,
}

#[derive(Debug, Serialize, PartialEq, Eq)]
#[serde(tag = "kind", rename_all = "kebab-case")]
pub enum PublishOutcome {
    Published { branch: String, sha: String },
    RemoteHasMain { branch: String },
    NoRemote,
    NothingToPublish,
    Changed,
    Failed { step: PublishStep, message: String },
}

#[derive(Debug, Serialize, PartialEq, Eq, Clone, Copy)]
#[serde(rename_all = "kebab-case")]
pub enum PublishStep {
    Check,
    Push,
    Head,
}

fn failed(step: PublishStep, message: impl AsRef<str>) -> PublishOutcome {
    PublishOutcome::Failed {
        step,
        message: redact_credentials(message.as_ref().trim()),
    }
}

fn repo_root_of(project_path: &str) -> Result<&Path, PublishError> {
    let root = Path::new(project_path.trim());
    if !root.is_dir() {
        return Err(PublishError::DirNotFound(project_path.to_string()));
    }
    if !is_repo_root(root) {
        return Err(PublishError::NotARepo(project_path.to_string()));
    }
    Ok(root)
}

fn git_failure(error: impl ToString) -> PublishError {
    PublishError::Git {
        message: redact_credentials(&error.to_string()),
    }
}

pub(crate) fn without_password(url: &str) -> String {
    let Some((scheme, rest)) = url.split_once("://") else {
        return url.to_string();
    };
    let (authority, path) = match rest.split_once('/') {
        Some((authority, path)) => (authority, format!("/{path}")),
        None => (rest, String::new()),
    };
    let Some((user, host)) = authority.rsplit_once('@') else {
        return url.to_string();
    };
    if scheme.starts_with("http") {
        return format!("{scheme}://{host}{path}");
    }
    let name = user.split(':').next().unwrap_or(user);
    format!("{scheme}://{name}@{host}{path}")
}

fn is_same_address(found: &str, asked: &str) -> bool {
    found == asked || without_password(found) == asked
}

fn origin_address(root: &Path) -> Result<Option<String>, PublishError> {
    let raw = git(
        root,
        &[
            "config",
            "-z",
            "--get-regexp",
            r"^remote\.origin\.(url|pushurl)$",
        ],
    )
    .unwrap_or_default();
    let mut urls: Vec<&str> = Vec::new();
    let mut push_urls: Vec<&str> = Vec::new();
    for row in raw.split('\0') {
        match row.split_once('\n') {
            Some(("remote.origin.url", url)) if !url.trim().is_empty() => urls.push(url.trim()),
            Some(("remote.origin.pushurl", url)) => push_urls.push(url.trim()),
            _ => {}
        }
    }
    let first = urls.first().copied();
    if urls.len() > 1 || push_urls.iter().any(|url| Some(*url) != first) {
        return Err(PublishError::ManyAddresses);
    }
    Ok(first.map(str::to_string))
}

fn is_online(root: &Path) -> Result<bool, PublishError> {
    crate::folder_git::has_remote_branch(root).map_err(git_failure)
}

pub(crate) fn link_remote(
    project_path: &str,
    remote_url: &str,
) -> Result<LinkedRemote, PublishError> {
    let url = remote_url.trim();
    if !is_supported_remote_url(url) {
        return Err(PublishError::InvalidRemote(redact_credentials(remote_url)));
    }
    let root = repo_root_of(project_path)?;
    let Some(found) = origin_address(root)? else {
        git(root, &["remote", "add", REMOTE_NAME, url]).map_err(git_failure)?;
        return Ok(LinkedRemote {
            remote_url: without_password(url),
            added: true,
            previous_url: None,
        });
    };
    let previous_url = Some(without_password(&found));
    if is_same_address(&found, url) {
        return Ok(LinkedRemote {
            remote_url: without_password(url),
            added: false,
            previous_url,
        });
    }
    if is_online(root)? {
        return Err(PublishError::RemoteExists(without_password(&found)));
    }
    git(root, &["config", PREVIOUS_ADDRESS, &found]).map_err(git_failure)?;
    git(root, &["config", "remote.origin.url", url]).map_err(git_failure)?;
    Ok(LinkedRemote {
        remote_url: without_password(url),
        added: true,
        previous_url,
    })
}

fn forget_previous_address(root: &Path) {
    let _ = git(root, &["config", "--unset-all", PREVIOUS_ADDRESS]);
}

pub(crate) fn unlink_remote(
    project_path: &str,
    remote_url: &str,
    previous_url: Option<&str>,
) -> Result<(), PublishError> {
    let root = repo_root_of(project_path)?;
    let Some(found) = origin_address(root)? else {
        return Ok(());
    };
    if !is_same_address(&found, remote_url.trim()) {
        return Ok(());
    }
    if is_online(root)? {
        return Err(PublishError::AlreadyOnline(without_password(&found)));
    }
    let Some(previous) = previous_url else {
        return git(root, &["remote", "remove", REMOTE_NAME])
            .map(|_| ())
            .map_err(git_failure);
    };
    let kept = git(root, &["config", "--get", PREVIOUS_ADDRESS])
        .ok()
        .map(|raw| raw.trim().to_string())
        .filter(|raw| is_same_address(raw, previous))
        .unwrap_or_else(|| previous.to_string());
    git(root, &["config", "remote.origin.url", &kept]).map_err(git_failure)?;
    forget_previous_address(root);
    Ok(())
}

const PUBLISHABLE_BRANCHES: [&str; 2] = ["main", "master"];

fn current_branch(root: &Path) -> Option<String> {
    git(root, &["symbolic-ref", "--quiet", "--short", "HEAD"])
        .ok()
        .map(|raw| raw.trim().to_string())
        .filter(|name| !name.is_empty())
}

pub(crate) fn other_branch_line(branch: Option<&str>) -> Option<String> {
    match branch {
        Some(name) if PUBLISHABLE_BRANCHES.contains(&name) => None,
        found => Some(format!(
            "Publishing pushes main. Check out main first, this folder is on {}.",
            found.unwrap_or("no branch")
        )),
    }
}

fn tip_of(root: &Path, name: &str) -> Option<String> {
    let commit = format!("{name}^{{commit}}");
    git(root, &["rev-parse", "--verify", "--quiet", &commit])
        .ok()
        .map(|raw| raw.trim().to_string())
        .filter(|sha| !sha.is_empty())
}

enum OtherSide {
    Empty,
    Ours,
    HasFiles(String),
}

struct Going<'a> {
    root: &'a Path,
    branch: &'a str,
    sha: &'a str,
    token: Option<&'a str>,
}

fn other_side(going: &Going, timeout: std::time::Duration) -> Result<OtherSide, String> {
    let listed = run_git_authenticated_within(
        &["ls-remote", "--heads", "--tags", REMOTE_NAME],
        &going.root.to_string_lossy(),
        going.token,
        Some(timeout),
    )
    .map_err(|error| match error {
        crate::proc::git::GitError::Timeout { .. } => {
            "the remote did not answer in time".to_string()
        }
        other => other.to_string(),
    })?;
    if listed.exit_code != 0 {
        return Err(listed.stderr);
    }
    let refs: Vec<(&str, &str)> = listed
        .stdout
        .lines()
        .filter_map(|line| line.split_once('\t'))
        .collect();
    let ours = format!("refs/heads/{}", going.branch);
    let there = refs.iter().find(|(_, name)| *name == ours);
    if let Some((sha, _)) = there {
        if *sha == going.sha {
            return Ok(OtherSide::Ours);
        }
        let tracking = format!("refs/remotes/{REMOTE_NAME}/{}", going.branch);
        if tip_of(going.root, &tracking).as_deref() == Some(*sha) {
            return Ok(OtherSide::Empty);
        }
    }
    let Some((_, first)) = there.or_else(|| refs.first()) else {
        return Ok(OtherSide::Empty);
    };
    let name = first
        .trim_start_matches("refs/heads/")
        .trim_start_matches("refs/tags/");
    Ok(OtherSide::HasFiles(name.to_string()))
}

fn push_checked_commit(going: &Going) -> Result<(), String> {
    let refspec = format!("{}:refs/heads/{}", going.sha, going.branch);
    let pushed = run_git_authenticated(
        &[
            "push",
            "--no-follow-tags",
            "--no-recurse-submodules",
            REMOTE_NAME,
            &refspec,
        ],
        &going.root.to_string_lossy(),
        going.token,
    );
    match pushed {
        Ok(run) if run.exit_code == 0 => Ok(()),
        Ok(run) => Err(run.stderr),
        Err(error) => Err(error.to_string()),
    }
}

fn follow_the_remote(going: &Going) -> Result<(), String> {
    let branch = going.branch;
    let tracking = format!("refs/remotes/{REMOTE_NAME}/{branch}");
    let head = format!("refs/remotes/{REMOTE_NAME}/HEAD");
    let remote_key = format!("branch.{branch}.remote");
    let merge_key = format!("branch.{branch}.merge");
    let merge = format!("refs/heads/{branch}");
    let steps = [
        vec!["update-ref", &tracking, going.sha],
        vec!["symbolic-ref", &head, &tracking],
        vec!["config", &remote_key, REMOTE_NAME],
        vec!["config", &merge_key, &merge],
    ];
    for step in &steps {
        git(going.root, step).map_err(|error| error.to_string())?;
    }
    forget_previous_address(going.root);
    Ok(())
}

fn checked_commit(root: &Path, commit: &str) -> Option<String> {
    let is_sha = commit.len() >= 40 && commit.bytes().all(|byte| byte.is_ascii_hexdigit());
    is_sha
        .then(|| tip_of(root, commit))
        .flatten()
        .filter(|found| found == commit)
}

pub(crate) fn publish_main(
    project_path: &str,
    commit: &str,
    looked_at: &[LookedAt],
    token: Option<&str>,
    probe_timeout: std::time::Duration,
) -> Result<PublishOutcome, PublishError> {
    let root = repo_root_of(project_path)?;
    if tip_of(root, "HEAD").is_none() {
        return Ok(PublishOutcome::NothingToPublish);
    }
    let Some(sha) = checked_commit(root, commit) else {
        return Ok(PublishOutcome::Changed);
    };
    let branch = current_branch(root);
    if let Some(line) = other_branch_line(branch.as_deref()) {
        return Ok(failed(PublishStep::Check, line));
    }
    let branch = branch.unwrap_or_default();
    match origin_address(root) {
        Ok(Some(_)) => {}
        Ok(None) => return Ok(PublishOutcome::NoRemote),
        Err(error) => return Ok(failed(PublishStep::Check, error.to_string())),
    }
    match secrets_in_history(root, &sha) {
        Ok(found) => {
            if let Some(line) = secret_in_history_line(&found, looked_at) {
                return Ok(failed(PublishStep::Check, line));
            }
        }
        Err(error) => return Ok(failed(PublishStep::Check, error.to_string())),
    }
    let going = Going {
        root,
        branch: &branch,
        sha: &sha,
        token,
    };
    match other_side(&going, probe_timeout) {
        Err(reason) => return Ok(failed(PublishStep::Check, reason)),
        Ok(OtherSide::HasFiles(name)) => return Ok(PublishOutcome::RemoteHasMain { branch: name }),
        Ok(OtherSide::Ours) => {}
        Ok(OtherSide::Empty) => {
            if tip_of(root, "HEAD").as_deref() != Some(going.sha) {
                return Ok(PublishOutcome::Changed);
            }
            if let Err(reason) = push_checked_commit(&going) {
                return Ok(failed(PublishStep::Push, reason));
            }
        }
    }
    if let Err(reason) = follow_the_remote(&going) {
        return Ok(failed(PublishStep::Head, reason));
    }
    Ok(PublishOutcome::Published { branch, sha })
}

#[tauri::command]
pub async fn project_link_remote(
    project_path: String,
    remote_url: String,
) -> Result<LinkedRemote, PublishError> {
    tauri::async_runtime::spawn_blocking(move || link_remote(&project_path, &remote_url))
        .await
        .map_err(|error| PublishError::Git {
            message: error.to_string(),
        })?
}

#[tauri::command]
pub async fn project_unlink_remote(
    path: String,
    remote_url: String,
    previous_url: Option<String>,
) -> Result<(), PublishError> {
    tauri::async_runtime::spawn_blocking(move || {
        unlink_remote(&path, &remote_url, previous_url.as_deref())
    })
    .await
    .map_err(|error| PublishError::Git {
        message: error.to_string(),
    })?
}

#[tauri::command]
pub async fn project_publish_main(
    project_path: String,
    commit: String,
    looked_at: Option<Vec<LookedAt>>,
    workspace_id: Option<String>,
    project_id: Option<String>,
) -> Result<PublishOutcome, PublishError> {
    tauri::async_runtime::spawn_blocking(move || {
        let token = read_token(workspace_id.as_deref(), project_id.as_deref())?;
        publish_main(
            &project_path,
            &commit,
            &looked_at.unwrap_or_default(),
            token.as_deref(),
            PUBLISH_PROBE_TIMEOUT,
        )
    })
    .await
    .map_err(|error| PublishError::Git {
        message: error.to_string(),
    })?
}

#[cfg(test)]
mod tests;
