use super::inspect::canonical_path;
use super::place_lock::{lock_of, Lock};
use super::types::WorktreeInspection;
use crate::proc::git_head::{dirs_of_dot_git, resolve_from};
use std::path::Path;

const LINKED_FOLDERS: &str = "worktrees";
const OWN_CONFIG: &str = "config.worktree";
const LOCK: &str = "locked";

pub(super) fn registered_on_disk(
    repo_path: &Path,
    worktree_path: &Path,
) -> Option<WorktreeInspection> {
    let target = canonical_path(worktree_path)?;
    let dot_git = target.join(".git");
    if !dot_git.is_file() {
        return None;
    }
    let linked = dirs_of_dot_git(&target, &dot_git)?;
    let own = canonical_path(&linked.head_dir)?;
    let common = canonical_path(&linked.common_dir)?;
    let repository = dirs_of_dot_git(repo_path, &repo_path.join(".git"))?;
    let is_of_this_repository = canonical_path(&repository.common_dir)? == common
        && own.parent() == Some(common.join(LINKED_FOLDERS).as_path());
    let is_whole = own.join("HEAD").is_file()
        && common.join("HEAD").is_file()
        && common.join("objects").is_dir()
        && !own.join(OWN_CONFIG).exists();
    if !is_of_this_repository || !is_whole {
        return None;
    }
    let named = std::fs::read_to_string(own.join("gitdir")).ok()?;
    if canonical_path(&resolve_from(&own, &named))? != canonical_path(&dot_git)? {
        return None;
    }
    let lock = std::fs::read_to_string(own.join(LOCK))
        .ok()
        .filter(|reason| lock_of(Some(reason)) == Lock::Other);
    Some(WorktreeInspection::Registered {
        path: target.to_string_lossy().into_owned(),
        is_main: false,
        is_locked: lock.is_some(),
        lock_reason: lock
            .map(|reason| reason.trim().to_string())
            .filter(|reason| !reason.is_empty()),
    })
}

#[cfg(test)]
mod tests;
