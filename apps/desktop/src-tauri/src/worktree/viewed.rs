use super::error::WorktreeError;
use super::file_sides::confined_path;
use super::git::{git, git_plain_paths};
use crate::proc::git::Git;
use std::collections::BTreeMap;
use std::path::Path;

const MAX_SAVED_BYTES: u64 = 2 * 1024 * 1024;

#[tauri::command]
pub async fn worktree_save_viewed(
    worktree_path: String,
    paths: Vec<String>,
) -> Result<BTreeMap<String, String>, WorktreeError> {
    tauri::async_runtime::spawn_blocking(move || save_viewed(Path::new(&worktree_path), &paths))
        .await
        .map_err(|error| WorktreeError::Io(std::io::Error::other(error.to_string())))?
}

#[tauri::command]
pub async fn worktree_diff_since_viewed(
    worktree_path: String,
    path: String,
    blob: String,
) -> Result<Option<String>, WorktreeError> {
    tauri::async_runtime::spawn_blocking(move || {
        diff_since_viewed(Path::new(&worktree_path), &path, &blob)
    })
    .await
    .map_err(|error| WorktreeError::Io(std::io::Error::other(error.to_string())))?
}

fn root_of(worktree: &Path) -> Result<std::path::PathBuf, WorktreeError> {
    crate::util::native_path::canonicalize(worktree)
        .map_err(|_| WorktreeError::RepoNotFound(worktree.to_string_lossy().into_owned()))
}

fn is_plain_file(root: &Path, rel: &str) -> bool {
    std::fs::symlink_metadata(root.join(rel))
        .is_ok_and(|found| found.is_file() && found.len() <= MAX_SAVED_BYTES)
}

pub(super) fn save_viewed(
    worktree: &Path,
    paths: &[String],
) -> Result<BTreeMap<String, String>, WorktreeError> {
    let root = root_of(worktree)?;
    let mut kept: Vec<String> = Vec::new();
    for path in paths {
        let rel = confined_path(&root, path)?;
        if !rel.contains('\n') && is_plain_file(&root, &rel) {
            kept.push(rel);
        }
    }
    if kept.is_empty() {
        return Ok(BTreeMap::new());
    }
    let input: String = kept.iter().map(|rel| format!("{rel}\n")).collect();
    let output = Git::new()
        .cwd(&root)
        .args(["hash-object", "-w", "--stdin-paths"])
        .input(input)
        .stdout()?;
    let blobs: Vec<String> = output.lines().map(|line| line.trim().to_string()).collect();
    Ok(kept.into_iter().zip(blobs).collect())
}

pub(super) fn diff_since_viewed(
    worktree: &Path,
    path: &str,
    blob: &str,
) -> Result<Option<String>, WorktreeError> {
    let root = root_of(worktree)?;
    let rel = confined_path(&root, path)?;
    let is_object_name =
        (40..=64).contains(&blob.len()) && blob.chars().all(|part| part.is_ascii_hexdigit());
    if !is_object_name {
        return Err(WorktreeError::Git {
            message: "not a saved version of a file".into(),
        });
    }
    let is_kept = git(&root, &["cat-file", "-t", blob]).is_ok_and(|kind| kind.trim() == "blob");
    if !is_kept || !is_plain_file(&root, &rel) {
        return Ok(None);
    }
    git_plain_paths(&root, &["diff", blob, "--", &rel]).map(Some)
}

#[cfg(test)]
mod tests;
