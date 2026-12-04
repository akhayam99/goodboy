use super::error::WorktreeError;
use super::git::git;
use super::status::{current_branch_name, in_progress_operation};
use serde::{Deserialize, Serialize};
use std::path::{Path, PathBuf};
use thiserror::Error;

#[derive(Debug, Error)]
pub enum LeadEditError {
    #[error("{message}")]
    Refused { code: &'static str, message: String },
    #[error("git failed: {message}")]
    Git { message: String },
    #[error("io error: {0}")]
    Io(#[from] std::io::Error),
}

crate::util::impl_error_serialize!(LeadEditError);

impl From<WorktreeError> for LeadEditError {
    fn from(error: WorktreeError) -> Self {
        LeadEditError::Git {
            message: error.to_string(),
        }
    }
}

impl LeadEditError {
    fn kind(&self) -> &'static str {
        match self {
            LeadEditError::Refused { code, .. } => code,
            LeadEditError::Git { .. } => "git",
            LeadEditError::Io(_) => "io",
        }
    }
}

fn refused(code: &'static str, message: impl Into<String>) -> LeadEditError {
    LeadEditError::Refused {
        code,
        message: message.into(),
    }
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LeadEditPartArgs {
    pub file: String,
    pub old_text: String,
    pub new_text: String,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LeadEditApplyArgs {
    pub worktree_path: String,
    pub expected_branch: String,
    pub base_branch: Option<String>,
    pub is_own_checkout: bool,
    pub message: String,
    pub edits: Vec<LeadEditPartArgs>,
}

#[derive(Debug, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct LeadEditFileStat {
    pub path: String,
    pub added: u32,
    pub removed: u32,
}

#[derive(Debug, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct LeadEditApplied {
    pub sha: String,
    pub parent_sha: String,
    pub branch: String,
    pub files: Vec<LeadEditFileStat>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LeadEditUndoArgs {
    pub worktree_path: String,
    pub expected_branch: String,
    pub sha: String,
    pub parent_sha: String,
}

#[tauri::command]
pub async fn worktree_lead_edit_apply(
    args: LeadEditApplyArgs,
) -> Result<LeadEditApplied, LeadEditError> {
    tauri::async_runtime::spawn_blocking(move || lead_edit_apply_blocking(args))
        .await
        .map_err(|e| LeadEditError::Io(std::io::Error::other(e.to_string())))?
}

#[tauri::command]
pub async fn worktree_lead_edit_undo(args: LeadEditUndoArgs) -> Result<(), LeadEditError> {
    tauri::async_runtime::spawn_blocking(move || lead_edit_undo_blocking(args))
        .await
        .map_err(|e| LeadEditError::Io(std::io::Error::other(e.to_string())))?
}

fn head_of(root: &Path) -> Result<String, LeadEditError> {
    Ok(git(root, &["rev-parse", "HEAD"])?.trim().to_string())
}

fn guard_branch(root: &Path, expected: &str) -> Result<String, LeadEditError> {
    let Some(branch) = current_branch_name(root) else {
        return Err(refused(
            "detached",
            "the folder is not on a branch, so the edit was not applied",
        ));
    };
    if branch != expected {
        return Err(refused(
            "branch_moved",
            format!("the folder is on {branch} now, not on {expected}"),
        ));
    }
    if in_progress_operation(root).is_some() {
        return Err(refused(
            "operation_in_progress",
            "a merge, rebase or cherry-pick is in progress in that folder",
        ));
    }
    Ok(branch)
}

fn safe_target(root: &Path, file: &str) -> Result<PathBuf, LeadEditError> {
    let relative = Path::new(file);
    let is_plain = !file.is_empty()
        && relative.is_relative()
        && relative
            .components()
            .all(|part| matches!(part, std::path::Component::Normal(_)));
    if !is_plain {
        return Err(refused(
            "bad_path",
            format!("{file} is not inside the folder"),
        ));
    }
    let target = root.join(relative);
    let meta = std::fs::symlink_metadata(&target).map_err(|_| {
        refused(
            "not_tracked",
            format!("{file} does not exist: the app never creates a file"),
        )
    })?;
    if meta.file_type().is_symlink() || !meta.is_file() {
        return Err(refused("bad_path", format!("{file} is not a plain file")));
    }
    Ok(target)
}

fn guard_clean_tracked(root: &Path, file: &str) -> Result<(), LeadEditError> {
    if git(root, &["ls-files", "--error-unmatch", "--", file]).is_err() {
        return Err(refused(
            "not_tracked",
            format!("{file} is not tracked by git: the app never creates a file"),
        ));
    }
    let status = git(root, &["status", "--porcelain", "--", file])?;
    if !status.trim().is_empty() {
        return Err(refused(
            "not_clean",
            format!("{file} has a change that is not committed yet"),
        ));
    }
    Ok(())
}

struct Staged {
    target: PathBuf,
    file: String,
    original: String,
    next: String,
}

fn staged_of(root: &Path, edits: &[LeadEditPartArgs]) -> Result<Vec<Staged>, LeadEditError> {
    let mut staged: Vec<Staged> = Vec::new();
    for part in edits {
        let position = staged.iter().position(|found| found.file == part.file);
        let index = match position {
            Some(index) => index,
            None => {
                let target = safe_target(root, &part.file)?;
                guard_clean_tracked(root, &part.file)?;
                let original = std::fs::read(&target)?;
                let original = String::from_utf8(original).map_err(|_| {
                    refused("not_text", format!("{} is not a text file", part.file))
                })?;
                staged.push(Staged {
                    target,
                    file: part.file.clone(),
                    next: original.clone(),
                    original,
                });
                staged.len() - 1
            }
        };
        let entry = &mut staged[index];
        let count = entry.next.matches(part.old_text.as_str()).count();
        if count == 0 {
            return Err(refused(
                "stale",
                format!(
                    "the text to replace is not in {} as written: read the file again",
                    part.file
                ),
            ));
        }
        if count > 1 {
            return Err(refused(
                "ambiguous",
                format!(
                    "the text to replace is in {} {count} times: add the words around it",
                    part.file
                ),
            ));
        }
        entry.next = entry
            .next
            .replacen(part.old_text.as_str(), part.new_text.as_str(), 1);
    }
    Ok(staged)
}

fn roll_back(root: &Path, staged: &[Staged]) {
    let files: Vec<&str> = staged.iter().map(|entry| entry.file.as_str()).collect();
    let mut args = vec!["checkout", "HEAD", "--"];
    args.extend(files);
    let _ = git(root, &args);
    for entry in staged {
        let _ = std::fs::write(&entry.target, &entry.original);
    }
}

fn stats_of(root: &Path, parent: &str, sha: &str) -> Result<Vec<LeadEditFileStat>, LeadEditError> {
    let raw = git(
        root,
        &[
            "-c",
            "core.quotepath=false",
            "diff",
            "--numstat",
            parent,
            sha,
        ],
    )?;
    Ok(raw
        .lines()
        .filter_map(|line| {
            let mut cells = line.splitn(3, '\t');
            let added = cells.next()?.parse::<u32>().unwrap_or(0);
            let removed = cells.next()?.parse::<u32>().unwrap_or(0);
            let path = cells.next()?.to_string();
            Some(LeadEditFileStat {
                path,
                added,
                removed,
            })
        })
        .collect())
}

pub(super) fn lead_edit_apply_blocking(
    args: LeadEditApplyArgs,
) -> Result<LeadEditApplied, LeadEditError> {
    let root = Path::new(&args.worktree_path);
    if !root.is_dir() {
        return Err(refused("mount_missing", "the folder is not on disk"));
    }
    let branch = guard_branch(root, &args.expected_branch)?;
    if args.is_own_checkout {
        match args.base_branch.as_deref() {
            None => return Err(refused(
                "base_unknown",
                "your own folder has no base branch to compare with, so the edit was not applied",
            )),
            Some(base) if base == branch => return Err(refused(
                "base_branch",
                format!(
                    "your own folder is on {branch}, the base branch: the edit goes to an agent"
                ),
            )),
            Some(_) => {}
        }
    }
    let staged = staged_of(root, &args.edits)?;
    let parent_sha = head_of(root)?;
    for entry in &staged {
        std::fs::write(&entry.target, &entry.next)?;
    }
    let files: Vec<&str> = staged.iter().map(|entry| entry.file.as_str()).collect();
    let mut add = vec!["add", "--"];
    add.extend(files.iter().copied());
    let mut commit = vec!["commit", "--quiet", "-m", args.message.as_str(), "--"];
    commit.extend(files.iter().copied());
    if let Err(error) = git(root, &add).and_then(|_| git(root, &commit)) {
        roll_back(root, &staged);
        return Err(refused("commit_failed", error.to_string()));
    }
    let sha = head_of(root)?;
    let files = stats_of(root, &parent_sha, &sha)?;
    Ok(LeadEditApplied {
        sha,
        parent_sha,
        branch,
        files,
    })
}

pub(super) fn lead_edit_undo_blocking(args: LeadEditUndoArgs) -> Result<(), LeadEditError> {
    let root = Path::new(&args.worktree_path);
    if !root.is_dir() {
        return Err(refused("mount_missing", "the folder is not on disk"));
    }
    guard_branch(root, &args.expected_branch)?;
    let head = head_of(root)?;
    let parent = git(root, &["rev-parse", &format!("{}^", args.sha)])
        .map(|found| found.trim().to_string())
        .unwrap_or_default();
    if head != args.sha || parent != args.parent_sha {
        return Err(refused(
            "head_moved",
            "the branch has a newer commit on top of the edit, so it is not undone here",
        ));
    }
    let remotes = git(root, &["branch", "--remotes", "--contains", &args.sha])?;
    if !remotes.trim().is_empty() {
        return Err(refused(
            "pushed",
            "the edit was already pushed, so it is not undone here",
        ));
    }
    git(root, &["reset", "--keep", &args.parent_sha])
        .map_err(|error| refused("reset_failed", error.to_string()))?;
    Ok(())
}

#[cfg(test)]
mod tests;
