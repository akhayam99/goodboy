use std::collections::BTreeSet;
use std::path::{Path, PathBuf};
use std::time::Duration;

use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};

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
    pub list_id: String,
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
    pub head: Option<String>,
    pub rows: Vec<PlannedEntry>,
    pub pending: BTreeSet<String>,
    pub secrets: Vec<String>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PublishPlan {
    #[serde(flatten)]
    pub list: FirstCommitPlan,
    pub list_id: String,
    pub settled_commit: Option<String>,
}

impl PublishRead {
    pub(super) fn list_id(&self) -> String {
        let mut digest = Sha256::new();
        let mut add = |text: &str| {
            digest.update(text.len().to_le_bytes());
            digest.update(text.as_bytes());
        };
        add(&format!("{:?}", self.start));
        add(&self.branch);
        add(self.head.as_deref().unwrap_or_default());
        for row in &self.rows {
            let entry = &row.entry;
            add(&format!(
                "{:?} {} {} {} {}",
                entry.kind,
                entry.is_left_out,
                entry.can_toggle,
                entry.is_changed,
                row.paths.len()
            ));
            add(&entry.key);
            for path in &row.paths {
                add(path);
            }
        }
        for path in &self.pending {
            add(path);
        }
        format!("{:x}", digest.finalize())
    }

    fn settled_commit(&self) -> Option<String> {
        let left_out: BTreeSet<&String> = self
            .rows
            .iter()
            .filter(|row| row.entry.is_left_out)
            .flat_map(|row| &row.paths)
            .collect();
        let is_settled = self.pending.iter().all(|path| left_out.contains(path));
        self.head.clone().filter(|_| is_settled)
    }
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

fn read_tracked(root: &Path, head: &str) -> Result<FilesAndSecrets, FolderGitError> {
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
        let tree = scope.spawn(|| names_of(root, &["ls-tree", "-r", "-z", "--name-only", head]));
        let secrets = secrets_in_history(root, head);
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
    let head = super::undo::head_of(&root);
    let (files, secrets) = match start {
        PlanStart::Changes => read_tracked(&root, head.as_deref().unwrap_or("HEAD"))?,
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
        head,
        pending: [files.fresh, files.changed, files.removed]
            .into_iter()
            .flatten()
            .collect(),
        rows,
        secrets,
    })
}

pub(crate) fn publish_plan_blocking(path: &str) -> Result<PublishPlan, FolderGitError> {
    let read = read_publish(path)?;
    let list_id = read.list_id();
    let settled_commit = read.settled_commit();
    let entries: Vec<_> = read.rows.into_iter().map(|row| row.entry).collect();
    let nested = super::plan::nested_repositories(&entries);
    let list = FirstCommitPlan {
        root_path: read.root.to_string_lossy().into_owned(),
        start: read.start,
        branch: read.branch,
        author: author_of(&read.root),
        entries,
        has_ignore_file: read.root.join(".gitignore").is_file(),
        secrets_in_history: read.secrets,
        nested,
    };
    Ok(PublishPlan {
        list,
        list_id,
        settled_commit,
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
        list_id: read_publish(path)?.list_id(),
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
pub async fn folder_git_publish_plan(path: String) -> Result<PublishPlan, FolderGitError> {
    blocking(move || publish_plan_blocking(&path)).await
}

#[tauri::command]
pub async fn folder_git_commit_all(args: CommitAllArgs) -> Result<FirstCommit, FolderGitError> {
    blocking(move || publish_commit::commit_all_blocking(&args)).await
}
