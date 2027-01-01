use crate::util::native_path::canonicalize;
use std::path::{Path, PathBuf};

pub(super) const SERVERS_FILE: &str = ".mcp.json";

fn real_of(folder: &Path) -> PathBuf {
    canonicalize(folder).unwrap_or_else(|_| folder.to_path_buf())
}

pub(super) fn is_home(folder: &Path) -> bool {
    crate::path_env::home_dir().is_some_and(|home| real_of(&home) == real_of(folder))
}

pub(super) fn folders_above(top: &Path) -> Vec<PathBuf> {
    real_of(top)
        .ancestors()
        .skip(1)
        .take_while(|folder| !is_home(folder))
        .map(Path::to_path_buf)
        .collect()
}

pub(super) fn folders_above_a_new_one(top: &Path) -> Vec<PathBuf> {
    let parent = crate::worktree::WorktreeHome::of(&real_of(top)).parent;
    let mut folders = folders_above(&parent);
    folders.insert(0, real_of(&parent));
    folders
}
