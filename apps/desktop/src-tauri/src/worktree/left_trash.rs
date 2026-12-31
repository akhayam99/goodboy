use super::remove::TRASH_PREFIX;
use super::root::is_repo_key;
use rusqlite::Connection;
use std::collections::HashSet;
use std::path::{Path, PathBuf};

const TAG_LEN: usize = 8;

pub(super) fn trashed_name(folder: &str) -> Option<&str> {
    let (name, tag) = folder.strip_prefix(TRASH_PREFIX)?.rsplit_once('-')?;
    let is_tag = tag.len() == TAG_LEN && tag.chars().all(|c| c.is_ascii_hexdigit());
    (is_tag && !name.is_empty()).then_some(name)
}

fn delete_trash_in(parent: &Path, is_ours: &dyn Fn(&str) -> bool) -> usize {
    let Ok(entries) = std::fs::read_dir(parent) else {
        return 0;
    };
    let mut deleted = 0;
    for entry in entries.flatten() {
        let folder = entry.file_name().to_string_lossy().into_owned();
        if !trashed_name(&folder).is_some_and(is_ours) {
            continue;
        }
        if !entry.file_type().is_ok_and(|kind| kind.is_dir()) {
            continue;
        }
        match std::fs::remove_dir_all(entry.path()) {
            Ok(()) => deleted += 1,
            Err(error) => log::warn!("[worktree] left trash not deleted: {error}"),
        }
    }
    deleted
}

fn recorded_checkouts(conn: &Connection) -> rusqlite::Result<Vec<PathBuf>> {
    conn.prepare(
        "SELECT worktree_path FROM session_worktrees WHERE worktree_path IS NOT NULL
         UNION
         SELECT last_worktree_path FROM session_worktrees WHERE last_worktree_path IS NOT NULL",
    )?
    .query_map([], |row| row.get::<_, String>(0))?
    .map(|path| path.map(PathBuf::from))
    .collect()
}

fn delete_left_trash_in(
    data_dir: &Path,
    roots: &[PathBuf],
    temp_dir: &Path,
    recorded: &[PathBuf],
) -> usize {
    let mut deleted = delete_trash_in(temp_dir, &super::scratch::is_scratch_name);
    let own_parents = roots
        .iter()
        .filter_map(|root| std::fs::read_dir(root).ok())
        .flat_map(|entries| entries.flatten())
        .filter(|entry| is_repo_key(&entry.file_name().to_string_lossy()));
    for parent in own_parents {
        deleted += delete_trash_in(&parent.path(), &|_| true);
    }
    deleted += delete_trash_in(
        &crate::history::reservations_under(data_dir),
        &crate::history::is_copy_name,
    );
    let names: HashSet<String> = recorded
        .iter()
        .filter_map(|path| Some(path.file_name()?.to_string_lossy().into_owned()))
        .collect();
    let parents: HashSet<&Path> = recorded
        .iter()
        .filter(|path| !crate::util::native_path::names_another_computer(path))
        .filter_map(|path| path.parent())
        .collect();
    for parent in parents {
        deleted += delete_trash_in(parent, &|name| names.contains(name));
    }
    deleted
}

pub(crate) fn delete_left_trash(conn: &std::sync::Mutex<Connection>) {
    let recorded = conn
        .lock()
        .ok()
        .and_then(|conn| recorded_checkouts(&conn).ok())
        .unwrap_or_default();
    let Ok(data_dir) = crate::app_paths::data_dir() else {
        return;
    };
    let deleted = delete_left_trash_in(
        &data_dir,
        &super::root::shared_roots(),
        &std::env::temp_dir(),
        &recorded,
    );
    if deleted > 0 {
        log::info!("[worktree] deleted {deleted} folders left in the trash");
    }
}

#[cfg(test)]
mod tests;
