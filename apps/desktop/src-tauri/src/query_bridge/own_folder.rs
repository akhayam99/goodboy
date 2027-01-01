use std::path::{Path, PathBuf};

use rusqlite::Connection;

use crate::browser::act::folder::Folder;
use crate::util::native_path::canonicalize;

#[derive(Debug, PartialEq, Eq)]
pub(super) struct OwnFolder {
    pub(super) root: Folder,
    pub(super) others: Vec<PathBuf>,
}

pub(super) struct OwnFolderParams<'a> {
    pub(super) conn: &'a Connection,
    pub(super) session_id: &'a str,
    pub(super) working_dir: &'a Path,
    pub(super) data_root: Option<&'a Path>,
    pub(super) home: Option<&'a Path>,
}

struct ProjectPlace {
    is_folder: bool,
    root: PathBuf,
}

fn places_of(conn: &Connection, session_id: &str) -> Result<Vec<ProjectPlace>, rusqlite::Error> {
    conn.prepare(
        "SELECT p.kind = 'folder', p.root_path
         FROM projects p
         JOIN sessions s ON s.workspace_id = p.workspace_id
         WHERE s.id = ?1 AND p.disconnected_at IS NULL",
    )?
    .query_map([session_id], |row| {
        Ok(ProjectPlace {
            is_folder: row.get(0)?,
            root: PathBuf::from(row.get::<_, String>(1)?),
        })
    })?
    .collect()
}

fn is_link(path: &Path) -> bool {
    std::fs::symlink_metadata(path).map_or(true, |meta| meta.file_type().is_symlink())
}

fn is_too_wide(root: &Path, home: Option<&Path>) -> bool {
    let Some(home) = home.and_then(|home| canonicalize(home).ok()) else {
        return true;
    };
    root.parent().is_none() || home.starts_with(root)
}

fn is_our_data(root: &Path, data_root: Option<&Path>) -> bool {
    data_root
        .and_then(|data| canonicalize(data).ok())
        .is_some_and(|data| root.starts_with(&data) || data.starts_with(root))
}

pub(super) fn own_folder_of(
    OwnFolderParams {
        conn,
        session_id,
        working_dir,
        data_root,
        home,
    }: OwnFolderParams<'_>,
) -> Result<Option<OwnFolder>, rusqlite::Error> {
    if is_too_wide(working_dir, home) || is_our_data(working_dir, data_root) {
        return Ok(None);
    }
    let places = places_of(conn, session_id)?;
    let own = places
        .iter()
        .filter(|place| place.is_folder)
        .filter_map(|place| Folder::held(&place.root).filter(|_| !is_link(&place.root)))
        .find(|folder| folder.real == working_dir);
    let Some(root) = own else {
        return Ok(None);
    };
    let others = places
        .iter()
        .filter_map(|place| canonicalize(&place.root).ok())
        .filter(|root| root != working_dir && root.starts_with(working_dir))
        .collect();
    Ok(Some(OwnFolder { root, others }))
}

#[cfg(test)]
#[path = "own_folder_tests.rs"]
mod tests;
