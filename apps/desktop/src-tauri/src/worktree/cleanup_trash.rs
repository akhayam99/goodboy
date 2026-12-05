use super::branch_name::branch_name_problem;
use super::error::WorktreeError;
use super::git::{git, RunGit};
use super::inspect::{common_git_dir_with, worktree_git_dir_with};
use super::restore::{restore_branch_refusal, restore_destination};
use super::types::{FolderVerdict, WorktreeRestoreRefusal, WorktreeRestoreResult};
use crate::storage::cleanup::is_worktree_trash_name;
use crate::storage::cleanup::trash::{
    copy_recursive, move_path, path_bytes, remove_any, trash_dir, unique_in,
};
use serde::{Deserialize, Serialize};
use std::path::{Path, PathBuf};

const CHECKOUT: &str = "checkout";
const GIT_ADMIN: &str = "git-admin";

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct WorktreeTrashReceipt {
    pub trash_dir: String,
    pub admin_name: String,
    pub bytes: u64,
}

#[derive(Debug, Clone, Copy, Serialize, PartialEq, Eq)]
#[serde(rename_all = "kebab-case")]
pub enum WorktreeTrashRefusal {
    NotSafe,
    UnpushedCommits,
    WriterLeaseHeld,
    NoTrash,
}

#[derive(Debug, Clone, Copy, Serialize, PartialEq, Eq)]
#[serde(tag = "kind", rename_all = "kebab-case")]
pub enum WorktreeDiscardResult {
    Discarded,
    KeptOriginalGone,
}

#[derive(Debug, Serialize, PartialEq, Eq)]
#[serde(tag = "kind", rename_all = "kebab-case")]
pub enum WorktreeTrashResult {
    Trashed { receipt: WorktreeTrashReceipt },
    Refused { reason: WorktreeTrashRefusal },
}

fn io_error(message: String) -> WorktreeError {
    WorktreeError::Io(std::io::Error::other(message))
}

fn admin_dir_of(
    repo_path: &Path,
    folder: &Path,
    run_git: RunGit<'_>,
) -> Result<(PathBuf, String), WorktreeError> {
    let admin = worktree_git_dir_with(folder, run_git)
        .ok_or_else(|| io_error("the worktree has no git folder".to_string()))?;
    let common = common_git_dir_with(repo_path, run_git)
        .ok_or_else(|| io_error("the repository has no git folder".to_string()))?;
    let name = admin
        .file_name()
        .and_then(|name| name.to_str())
        .unwrap_or_default()
        .to_string();
    if name.is_empty() || admin.parent() != Some(common.join("worktrees").as_path()) {
        return Err(io_error(
            "the worktree git folder is not where git keeps its worktrees".to_string(),
        ));
    }
    Ok((admin, name))
}

pub(crate) struct TrashWorktreeParams<'a> {
    pub repo_path: &'a Path,
    pub path: &'a Path,
    pub trash: &'a Path,
}

pub(crate) fn trash_worktree_with(
    params: &TrashWorktreeParams<'_>,
    run_git: RunGit<'_>,
    is_lease_live: &mut dyn FnMut(&Path) -> bool,
    local_only: &mut dyn FnMut(&Path) -> Option<u32>,
) -> Result<WorktreeTrashResult, WorktreeError> {
    let TrashWorktreeParams {
        repo_path,
        path,
        trash,
    } = params;
    let registered = crate::storage::registered_worktrees(repo_path, run_git);
    let facts = crate::storage::folder_facts_with(
        repo_path,
        &path.to_string_lossy(),
        &registered,
        run_git,
        is_lease_live,
        local_only,
    );
    if facts.verdict == FolderVerdict::Writing {
        return Ok(WorktreeTrashResult::Refused {
            reason: WorktreeTrashRefusal::WriterLeaseHeld,
        });
    }
    if facts.verdict != FolderVerdict::Safe {
        return Ok(WorktreeTrashResult::Refused {
            reason: WorktreeTrashRefusal::NotSafe,
        });
    }
    if facts.local_only_commits != Some(0) {
        return Ok(WorktreeTrashResult::Refused {
            reason: WorktreeTrashRefusal::UnpushedCommits,
        });
    }
    let (admin, admin_name) = admin_dir_of(repo_path, path, run_git)?;
    std::fs::create_dir_all(trash)?;
    let name = path
        .file_name()
        .and_then(|name| name.to_str())
        .unwrap_or("worktree");
    let entry = unique_in(trash, &format!("goodboy-worktree-{name}"));
    std::fs::create_dir(&entry)?;
    let copied = copy_recursive(path, &entry.join(CHECKOUT))
        .and_then(|()| copy_recursive(&admin, &entry.join(GIT_ADMIN)));
    if let Err(error) = copied {
        let _ = remove_any(&entry);
        return Err(error.into());
    }
    Ok(WorktreeTrashResult::Trashed {
        receipt: WorktreeTrashReceipt {
            trash_dir: entry.to_string_lossy().into_owned(),
            bytes: path_bytes(&entry.join(CHECKOUT)),
            admin_name,
        },
    })
}

fn trash_entry(trash: &Path, receipt: &WorktreeTrashReceipt) -> Option<PathBuf> {
    let entry = PathBuf::from(&receipt.trash_dir);
    let name = entry.file_name()?.to_str()?;
    let is_inside = entry.parent() == Some(trash);
    (is_inside && is_worktree_trash_name(name)).then_some(entry)
}

fn refused(path: &Path, reason: WorktreeRestoreRefusal) -> WorktreeRestoreResult {
    WorktreeRestoreResult::Refused {
        path: path.to_string_lossy().into_owned(),
        reason,
    }
}

pub(crate) struct RestoreWorktreeParams<'a> {
    pub repo_path: &'a Path,
    pub path: &'a Path,
    pub branch: &'a str,
    pub trash: &'a Path,
    pub receipt: &'a WorktreeTrashReceipt,
}

pub(crate) fn restore_trashed_worktree_with(
    params: &RestoreWorktreeParams<'_>,
    run_git: RunGit<'_>,
) -> Result<WorktreeRestoreResult, WorktreeError> {
    let RestoreWorktreeParams {
        repo_path,
        path,
        branch,
        trash,
        receipt,
    } = params;
    if branch_name_problem(branch).is_some() || receipt.admin_name.contains(['/', '\\']) {
        return Ok(refused(path, WorktreeRestoreRefusal::BranchMissing));
    }
    let Some(entry) = trash_entry(trash, receipt) else {
        return Ok(refused(path, WorktreeRestoreRefusal::TrashMissing));
    };
    let checkout = entry.join(CHECKOUT);
    let admin = entry.join(GIT_ADMIN);
    if std::fs::symlink_metadata(&checkout).is_err() || std::fs::symlink_metadata(&admin).is_err() {
        return Ok(refused(path, WorktreeRestoreRefusal::TrashMissing));
    }
    let destination = match restore_destination(repo_path, path) {
        Ok(found) => found,
        Err(reason) => return Ok(refused(path, reason)),
    };
    if let Some(reason) = restore_branch_refusal(repo_path, branch, run_git) {
        return Ok(refused(path, reason));
    }
    let Some(common) = common_git_dir_with(repo_path, run_git) else {
        return Ok(refused(path, WorktreeRestoreRefusal::OutsideWorktreeFolder));
    };
    let admin_target = common.join("worktrees").join(&receipt.admin_name);
    if std::fs::symlink_metadata(&admin_target).is_ok() {
        return Ok(refused(path, WorktreeRestoreRefusal::PathTaken));
    }
    std::fs::create_dir_all(common.join("worktrees"))?;
    move_path(&admin, &admin_target)?;
    if let Err(error) = move_path(&checkout, &destination) {
        let _ = move_path(&admin_target, &admin);
        return Err(error.into());
    }
    let repaired = run_git(
        repo_path,
        &[
            "worktree",
            "repair",
            crate::proc::git::END_OF_OPTIONS,
            destination.to_string_lossy().as_ref(),
        ],
    );
    if let Err(error) = repaired {
        let _ = move_path(&destination, &checkout);
        let _ = move_path(&admin_target, &admin);
        return Err(error);
    }
    let _ = remove_any(&entry);
    Ok(WorktreeRestoreResult::Restored {
        path: destination.to_string_lossy().into_owned(),
    })
}

fn discard_entry(
    trash: &Path,
    receipt: &WorktreeTrashReceipt,
    original: &Path,
) -> Result<WorktreeDiscardResult, WorktreeError> {
    let Some(entry) = trash_entry(trash, receipt) else {
        return Err(io_error("this is not a copy Goodboy made".to_string()));
    };
    if std::fs::symlink_metadata(original).is_err() {
        return Ok(WorktreeDiscardResult::KeptOriginalGone);
    }
    match remove_any(&entry) {
        Ok(()) => Ok(WorktreeDiscardResult::Discarded),
        Err(error) if error.kind() == std::io::ErrorKind::NotFound => {
            Ok(WorktreeDiscardResult::Discarded)
        }
        Err(error) => Err(error.into()),
    }
}

fn blocking_error(error: tauri::Error) -> WorktreeError {
    io_error(error.to_string())
}

#[tauri::command]
pub async fn worktree_cleanup_trash(
    leases: tauri::State<'_, crate::worktree_writer::WriterLeases>,
    repo_path: String,
    path: String,
) -> Result<WorktreeTrashResult, WorktreeError> {
    let registry = leases.0.clone();
    tauri::async_runtime::spawn_blocking(move || {
        let Some(trash) = trash_dir() else {
            return Ok(WorktreeTrashResult::Refused {
                reason: WorktreeTrashRefusal::NoTrash,
            });
        };
        trash_worktree_with(
            &TrashWorktreeParams {
                repo_path: Path::new(&repo_path),
                path: Path::new(&path),
                trash: &trash,
            },
            &mut |cwd, args| git(cwd, args),
            &mut |folder| {
                crate::worktree_writer::is_lease_live(&registry, folder.to_string_lossy().as_ref())
            },
            &mut |folder| super::detach::local_only_commit_count(folder),
        )
    })
    .await
    .map_err(blocking_error)?
}

#[tauri::command]
pub async fn worktree_cleanup_restore(
    repo_path: String,
    path: String,
    branch: String,
    receipt: WorktreeTrashReceipt,
) -> Result<WorktreeRestoreResult, WorktreeError> {
    tauri::async_runtime::spawn_blocking(move || {
        let Some(trash) = trash_dir() else {
            return Ok(refused(
                Path::new(&path),
                WorktreeRestoreRefusal::TrashMissing,
            ));
        };
        restore_trashed_worktree_with(
            &RestoreWorktreeParams {
                repo_path: Path::new(&repo_path),
                path: Path::new(&path),
                branch: &branch,
                trash: &trash,
                receipt: &receipt,
            },
            &mut |cwd, args| git(cwd, args),
        )
    })
    .await
    .map_err(blocking_error)?
}

#[tauri::command]
pub async fn worktree_cleanup_discard(
    receipt: WorktreeTrashReceipt,
    path: String,
) -> Result<WorktreeDiscardResult, WorktreeError> {
    tauri::async_runtime::spawn_blocking(move || {
        let Some(trash) = trash_dir() else {
            return Ok(WorktreeDiscardResult::Discarded);
        };
        discard_entry(&trash, &receipt, Path::new(&path))
    })
    .await
    .map_err(blocking_error)?
}

#[cfg(test)]
mod tests;
