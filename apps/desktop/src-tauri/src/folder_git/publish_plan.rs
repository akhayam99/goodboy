use std::collections::BTreeSet;
use std::path::{Path, PathBuf};
use std::time::Duration;

use serde::Deserialize;

use super::history::{secret_in_history_line, secrets_in_history};
use super::publish_entries::{publish_entries, read_status, FolderFiles, PlannedEntry, Unmerged};
use super::{
    author_of, blocking, candidate_paths, canonical_folder, has_goodboy_sessions, publish_commit,
    state_of, FirstCommit, FirstCommitPlan, FolderGitError, PlanStart, DEFAULT_BRANCH,
};
use crate::proc::git::Git;
use crate::publish::other_branch_line;
use crate::repo::{has_commit, RepoState};

const STATUS_TIMEOUT: Duration = Duration::from_secs(120);

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CommitAllAuthor {
    pub name: String,
    pub email: String,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CommitAllArgs {
    pub path: String,
    pub include: Vec<String>,
    pub leave_out: Vec<String>,
    pub message: String,
    pub author: Option<CommitAllAuthor>,
}

#[derive(Debug)]
pub(super) struct PublishRead {
    pub root: PathBuf,
    pub start: PlanStart,
    pub branch: String,
    pub rows: Vec<PlannedEntry>,
    pub secrets: Vec<String>,
}

pub(super) fn names_of(root: &Path, args: &[&str]) -> Result<String, FolderGitError> {
    let output = Git::new()
        .cwd(root)
        .env("GIT_OPTIONAL_LOCKS", "0")
        .args(args)
        .timeout(STATUS_TIMEOUT)
        .output()
        .map_err(|error| FolderGitError::Git {
            message: error.to_string(),
        })?;
    if !output.success() {
        return Err(FolderGitError::Git {
            message: output.stderr_redacted().trim().to_string(),
        });
    }
    Ok(output.stdout_lossy())
}

pub(super) fn path_set(raw: &str) -> BTreeSet<String> {
    super::split_paths(raw).into_iter().collect()
}

fn start_of(root: &Path) -> Result<PlanStart, FolderGitError> {
    match state_of(root)? {
        RepoState::Absent => Ok(PlanStart::NoGit),
        RepoState::Nested(toplevel) => Err(FolderGitError::InsideRepository(toplevel)),
        RepoState::AtRoot if has_commit(root) => Ok(PlanStart::Changes),
        RepoState::AtRoot => Ok(PlanStart::NoCommits),
    }
}

fn branch_to_publish(root: &Path, start: PlanStart) -> Result<String, FolderGitError> {
    if start == PlanStart::NoGit {
        return Ok(DEFAULT_BRANCH.to_string());
    }
    let branch = super::run(root, &["symbolic-ref", "--quiet", "--short", "HEAD"])
        .ok()
        .map(|found| found.trim().to_string());
    match other_branch_line(branch.as_deref()) {
        Some(line) => Err(FolderGitError::NotReady(line)),
        None => Ok(branch.unwrap_or_else(|| DEFAULT_BRANCH.to_string())),
    }
}

type FilesAndSecrets = (FolderFiles, Vec<String>);

fn read_tracked(root: &Path) -> Result<FilesAndSecrets, FolderGitError> {
    if let Some(operation) = crate::worktree::in_progress_operation(root) {
        let name = crate::worktree::operation_label(operation);
        return Err(FolderGitError::NotReady(format!(
            "A {name} is in progress in this folder. Finish it, then retry."
        )));
    }
    let (status, tree, secrets) = std::thread::scope(|scope| {
        let status = scope.spawn(|| {
            names_of(
                root,
                &[
                    "status",
                    "--porcelain=v1",
                    "-z",
                    "--untracked-files=all",
                    "--no-renames",
                ],
            )
        });
        let tree = scope.spawn(|| names_of(root, &["ls-tree", "-r", "-z", "--name-only", "HEAD"]));
        let secrets = secrets_in_history(root, "HEAD");
        (joined(status), joined(tree), secrets)
    });
    let files = read_status(&status?, path_set(&tree?)).map_err(|Unmerged(count)| {
        let files = match count {
            1 => "file has",
            _ => "files have",
        };
        FolderGitError::NotReady(format!(
            "{count} {files} conflicts. Solve them, then retry."
        ))
    })?;
    Ok((files, secrets?))
}

fn joined<T>(running: std::thread::ScopedJoinHandle<'_, T>) -> T {
    running
        .join()
        .unwrap_or_else(|panic| std::panic::resume_unwind(panic))
}

pub(super) fn read_publish(path: &str) -> Result<PublishRead, FolderGitError> {
    let root = canonical_folder(path)?;
    let start = start_of(&root)?;
    let branch = branch_to_publish(&root, start)?;
    let (files, secrets) = match start {
        PlanStart::Changes => read_tracked(&root)?,
        PlanStart::NoGit | PlanStart::NoCommits => {
            let fresh = candidate_paths(&root, start)?.into_iter().collect();
            let files = FolderFiles {
                fresh,
                ..FolderFiles::default()
            };
            (files, Vec::new())
        }
    };
    let rows = publish_entries(&files, has_goodboy_sessions(&root));
    Ok(PublishRead {
        root,
        start,
        branch,
        rows,
        secrets,
    })
}

pub(crate) fn publish_plan_blocking(path: &str) -> Result<FirstCommitPlan, FolderGitError> {
    let read = read_publish(path)?;
    let entries: Vec<_> = read.rows.into_iter().map(|row| row.entry).collect();
    let nested = super::plan::nested_repositories(&entries);
    Ok(FirstCommitPlan {
        root_path: read.root.to_string_lossy().into_owned(),
        start: read.start,
        branch: read.branch,
        author: author_of(&read.root),
        entries,
        has_ignore_file: read.root.join(".gitignore").is_file(),
        secrets_in_history: read.secrets,
        nested,
    })
}

pub(super) fn refuse_known_secrets(read: &PublishRead) -> Result<(), FolderGitError> {
    match secret_in_history_line(&read.secrets) {
        Some(line) => Err(FolderGitError::SecretInHistory(line)),
        None => Ok(()),
    }
}

#[cfg(test)]
pub(crate) fn commit_everything(
    path: &str,
    leave_out: &[&str],
) -> Result<FirstCommit, FolderGitError> {
    publish_commit::commit_all_blocking(&CommitAllArgs {
        path: path.to_string(),
        include: Vec::new(),
        leave_out: leave_out.iter().map(|key| (*key).to_string()).collect(),
        message: "Initial commit".to_string(),
        author: Some(CommitAllAuthor {
            name: "Dana Reyes".to_string(),
            email: "dana@acme.dev".to_string(),
        }),
    })
}

#[tauri::command]
pub async fn folder_git_publish_plan(path: String) -> Result<FirstCommitPlan, FolderGitError> {
    blocking(move || publish_plan_blocking(&path)).await
}

#[tauri::command]
pub async fn folder_git_commit_all(args: CommitAllArgs) -> Result<FirstCommit, FolderGitError> {
    blocking(move || publish_commit::commit_all_blocking(&args)).await
}
