use super::plan::plan_error;
use super::reservation::{
    copy_path_of, created_admin_dir, discard_copy, held_locks, is_held, is_in_our_folder,
    is_owned_copy, is_real_dir, is_regular_file, open_lock, owner_repo, owner_text,
    recorded_admin_dir, remove_reservation, reservation_root_of, reservations_dir, COPY_PREFIX,
    RESERVATION_FILE, RESOLVE_SLUG_PREFIX,
};
use super::trial::TRIAL_SLUG_PREFIX;
use crate::app_paths::AppPathsError;
use crate::repo_trust::outside_code;
use crate::worktree::{discard_checkout, git, owner_tree_on, resolve_commit, WorktreeError};
use serde::{Deserialize, Serialize};
use std::path::{Path, PathBuf};

const STALE_TRIAL_SECS: u64 = 10 * 60;

const STALE_REWRITER_SECS: u64 = 24 * 60 * 60;
const REVIEW_FILE: &str = "goodboy-history-review";

#[derive(Debug, Serialize, Deserialize)]
pub(super) struct KeptReview {
    pub(super) kept_until: u64,
    pub(super) copy_head: String,
}

pub(super) use crate::util::now_secs;

fn review_of(root: &Path) -> Option<KeptReview> {
    let path = root.join(REVIEW_FILE);
    if !is_regular_file(&path) {
        return None;
    }
    serde_json::from_str(&std::fs::read_to_string(path).ok()?).ok()
}

pub(super) fn kept_review(copy: &Path) -> Option<KeptReview> {
    review_of(&reservation_root_of(copy)?)
}

pub(super) fn keep_review(copy: &Path, copy_head: &str) -> Result<u64, WorktreeError> {
    let root = reservation_root_of(copy)
        .filter(|_| is_owned_copy(copy))
        .ok_or_else(|| plan_error("that folder is not a history copy Goodboy made"))?;
    let lock = held_locks()
        .lock()
        .map_err(|_| plan_error("couldn't read the history copy lock"))?
        .get(&root)
        .map(std::fs::File::try_clone)
        .transpose()?
        .or_else(|| open_lock(&root))
        .ok_or_else(|| plan_error("the history copy is in use; try again"))?;
    let kept_until = review_of(&root)
        .filter(|review| review.copy_head == copy_head)
        .map(|review| review.kept_until)
        .unwrap_or_else(|| now_secs() + STALE_REWRITER_SECS);
    let review = KeptReview {
        kept_until,
        copy_head: copy_head.to_string(),
    };
    let staged = root.join(format!("{REVIEW_FILE}.next"));
    std::fs::write(
        &staged,
        serde_json::to_vec(&review).map_err(|error| plan_error(&error.to_string()))?,
    )?;
    crate::proc::rename::replace(&staged, &root.join(REVIEW_FILE))?;
    drop(super::reservation::take_held(&root));
    drop(lock);
    Ok(kept_until)
}

pub(super) struct CopyGuard {
    pub(super) root: PathBuf,
    pub(super) lock: Option<std::fs::File>,
    pub(super) is_kept: bool,
}

impl Drop for CopyGuard {
    fn drop(&mut self) {
        let lock = self.lock.take();
        if !self.is_kept {
            remove_reservation(&self.root, lock);
            return;
        }
        if let (Some(lock), Ok(mut held)) = (lock, held_locks().lock()) {
            held.insert(self.root.clone(), lock);
        }
    }
}

fn common_dir_of(cwd: &Path) -> Result<PathBuf, WorktreeError> {
    let raw = git(cwd, &["rev-parse", "--git-common-dir"])?;
    Ok(crate::util::native_path::canonicalize(
        cwd.join(raw.trim()),
    )?)
}

pub(super) fn create_copy(
    cwd: &Path,
    copy: &Path,
    start: &str,
) -> Result<CopyGuard, WorktreeError> {
    let root = reservation_root_of(copy)
        .filter(|root| root.is_absolute())
        .ok_or_else(|| plan_error("the temporary copy has no reserved folder"))?;
    let repo = common_dir_of(cwd)?;
    if let Some(parent) = root.parent() {
        std::fs::create_dir_all(parent)?;
    }
    std::fs::create_dir(&root).map_err(|_| {
        plan_error("a folder already sits where the temporary copy goes, so nothing was changed")
    })?;
    let written = std::fs::write(root.join(RESERVATION_FILE), owner_text(&repo, None));
    let lock = open_lock(&root);
    if written.is_err() || lock.is_none() {
        crate::logging::note_failure("copy folder delete", std::fs::remove_dir_all(&root));
        return Err(plan_error("couldn't reserve the temporary copy"));
    }
    let guard = CopyGuard {
        root,
        lock,
        is_kept: false,
    };
    let copy_text = copy.to_string_lossy().to_string();
    let added = git(
        cwd,
        &[
            "-c",
            "worktree.useRelativePaths=false",
            "worktree",
            "add",
            "--detach",
            "--quiet",
            &copy_text,
            start,
        ],
    );
    let recorded = created_admin_dir(copy, &repo).is_some_and(|admin| {
        let staged = guard.root.join(format!("{RESERVATION_FILE}.next"));
        std::fs::write(&staged, owner_text(&repo, Some(&admin))).is_ok()
            && crate::proc::rename::replace(&staged, &guard.root.join(RESERVATION_FILE)).is_ok()
            && recorded_admin_dir(&guard.root).as_deref() == Some(admin.as_path())
    });
    if !recorded {
        crate::logging::note_failure("copy checkout discard", discard_checkout(cwd, copy));
    }
    added?;
    if !recorded {
        return Err(plan_error("couldn't record the temporary copy"));
    }
    outside_code::carry_mark(cwd, copy)?;
    Ok(guard)
}

fn age_secs(path: &Path) -> u64 {
    std::fs::metadata(path)
        .and_then(|meta| meta.modified())
        .ok()
        .and_then(|modified| modified.elapsed().ok())
        .map(|elapsed| elapsed.as_secs())
        .unwrap_or_default()
}

fn stale_after_secs(slug: &str, trial_after_secs: u64, other_after_secs: u64) -> u64 {
    if slug.starts_with(RESOLVE_SLUG_PREFIX) {
        return 0;
    }
    if slug.starts_with(TRIAL_SLUG_PREFIX) {
        return trial_after_secs;
    }
    other_after_secs
}

pub(crate) fn clean_stale_copies_in(
    dir: &Path,
    trial_after_secs: u64,
    other_after_secs: u64,
) -> usize {
    let Ok(entries) = std::fs::read_dir(dir) else {
        return 0;
    };
    let mut cleaned = 0;
    for entry in entries.flatten() {
        let name = entry.file_name().to_string_lossy().to_string();
        let Some(slug) = name.strip_prefix(COPY_PREFIX) else {
            continue;
        };
        let root = entry.path();
        if review_of(&root).is_some_and(|review| review.kept_until > now_secs()) {
            continue;
        }
        if owner_repo(&root).is_none() || is_held(&root) {
            continue;
        }
        let limit = stale_after_secs(slug, trial_after_secs, other_after_secs);
        if review_of(&root).is_none() && age_secs(&root.join(RESERVATION_FILE)) < limit {
            continue;
        }
        let Some(lock) = open_lock(&root) else {
            continue;
        };
        if review_of(&root).is_some_and(|review| review.kept_until > now_secs()) {
            continue;
        }
        if remove_reservation(&root, Some(lock)) {
            cleaned += 1;
        }
    }
    cleaned
}

pub(crate) fn clean_stale_copies() {
    if let Ok(dir) = reservations_dir() {
        clean_stale_copies_in(&dir, STALE_TRIAL_SECS, STALE_REWRITER_SECS);
    }
}

#[derive(Debug, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct CopyGitDirs {
    pub git_dir: String,
    pub objects_dir: String,
    pub packed_refs_lock: String,
}

pub(crate) fn copy_git_dirs(copy: &Path) -> Option<CopyGitDirs> {
    if kept_review(copy).is_some_and(|review| review.kept_until <= now_secs()) {
        return None;
    }
    let root = reservation_root_of(copy)?;
    let repo = owner_repo(&root)?;
    if !is_regular_file(&copy.join(".git")) {
        return None;
    }
    let admin = recorded_admin_dir(&root)?;
    let objects = repo.join("objects");
    if !is_real_dir(&objects) {
        return None;
    }
    Some(CopyGitDirs {
        git_dir: admin.to_string_lossy().to_string(),
        objects_dir: objects.to_string_lossy().to_string(),
        packed_refs_lock: repo.join("packed-refs.lock").to_string_lossy().to_string(),
    })
}

#[tauri::command]
pub async fn history_copy_git_dirs(copy_path: String) -> Option<CopyGitDirs> {
    tauri::async_runtime::spawn_blocking(move || copy_git_dirs(Path::new(&copy_path)))
        .await
        .ok()
        .flatten()
}

pub(super) fn discard_our_copy(
    worktree_path: String,
    copy_path: &str,
) -> Result<(), WorktreeError> {
    if !Path::new(&worktree_path).exists() {
        return Err(WorktreeError::RepoNotFound(worktree_path));
    }
    let copy = Path::new(copy_path);
    if !is_in_our_folder(copy) || !is_owned_copy(copy) {
        return Err(plan_error("that folder is not a history copy Goodboy made"));
    }
    discard_copy(copy_path);
    if copy.exists() {
        return Err(plan_error("couldn't remove the history copy"));
    }
    Ok(())
}

#[tauri::command]
pub async fn history_copy_discard(
    worktree_path: String,
    copy_path: String,
) -> Result<(), WorktreeError> {
    tauri::async_runtime::spawn_blocking(move || discard_our_copy(worktree_path, &copy_path))
        .await
        .map_err(|e| WorktreeError::Io(std::io::Error::other(e.to_string())))?
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ResolveCopyArgs {
    pub worktree_path: String,
    pub attempt_id: String,
    #[serde(default)]
    pub start_sha: Option<String>,
    #[serde(default)]
    pub should_carry_working_tree: bool,
}

#[derive(Debug, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct ResolveCopy {
    pub copy_path: String,
    pub head: String,
    pub base: String,
}

pub(crate) fn resolve_copy_path_of(attempt_id: &str) -> Result<PathBuf, AppPathsError> {
    copy_path_of(&format!("{RESOLVE_SLUG_PREFIX}{attempt_id}"))
}

pub(crate) fn prepare_resolve_copy_at(
    cwd: &Path,
    copy: &Path,
    start: Option<&str>,
    should_carry_working_tree: bool,
) -> Result<ResolveCopy, WorktreeError> {
    if copy.exists() && is_owned_copy(copy) {
        discard_copy(&copy.to_string_lossy());
    }
    let base = resolve_commit(cwd, start.unwrap_or("HEAD"))?;
    let head = match should_carry_working_tree {
        true => owner_tree_on(cwd, &base)?,
        false => base.clone(),
    };
    let mut guard = create_copy(cwd, copy, &head)?;
    deps::link_dependencies(cwd, copy);
    guard.is_kept = true;
    drop(guard);
    Ok(ResolveCopy {
        copy_path: copy.to_string_lossy().to_string(),
        head,
        base,
    })
}

#[cfg(test)]
pub(crate) fn release_held_copy_for_test(copy: &Path) {
    if let Some(root) = reservation_root_of(copy) {
        drop(super::reservation::take_held(&root));
    }
}

#[tauri::command]
pub async fn resolve_copy_prepare(args: ResolveCopyArgs) -> Result<ResolveCopy, WorktreeError> {
    tauri::async_runtime::spawn_blocking(move || {
        let cwd = PathBuf::from(&args.worktree_path);
        if !cwd.exists() {
            return Err(WorktreeError::RepoNotFound(args.worktree_path));
        }
        let copy = resolve_copy_path_of(&args.attempt_id)
            .map_err(|_| plan_error("there is no folder for the temporary copy"))?;
        prepare_resolve_copy_at(
            &cwd,
            &copy,
            args.start_sha.as_deref(),
            args.should_carry_working_tree,
        )
    })
    .await
    .map_err(|e| WorktreeError::Io(std::io::Error::other(e.to_string())))?
}

mod deps;

#[cfg(test)]
mod tests;
