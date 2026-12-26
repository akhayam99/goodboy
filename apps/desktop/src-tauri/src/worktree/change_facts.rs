use super::error::WorktreeError;
use super::git::git;
use crate::folder_git::{is_ignored, is_secret_name};
use crate::repo_trust::acts_by_itself;
use crate::util::scoped_path::open_file_within;
use serde::Serialize;
use std::io::Read;
use std::path::{Component, Path, PathBuf};

const MAX_PRESENT_BYTES: u64 = 256 * 1024;

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase", tag = "kind", content = "text")]
pub enum PresentText {
    None,
    Text(String),
    Unread,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ChangeFacts {
    pub is_kept: bool,
    pub present: PresentText,
}

#[tauri::command]
pub async fn worktree_change_facts(
    worktree_path: String,
    path: String,
    is_replaced: bool,
) -> Result<ChangeFacts, WorktreeError> {
    tauri::async_runtime::spawn_blocking(move || {
        change_facts(Path::new(&worktree_path), Path::new(&path), is_replaced)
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

fn relative_of(root: &Path, path: &Path) -> Option<PathBuf> {
    let has_step_up = path
        .components()
        .any(|part| matches!(part, Component::ParentDir));
    if has_step_up {
        return None;
    }
    let real = nearest_real(&root.join(path))?;
    let relative = real.strip_prefix(root).ok()?;
    (!relative.as_os_str().is_empty()).then(|| relative.to_path_buf())
}

fn top_of(folder: &Path) -> Option<PathBuf> {
    let raw = git(folder, &["rev-parse", "--show-toplevel"]).ok()?;
    std::fs::canonicalize(raw.trim_end_matches(['\r', '\n'])).ok()
}

fn is_of_this_repository(root: &Path, relative: &Path) -> bool {
    let whole = root.join(relative);
    let folder = whole.ancestors().skip(1).find(|folder| folder.is_dir());
    let own = top_of(root);
    own.is_some() && folder.and_then(top_of) == own
}

fn has_git_this_text(root: &Path, relative: &str) -> bool {
    let present = git(root, &["hash-object", "--", relative]);
    let saved = git(
        root,
        &[
            "rev-parse",
            "--verify",
            "--quiet",
            &format!("HEAD:./{relative}"),
        ],
    );
    matches!((present, saved), (Ok(left), Ok(right)) if left.trim() == right.trim())
}

fn present_text(root: &Path, relative: &Path) -> PresentText {
    let is_there = std::fs::symlink_metadata(root.join(relative)).is_ok();
    if !is_there {
        return PresentText::None;
    }
    let is_secret = relative
        .file_name()
        .is_none_or(|name| is_secret_name(&name.to_string_lossy()));
    if is_secret {
        return PresentText::Unread;
    }
    let mut bytes = Vec::new();
    let read = open_file_within(root, relative).ok().and_then(|file| {
        file.take(MAX_PRESENT_BYTES + 1)
            .read_to_end(&mut bytes)
            .ok()
    });
    if read.is_none() || bytes.len() as u64 > MAX_PRESENT_BYTES {
        return PresentText::Unread;
    }
    String::from_utf8(bytes).map_or(PresentText::Unread, PresentText::Text)
}

fn change_facts(worktree: &Path, path: &Path, is_replaced: bool) -> ChangeFacts {
    let nothing = ChangeFacts {
        is_kept: false,
        present: PresentText::Unread,
    };
    let Ok(root) = std::fs::canonicalize(worktree) else {
        return nothing;
    };
    let Some(relative) = relative_of(&root, path) else {
        return nothing;
    };
    let present = match is_replaced {
        true => present_text(&root, &relative),
        false => PresentText::Unread,
    };
    let is_git_own = relative
        .components()
        .any(|part| part.as_os_str().eq_ignore_ascii_case(".git"));
    let name = relative.to_string_lossy();
    let is_kept = !is_git_own
        && !acts_by_itself(&root, &relative)
        && is_of_this_repository(&root, &relative)
        && matches!(is_ignored(&root, &name), Ok(false))
        && (!is_replaced || present == PresentText::None || has_git_this_text(&root, &name));
    ChangeFacts { is_kept, present }
}

#[cfg(test)]
mod tests;
