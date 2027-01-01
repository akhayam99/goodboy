use super::error::WorktreeError;
use super::git::RunGit;
use super::inspect::common_git_dir_with;
use super::types::{WorktreeRemovalReason, WorktreeRemovalResult};
use crate::db::{Db, DbError};
use crate::util::native_path;
use rusqlite::Connection;
use std::path::{Path, PathBuf};
use tauri::Manager;

#[derive(Debug, Default)]
pub(crate) struct ProjectRoots(Vec<PathBuf>);

fn place_of(path: &Path) -> PathBuf {
    native_path::canonical(path).unwrap_or_else(|| path.to_path_buf())
}

fn is_same_repository(left: &Path, right: &Path, run_git: RunGit<'_>) -> bool {
    let of_left = common_git_dir_with(left, run_git);
    of_left.is_some() && of_left == common_git_dir_with(right, run_git)
}

impl ProjectRoots {
    pub(crate) fn read(conn: &Connection) -> Result<Self, DbError> {
        let roots = conn
            .prepare("SELECT root_path FROM projects WHERE root_path <> ''")?
            .query_map([], |row| row.get::<_, String>(0))?
            .map(|root| root.map(|root| place_of(Path::new(&root))))
            .collect::<Result<Vec<PathBuf>, rusqlite::Error>>()?;
        Ok(Self(roots))
    }

    pub(crate) fn of_app(app: &tauri::AppHandle) -> Result<Self, DbError> {
        let db = app.state::<Db>();
        let conn = db.0.lock().map_err(|_| DbError::Poisoned)?;
        Self::read(&conn)
    }

    pub(crate) fn use_folder(&self, folder: &Path, is_own: &mut dyn FnMut(&Path) -> bool) -> bool {
        let folder = place_of(folder);
        self.0.iter().any(|root| {
            native_path::is_inside(root, &folder)
                || (native_path::is_inside(&folder, root) && !is_own(root))
        })
    }

    pub(crate) fn use_worktree(
        &self,
        repo_path: &Path,
        worktree: &Path,
        run_git: RunGit<'_>,
    ) -> bool {
        let repo = place_of(repo_path);
        let is_gone = std::fs::symlink_metadata(worktree).is_err();
        if is_gone || native_path::same(&place_of(worktree), &repo) {
            return false;
        }
        self.use_folder(worktree, &mut |root| {
            native_path::is_inside(&repo, root) || is_same_repository(root, &repo, run_git)
        })
    }

    pub(crate) fn unless_used(
        &self,
        repo_path: &Path,
        worktree: &Path,
        run_git: RunGit<'_>,
        remove: impl FnOnce() -> Result<WorktreeRemovalResult, WorktreeError>,
    ) -> Result<WorktreeRemovalResult, WorktreeError> {
        if !self.use_worktree(repo_path, worktree, run_git) {
            return remove();
        }
        Ok(WorktreeRemovalResult::Kept {
            path: worktree.to_string_lossy().into_owned(),
            reasons: vec![WorktreeRemovalReason::UsedByProject],
        })
    }
}

#[cfg(test)]
mod tests;
