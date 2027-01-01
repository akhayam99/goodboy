use super::branch_name::branch_name_problem;
use super::create::branch_checkout_path_with;
use super::error::WorktreeError;
use super::git::{git, RunGit};
use super::inspect::canonical_path;
use super::place_lock::lock_in_a_place;
use super::places::{is_away, is_by_rename};
use super::remove::forget_missing_with;
use super::root::WorktreeHome;
use super::types::{WorktreeRestoreRefusal, WorktreeRestoreResult};
use crate::repo_trust::outside_code;
use std::path::{Path, PathBuf};

fn refused(path: &Path, reason: WorktreeRestoreRefusal) -> WorktreeRestoreResult {
    WorktreeRestoreResult::Refused {
        path: path.to_string_lossy().into_owned(),
        reason,
    }
}

pub(super) fn restore_destination(
    repo_path: &Path,
    target: &Path,
) -> Result<PathBuf, WorktreeRestoreRefusal> {
    restore_destination_in(&WorktreeHome::of(repo_path), target)
}

fn restore_destination_in(
    home: &WorktreeHome,
    target: &Path,
) -> Result<PathBuf, WorktreeRestoreRefusal> {
    if is_away(target) {
        return Err(WorktreeRestoreRefusal::PlaceAway);
    }
    let wanted = home.parent_wanted_by(target);
    std::fs::create_dir_all(&wanted).map_err(|_| WorktreeRestoreRefusal::OutsideWorktreeFolder)?;
    let parent = canonical_path(&wanted)
        .filter(|found| home.holding_of(found).is_some())
        .ok_or(WorktreeRestoreRefusal::OutsideWorktreeFolder)?;
    let lexical_parent = target.parent().and_then(canonical_path);
    let name = target
        .file_name()
        .ok_or(WorktreeRestoreRefusal::OutsideWorktreeFolder)?;
    if lexical_parent.as_deref() != Some(parent.as_path()) {
        return Err(WorktreeRestoreRefusal::OutsideWorktreeFolder);
    }
    let destination = parent.join(name);
    if std::fs::symlink_metadata(&destination).is_ok() {
        return Err(WorktreeRestoreRefusal::PathTaken);
    }
    Ok(destination)
}

pub(super) fn restore_branch_refusal(
    repo_path: &Path,
    branch: &str,
    run_git: RunGit<'_>,
) -> Option<WorktreeRestoreRefusal> {
    let local_ref = format!("refs/heads/{branch}");
    if run_git(repo_path, &["rev-parse", "--verify", "--quiet", &local_ref]).is_err() {
        return Some(WorktreeRestoreRefusal::BranchMissing);
    }
    if branch_checkout_path_with(repo_path, branch, run_git).is_some() {
        return Some(WorktreeRestoreRefusal::BranchInUse);
    }
    None
}

pub(crate) fn restore_worktree_folder_with(
    repo_path: &Path,
    target: &Path,
    branch: &str,
    run_git: RunGit<'_>,
) -> Result<WorktreeRestoreResult, WorktreeError> {
    if branch_name_problem(branch).is_some() {
        return Ok(refused(target, WorktreeRestoreRefusal::BranchMissing));
    }
    let destination = match restore_destination(repo_path, target) {
        Ok(found) => found,
        Err(reason) => return Ok(refused(target, reason)),
    };
    if let Some(reason) = restore_branch_refusal(repo_path, branch, run_git) {
        return Ok(refused(target, reason));
    }
    let forgotten = match is_by_rename() {
        true => forget_missing_with(repo_path, &destination, run_git),
        false => run_git(repo_path, &["worktree", "prune"]).map(|_| ()),
    };
    crate::logging::note_failure("worktree prune", forgotten);
    run_git(
        repo_path,
        &[
            "worktree",
            "add",
            crate::proc::git::END_OF_OPTIONS,
            destination.to_string_lossy().as_ref(),
            branch,
        ],
    )?;
    lock_in_a_place(repo_path, &destination, run_git);
    if outside_code::is_branch_outside(repo_path, branch) {
        outside_code::mark_folder(&destination)?;
    }
    Ok(WorktreeRestoreResult::Restored {
        path: destination.to_string_lossy().into_owned(),
    })
}

#[tauri::command]
pub async fn worktree_folder_restore(
    repo_path: String,
    path: String,
    branch: String,
) -> Result<WorktreeRestoreResult, WorktreeError> {
    tauri::async_runtime::spawn_blocking(move || {
        restore_worktree_folder_with(
            Path::new(&repo_path),
            Path::new(&path),
            &branch,
            &mut |cwd, args| git(cwd, args),
        )
    })
    .await
    .map_err(|e| WorktreeError::Io(std::io::Error::other(e.to_string())))?
}

#[cfg(test)]
mod tests;
