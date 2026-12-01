use super::branch_move::BranchTarget;
use crate::worktree::error::WorktreeError;
use crate::worktree::git::{git, short_of};
use std::path::{Path, PathBuf};

const WRONG_BRANCH: &str =
    "your working copy is on another branch than the one the fix was made for, so nothing was changed";
const NOT_ON_HISTORY: &str =
    "your branch no longer holds the head the fix was made on, so nothing was changed";

fn branch_note(journal: &Path) -> PathBuf {
    journal.with_extension("branch")
}

pub(super) fn moved_error(
    journal: &Path,
    target: &BranchTarget,
    expected: &str,
) -> Result<WorktreeError, WorktreeError> {
    if let Some(dir) = journal.parent() {
        std::fs::create_dir_all(dir)?;
    }
    std::fs::write(
        branch_note(journal),
        format!("{}\n", target.refname.as_deref().unwrap_or_default()),
    )?;
    Ok(WorktreeError::Git {
        message: format!(
            "the branch moved: expected head {}, found {}",
            short_of(expected),
            short_of(&target.head)
        ),
    })
}

pub(super) fn ensure_same_branch(
    path: &Path,
    journal: &Path,
    expected: &str,
    target: &BranchTarget,
) -> Result<(), WorktreeError> {
    let wrong_branch = || WorktreeError::Git {
        message: WRONG_BRANCH.to_string(),
    };
    let remembered = std::fs::read_to_string(branch_note(journal)).map_err(|_| wrong_branch())?;
    if remembered.trim() != target.refname.as_deref().unwrap_or_default() {
        return Err(wrong_branch());
    }
    let reflog_of = target.refname.as_deref().unwrap_or("HEAD");
    let history = git(path, &["reflog", "show", "--format=%H", reflog_of]).unwrap_or_default();
    if !history.lines().any(|line| line.trim() == expected) {
        return Err(WorktreeError::Git {
            message: NOT_ON_HISTORY.to_string(),
        });
    }
    Ok(())
}
