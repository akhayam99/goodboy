use super::error::WorktreeError;
use super::git::git;
use crate::folder_git::is_ignored;
use std::path::{Component, Path, PathBuf};

#[tauri::command]
pub async fn worktree_keeps_change(
    worktree_path: String,
    path: String,
) -> Result<bool, WorktreeError> {
    tauri::async_runtime::spawn_blocking(move || {
        keeps_change(Path::new(&worktree_path), Path::new(&path))
    })
    .await
    .map_err(|e| WorktreeError::Io(std::io::Error::other(e.to_string())))
}

fn nearest_real(path: &Path) -> Option<PathBuf> {
    let mut left = path.to_path_buf();
    let mut below: Vec<std::ffi::OsString> = Vec::new();
    loop {
        if std::fs::symlink_metadata(&left).is_ok() {
            let mut real = std::fs::canonicalize(&left).ok()?;
            real.extend(below.iter().rev());
            return Some(real);
        }
        below.push(left.file_name()?.to_os_string());
        left = left.parent()?.to_path_buf();
    }
}

fn keeps_change(worktree: &Path, path: &Path) -> bool {
    let has_step_up = path
        .components()
        .any(|part| matches!(part, Component::ParentDir));
    let Some(root) = std::fs::canonicalize(worktree)
        .ok()
        .filter(|_| !has_step_up)
    else {
        return false;
    };
    let Some(real) = nearest_real(&root.join(path)) else {
        return false;
    };
    let Ok(relative) = real.strip_prefix(&root) else {
        return false;
    };
    let is_git_own = relative
        .components()
        .any(|part| part.as_os_str().eq_ignore_ascii_case(".git"));
    let name = relative.to_string_lossy();
    let is_in_a_repository = git(&root, &["rev-parse", "--is-inside-work-tree"]).is_ok();
    !name.is_empty()
        && !is_git_own
        && is_in_a_repository
        && matches!(is_ignored(&root, &name), Ok(false))
}

#[cfg(test)]
mod tests;
