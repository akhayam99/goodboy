use std::path::{Path, PathBuf};

use serde::{Deserialize, Serialize};
use thiserror::Error;

use crate::util::native_path;

#[derive(Debug, Error)]
pub enum SessionDirError {
    #[error("home directory is unavailable")]
    HomeUnavailable,
    #[error("directory path cannot be empty")]
    EmptyPath,
    #[error("refusing to remove a path outside the workspace")]
    OutsideWorkspace,
    #[error("this folder is a project now, so it stays")]
    ProjectFolder,
    #[error("a worktree is still in this folder, so it stays")]
    HoldsWorktree,
    #[error("the projects could not be read: {0}")]
    ProjectsUnread(#[from] crate::db::DbError),
    #[cfg(test)]
    #[error("session directory already belongs to another session")]
    SessionDirectoryConflict,
    #[cfg(test)]
    #[error("invalid session directory name")]
    InvalidDirectoryName,
    #[error("io error: {0}")]
    Io(#[from] std::io::Error),
    #[error("json error: {0}")]
    Json(#[from] serde_json::Error),
}

crate::util::impl_error_serialize!(SessionDirError);

impl SessionDirError {
    fn kind(&self) -> &'static str {
        match self {
            SessionDirError::HomeUnavailable => "home_unavailable",
            SessionDirError::EmptyPath => "empty_path",
            SessionDirError::OutsideWorkspace => "outside_workspace",
            SessionDirError::ProjectFolder => "project_folder",
            SessionDirError::HoldsWorktree => "holds_worktree",
            SessionDirError::ProjectsUnread(_) => "projects_unread",
            #[cfg(test)]
            SessionDirError::SessionDirectoryConflict => "session_directory_conflict",
            #[cfg(test)]
            SessionDirError::InvalidDirectoryName => "invalid_directory_name",
            SessionDirError::Io(_) => "io",
            SessionDirError::Json(_) => "json",
        }
    }
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RemoveArgs {
    pub session_id: String,
    pub path: String,
}

#[derive(Debug, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct SessionMarker {
    pub(crate) session_id: String,
    workspace_id: String,
    created_at: String,
}

fn expand_home(path: &str) -> Result<PathBuf, SessionDirError> {
    let trimmed = path.trim();
    if trimmed.is_empty() {
        return Err(SessionDirError::EmptyPath);
    }
    if trimmed == "~" {
        return dirs::home_dir().ok_or(SessionDirError::HomeUnavailable);
    }
    if let Some(rest) = native_path::below_home(trimmed) {
        return Ok(dirs::home_dir()
            .ok_or(SessionDirError::HomeUnavailable)?
            .join(rest));
    }
    Ok(PathBuf::from(trimmed))
}

fn absolute_path(path: PathBuf) -> Result<PathBuf, SessionDirError> {
    if path.is_absolute() {
        return Ok(path);
    }
    Ok(std::env::current_dir()?.join(path))
}

const MARKER_DIR: &str = ".goodboy";
const MARKER_FILE: &str = "session.json";

fn marker_path(path: &Path) -> PathBuf {
    path.join(MARKER_DIR).join(MARKER_FILE)
}

const STAGED_MARKER: &str = ".goodboy-session.json";

pub fn migrate_legacy_marker(path: &Path) -> std::io::Result<()> {
    let legacy = path.join(MARKER_DIR);
    let staged = path.join(STAGED_MARKER);
    if legacy.is_file() {
        crate::util::write_atomic(&staged, &std::fs::read(&legacy)?)?;
        std::fs::remove_file(&legacy)?;
    }
    if !staged.is_file() {
        return Ok(());
    }
    std::fs::create_dir_all(path.join(MARKER_DIR))?;
    crate::proc::rename::replace(&staged, &marker_path(path))
}

pub(crate) fn marker_read(path: &Path) -> Result<SessionMarker, SessionDirError> {
    let found = [marker_path(path), path.join(STAGED_MARKER)]
        .into_iter()
        .find(|candidate| candidate.is_file())
        .unwrap_or_else(|| path.join(MARKER_DIR));
    if found.is_dir() {
        return Err(std::io::Error::from(std::io::ErrorKind::IsADirectory).into());
    }
    Ok(serde_json::from_slice::<SessionMarker>(&std::fs::read(
        found,
    )?)?)
}

#[tauri::command]
pub async fn session_dir_remove(
    db: tauri::State<'_, crate::db::Db>,
    args: RemoveArgs,
) -> Result<(), SessionDirError> {
    let roots = {
        let conn = db.0.lock().map_err(|_| crate::db::DbError::Poisoned)?;
        project_roots(&conn)?
    };
    tauri::async_runtime::spawn_blocking(move || session_dir_remove_blocking(args, &roots))
        .await
        .map_err(|e| SessionDirError::Io(std::io::Error::other(e.to_string())))?
}

fn project_roots(conn: &rusqlite::Connection) -> Result<Vec<PathBuf>, crate::db::DbError> {
    let roots = conn
        .prepare("SELECT root_path FROM projects WHERE root_path <> ''")?
        .query_map([], |row| row.get::<_, String>(0))?
        .map(|root| root.map(PathBuf::from))
        .collect::<Result<Vec<PathBuf>, rusqlite::Error>>()?;
    Ok(roots)
}

fn session_dir_remove_blocking(
    args: RemoveArgs,
    project_roots: &[PathBuf],
) -> Result<(), SessionDirError> {
    let target = absolute_path(expand_home(&args.path)?)?;
    let (Some(parent), Some(name)) = (target.parent(), target.file_name()) else {
        return Err(SessionDirError::OutsideWorkspace);
    };
    let parent = match crate::util::native_path::canonicalize(parent) {
        Ok(parent) => parent,
        Err(error) if error.kind() == std::io::ErrorKind::NotFound => return Ok(()),
        Err(error) => return Err(error.into()),
    };
    let resolved = parent.join(name);
    match std::fs::symlink_metadata(&resolved) {
        Ok(metadata) if metadata.is_dir() => {}
        Ok(_) => return Err(SessionDirError::OutsideWorkspace),
        Err(error) if error.kind() == std::io::ErrorKind::NotFound => return Ok(()),
        Err(error) => return Err(error.into()),
    }
    let owned = [resolved.as_path(), parent.as_path()]
        .into_iter()
        .find(|folder| is_owned_session_dir(folder, &args.session_id))
        .ok_or(SessionDirError::OutsideWorkspace)?;
    let old_project = owned.parent().and_then(Path::parent);
    if is_used_by_a_project(&resolved, old_project, project_roots) {
        return Err(SessionDirError::ProjectFolder);
    }
    if holds_a_worktree(&resolved)? {
        return Err(SessionDirError::HoldsWorktree);
    }
    match std::fs::remove_dir_all(resolved) {
        Ok(()) => Ok(()),
        Err(error) if error.kind() == std::io::ErrorKind::NotFound => Ok(()),
        Err(error) => Err(error.into()),
    }
}

fn is_used_by_a_project(folder: &Path, old_project: Option<&Path>, roots: &[PathBuf]) -> bool {
    let place_of = |path: &Path| native_path::canonical(path).unwrap_or_else(|| path.to_path_buf());
    let folder = place_of(folder);
    let old_project = old_project.map(place_of);
    roots.iter().map(|root| place_of(root)).any(|root| {
        let is_old_project = old_project
            .as_deref()
            .is_some_and(|old| native_path::same(&root, old));
        native_path::is_inside(&root, &folder)
            || (!is_old_project && native_path::is_inside(&folder, &root))
    })
}

fn holds_a_worktree(folder: &Path) -> std::io::Result<bool> {
    let is_worktree = |place: &Path| {
        std::fs::symlink_metadata(place.join(".git")).is_ok_and(|found| found.is_file())
    };
    if is_worktree(folder) {
        return Ok(true);
    }
    for entry in std::fs::read_dir(folder)? {
        let entry = entry?;
        if entry.file_type()?.is_dir() && is_worktree(&entry.path()) {
            return Ok(true);
        }
    }
    Ok(false)
}

fn is_owned_session_dir(dir: &Path, session_id: &str) -> bool {
    let Some(parent) = dir.parent() else {
        return false;
    };
    if parent.file_name() != Some(std::ffi::OsStr::new("sessions")) {
        return false;
    }
    matches!(marker_read(dir), Ok(marker) if marker.session_id == session_id)
}

#[tauri::command]
pub async fn session_dir_exists(path: String) -> Result<bool, SessionDirError> {
    tauri::async_runtime::spawn_blocking(move || session_dir_exists_blocking(path))
        .await
        .map_err(|e| SessionDirError::Io(std::io::Error::other(e.to_string())))?
}

fn session_dir_exists_blocking(path: String) -> Result<bool, SessionDirError> {
    Ok(absolute_path(expand_home(&path)?)?.is_dir())
}

#[cfg(test)]
mod wire_shape;

#[cfg(test)]
pub(crate) mod testing;

#[cfg(test)]
pub(crate) use testing::{session_dir_create_blocking, CreateArgs, CreatedSessionDir};

#[cfg(test)]
mod tests {
    use std::path::Path;

    use super::{session_dir_create_blocking, CreateArgs, SessionDirError, SessionMarker};

    fn test_root(name: &str) -> std::path::PathBuf {
        std::env::temp_dir().join(format!(
            "goodboy-{name}-{}-{}",
            std::process::id(),
            std::time::SystemTime::now()
                .duration_since(std::time::UNIX_EPOCH)
                .unwrap()
                .as_nanos()
        ))
    }

    #[test]
    fn creates_and_reuses_a_marked_session_directory() {
        let root = test_root("simple-session");
        let args = || CreateArgs {
            base_path: root.to_string_lossy().into_owned(),
            slug: "Study Plan".to_string(),
            directory_name: None,
            session_id: "session-1".to_string(),
            workspace_id: "workspace-1".to_string(),
        };
        let created = session_dir_create_blocking(args()).unwrap();
        assert_eq!(created.branch_name, "");
        assert_eq!(created.slug, "study-plan");
        assert!(!created.reused);
        assert!(Path::new(&created.worktree_path).is_dir());
        let marker = std::fs::read(
            Path::new(&created.worktree_path)
                .join(".goodboy")
                .join("session.json"),
        )
        .unwrap();
        let marker = serde_json::from_slice::<SessionMarker>(&marker).unwrap();
        assert_eq!(marker.session_id, "session-1");
        assert_eq!(marker.workspace_id, "workspace-1");
        assert!(!marker.created_at.is_empty());
        let first_created_at = marker.created_at.clone();
        let reused = session_dir_create_blocking(args()).unwrap();
        assert!(reused.reused);
        let marker_after_reuse = std::fs::read(
            Path::new(&created.worktree_path)
                .join(".goodboy")
                .join("session.json"),
        )
        .unwrap();
        let marker_after_reuse =
            serde_json::from_slice::<SessionMarker>(&marker_after_reuse).unwrap();
        assert_eq!(marker_after_reuse.created_at, first_created_at);
        assert_eq!(marker_after_reuse.workspace_id, "workspace-1");
        std::fs::remove_dir_all(root).unwrap();
    }

    #[test]
    fn reuses_a_directory_marked_with_the_legacy_marker_file() {
        let root = test_root("legacy-marker");
        let target = root.join("sessions").join("study-plan");
        std::fs::create_dir_all(&target).unwrap();
        std::fs::write(
            target.join(".goodboy"),
            br#"{"sessionId":"session-1","workspaceId":"workspace-1","createdAt":"2026-01-01T00:00:00Z"}"#,
        )
        .unwrap();
        let created = session_dir_create_blocking(CreateArgs {
            base_path: root.to_string_lossy().into_owned(),
            slug: "Study Plan".to_string(),
            directory_name: None,
            session_id: "session-1".to_string(),
            workspace_id: "workspace-1".to_string(),
        })
        .unwrap();
        assert!(created.reused);
        std::fs::remove_dir_all(root).unwrap();
    }

    const LEGACY_MARKER: &[u8] =
        br#"{"sessionId":"session-1","workspaceId":"workspace-1","createdAt":"2026-01-01T00:00:00Z"}"#;

    #[test]
    fn migrating_the_legacy_marker_leaves_only_the_new_one() {
        let target = test_root("legacy-migrate");
        std::fs::create_dir_all(&target).unwrap();
        std::fs::write(target.join(".goodboy"), LEGACY_MARKER).unwrap();

        super::migrate_legacy_marker(&target).unwrap();

        assert_eq!(
            std::fs::read(target.join(".goodboy").join("session.json")).unwrap(),
            LEGACY_MARKER
        );
        assert!(!target.join(super::STAGED_MARKER).exists());
        assert_eq!(super::marker_read(&target).unwrap().session_id, "session-1");
        std::fs::remove_dir_all(target).unwrap();
    }

    #[test]
    fn a_migration_cut_short_after_the_legacy_file_went_keeps_the_marker() {
        let target = test_root("legacy-migrate-cut");
        std::fs::create_dir_all(&target).unwrap();
        std::fs::write(target.join(super::STAGED_MARKER), LEGACY_MARKER).unwrap();

        assert_eq!(super::marker_read(&target).unwrap().session_id, "session-1");
        super::migrate_legacy_marker(&target).unwrap();
        assert_eq!(
            std::fs::read(target.join(".goodboy").join("session.json")).unwrap(),
            LEGACY_MARKER
        );
        assert!(!target.join(super::STAGED_MARKER).exists());
        std::fs::remove_dir_all(target).unwrap();
    }

    #[test]
    fn removes_a_nested_session_directory_and_refuses_anything_else() {
        let root = test_root("simple-session-remove");
        let created = session_dir_create_blocking(CreateArgs {
            base_path: root.to_string_lossy().into_owned(),
            slug: "Study Plan".to_string(),
            directory_name: None,
            session_id: "session-1".to_string(),
            workspace_id: "workspace-1".to_string(),
        })
        .unwrap();

        removed("session-1", &created.worktree_path).unwrap();
        assert!(!Path::new(&created.worktree_path).exists());

        std::fs::remove_dir_all(root).unwrap();
    }

    fn remove_args(session_id: &str, path: &str) -> super::RemoveArgs {
        super::RemoveArgs {
            session_id: session_id.to_string(),
            path: path.to_string(),
        }
    }

    fn removed(session_id: &str, path: &str) -> Result<(), SessionDirError> {
        super::session_dir_remove_blocking(remove_args(session_id, path), &[])
    }

    fn created_session(root: &Path, session_id: &str) -> super::CreatedSessionDir {
        session_dir_create_blocking(CreateArgs {
            base_path: root.to_string_lossy().into_owned(),
            slug: "Study Plan".to_string(),
            directory_name: None,
            session_id: session_id.to_string(),
            workspace_id: "workspace-1".to_string(),
        })
        .unwrap()
    }

    #[test]
    fn refuses_a_root_a_home_and_a_project_folder() {
        let root = test_root("simple-session-remove-refuse");
        let created = created_session(&root, "session-1");
        let project = root.join("projects").join("harborline");
        std::fs::create_dir_all(&project).unwrap();
        std::fs::write(project.join("keep.txt"), "keep").unwrap();

        for path in [
            "/".to_string(),
            std::env::temp_dir().to_string_lossy().into_owned(),
            root.to_string_lossy().into_owned(),
            root.join("sessions").to_string_lossy().into_owned(),
            project.to_string_lossy().into_owned(),
            dirs::home_dir().unwrap().to_string_lossy().into_owned(),
        ] {
            let result = removed("session-1", &path);
            assert!(
                matches!(result, Err(SessionDirError::OutsideWorkspace)),
                "{path} must be refused"
            );
        }
        assert!(project.join("keep.txt").exists());
        assert!(Path::new(&created.worktree_path).exists());
        std::fs::remove_dir_all(root).unwrap();
    }

    #[test]
    fn refuses_a_session_directory_owned_by_another_session() {
        let root = test_root("simple-session-remove-other");
        let created = created_session(&root, "session-1");

        let result = removed("session-2", &created.worktree_path);

        assert!(matches!(result, Err(SessionDirError::OutsideWorkspace)));
        assert!(Path::new(&created.worktree_path).exists());
        std::fs::remove_dir_all(root).unwrap();
    }

    #[test]
    fn refuses_a_sessions_child_without_a_marker() {
        let root = test_root("simple-session-remove-unmarked");
        let unmarked = root.join("sessions").join("notes");
        std::fs::create_dir_all(&unmarked).unwrap();

        let result = removed("session-1", &unmarked.to_string_lossy());

        assert!(matches!(result, Err(SessionDirError::OutsideWorkspace)));
        assert!(unmarked.exists());
        std::fs::remove_dir_all(root).unwrap();
    }

    #[test]
    fn removes_a_mount_directory_inside_an_owned_session_directory() {
        let root = test_root("simple-session-remove-mount");
        let created = created_session(&root, "session-1");
        let mount = Path::new(&created.worktree_path).join("northwind");
        std::fs::create_dir_all(&mount).unwrap();

        removed("session-1", &mount.to_string_lossy()).unwrap();

        assert!(!mount.exists());
        assert!(Path::new(&created.worktree_path).exists());
        std::fs::remove_dir_all(root).unwrap();
    }

    #[test]
    fn removing_a_missing_session_directory_succeeds() {
        let root = test_root("simple-session-remove-missing");
        let missing = root.join("sessions").join("gone");

        let result = removed("session-1", &missing.to_string_lossy());

        assert!(result.is_ok());
    }

    fn notes_with_an_old_session(name: &str) -> (std::path::PathBuf, std::path::PathBuf) {
        let notes = test_root(name);
        let created = created_session(&notes, "session-1");
        let session = Path::new(&created.worktree_path).to_path_buf();
        std::fs::create_dir_all(session.join("ledger-core")).unwrap();
        std::fs::write(session.join("ledger-core").join("plan.md"), "plan").unwrap();
        (notes, session)
    }

    fn projects_at(roots: &[(&Path, Option<i64>)]) -> rusqlite::Connection {
        let conn = rusqlite::Connection::open_in_memory().unwrap();
        conn.execute_batch("CREATE TABLE projects (root_path TEXT, disconnected_at INTEGER)")
            .unwrap();
        for (root, disconnected_at) in roots {
            conn.execute(
                "INSERT INTO projects VALUES (?1, ?2)",
                rusqlite::params![root.to_string_lossy(), disconnected_at],
            )
            .unwrap();
        }
        conn
    }

    fn remove_beside(
        projects: &[(&Path, Option<i64>)],
        path: &Path,
    ) -> Result<(), SessionDirError> {
        super::session_dir_remove_blocking(
            remove_args("session-1", &path.to_string_lossy()),
            &super::project_roots(&projects_at(projects)).unwrap(),
        )
    }

    #[test]
    fn keeps_an_old_session_folder_that_is_a_project_now() {
        let (notes, session) = notes_with_an_old_session("session-is-project");
        let shouted = notes.join("SESSIONS").join("Study-Plan");
        let inside = session.join("ledger-core");
        let mut kept: Vec<(&Path, Option<i64>)> = vec![
            (&session, None),
            (&session, Some(1)),
            (&inside, None),
            (&inside, Some(1)),
        ];
        if crate::util::path_spelling::does_the_disk_ignore_case(&notes) {
            kept.push((&shouted, None));
        }

        for project in kept {
            let result = remove_beside(&[(&notes, None), project], &session);

            assert!(
                matches!(result, Err(SessionDirError::ProjectFolder)),
                "{project:?}"
            );
            assert!(inside.join("plan.md").exists());
        }
        std::fs::remove_dir_all(notes).unwrap();
    }

    #[test]
    fn keeps_a_folder_inside_a_project_that_is_not_its_old_parent() {
        let (notes, session) = notes_with_an_old_session("session-in-project");
        let sessions = notes.join("sessions");

        for (project, path) in [
            (sessions.as_path(), session.clone()),
            (session.as_path(), session.join("ledger-core")),
        ] {
            let result = remove_beside(&[(&notes, None), (project, None)], &path);

            assert!(matches!(result, Err(SessionDirError::ProjectFolder)));
            assert!(session.join("ledger-core").join("plan.md").exists());
        }
        std::fs::remove_dir_all(notes).unwrap();
    }

    #[test]
    fn keeps_an_old_session_folder_a_project_reaches_through_a_link() {
        let (notes, session) = notes_with_an_old_session("session-linked-project");
        let link = notes.join("study");
        #[cfg(unix)]
        std::os::unix::fs::symlink(&session, &link).unwrap();
        #[cfg(windows)]
        crate::util::dir_link::junction(&session, &link).unwrap();

        let result = remove_beside(&[(&notes, None), (&link, None)], &session);

        assert!(matches!(result, Err(SessionDirError::ProjectFolder)));
        assert!(session.join("ledger-core").join("plan.md").exists());
        std::fs::remove_dir_all(notes).unwrap();
    }

    #[test]
    fn keeps_a_session_folder_that_still_holds_a_worktree() {
        let (notes, session) = notes_with_an_old_session("session-holds-worktree");
        let worktree = session.join("ledger-core");
        std::fs::write(worktree.join(".git"), "gitdir: /repos/ledger-core").unwrap();

        for path in [&session, &worktree] {
            let result = remove_beside(&[(&notes, None)], path);

            assert!(matches!(result, Err(SessionDirError::HoldsWorktree)));
            assert!(worktree.join("plan.md").exists());
        }
        std::fs::remove_dir_all(notes).unwrap();
    }

    #[test]
    fn removes_an_old_session_folder_of_its_own_project() {
        let (notes, session) = notes_with_an_old_session("session-of-project");
        let beside = notes.join("sessions").join("study-plan-2");
        std::fs::create_dir_all(&beside).unwrap();

        remove_beside(&[(&notes, None), (&beside, None)], &session).unwrap();

        assert!(!session.exists());
        assert!(beside.exists());
        std::fs::remove_dir_all(notes).unwrap();
    }

    #[cfg(unix)]
    #[test]
    fn refuses_a_session_directory_replaced_by_a_symlink() {
        let root = test_root("simple-session-remove-link");
        let created = created_session(&root, "session-1");
        let victim = root.join("projects").join("harborline");
        std::fs::create_dir_all(&victim).unwrap();
        std::fs::remove_dir_all(&created.worktree_path).unwrap();
        std::os::unix::fs::symlink(&victim, &created.worktree_path).unwrap();

        let result = removed("session-1", &created.worktree_path);

        assert!(matches!(result, Err(SessionDirError::OutsideWorkspace)));
        assert!(victim.exists());
        std::fs::remove_dir_all(root).unwrap();
    }

    #[test]
    fn rejects_reusing_a_directory_without_marker() {
        let root = test_root("simple-session-missing-marker");
        let sessions = root.join("sessions");
        std::fs::create_dir_all(sessions.join("study-plan")).unwrap();

        let result = session_dir_create_blocking(CreateArgs {
            base_path: root.to_string_lossy().into_owned(),
            slug: "Study Plan".to_string(),
            directory_name: None,
            session_id: "session-1".to_string(),
            workspace_id: "workspace-1".to_string(),
        });

        assert!(matches!(
            result,
            Err(SessionDirError::SessionDirectoryConflict)
        ));
        std::fs::remove_dir_all(root).unwrap();
    }

    #[test]
    fn rejects_reusing_a_directory_owned_by_another_session() {
        let root = test_root("simple-session-session-conflict");
        let created = session_dir_create_blocking(CreateArgs {
            base_path: root.to_string_lossy().into_owned(),
            slug: "Study Plan".to_string(),
            directory_name: None,
            session_id: "session-1".to_string(),
            workspace_id: "workspace-1".to_string(),
        })
        .unwrap();

        let result = session_dir_create_blocking(CreateArgs {
            base_path: root.to_string_lossy().into_owned(),
            slug: "Study Plan".to_string(),
            directory_name: None,
            session_id: "session-2".to_string(),
            workspace_id: "workspace-1".to_string(),
        });

        assert!(matches!(
            result,
            Err(SessionDirError::SessionDirectoryConflict)
        ));
        assert!(Path::new(&created.worktree_path).is_dir());
        std::fs::remove_dir_all(root).unwrap();
    }

    #[test]
    fn creates_a_directory_from_an_explicit_name() {
        let root = test_root("simple-session-explicit-name");
        let created = session_dir_create_blocking(CreateArgs {
            base_path: root.to_string_lossy().into_owned(),
            slug: "ignored".to_string(),
            directory_name: Some("MatchAnalysis_20260514".to_string()),
            session_id: "session-1".to_string(),
            workspace_id: "workspace-1".to_string(),
        })
        .unwrap();

        assert_eq!(created.slug, "MatchAnalysis_20260514");
        assert!(Path::new(&created.worktree_path).ends_with("sessions/MatchAnalysis_20260514"));
        std::fs::remove_dir_all(root).unwrap();
    }

    #[test]
    fn rejects_invalid_explicit_directory_names() {
        let root = test_root("simple-session-invalid-explicit-name");
        let too_long = "a".repeat(61);
        let invalid_names = [
            ".hidden",
            "name/part",
            "name\\part",
            "name..part",
            "name.",
            "name ",
            "name|part",
            &too_long,
        ];

        for name in invalid_names {
            let result = session_dir_create_blocking(CreateArgs {
                base_path: root.to_string_lossy().into_owned(),
                slug: "ignored".to_string(),
                directory_name: Some(name.to_string()),
                session_id: "session-1".to_string(),
                workspace_id: "workspace-1".to_string(),
            });
            assert!(matches!(result, Err(SessionDirError::InvalidDirectoryName)));
        }

        let control_result = session_dir_create_blocking(CreateArgs {
            base_path: root.to_string_lossy().into_owned(),
            slug: "ignored".to_string(),
            directory_name: Some("name\u{0007}part".to_string()),
            session_id: "session-1".to_string(),
            workspace_id: "workspace-1".to_string(),
        });
        assert!(matches!(
            control_result,
            Err(SessionDirError::InvalidDirectoryName)
        ));
    }
}
