use super::error::WorktreeError;
use super::git::{git, git_english, RunGit};
use super::ignored::ignored_files_at_risk_with;
use super::inspect::{common_git_dir_with, inspect_worktree_with};
use super::place_lock::{
    lock_of, lock_of_checkout, lock_on_disk, put_own_lock, take_own_lock_off, Lock,
};
use super::places::is_by_rename;
use super::project_roots::ProjectRoots;
use super::status::{in_progress_operation, parse_working_tree};
use super::types::{
    FolderVerdict, GitWorkingTree, WorktreeInspection, WorktreeRemovalMode, WorktreeRemovalReason,
    WorktreeRemovalResult,
};
use crate::util::native_path;
use std::path::{Path, PathBuf};
use std::time::Duration;

const REMOVE_RETRY_DELAY: Duration = Duration::from_millis(300);
pub(super) const TRASH_PREFIX: &str = ".trash-";

pub(crate) const LOCKED_RETRY_DELAYS: &[Duration] = &[
    Duration::from_millis(250),
    Duration::from_millis(500),
    Duration::from_millis(1000),
    Duration::from_millis(2000),
];

#[cfg(not(windows))]
const LOCKED_DELETE_DELAYS: &[Duration] = &[];

#[cfg(windows)]
const LOCKED_DELETE_DELAYS: &[Duration] = LOCKED_RETRY_DELAYS;

const ERROR_ACCESS_DENIED: i32 = 5;
const ERROR_SHARING_VIOLATION: i32 = 32;
const ERROR_DIR_NOT_EMPTY: i32 = 145;

fn is_directory_not_empty(error: &WorktreeError) -> bool {
    let WorktreeError::Git { message } = error else {
        return false;
    };
    let lowered = message.to_ascii_lowercase();
    lowered.contains("directory not empty") || lowered.contains("failed to delete")
}

pub(crate) fn is_locked(error: &std::io::Error) -> bool {
    matches!(
        error.raw_os_error(),
        Some(ERROR_ACCESS_DENIED | ERROR_SHARING_VIOLATION | ERROR_DIR_NOT_EMPTY)
    )
}

fn remove_dir_all_with(path: &Path, delays: &[Duration]) -> std::io::Result<()> {
    let mut waits = delays.iter();
    loop {
        let error = match std::fs::remove_dir_all(path) {
            Ok(()) => return Ok(()),
            Err(error) => error,
        };
        let Some(delay) = waits.next().filter(|_| is_locked(&error)) else {
            return Err(error);
        };
        std::thread::sleep(*delay);
    }
}

pub(crate) fn remove_dir_all_retrying(path: &Path) -> std::io::Result<()> {
    remove_dir_all_with(path, LOCKED_DELETE_DELAYS)
}

fn rename_with(from: &Path, to: &Path, delays: &[Duration]) -> std::io::Result<()> {
    let mut waits = delays.iter();
    loop {
        let error = match std::fs::rename(from, to) {
            Ok(()) => return Ok(()),
            Err(error) => error,
        };
        let Some(delay) = waits.next().filter(|_| is_locked(&error)) else {
            return Err(error);
        };
        std::thread::sleep(*delay);
    }
}

pub(crate) fn rename_retrying(from: &Path, to: &Path) -> std::io::Result<()> {
    rename_with(from, to, LOCKED_DELETE_DELAYS)
}

pub(crate) fn trash_name_for(target: &Path) -> Option<PathBuf> {
    let parent = target.parent()?;
    let name = target.file_name()?.to_string_lossy().into_owned();
    Some(parent.join(format!(
        "{TRASH_PREFIX}{name}-{:08x}",
        rand::random::<u32>()
    )))
}

pub(super) struct Record {
    text: String,
    pub(super) head: String,
    pub(super) lock: Lock,
}

fn place_of(path: &Path) -> PathBuf {
    if let Some(found) = native_path::canonical(path) {
        return found;
    }
    let parent = path.parent().and_then(native_path::canonical);
    match (parent, path.file_name()) {
        (Some(parent), Some(name)) => parent.join(name),
        _ => path.to_path_buf(),
    }
}

fn lock_in_block(block: &str) -> Lock {
    let reason = block.lines().find_map(|line| match line {
        "locked" => Some(""),
        _ => line.strip_prefix("locked "),
    });
    lock_of(reason)
}

pub(super) fn record_of_with(
    repo_path: &Path,
    checkout: &Path,
    run_git: RunGit<'_>,
) -> Result<Option<Record>, WorktreeError> {
    let raw = run_git(repo_path, &["worktree", "list", "--porcelain"])?;
    let wanted = place_of(checkout);
    let found = raw.split("\n\n").skip(1).find_map(|block| {
        let text = block
            .lines()
            .find_map(|line| line.strip_prefix("worktree "))?;
        let place = place_of(Path::new(&native_path::from_git(text)));
        native_path::same(&place, &wanted).then(|| Record {
            text: text.to_string(),
            head: block
                .lines()
                .find_map(|line| line.strip_prefix("HEAD "))
                .unwrap_or_default()
                .to_string(),
            lock: lock_in_block(block),
        })
    });
    let found = found.map(|record| match record.lock {
        Lock::None => Record {
            lock: lock_on_disk(repo_path, &|place| {
                native_path::same(&place_of(place), &wanted)
            }),
            ..record
        },
        _ => record,
    });
    Ok(found)
}

pub(super) fn forget_with(
    repo_path: &Path,
    record: &Record,
    run_git: RunGit<'_>,
) -> Result<(), WorktreeError> {
    let text = record.text.as_str();
    if record.lock == Lock::Own {
        take_own_lock_off(repo_path, text, run_git)?;
    }
    let forgotten = run_git(repo_path, &["worktree", "remove", text]).map(|_| ());
    if forgotten.is_err() && record.lock == Lock::Own {
        put_own_lock(repo_path, text, run_git);
    }
    forgotten
}

pub(super) fn forget_missing_with(
    repo_path: &Path,
    checkout: &Path,
    run_git: RunGit<'_>,
) -> Result<(), WorktreeError> {
    if std::fs::symlink_metadata(checkout).is_ok() {
        return Ok(());
    }
    match record_of_with(repo_path, checkout, run_git)? {
        Some(record) => forget_with(repo_path, &record, run_git),
        None => Ok(()),
    }
}

pub(crate) fn prune_what_git_left(repo_path: &Path) -> Result<(), WorktreeError> {
    if is_by_rename() {
        return Ok(());
    }
    git(repo_path, &["worktree", "prune"]).map(|_| ())
}

pub(super) fn remove_through_trash(
    repo_path: &Path,
    target: &Path,
    delays: &[Duration],
    run_git: RunGit<'_>,
) -> Result<WorktreeRemovalResult, WorktreeError> {
    let target_string = target.to_string_lossy().into_owned();
    let kept = |reason: WorktreeRemovalReason| WorktreeRemovalResult::Kept {
        path: target_string.clone(),
        reasons: vec![reason],
    };
    let Some(trash) = trash_name_for(target) else {
        return Ok(kept(WorktreeRemovalReason::UnexpectedDirectory));
    };
    let record = record_of_with(repo_path, target, run_git)?;
    if record
        .as_ref()
        .is_some_and(|found| found.lock == Lock::Other)
    {
        return Ok(kept(WorktreeRemovalReason::Locked));
    }
    if let Err(error) = rename_with(target, &trash, delays) {
        if is_locked(&error) {
            return Err(WorktreeError::InUse);
        }
        return Err(error.into());
    }
    let forgotten = match &record {
        Some(found) => forget_with(repo_path, found, run_git),
        None => Ok(()),
    };
    if let Err(error) = forgotten {
        let is_forgotten = record_of_with(repo_path, target, run_git)
            .is_ok_and(|still_there| still_there.is_none());
        if !is_forgotten {
            rename_with(&trash, target, LOCKED_RETRY_DELAYS)?;
            return Err(error);
        }
    }
    crate::logging::note_failure("worktree trash delete", remove_dir_all_retrying(&trash));
    Ok(WorktreeRemovalResult::Removed {
        path: target_string,
    })
}

fn discard_checkout_with(
    repo_path: &Path,
    checkout: &Path,
    is_by_rename: bool,
    run_git: RunGit<'_>,
) -> Result<(), WorktreeError> {
    if !is_by_rename {
        let path = checkout.to_string_lossy();
        if lock_of_checkout(checkout) == Lock::Own {
            take_own_lock_off(repo_path, &path, run_git)?;
        }
        return run_git(repo_path, &["worktree", "remove", "--force", path.as_ref()]).map(|_| ());
    }
    if std::fs::symlink_metadata(checkout).is_err() {
        return forget_missing_with(repo_path, checkout, run_git);
    }
    match remove_through_trash(repo_path, checkout, LOCKED_RETRY_DELAYS, run_git)? {
        WorktreeRemovalResult::Kept { path, .. } => Err(WorktreeError::Git {
            message: format!("git keeps this worktree: {path}"),
        }),
        _ => Ok(()),
    }
}

pub(crate) fn discard_checkout(repo_path: &Path, checkout: &Path) -> Result<(), WorktreeError> {
    discard_checkout_with(repo_path, checkout, is_by_rename(), &mut |cwd, args| {
        git(cwd, args)
    })
}

fn refuse_another_repository_with(
    repo_path: &Path,
    folder: &Path,
    run_git: RunGit<'_>,
) -> Result<(), WorktreeError> {
    let is_ours = matches!(
        inspect_worktree_with(repo_path, folder, run_git),
        WorktreeInspection::Registered { is_main: false, .. }
    );
    if is_ours || !has_git_link(folder) {
        return Ok(());
    }
    Err(WorktreeError::Git {
        message: format!(
            "the folder stays, it may belong to another repository: {}",
            folder.to_string_lossy()
        ),
    })
}

pub(crate) fn discard_own_worktree(repo_path: &Path, folder: &Path) -> Result<(), WorktreeError> {
    if is_by_rename() {
        refuse_another_repository_with(repo_path, folder, &mut |cwd, args| git(cwd, args))?;
    }
    discard_checkout(repo_path, folder)
}

pub(crate) fn delete_what_git_left(checkout: &Path) -> std::io::Result<()> {
    if is_by_rename() || !checkout.exists() {
        return Ok(());
    }
    std::fs::remove_dir_all(checkout)
}

pub(crate) fn has_git_link(folder: &Path) -> bool {
    std::fs::symlink_metadata(folder.join(".git")).is_ok()
}

pub(super) fn foreign_directory_reason_with(
    repo_path: &Path,
    target_path: &Path,
    is_by_rename: bool,
    run_git: RunGit<'_>,
) -> WorktreeRemovalReason {
    if is_by_rename && has_git_link(target_path) {
        return WorktreeRemovalReason::DifferentRepository;
    }
    let repository_common = common_git_dir_with(repo_path, run_git);
    let target_common = common_git_dir_with(target_path, run_git);
    if repository_common.is_some() && target_common.is_some() && repository_common != target_common
    {
        return WorktreeRemovalReason::DifferentRepository;
    }
    WorktreeRemovalReason::UnexpectedDirectory
}

pub(crate) fn holds_commits_on_no_branch_with(
    worktree_path: &Path,
    run_git: RunGit<'_>,
) -> Option<bool> {
    if run_git(worktree_path, &["rev-parse", "--verify", "--quiet", "HEAD"]).is_err() {
        let is_unborn = run_git(worktree_path, &["symbolic-ref", "--quiet", "HEAD"]).is_ok();
        return is_unborn.then_some(false);
    }
    run_git(
        worktree_path,
        &[
            "rev-list",
            "--max-count=1",
            "HEAD",
            "--not",
            "--branches",
            "--tags",
            "--remotes",
        ],
    )
    .ok()
    .map(|raw| !raw.trim().is_empty())
}

pub(super) fn status_removal_reasons_with(
    worktree_path: &Path,
    run_git: RunGit<'_>,
) -> Vec<WorktreeRemovalReason> {
    let raw = match run_git(worktree_path, &["status", "--porcelain=v1"]) {
        Ok(found) => found,
        Err(_) => return vec![WorktreeRemovalReason::StatusUnavailable],
    };
    let mut reasons = Vec::new();
    if let GitWorkingTree::Known {
        staged,
        unstaged,
        untracked,
        unmerged,
        ..
    } = parse_working_tree(&raw)
    {
        if staged > 0 {
            reasons.push(WorktreeRemovalReason::StagedChanges);
        }
        if unstaged > 0 {
            reasons.push(WorktreeRemovalReason::UnstagedChanges);
        }
        if untracked > 0 {
            reasons.push(WorktreeRemovalReason::UntrackedFiles);
        }
        if unmerged > 0 {
            reasons.push(WorktreeRemovalReason::UnmergedConflicts);
        }
    }
    match ignored_files_at_risk_with(worktree_path, run_git) {
        Some(found) if found.count == 0 => {}
        Some(_) => reasons.push(WorktreeRemovalReason::IgnoredFiles),
        None => reasons.push(WorktreeRemovalReason::StatusUnavailable),
    }
    if in_progress_operation(worktree_path).is_some() {
        reasons.push(WorktreeRemovalReason::OperationInProgress);
    }
    reasons
}

pub(crate) fn folder_verdict(
    reasons: &[WorktreeRemovalReason],
    changed_files: u32,
    is_registered: bool,
) -> FolderVerdict {
    let has = |reason: &WorktreeRemovalReason| reasons.contains(reason);
    if has(&WorktreeRemovalReason::WriterLeaseHeld) {
        return FolderVerdict::Writing;
    }
    if has(&WorktreeRemovalReason::UsedByProject) {
        return FolderVerdict::Unavailable;
    }
    if has(&WorktreeRemovalReason::OperationInProgress)
        || has(&WorktreeRemovalReason::UnmergedConflicts)
    {
        return FolderVerdict::Operation;
    }
    if has(&WorktreeRemovalReason::NotRegistered)
        || has(&WorktreeRemovalReason::DifferentRepository)
    {
        return FolderVerdict::NotTracked;
    }
    if changed_files > 0
        || has(&WorktreeRemovalReason::StagedChanges)
        || has(&WorktreeRemovalReason::UnstagedChanges)
        || has(&WorktreeRemovalReason::UntrackedFiles)
        || has(&WorktreeRemovalReason::IgnoredFiles)
    {
        return FolderVerdict::Dirty;
    }
    if !is_registered || !reasons.is_empty() {
        return FolderVerdict::Unavailable;
    }
    FolderVerdict::Safe
}

fn validate_removal_with(
    repo_path: &Path,
    worktree_path: &Path,
    mode: WorktreeRemovalMode,
    run_git: RunGit<'_>,
) -> Result<PathBuf, WorktreeRemovalResult> {
    match inspect_worktree_with(repo_path, worktree_path, run_git) {
        WorktreeInspection::RepositoryUnavailable { path } => Err(WorktreeRemovalResult::Kept {
            path,
            reasons: vec![WorktreeRemovalReason::RepositoryUnavailable],
        }),
        WorktreeInspection::Missing { path } => Err(WorktreeRemovalResult::Missing { path }),
        WorktreeInspection::PlaceAway { path } => Err(WorktreeRemovalResult::Kept {
            path,
            reasons: vec![WorktreeRemovalReason::PlaceAway],
        }),
        WorktreeInspection::ForeignDirectory { path } => {
            let reason =
                foreign_directory_reason_with(repo_path, worktree_path, is_by_rename(), run_git);
            Err(WorktreeRemovalResult::Kept {
                path,
                reasons: vec![reason],
            })
        }
        WorktreeInspection::Registered {
            path,
            is_main: true,
            ..
        } => Err(WorktreeRemovalResult::Kept {
            path,
            reasons: vec![WorktreeRemovalReason::MainCheckout],
        }),
        WorktreeInspection::Registered {
            path,
            is_locked: true,
            ..
        } => Err(WorktreeRemovalResult::Kept {
            path,
            reasons: vec![WorktreeRemovalReason::Locked],
        }),
        WorktreeInspection::Registered { path, .. } => {
            let target = PathBuf::from(&path);
            let lost = match holds_commits_on_no_branch_with(&target, run_git) {
                Some(false) => None,
                Some(true) => Some(WorktreeRemovalReason::CommitsOnNoBranch),
                None => Some(WorktreeRemovalReason::StatusUnavailable),
            };
            if let Some(reason) = lost {
                return Err(WorktreeRemovalResult::Kept {
                    path,
                    reasons: vec![reason],
                });
            }
            match mode {
                WorktreeRemovalMode::Confirmed => Ok(target),
                WorktreeRemovalMode::Safe => {
                    let reasons = status_removal_reasons_with(&target, run_git);
                    if !reasons.is_empty() {
                        return Err(WorktreeRemovalResult::Kept { path, reasons });
                    }
                    Ok(target)
                }
            }
        }
    }
}

pub(super) fn remove_by_rename_with(
    repo_path: &Path,
    target: &Path,
    run_git: RunGit<'_>,
    refusal: &mut dyn FnMut(RunGit<'_>) -> Option<WorktreeRemovalResult>,
) -> Result<WorktreeRemovalResult, WorktreeError> {
    let mut waits = LOCKED_RETRY_DELAYS.iter();
    loop {
        let refused = match remove_through_trash(repo_path, target, &[], run_git) {
            Err(error) => error,
            done => return done,
        };
        let Some(delay) = waits.next() else {
            return Err(refused);
        };
        std::thread::sleep(*delay);
        if let Some(result) = refusal(run_git) {
            return Ok(result);
        }
    }
}

pub(crate) fn remove_worktree_checked_with(
    repo_path: &Path,
    worktree_path: &Path,
    mode: WorktreeRemovalMode,
    run_git: RunGit<'_>,
    is_lease_live: &mut dyn FnMut(&Path) -> bool,
) -> Result<WorktreeRemovalResult, WorktreeError> {
    let target = match validate_removal_with(repo_path, worktree_path, mode, run_git) {
        Ok(found) => found,
        Err(result) => return Ok(result),
    };
    let target_string = target.to_string_lossy().into_owned();
    let leased = WorktreeRemovalResult::Kept {
        path: target_string.clone(),
        reasons: vec![WorktreeRemovalReason::WriterLeaseHeld],
    };
    if is_lease_live(&target) {
        return Ok(leased);
    }
    if is_by_rename() {
        return remove_by_rename_with(repo_path, &target, run_git, &mut |run_git| {
            match validate_removal_with(repo_path, &target, mode, run_git) {
                Ok(_) if is_lease_live(&target) => Some(WorktreeRemovalResult::Kept {
                    path: target.to_string_lossy().into_owned(),
                    reasons: vec![WorktreeRemovalReason::WriterLeaseHeld],
                }),
                Ok(_) => None,
                Err(WorktreeRemovalResult::Missing { path }) => {
                    Some(WorktreeRemovalResult::Removed { path })
                }
                Err(result) => Some(result),
            }
        });
    }
    let remove_args: Vec<&str> = match mode {
        WorktreeRemovalMode::Safe => vec!["worktree", "remove", target_string.as_str()],
        WorktreeRemovalMode::Confirmed => {
            vec!["worktree", "remove", "--force", target_string.as_str()]
        }
    };
    if lock_of_checkout(&target) == Lock::Own {
        take_own_lock_off(repo_path, &target_string, run_git)?;
    }
    let first = run_git(repo_path, &remove_args);
    if first.is_ok() {
        return Ok(WorktreeRemovalResult::Removed {
            path: target_string,
        });
    }
    let error = first.unwrap_err();
    if !is_directory_not_empty(&error) {
        return Err(error);
    }
    std::thread::sleep(REMOVE_RETRY_DELAY);
    match validate_removal_with(repo_path, &target, mode, run_git) {
        Ok(_) => {}
        Err(WorktreeRemovalResult::Missing { .. }) => {
            return Ok(WorktreeRemovalResult::Removed {
                path: target_string,
            });
        }
        Err(result) => return Ok(result),
    }
    if is_lease_live(&target) {
        return Ok(leased);
    }
    if run_git(repo_path, &remove_args).is_ok() {
        return Ok(WorktreeRemovalResult::Removed {
            path: target_string,
        });
    }
    match validate_removal_with(repo_path, &target, mode, run_git) {
        Ok(revalidated) if revalidated == target => {}
        Ok(_) => {
            return Ok(WorktreeRemovalResult::Kept {
                path: target_string,
                reasons: vec![WorktreeRemovalReason::UnexpectedDirectory],
            });
        }
        Err(WorktreeRemovalResult::Missing { .. }) => {
            return Ok(WorktreeRemovalResult::Removed {
                path: target_string,
            });
        }
        Err(result) => return Ok(result),
    }
    if target.exists() {
        remove_dir_all_retrying(&target)?;
    }
    crate::logging::note_failure("worktree prune", run_git(repo_path, &["worktree", "prune"]));
    if target.exists() {
        return Err(WorktreeError::Git {
            message: format!(
                "worktree folder is still on disk after cleanup: {target_string}. close anything running inside it and remove it by hand"
            ),
        });
    }
    Ok(WorktreeRemovalResult::Removed {
        path: target_string,
    })
}

#[cfg(test)]
fn remove_worktree_checked_leased(
    registry: &crate::worktree_writer::WriterLeaseRegistry,
    repo_path: &Path,
    worktree_path: &Path,
    mode: WorktreeRemovalMode,
) -> Result<WorktreeRemovalResult, WorktreeError> {
    remove_worktree_checked_with(
        repo_path,
        worktree_path,
        mode,
        &mut |cwd, args| git_english(cwd, args),
        &mut |path| {
            crate::worktree_writer::is_lease_live(registry, path.to_string_lossy().as_ref())
        },
    )
}

#[tauri::command]
pub async fn worktree_remove_checked(
    app: tauri::AppHandle,
    leases: tauri::State<'_, crate::worktree_writer::WriterLeases>,
    repo_path: String,
    worktree_path: String,
    mode: Option<WorktreeRemovalMode>,
    is_from_storage: Option<bool>,
) -> Result<WorktreeRemovalResult, WorktreeError> {
    let registry = leases.0.clone();
    let selected = mode.unwrap_or(WorktreeRemovalMode::Safe);
    tauri::async_runtime::spawn_blocking(move || {
        let (repo, worktree) = (Path::new(&repo_path), Path::new(&worktree_path));
        let every = ProjectRoots::of_app(&app)?;
        let projects = match is_from_storage {
            Some(true) => every.still_in_the_app(),
            _ => every,
        };
        projects.unless_used(repo, worktree, &mut |cwd, args| git(cwd, args), || {
            remove_worktree_checked_with(
                repo,
                worktree,
                selected,
                &mut |cwd, args| git_english(cwd, args),
                &mut |folder| crate::turn::is_folder_held(&app, &registry, folder),
            )
        })
    })
    .await
    .map_err(|e| WorktreeError::Io(std::io::Error::other(e.to_string())))?
}

#[cfg(test)]
mod tests;
