use super::base::{base_candidates_with, default_base_name, resolve_origin_head};
use super::branch_name::branch_name_problem;
use super::error::WorktreeError;
use super::exclude::ensure_goodboy_excluded;
use super::foreign::{add_remote_backed_worktree, attachable_source, BranchSource};
use super::git::{git, git_english, RunGit};
use super::inspect::parse_porcelain;
use super::new_branch::{tip_of, NewBranch};
use super::place_lock::lock_in_a_place;
use super::places::{away_place_of, is_by_rename};
use super::remove::forget_missing_with;
use super::root::requested_parent;
use super::slug::sanitize_slug;
use super::types::{CreateArgs, CreatedWorktree, WorktreeInfo};
use crate::proc::git::{ref_argument_problem, END_OF_OPTIONS};
use crate::repo_trust::outside_code;
use crate::util::native_path::folder_name_of;
use std::path::{Path, PathBuf};

#[tauri::command]
pub async fn worktree_create(args: CreateArgs) -> Result<CreatedWorktree, WorktreeError> {
    tauri::async_runtime::spawn_blocking(move || worktree_create_blocking(args))
        .await
        .map_err(|e| WorktreeError::Io(std::io::Error::other(e.to_string())))?
}

pub(super) fn branch_checkout_path_with(
    repo_path: &Path,
    branch: &str,
    run_git: RunGit<'_>,
) -> Option<String> {
    let stdout = run_git(repo_path, &["worktree", "list", "--porcelain"]).ok()?;
    parse_porcelain(&stdout)
        .into_iter()
        .find(|entry| entry.branch.as_deref() == Some(branch))
        .map(|entry| entry.path)
}

fn branch_name_kept_here(name: &str) -> String {
    let segments: Vec<String> = name.split('/').map(folder_name_of).collect();
    segments.join("/")
}

pub(super) fn worktree_create_blocking(args: CreateArgs) -> Result<CreatedWorktree, WorktreeError> {
    let repo_path = PathBuf::from(&args.repo_path);
    if !repo_path.exists() {
        return Err(WorktreeError::RepoNotFound(args.repo_path.clone()));
    }
    if !crate::repo::is_inside_repo(&repo_path) {
        return Err(WorktreeError::NoRepository(args.repo_path.clone()));
    }
    if !crate::repo::has_commit(&repo_path) {
        return Err(WorktreeError::NoCommit(args.repo_path.clone()));
    }

    let new_branch_name = branch_name_kept_here(args.branch_name.trim());
    let existing_branch = args
        .existing_branch
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty());
    let checked_name = existing_branch.unwrap_or(&new_branch_name);
    let problem = match existing_branch {
        Some(_) => ref_argument_problem(checked_name),
        None => branch_name_problem(checked_name),
    };
    if let Some(reason) = problem {
        return Err(WorktreeError::InvalidBranchName {
            branch: checked_name.to_string(),
            reason: reason.to_string(),
        });
    }
    let mut branch_name = existing_branch
        .map(|b| b.to_string())
        .unwrap_or_else(|| new_branch_name.clone());

    let parent = requested_parent(&repo_path, args.parent_dir.map(PathBuf::from));
    let slug = sanitize_slug(&branch_name);
    let explicit_dir = args
        .dir_name
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty());
    let worktree_path = match explicit_dir {
        Some(name) => parent.join(folder_name_of(&sanitize_slug(name))),
        None => parent.join(folder_name_of(&slug)),
    };

    if let Some(place) = away_place_of(&worktree_path) {
        return Err(WorktreeError::PlaceAway {
            place: place.to_string_lossy().into_owned(),
        });
    }

    if worktree_path.starts_with(&repo_path) {
        ensure_goodboy_excluded(&repo_path);
    }

    let existing = find_existing(&repo_path, &worktree_path)?;
    let is_record_alone = is_by_rename()
        && existing
            .as_ref()
            .is_some_and(|found| found.branch.is_some())
        && std::fs::symlink_metadata(&worktree_path).is_err();
    if is_record_alone {
        forget_missing_with(&repo_path, &worktree_path, &mut |cwd, args| git(cwd, args))?;
    }
    if let Some(existing) = existing.filter(|_| !is_record_alone) {
        return Ok(CreatedWorktree {
            worktree_path: existing.path,
            branch_name: existing.branch.unwrap_or(branch_name),
            slug,
            reused: true,
            tracked_remote: false,
        });
    }

    std::fs::create_dir_all(&parent)?;

    let mut tracked_remote = false;
    let diverted = existing_branch.and_then(|name| {
        let fallback = args
            .fallback_ref
            .as_deref()
            .map(str::trim)
            .filter(|s| !s.is_empty())?;
        diverged_pull_request_head(&repo_path, name, fallback)
    });
    if let Some((review_branch, sha)) = diverted {
        let review_exists = git(
            &repo_path,
            &[
                "rev-parse",
                "--verify",
                "--quiet",
                &format!("refs/heads/{review_branch}"),
            ],
        )
        .is_ok();
        let new_branch = NewBranch::starting_at(&repo_path, &review_branch, &sha);
        if review_exists {
            if let Some(holder) =
                branch_checkout_path_with(&repo_path, &review_branch, &mut |cwd, args| {
                    git(cwd, args)
                })
            {
                return Err(WorktreeError::BranchInUse {
                    branch: review_branch,
                    path: holder,
                });
            }
        } else {
            git(
                &repo_path,
                &["branch", "--no-track", END_OF_OPTIONS, &review_branch, &sha],
            )?;
        }
        new_branch.or_undo(add_outside_worktree(
            &repo_path,
            &worktree_path,
            &review_branch,
        ))?;
        branch_name = review_branch;
    } else if let Some(name) = existing_branch {
        let local_exists = git(
            &repo_path,
            &[
                "rev-parse",
                "--verify",
                "--quiet",
                &format!("refs/heads/{name}"),
            ],
        )
        .is_ok();
        if local_exists {
            if let Some(holder) =
                branch_checkout_path_with(&repo_path, name, &mut |cwd, args| git(cwd, args))
            {
                return Err(WorktreeError::BranchInUse {
                    branch: name.to_string(),
                    path: holder,
                });
            }
            let is_from_request = args.fallback_ref.is_some()
                && !outside_code::is_branch_followed(&repo_path, name)
                && !is_on_origin(&repo_path, name);
            let is_outside = is_from_request || outside_code::is_branch_outside(&repo_path, name);
            add_worktree(&repo_path, &worktree_path, name, is_outside)?;
        } else {
            let fallback_ref = args
                .fallback_ref
                .as_deref()
                .map(str::trim)
                .filter(|s| !s.is_empty());
            let fetch_failure = try_fetch_origin(&repo_path, name);
            let remote_exists = fetch_failure.is_none()
                && git(
                    &repo_path,
                    &[
                        "rev-parse",
                        "--verify",
                        "--quiet",
                        &format!("refs/remotes/origin/{name}"),
                    ],
                )
                .is_ok();
            match fallback_ref {
                Some(fallback) if !remote_exists => {
                    git(
                        &repo_path,
                        &["fetch", "--", "origin", &format!("{fallback}:{name}")],
                    )
                    .map_err(|error| with_fetch_cause(error, fetch_failure.as_deref()))?;
                    let new_branch = NewBranch::just_made(&repo_path, name);
                    new_branch.or_undo(add_outside_worktree(&repo_path, &worktree_path, name))?;
                }
                _ if remote_exists => {
                    let new_branch =
                        NewBranch::starting_at(&repo_path, name, &format!("origin/{name}"));
                    let made = git(
                        &repo_path,
                        &[
                            "worktree",
                            "add",
                            "--track",
                            "-b",
                            name,
                            END_OF_OPTIONS,
                            worktree_path.to_string_lossy().as_ref(),
                            &format!("origin/{name}"),
                        ],
                    )
                    .map_err(|error| with_fetch_cause(error, fetch_failure.as_deref()));
                    new_branch.or_undo(made)?;
                }
                _ => match fetch_failure.as_deref() {
                    Some(cause) if !remote_ref_is_absent(&repo_path, cause) => {
                        return Err(with_fetch_cause(
                            WorktreeError::Git {
                                message: format!("could not look up origin/{name}"),
                            },
                            Some(cause),
                        ));
                    }
                    _ => {
                        return Err(WorktreeError::BranchNotFound {
                            branch: name.to_string(),
                        });
                    }
                },
            }
        }
    } else if let Some(source) = attachable_source(&repo_path, &branch_name)? {
        let new_branch =
            NewBranch::starting_at(&repo_path, &branch_name, &format!("origin/{branch_name}"));
        new_branch.or_undo(add_remote_backed_worktree(
            &repo_path,
            &worktree_path,
            &branch_name,
            &source,
        ))?;
        tracked_remote = source != BranchSource::LocalOnly;
    } else {
        let configured_base = args
            .base_branch
            .as_deref()
            .map(str::trim)
            .filter(|s| !s.is_empty());
        let detected_base = configured_base
            .map(str::to_string)
            .or_else(|| resolve_origin_head(&repo_path))
            .or_else(|| default_base_name(&repo_path, true));
        let fetch_failure = detected_base
            .as_deref()
            .and_then(|base| try_fetch_origin(&repo_path, base));
        let base_ref = resolve_origin_base(&repo_path, configured_base)
            .map_err(|error| with_fetch_cause(error, fetch_failure.as_deref()))?;
        let new_branch = NewBranch::starting_at(&repo_path, &branch_name, &base_ref);
        new_branch.or_undo(add_new_branch_worktree(
            &repo_path,
            &worktree_path,
            &branch_name,
            &base_ref,
        ))?;
    }

    lock_in_a_place(&repo_path, &worktree_path, &mut |cwd, args| git(cwd, args));
    Ok(CreatedWorktree {
        worktree_path: worktree_path.to_string_lossy().to_string(),
        branch_name,
        slug,
        reused: false,
        tracked_remote,
    })
}

fn add_new_branch_worktree(
    repo_path: &Path,
    worktree_path: &Path,
    name: &str,
    base_ref: &str,
) -> Result<(), WorktreeError> {
    if outside_code::is_branch_outside(repo_path, base_ref) {
        git(
            repo_path,
            &["branch", "--no-track", END_OF_OPTIONS, name, base_ref],
        )?;
        return add_outside_worktree(repo_path, worktree_path, name);
    }
    git(
        repo_path,
        &[
            "worktree",
            "add",
            "--no-track",
            "-b",
            name,
            END_OF_OPTIONS,
            worktree_path.to_string_lossy().as_ref(),
            base_ref,
        ],
    )
    .map(|_| ())
}

fn add_worktree(
    repo_path: &Path,
    worktree_path: &Path,
    name: &str,
    is_outside: bool,
) -> Result<(), WorktreeError> {
    if is_outside {
        return add_outside_worktree(repo_path, worktree_path, name);
    }
    git(
        repo_path,
        &[
            "worktree",
            "add",
            END_OF_OPTIONS,
            worktree_path.to_string_lossy().as_ref(),
            name,
        ],
    )
    .map(|_| ())
}

fn add_outside_worktree(
    repo_path: &Path,
    worktree_path: &Path,
    name: &str,
) -> Result<(), WorktreeError> {
    outside_code::mark_branch(repo_path, name)?;
    git(
        repo_path,
        &[
            "-c",
            "core.hooksPath=/dev/null",
            "worktree",
            "add",
            END_OF_OPTIONS,
            worktree_path.to_string_lossy().as_ref(),
            name,
        ],
    )?;
    outside_code::mark_folder(worktree_path)?;
    Ok(())
}

fn is_on_origin(repo_path: &Path, name: &str) -> bool {
    let local = tip_of(repo_path, &format!("refs/heads/{name}"));
    local.is_some() && local == tip_of(repo_path, &format!("refs/remotes/origin/{name}"))
}

fn diverged_pull_request_head(
    repo_path: &Path,
    name: &str,
    fallback: &str,
) -> Option<(String, String)> {
    git(repo_path, &["fetch", "--", "origin", fallback]).ok()?;
    let sha = tip_of(repo_path, "FETCH_HEAD")?;
    let local = tip_of(repo_path, &format!("refs/heads/{name}"));
    let remote = try_fetch_origin(repo_path, name)
        .is_none()
        .then(|| tip_of(repo_path, &format!("refs/remotes/origin/{name}")))
        .flatten();
    if local.as_deref() == Some(sha.as_str()) || remote.as_deref() == Some(sha.as_str()) {
        return None;
    }
    if local.is_none() && remote.is_none() {
        return None;
    }
    let short: String = sha.chars().take(8).collect();
    Some((format!("review/{name}-{short}"), sha))
}

fn find_existing(
    repo_path: &Path,
    worktree_path: &Path,
) -> Result<Option<WorktreeInfo>, WorktreeError> {
    let stdout = git(repo_path, &["worktree", "list", "--porcelain"])?;
    let entries = parse_porcelain(&stdout);
    Ok(entries
        .into_iter()
        .find(|w| crate::util::native_path::same(Path::new(&w.path), worktree_path)))
}

pub(super) fn try_fetch_origin(repo_path: &Path, base: &str) -> Option<String> {
    git_english(repo_path, &["fetch", "--", "origin", base])
        .err()
        .map(|error| error.to_string())
}

pub(super) fn remote_ref_is_absent(repo_path: &Path, fetch_failure: &str) -> bool {
    fetch_failure.contains("couldn't find remote ref")
        || git(repo_path, &["remote", "get-url", "origin"]).is_err()
}

fn with_fetch_cause(error: WorktreeError, fetch_failure: Option<&str>) -> WorktreeError {
    let Some(cause) = fetch_failure else {
        return error;
    };
    let WorktreeError::Git { message } = error else {
        return error;
    };
    WorktreeError::Git {
        message: format!("{message}. fetching from origin failed first: {cause}"),
    }
}

fn resolve_origin_base(
    repo_path: &Path,
    configured_base: Option<&str>,
) -> Result<String, WorktreeError> {
    let candidates = base_candidates_with(repo_path, configured_base, true);
    for cand in &candidates {
        if git(repo_path, &["rev-parse", "--verify", "--quiet", cand]).is_ok() {
            return Ok(cand.clone());
        }
    }
    Err(WorktreeError::Git {
        message: format!("cannot find base ref: tried {}", candidates.join(", ")),
    })
}

#[cfg(test)]
mod outside_tests;
#[cfg(test)]
mod tests;
