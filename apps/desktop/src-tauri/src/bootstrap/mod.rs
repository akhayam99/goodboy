mod clear;
mod lock;
mod snapshot;

pub(crate) use snapshot::hash_paths;

use std::path::{Path, PathBuf};

use serde::{Deserialize, Serialize};
use thiserror::Error;

use crate::repo::{has_commit, is_repo_root};
use crate::worktree::{
    delete_what_git_left, discard_own_worktree, git, ignored_files_at_risk, in_progress_operation,
    prune_what_git_left, ProjectRoots,
};
use clear::{
    align_main, checked_snapshot, clear_root, recover, rev, verified_worktree,
    worktree_under_goodboy,
};
pub use clear::{AlignOutcome, ClearReport, RecoverState};
use lock::MoveLock;
pub use snapshot::FileChange;
use snapshot::{
    absolute_git_dir, list_changes, nested_repositories, object_sizes, run, take_snapshot,
};

const LARGE_FILE_BYTES: u64 = 100 * 1024 * 1024;

#[derive(Debug, Error)]
pub enum BootstrapError {
    #[error("{0} is not a git repository root")]
    NotARepo(String),
    #[error("the project has no commit yet")]
    NoCommit,
    #[error("another move is running for this project")]
    Locked,
    #[error("a {0} is in progress in the project folder")]
    OperationInProgress(String),
    #[error("{0} files in the project folder have merge conflicts")]
    Unmerged(usize),
    #[error("there is nothing to move")]
    NothingToMove,
    #[error("these folders hold their own git repository: {0}")]
    NestedRepository(String),
    #[error("the remote branch {0} is not available here yet")]
    RemoteBranchMissing(String),
    #[error("{0}")]
    InvalidInput(String),
    #[error("a branch named {0} already exists")]
    BranchTaken(String),
    #[error("the work does not apply on top of {base}: {paths}")]
    ApplyConflict { base: String, paths: String },
    #[error("the copy does not match the project folder for: {0}")]
    VerifyFailed(String),
    #[error("the project folder changed since the snapshot was taken")]
    RootMoved,
    #[error("git failed: {message}")]
    Git { message: String },
    #[error("io error: {0}")]
    Io(#[from] std::io::Error),
}

crate::util::impl_error_serialize!(BootstrapError);

impl BootstrapError {
    fn kind(&self) -> &'static str {
        match self {
            BootstrapError::NotARepo(_) => "not_a_repo",
            BootstrapError::NoCommit => "no_commit",
            BootstrapError::Locked => "locked",
            BootstrapError::OperationInProgress(_) => "operation_in_progress",
            BootstrapError::Unmerged(_) => "unmerged",
            BootstrapError::NothingToMove => "nothing_to_move",
            BootstrapError::NestedRepository(_) => "nested_repository",
            BootstrapError::RemoteBranchMissing(_) => "remote_branch_missing",
            BootstrapError::InvalidInput(_) => "invalid_input",
            BootstrapError::BranchTaken(_) => "branch_taken",
            BootstrapError::ApplyConflict { .. } => "apply_conflict",
            BootstrapError::VerifyFailed(_) => "verify_failed",
            BootstrapError::RootMoved => "root_moved",
            BootstrapError::Git { .. } => "git",
            BootstrapError::Io(_) => "io",
        }
    }
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PrepareArgs {
    pub project_path: String,
    pub project_key: String,
    pub branch: String,
    pub base_branch: String,
}

#[derive(Debug, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct MovedFile {
    pub path: String,
    pub change: FileChange,
    pub size: u64,
}

#[derive(Debug, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct IgnoredAtRisk {
    pub count: u32,
    pub samples: Vec<String>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ApplyArgs {
    pub project_path: String,
    pub snapshot_id: String,
    pub worktree_path: String,
    pub base_branch: String,
}

#[derive(Debug, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct BootstrapPrepared {
    pub snapshot_id: String,
    pub snapshot_ref: String,
    pub branch: String,
    pub branch_tip: String,
    pub base_branch: String,
    pub files: Vec<MovedFile>,
    pub large_files: Vec<String>,
    pub ignored_at_risk: IgnoredAtRisk,
}

fn is_safe_token(raw: &str) -> bool {
    !raw.is_empty()
        && raw.len() <= 80
        && raw
            .chars()
            .all(|c| c.is_ascii_alphanumeric() || matches!(c, '-' | '_' | '.'))
}

fn is_safe_branch(raw: &str) -> bool {
    !raw.is_empty()
        && !raw.starts_with('-')
        && !raw.starts_with('/')
        && !raw.ends_with('/')
        && !raw.contains("..")
        && !raw.contains("//")
        && raw
            .chars()
            .all(|c| c.is_ascii_alphanumeric() || matches!(c, '-' | '_' | '.' | '/'))
}

fn repo_root(project_path: &str) -> Result<PathBuf, BootstrapError> {
    let root = Path::new(project_path.trim());
    if !root.is_dir() || !is_repo_root(root) {
        return Err(BootstrapError::NotARepo(project_path.to_string()));
    }
    if !has_commit(root) {
        return Err(BootstrapError::NoCommit);
    }
    Ok(root.to_path_buf())
}

fn unmerged_count(root: &Path) -> usize {
    git(root, &["diff", "--name-only", "--diff-filter=U"])
        .map(|raw| raw.lines().filter(|line| !line.trim().is_empty()).count())
        .unwrap_or(0)
}

#[derive(Debug, Serialize, PartialEq, Eq)]
#[serde(tag = "kind", rename_all = "kebab-case")]
pub enum NotUndone {
    BranchMoved { actual: String },
    BranchTipUnknown,
    WorktreeNotRemoved { message: String },
    FolderNotRemoved { message: String },
    PruneFailed { message: String },
    BranchNotDeleted { message: String },
}

#[derive(Debug, Default, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct RollbackReport {
    pub not_undone: Vec<NotUndone>,
}

fn remove_worktree(root: &Path, worktree_path: &Path, left: &mut Vec<NotUndone>) {
    if let Err(error) = discard_own_worktree(root, worktree_path) {
        left.push(NotUndone::WorktreeNotRemoved {
            message: error.to_string(),
        });
    }
    if let Err(error) = delete_what_git_left(worktree_path) {
        left.push(NotUndone::FolderNotRemoved {
            message: error.to_string(),
        });
    }
    if let Err(error) = prune_what_git_left(root) {
        left.push(NotUndone::PruneFailed {
            message: error.to_string(),
        });
    }
}

enum BranchStanding {
    Gone,
    AtExpectedTip,
    Moved(String),
    Unchecked,
}

fn branch_standing(root: &Path, branch: &str, expected_tip: Option<&str>) -> BranchStanding {
    let Some(actual) = rev(root, &format!("refs/heads/{branch}")) else {
        return BranchStanding::Gone;
    };
    match expected_tip.map(str::trim).filter(|tip| !tip.is_empty()) {
        None => BranchStanding::Unchecked,
        Some(tip) if tip == actual => BranchStanding::AtExpectedTip,
        Some(_) => BranchStanding::Moved(actual),
    }
}

fn conflicted_paths(worktree: &Path) -> String {
    git(worktree, &["diff", "--name-only", "--diff-filter=U"])
        .map(|raw| {
            raw.lines()
                .map(str::trim)
                .filter(|line| !line.is_empty())
                .collect::<Vec<_>>()
                .join(", ")
        })
        .unwrap_or_default()
}

fn apply_snapshot(worktree: &Path, base: &str, snapshot_id: &str) -> Result<(), BootstrapError> {
    let applied = git(
        worktree,
        &[
            "-c",
            "merge.autoStash=false",
            "-c",
            "pull.rebase=false",
            "cherry-pick",
            "--no-commit",
            snapshot_id,
        ],
    );
    if let Err(error) = applied {
        let paths = conflicted_paths(worktree);
        if paths.is_empty() {
            return Err(snapshot::git_failure(error));
        }
        return Err(BootstrapError::ApplyConflict {
            base: base.to_string(),
            paths,
        });
    }
    run(worktree, &["reset", "-q"])?;
    Ok(())
}

pub(crate) fn prepare(args: PrepareArgs) -> Result<BootstrapPrepared, BootstrapError> {
    let root = repo_root(&args.project_path)?;
    if !is_safe_token(&args.project_key) {
        return Err(BootstrapError::InvalidInput(
            "the project key has characters that are not allowed".to_string(),
        ));
    }
    if !is_safe_branch(&args.base_branch) {
        return Err(BootstrapError::InvalidInput(
            "the branch names have characters that are not allowed".to_string(),
        ));
    }
    if let Some(reason) = crate::worktree::branch_name_problem(&args.branch) {
        return Err(BootstrapError::InvalidInput(format!(
            "{} is not a branch name git accepts ({reason})",
            args.branch
        )));
    }
    let _lock = MoveLock::acquire(&absolute_git_dir(&root)?)?;
    if let Some(operation) = in_progress_operation(&root) {
        return Err(BootstrapError::OperationInProgress(format!(
            "{operation:?}"
        )));
    }
    let unmerged = unmerged_count(&root);
    if unmerged > 0 {
        return Err(BootstrapError::Unmerged(unmerged));
    }
    let remote_ref = format!("refs/remotes/origin/{}", args.base_branch);
    if rev(&root, &format!("{remote_ref}^{{commit}}")).is_none() {
        return Err(BootstrapError::RemoteBranchMissing(
            args.base_branch.clone(),
        ));
    }
    let branch = args.branch.clone();
    if rev(&root, &format!("refs/heads/{branch}")).is_some() {
        return Err(BootstrapError::BranchTaken(branch));
    }
    let snapshot_ref = format!("refs/goodboy/bootstrap/{}", args.project_key);
    let Some(snapshot) = take_snapshot(&root, &snapshot_ref)? else {
        return Err(BootstrapError::NothingToMove);
    };
    let changes = list_changes(&root, &snapshot.id)?;
    let nested = nested_repositories(&changes);
    if !nested.is_empty() {
        let _ = git(&root, &["update-ref", "-d", &snapshot_ref]);
        return Err(BootstrapError::NestedRepository(nested.join(", ")));
    }
    let sizes = object_sizes(&root, &changes)?;
    let mut size_iter = sizes.into_iter();
    let mut files: Vec<MovedFile> = Vec::new();
    for change in &changes {
        let size = match change.change {
            FileChange::Deleted => 0,
            _ => size_iter.next().unwrap_or(0),
        };
        files.push(MovedFile {
            path: change.path.clone(),
            change: change.change,
            size,
        });
    }
    let large_files: Vec<String> = files
        .iter()
        .filter(|file| file.size > LARGE_FILE_BYTES)
        .map(|file| file.path.clone())
        .collect();
    run(
        &root,
        &[
            "branch",
            "--no-track",
            &branch,
            &format!("{remote_ref}^{{commit}}"),
        ],
    )?;
    let at_risk = ignored_files_at_risk(&root);
    let branch_tip =
        rev(&root, &format!("refs/heads/{branch}")).ok_or_else(|| BootstrapError::Git {
            message: format!("the branch {branch} was not created"),
        })?;
    Ok(BootstrapPrepared {
        snapshot_id: snapshot.id,
        snapshot_ref,
        branch,
        branch_tip,
        base_branch: args.base_branch,
        files,
        large_files,
        ignored_at_risk: IgnoredAtRisk {
            count: at_risk.as_ref().map_or(0, |found| found.count),
            samples: at_risk.map(|found| found.samples).unwrap_or_default(),
        },
    })
}

pub(crate) fn apply(args: ApplyArgs) -> Result<(), BootstrapError> {
    let root = repo_root(&args.project_path)?;
    if !is_safe_branch(&args.base_branch) {
        return Err(BootstrapError::InvalidInput(
            "the branch name has characters that are not allowed".to_string(),
        ));
    }
    let Some(worktree) = worktree_under_goodboy(&root, Path::new(&args.worktree_path)) else {
        return Err(BootstrapError::InvalidInput(
            "the worktree is not inside the project's worktree folder".to_string(),
        ));
    };
    if !worktree.is_dir() {
        return Err(BootstrapError::InvalidInput(
            "the bootstrap worktree is missing".to_string(),
        ));
    }
    let _lock = MoveLock::acquire(&absolute_git_dir(&root)?)?;
    checked_snapshot(&root, &args.snapshot_id)?;
    let remote_tip = rev(
        &root,
        &format!("refs/remotes/origin/{}^{{commit}}", args.base_branch),
    );
    let at = rev(&worktree, "HEAD");
    if remote_tip.is_none() || at != remote_tip {
        return Err(BootstrapError::InvalidInput(
            "the bootstrap worktree does not start from the remote main".to_string(),
        ));
    }
    let dirty = run(&worktree, &["status", "--porcelain"])?;
    if !dirty.trim().is_empty() {
        return Err(BootstrapError::InvalidInput(
            "the bootstrap worktree already has changes".to_string(),
        ));
    }
    let changes = list_changes(&root, &args.snapshot_id)?;
    apply_snapshot(&worktree, &args.base_branch, &args.snapshot_id)?;
    let bad = verified_worktree(&root, &worktree, &changes)?;
    if !bad.is_empty() {
        return Err(BootstrapError::VerifyFailed(bad.join(", ")));
    }
    Ok(())
}

pub(crate) fn rollback(
    project_path: &str,
    worktree_path: &str,
    branch: &str,
    expected_tip: Option<&str>,
) -> Result<RollbackReport, BootstrapError> {
    let root = repo_root(project_path)?;
    if !is_safe_branch(branch) {
        return Err(BootstrapError::InvalidInput(
            "the branch name has characters that are not allowed".to_string(),
        ));
    }
    let target = match worktree_path.trim().is_empty() {
        true => None,
        false => Some(
            worktree_under_goodboy(&root, Path::new(worktree_path)).ok_or_else(|| {
                BootstrapError::InvalidInput(
                    "the worktree is not inside the project's worktree folder".to_string(),
                )
            })?,
        ),
    };
    let _lock = MoveLock::acquire(&absolute_git_dir(&root)?)?;
    let mut left = Vec::new();
    let standing = branch_standing(&root, branch, expected_tip);
    match &standing {
        BranchStanding::Moved(actual) => {
            left.push(NotUndone::BranchMoved {
                actual: actual.clone(),
            });
            return Ok(RollbackReport { not_undone: left });
        }
        BranchStanding::Unchecked => left.push(NotUndone::BranchTipUnknown),
        BranchStanding::Gone | BranchStanding::AtExpectedTip => {}
    }
    if let Some(target) = &target {
        remove_worktree(&root, target, &mut left);
    }
    let is_worktree_registered = left
        .iter()
        .any(|item| matches!(item, NotUndone::WorktreeNotRemoved { .. }));
    let is_checkout_gone =
        !is_worktree_registered && target.as_ref().is_none_or(|path| !path.exists());
    if let (true, BranchStanding::AtExpectedTip, Some(tip)) =
        (is_checkout_gone, &standing, expected_tip)
    {
        let reference = format!("refs/heads/{branch}");
        if let Err(error) = git(&root, &["update-ref", "-d", &reference, tip.trim()]) {
            left.push(NotUndone::BranchNotDeleted {
                message: error.to_string(),
            });
        }
    }
    Ok(RollbackReport { not_undone: left })
}

async fn blocking<T, F>(work: F) -> Result<T, BootstrapError>
where
    T: Send + 'static,
    F: FnOnce() -> Result<T, BootstrapError> + Send + 'static,
{
    tauri::async_runtime::spawn_blocking(work)
        .await
        .map_err(|error| BootstrapError::Io(std::io::Error::other(error.to_string())))?
}

#[tauri::command]
pub async fn bootstrap_prepare(args: PrepareArgs) -> Result<BootstrapPrepared, BootstrapError> {
    blocking(move || prepare(args)).await
}

#[tauri::command]
pub async fn bootstrap_apply(args: ApplyArgs) -> Result<(), BootstrapError> {
    blocking(move || apply(args)).await
}

#[tauri::command]
pub async fn bootstrap_clear_root(
    project_path: String,
    snapshot_id: String,
    worktree_path: String,
) -> Result<ClearReport, BootstrapError> {
    blocking(move || {
        let root = repo_root(&project_path)?;
        clear_root(&root, &snapshot_id, Path::new(&worktree_path))
    })
    .await
}

#[tauri::command]
pub async fn bootstrap_align_main(
    project_path: String,
    base_branch: String,
) -> Result<AlignOutcome, BootstrapError> {
    blocking(move || {
        let root = repo_root(&project_path)?;
        if !is_safe_branch(&base_branch) {
            return Err(BootstrapError::InvalidInput(
                "the branch name has characters that are not allowed".to_string(),
            ));
        }
        align_main(&root, &base_branch)
    })
    .await
}

#[tauri::command]
pub async fn bootstrap_recover(
    project_path: String,
    snapshot_id: String,
    worktree_path: String,
) -> Result<RecoverState, BootstrapError> {
    blocking(move || {
        let root = repo_root(&project_path)?;
        recover(&root, &snapshot_id, Path::new(&worktree_path))
    })
    .await
}

#[tauri::command]
pub async fn bootstrap_rollback(
    app: tauri::AppHandle,
    project_path: String,
    worktree_path: String,
    branch: String,
    expected_tip: Option<String>,
) -> Result<RollbackReport, BootstrapError> {
    blocking(move || {
        let projects = ProjectRoots::of_app(&app)
            .map_err(|error| BootstrapError::Io(std::io::Error::other(error.to_string())))?;
        let worktree = Path::new(worktree_path.trim());
        if projects.use_worktree(Path::new(&project_path), worktree, &mut |cwd, args| {
            git(cwd, args)
        }) {
            return Ok(RollbackReport {
                not_undone: vec![NotUndone::WorktreeNotRemoved {
                    message: "a project uses this folder".to_string(),
                }],
            });
        }
        rollback(
            &project_path,
            &worktree_path,
            &branch,
            expected_tip.as_deref(),
        )
    })
    .await
}

#[cfg(test)]
mod tests;
