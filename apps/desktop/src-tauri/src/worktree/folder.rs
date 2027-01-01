use super::error::WorktreeError;
use super::forget_away::forget_away_worktree_with;
use super::git::{git, RunGit};
use super::inspect::{canonical_path, inspect_worktree_with};
use super::places::is_away;
use super::project_roots::ProjectRoots;
use super::remove::{
    foreign_directory_reason_with, forget_missing_with, has_git_link, remove_by_rename_with,
    remove_dir_all_retrying, remove_worktree_checked_with, status_removal_reasons_with,
};
use super::root::{Holding, WorktreeHome};
use super::types::{
    WorktreeInspection, WorktreeRemovalMode, WorktreeRemovalReason, WorktreeRemovalResult,
};
use std::path::Path;
#[cfg(all(test, unix))]
use std::path::PathBuf;

fn kept_folder(path: &Path, reason: WorktreeRemovalReason) -> WorktreeRemovalResult {
    WorktreeRemovalResult::Kept {
        path: path.to_string_lossy().into_owned(),
        reasons: vec![reason],
    }
}

#[cfg(all(test, unix))]
pub(crate) fn contained_worktrees_parent(repo_path: &Path) -> Option<PathBuf> {
    WorktreeHome::of(repo_path).own_parent()
}

pub(crate) fn is_of_another(home: &WorktreeHome, folder: &Path) -> bool {
    let is_beside = folder
        .parent()
        .is_some_and(|parent| home.holding_of(parent) == Some(Holding::OtherKey));
    home.is_by_rename && (is_beside || has_git_link(folder))
}

fn unpushed_commit_count_with(
    repo_path: &Path,
    worktree_path: &Path,
    run_git: RunGit<'_>,
) -> Option<u32> {
    let default_branch = run_git(repo_path, &["symbolic-ref", "--quiet", "HEAD"])
        .ok()
        .map(|raw| raw.trim().to_string())
        .filter(|name| !name.is_empty());
    let mut args = vec!["rev-list", "--count", "HEAD", "--not", "--remotes"];
    if let Some(name) = default_branch.as_deref() {
        args.push(name);
    }
    run_git(worktree_path, &args)
        .ok()
        .and_then(|raw| raw.trim().parse::<u32>().ok())
}

fn unpushed_folder_kept_with(
    repo_path: &Path,
    folder: &Path,
    run_git: RunGit<'_>,
    is_lease_live: &mut dyn FnMut(&Path) -> bool,
) -> Option<WorktreeRemovalResult> {
    let unpushed = match unpushed_commit_count_with(repo_path, folder, run_git) {
        Some(0) => return None,
        Some(_) => WorktreeRemovalReason::UnpushedCommits,
        None => WorktreeRemovalReason::StatusUnavailable,
    };
    let mut reasons = Vec::new();
    if is_lease_live(folder) {
        reasons.push(WorktreeRemovalReason::WriterLeaseHeld);
    }
    reasons.extend(status_removal_reasons_with(folder, run_git));
    reasons.push(unpushed);
    Some(WorktreeRemovalResult::Kept {
        path: folder.to_string_lossy().into_owned(),
        reasons,
    })
}

#[cfg(test)]
pub(crate) fn remove_worktree_folder_with(
    repo_path: &Path,
    target: &Path,
    mode: WorktreeRemovalMode,
    run_git: RunGit<'_>,
    is_lease_live: &mut dyn FnMut(&Path) -> bool,
) -> Result<WorktreeRemovalResult, WorktreeError> {
    remove_worktree_folder_allowing(repo_path, target, mode, false, run_git, is_lease_live)
}

pub(crate) fn remove_worktree_folder_allowing(
    repo_path: &Path,
    target: &Path,
    mode: WorktreeRemovalMode,
    allow_local_commits: bool,
    run_git: RunGit<'_>,
    is_lease_live: &mut dyn FnMut(&Path) -> bool,
) -> Result<WorktreeRemovalResult, WorktreeError> {
    remove_folder_in(
        &WorktreeHome::of(repo_path),
        target,
        mode,
        allow_local_commits,
        run_git,
        is_lease_live,
    )
}

fn forget_folder_that_is_gone(home: &WorktreeHome, target: &Path, run_git: RunGit<'_>) {
    let forgotten = match home.is_by_rename {
        true => forget_missing_with(&home.repo_path, target, run_git),
        false => run_git(&home.repo_path, &["worktree", "prune"]).map(|_| ()),
    };
    crate::logging::note_failure("worktree prune", forgotten);
}

fn remove_folder_in(
    home: &WorktreeHome,
    target: &Path,
    mode: WorktreeRemovalMode,
    allow_local_commits: bool,
    run_git: RunGit<'_>,
    is_lease_live: &mut dyn FnMut(&Path) -> bool,
) -> Result<WorktreeRemovalResult, WorktreeError> {
    let repo_path = home.repo_path.as_path();
    if is_away(target) {
        return Ok(kept_folder(target, WorktreeRemovalReason::PlaceAway));
    }
    let outside = || kept_folder(target, WorktreeRemovalReason::OutsideWorktreeFolder);
    if !home.is_there() {
        return Ok(outside());
    }
    let is_held = |parent: &Path| home.holding_of(parent).is_some();
    let metadata = match std::fs::symlink_metadata(target) {
        Ok(found) => found,
        Err(error) if error.kind() == std::io::ErrorKind::NotFound => {
            let lexical_parent = target.parent().and_then(canonical_path);
            if !lexical_parent.as_deref().is_some_and(is_held) {
                return Ok(outside());
            }
            forget_folder_that_is_gone(home, target, run_git);
            return Ok(WorktreeRemovalResult::Missing {
                path: target.to_string_lossy().into_owned(),
            });
        }
        Err(error) => return Err(WorktreeError::Io(error)),
    };
    if metadata.file_type().is_symlink() || !metadata.is_dir() {
        return Ok(outside());
    }
    let Some(folder) = canonical_path(target) else {
        return Ok(outside());
    };
    if !folder.parent().is_some_and(is_held) {
        return Ok(outside());
    }
    match inspect_worktree_with(repo_path, &folder, run_git) {
        WorktreeInspection::Registered { .. } => {
            if mode == WorktreeRemovalMode::Safe && !allow_local_commits {
                if let Some(kept) =
                    unpushed_folder_kept_with(repo_path, &folder, run_git, is_lease_live)
                {
                    return Ok(kept);
                }
            }
            return remove_worktree_checked_with(repo_path, &folder, mode, run_git, is_lease_live);
        }
        WorktreeInspection::Missing { path } => {
            return Ok(WorktreeRemovalResult::Missing { path });
        }
        WorktreeInspection::PlaceAway { .. } => {
            return Ok(kept_folder(&folder, WorktreeRemovalReason::PlaceAway));
        }
        WorktreeInspection::RepositoryUnavailable { .. } => {
            return Ok(kept_folder(
                &folder,
                WorktreeRemovalReason::RepositoryUnavailable,
            ));
        }
        WorktreeInspection::ForeignDirectory { .. } => {}
    }
    if is_of_another(home, &folder)
        || foreign_directory_reason_with(repo_path, &folder, home.is_by_rename, run_git)
            == WorktreeRemovalReason::DifferentRepository
    {
        return Ok(kept_folder(
            &folder,
            WorktreeRemovalReason::DifferentRepository,
        ));
    }
    if is_lease_live(&folder) {
        return Ok(kept_folder(&folder, WorktreeRemovalReason::WriterLeaseHeld));
    }
    if mode == WorktreeRemovalMode::Safe {
        return Ok(kept_folder(&folder, WorktreeRemovalReason::NotRegistered));
    }
    if home.is_by_rename {
        return remove_by_rename_with(repo_path, &folder, run_git, &mut |_| {
            if is_of_another(home, &folder) {
                return Some(kept_folder(
                    &folder,
                    WorktreeRemovalReason::DifferentRepository,
                ));
            }
            is_lease_live(&folder)
                .then(|| kept_folder(&folder, WorktreeRemovalReason::WriterLeaseHeld))
        });
    }
    remove_dir_all_retrying(&folder)?;
    crate::logging::note_failure("worktree prune", run_git(repo_path, &["worktree", "prune"]));
    Ok(WorktreeRemovalResult::Removed {
        path: folder.to_string_lossy().into_owned(),
    })
}

#[tauri::command]
pub async fn worktree_folder_remove(
    app: tauri::AppHandle,
    leases: tauri::State<'_, crate::worktree_writer::WriterLeases>,
    repo_path: String,
    path: String,
    mode: Option<WorktreeRemovalMode>,
    allow_local_commits: Option<bool>,
    is_forgetting: Option<bool>,
) -> Result<WorktreeRemovalResult, WorktreeError> {
    let registry = leases.0.clone();
    let selected = mode.unwrap_or(WorktreeRemovalMode::Safe);
    tauri::async_runtime::spawn_blocking(move || {
        if is_forgetting == Some(true) {
            return forget_away_worktree_with(
                Path::new(&repo_path),
                Path::new(&path),
                &mut |cwd, args| git(cwd, args),
                &mut |target| crate::turn::is_folder_held(&app, &registry, target),
            );
        }
        let (repo, folder) = (Path::new(&repo_path), Path::new(&path));
        ProjectRoots::of_app(&app)?.unless_used(
            repo,
            folder,
            &mut |cwd, args| git(cwd, args),
            || {
                remove_worktree_folder_allowing(
                    repo,
                    folder,
                    selected,
                    allow_local_commits.unwrap_or(false),
                    &mut |cwd, args| git(cwd, args),
                    &mut |target| crate::turn::is_folder_held(&app, &registry, target),
                )
            },
        )
    })
    .await
    .map_err(|e| WorktreeError::Io(std::io::Error::other(e.to_string())))?
}

#[cfg(test)]
mod tests;
