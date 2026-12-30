use std::io;
use std::path::{Path, PathBuf};

use crate::worktree::{is_locked, rename_retrying};

#[cfg(windows)]
const CLEANED_PLACE: &str = "Goodboy's folder";
#[cfg(not(windows))]
const CLEANED_PLACE: &str = "the Trash";

const HELD: &str = "a program is using it, so it stayed. Close that program and try again";

pub(crate) fn trash_dir_under(home: Option<&Path>, data: &Path) -> PathBuf {
    match (cfg!(target_os = "macos"), home) {
        (true, Some(home)) => home.join(".Trash"),
        _ => data.join("trash"),
    }
}

pub(crate) fn trash_dir() -> Option<PathBuf> {
    let data = crate::app_paths::data_dir().ok()?;
    Some(trash_dir_under(dirs::home_dir().as_deref(), &data))
}

pub(crate) fn unique_in(dir: &Path, name: &str) -> PathBuf {
    let first = dir.join(name);
    if std::fs::symlink_metadata(&first).is_err() {
        return first;
    }
    (2_u32..)
        .map(|number| dir.join(format!("{name} {number}")))
        .find(|candidate| std::fs::symlink_metadata(candidate).is_err())
        .unwrap_or(first)
}

#[cfg(unix)]
fn copy_link(from: &Path, to: &Path) -> io::Result<()> {
    std::os::unix::fs::symlink(std::fs::read_link(from)?, to)
}

#[cfg(windows)]
use crate::util::dir_link::copy_link;

pub(crate) fn copy_recursive(from: &Path, to: &Path) -> io::Result<()> {
    let meta = std::fs::symlink_metadata(from)?;
    let kind = meta.file_type();
    if kind.is_symlink() {
        return copy_link(from, to);
    }
    if kind.is_dir() {
        std::fs::create_dir(to)?;
        for entry in std::fs::read_dir(from)? {
            let entry = entry?;
            copy_recursive(&entry.path(), &to.join(entry.file_name()))?;
        }
        return std::fs::set_permissions(to, meta.permissions());
    }
    if kind.is_file() {
        return std::fs::copy(from, to).map(|_| ());
    }
    Err(io::Error::from(io::ErrorKind::Unsupported))
}

pub(crate) fn remove_any(path: &Path) -> io::Result<()> {
    let meta = std::fs::symlink_metadata(path)?;
    if meta.file_type().is_dir() {
        return std::fs::remove_dir_all(path);
    }
    std::fs::remove_file(path)
}

#[derive(Debug)]
pub(crate) enum MoveFailure {
    NotMoved(io::Error),
    CopiedOriginalLeft(io::Error),
}

impl MoveFailure {
    pub(crate) fn into_error(self) -> io::Error {
        match self {
            Self::NotMoved(error) => error,
            Self::CopiedOriginalLeft(error) => io::Error::other(format!(
                "a copy is in {CLEANED_PLACE}, removing the original failed: {error}"
            )),
        }
    }
}

pub(crate) fn move_or_copy(from: &Path, to: &Path) -> Result<(), MoveFailure> {
    let Err(refused) = rename_retrying(from, to) else {
        return Ok(());
    };
    if cfg!(windows) && is_locked(&refused) {
        return Err(MoveFailure::NotMoved(io::Error::new(refused.kind(), HELD)));
    }
    if let Err(error) = copy_recursive(from, to) {
        let _ = remove_any(to);
        return Err(MoveFailure::NotMoved(error));
    }
    remove_any(from).map_err(MoveFailure::CopiedOriginalLeft)
}

pub(crate) fn move_path(from: &Path, to: &Path) -> io::Result<()> {
    move_or_copy(from, to).map_err(MoveFailure::into_error)
}

pub(crate) fn path_bytes(path: &Path) -> u64 {
    let Ok(meta) = std::fs::symlink_metadata(path) else {
        return 0;
    };
    let own = crate::worktree::allocated_bytes(&meta);
    if !meta.file_type().is_dir() {
        return own;
    }
    let Ok(entries) = std::fs::read_dir(path) else {
        return own;
    };
    entries.flatten().fold(own, |total, entry| {
        total.saturating_add(path_bytes(&entry.path()))
    })
}

pub(crate) fn newest_modified_ms(path: &Path, depth: u8) -> i64 {
    let Ok(meta) = std::fs::symlink_metadata(path) else {
        return 0;
    };
    let own = meta
        .modified()
        .ok()
        .and_then(|time| time.duration_since(std::time::UNIX_EPOCH).ok())
        .map(|elapsed| i64::try_from(elapsed.as_millis()).unwrap_or(i64::MAX))
        .unwrap_or(0);
    if depth == 0 || !meta.file_type().is_dir() {
        return own;
    }
    let Ok(entries) = std::fs::read_dir(path) else {
        return own;
    };
    entries.flatten().fold(own, |newest, entry| {
        newest.max(newest_modified_ms(&entry.path(), depth - 1))
    })
}
