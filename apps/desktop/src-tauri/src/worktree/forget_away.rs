use super::error::WorktreeError;
use super::git::RunGit;
use super::place_lock::Lock;
use super::places::is_away;
use super::remove::{forget_with, record_of_with};
use super::types::{WorktreeRemovalReason, WorktreeRemovalResult};
use std::path::Path;

fn is_on_no_branch(repo_path: &Path, head: &str, run_git: RunGit<'_>) -> Option<bool> {
    if head.chars().all(|digit| digit == '0') {
        return Some(false);
    }
    run_git(
        repo_path,
        &[
            "rev-list",
            "--max-count=1",
            head,
            "--not",
            "--branches",
            "--tags",
            "--remotes",
        ],
    )
    .ok()
    .map(|raw| !raw.trim().is_empty())
}

pub(super) fn forget_away_worktree_with(
    repo_path: &Path,
    target: &Path,
    run_git: RunGit<'_>,
    is_lease_live: &mut dyn FnMut(&Path) -> bool,
) -> Result<WorktreeRemovalResult, WorktreeError> {
    let path = target.to_string_lossy().into_owned();
    let kept = |reason: WorktreeRemovalReason| {
        Ok(WorktreeRemovalResult::Kept {
            path: path.clone(),
            reasons: vec![reason],
        })
    };
    if !is_away(target) {
        return kept(WorktreeRemovalReason::UnexpectedDirectory);
    }
    if is_lease_live(target) {
        return kept(WorktreeRemovalReason::WriterLeaseHeld);
    }
    let Some(record) = record_of_with(repo_path, target, run_git)? else {
        return Ok(WorktreeRemovalResult::Missing { path });
    };
    if record.lock == Lock::Other {
        return kept(WorktreeRemovalReason::Locked);
    }
    match is_on_no_branch(repo_path, &record.head, run_git) {
        Some(false) => {}
        Some(true) => return kept(WorktreeRemovalReason::CommitsOnNoBranch),
        None => return kept(WorktreeRemovalReason::StatusUnavailable),
    }
    forget_with(repo_path, &record, run_git)?;
    Ok(WorktreeRemovalResult::Missing { path })
}
