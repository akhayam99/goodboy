use super::error::WorktreeError;
use super::git::RunGit;
use super::places::is_in_a_place;
use crate::proc::git_head::{dirs_of_dot_git, resolve_from};
use std::path::{Path, PathBuf};

const LOCK: &str = "locked";
const OWN_REASON: &str = "made by Goodboy in a folder chosen in Settings, its disk may be away";

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(super) enum Lock {
    None,
    Own,
    Other,
}

pub(super) fn lock_of(reason: Option<&str>) -> Lock {
    match reason.map(str::trim) {
        None => Lock::None,
        Some(OWN_REASON) => Lock::Own,
        Some(_) => Lock::Other,
    }
}

fn lock_in(record: &Path) -> Lock {
    lock_of(std::fs::read_to_string(record.join(LOCK)).ok().as_deref())
}

pub(super) fn lock_of_checkout(checkout: &Path) -> Lock {
    let dot_git = checkout.join(".git");
    if !dot_git.is_file() {
        return Lock::None;
    }
    dirs_of_dot_git(checkout, &dot_git).map_or(Lock::None, |found| lock_in(&found.head_dir))
}

pub(super) fn lock_on_disk(repo_path: &Path, is_wanted: &dyn Fn(&Path) -> bool) -> Lock {
    let records = dirs_of_dot_git(repo_path, &repo_path.join(".git"))
        .and_then(|found| std::fs::read_dir(found.common_dir.join("worktrees")).ok());
    let Some(records) = records else {
        return Lock::None;
    };
    let checkout_of = |record: &Path| -> Option<PathBuf> {
        let named = std::fs::read_to_string(record.join("gitdir")).ok()?;
        resolve_from(record, &named).parent().map(Path::to_path_buf)
    };
    records
        .flatten()
        .map(|entry| entry.path())
        .find(|record| checkout_of(record).is_some_and(|checkout| is_wanted(&checkout)))
        .map_or(Lock::None, |record| lock_in(&record))
}

pub(super) fn put_own_lock(repo_path: &Path, checkout: &str, run_git: RunGit<'_>) {
    crate::logging::note_failure(
        "worktree lock",
        run_git(
            repo_path,
            &["worktree", "lock", "--reason", OWN_REASON, checkout],
        ),
    );
}

pub(super) fn take_own_lock_off(
    repo_path: &Path,
    checkout: &str,
    run_git: RunGit<'_>,
) -> Result<(), WorktreeError> {
    run_git(repo_path, &["worktree", "unlock", checkout]).map(|_| ())
}

pub(super) fn lock_in_a_place(repo_path: &Path, checkout: &Path, run_git: RunGit<'_>) {
    if is_in_a_place(checkout) {
        put_own_lock(repo_path, &checkout.to_string_lossy(), run_git);
    }
}
