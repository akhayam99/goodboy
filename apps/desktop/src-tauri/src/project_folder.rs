use std::path::{Path, PathBuf};

use serde::Serialize;

use crate::repo::{repo_state, RepoInitError, RepoState};
use crate::util::native_path::{is_name_windows_keeps, refusal_of};

const MAX_NAME_LENGTH: usize = 64;

fn is_valid_folder_name(name: &str) -> bool {
    !name.is_empty()
        && name.len() <= MAX_NAME_LENGTH
        && !name.starts_with('.')
        && !name.starts_with('-')
        && !name.ends_with('.')
        && name
            .chars()
            .all(|c| c.is_ascii_alphanumeric() || matches!(c, '-' | '_' | '.'))
}

#[derive(Debug, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct CreatedFolder {
    pub root_path: String,
}

pub(crate) fn create_project_folder(
    parent: &str,
    name: &str,
) -> Result<CreatedFolder, RepoInitError> {
    let name = name.trim();
    if !is_valid_folder_name(name) || is_name_windows_keeps(name) {
        return Err(RepoInitError::InvalidName(name.to_string()));
    }
    let parent_path = PathBuf::from(parent.trim());
    if let Some(refusal) = refusal_of(&parent_path) {
        return Err(refusal.into());
    }
    if !parent_path.is_dir() {
        return Err(RepoInitError::DirNotFound(parent.to_string()));
    }
    let parent_path = crate::util::native_path::canonicalize(&parent_path)?;
    match repo_state(&parent_path)? {
        RepoState::Absent => {}
        RepoState::AtRoot => {
            return Err(RepoInitError::NestedRepo(
                parent_path.to_string_lossy().into_owned(),
            ))
        }
        RepoState::Nested(toplevel) => return Err(RepoInitError::NestedRepo(toplevel)),
    }
    let folder = parent_path.join(name);
    if folder.exists() {
        return Err(RepoInitError::AlreadyExists(
            folder.to_string_lossy().into_owned(),
        ));
    }
    std::fs::create_dir(&folder)?;
    Ok(CreatedFolder {
        root_path: folder.to_string_lossy().into_owned(),
    })
}

pub(crate) fn remove_empty_folder(path: &str) -> Result<(), RepoInitError> {
    let folder = Path::new(path.trim());
    if !folder.is_absolute() {
        return Err(RepoInitError::DirNotFound(path.to_string()));
    }
    match std::fs::remove_dir(folder) {
        Err(error) if error.kind() != std::io::ErrorKind::NotFound => Err(error.into()),
        _ => Ok(()),
    }
}

#[tauri::command]
pub async fn project_folder_create(
    parent_path: String,
    name: String,
) -> Result<CreatedFolder, RepoInitError> {
    tauri::async_runtime::spawn_blocking(move || create_project_folder(&parent_path, &name))
        .await
        .map_err(|error| RepoInitError::Io(std::io::Error::other(error.to_string())))?
}

#[tauri::command]
pub async fn project_folder_remove_empty(path: String) -> Result<(), RepoInitError> {
    tauri::async_runtime::spawn_blocking(move || remove_empty_folder(&path))
        .await
        .map_err(|error| RepoInitError::Io(std::io::Error::other(error.to_string())))?
}

#[cfg(test)]
mod tests;
