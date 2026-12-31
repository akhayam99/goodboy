use std::fs;
use std::path::Path;

use serde::Serialize;

use super::folder_store::{is_silent_file, load_index, locate_folder, FolderIndex, Store};
use super::folder_turns::FolderPathArgs;
use super::FileVersionsError;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum FolderPresence {
    Present,
    Missing,
}

#[cfg(unix)]
pub(super) fn is_disk_root(root: &Path) -> bool {
    use std::os::unix::fs::MetadataExt;
    let device_of = |path: &Path| fs::metadata(path).ok().map(|found| found.dev());
    match root.parent() {
        Some(parent) => device_of(root) != device_of(parent),
        None => true,
    }
}

#[cfg(not(unix))]
pub(super) fn is_disk_root(_root: &Path) -> bool {
    false
}

pub(super) fn is_folder_missing(root: &Path, index: &FolderIndex) -> bool {
    let Ok(entries) = fs::read_dir(root) else {
        return true;
    };
    let is_empty = entries
        .flatten()
        .all(|entry| is_silent_file(&entry.file_name().to_string_lossy()));
    if !is_empty || index.entries.is_empty() {
        return false;
    }
    index.is_disk_root.unwrap_or(cfg!(unix)) && !is_disk_root(root)
}

pub(super) fn refuse_missing_folder(
    root: &Path,
    index: &FolderIndex,
) -> Result<(), FileVersionsError> {
    match is_folder_missing(root, index) {
        true => Err(FileVersionsError::FolderNotFound),
        false => Ok(()),
    }
}

pub(super) fn folder_presence(
    store: &Store,
    args: FolderPathArgs,
) -> Result<FolderPresence, FileVersionsError> {
    let folder = locate_folder(store, &args.folder_path)?;
    Ok(
        match is_folder_missing(&folder.root, &load_index(&folder)?) {
            true => FolderPresence::Missing,
            false => FolderPresence::Present,
        },
    )
}

#[tauri::command]
pub async fn file_versions_folder_presence(
    args: FolderPathArgs,
) -> Result<FolderPresence, FileVersionsError> {
    super::folder_commands::blocking(move |store| folder_presence(store, args)).await
}
