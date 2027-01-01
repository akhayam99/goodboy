use std::collections::HashSet;
use std::path::{Path, PathBuf};

use rusqlite::{Connection, OptionalExtension};
use tauri::{AppHandle, Manager};

use super::auto_child::Peer;
use super::browser::session_of;
use super::mount::{session_mounts, MountRow};
use super::own_folder::{own_folder_of, OwnFolderParams};
use super::protocol::BridgeError;
use crate::artifact_mirror::{folders_of, mirror_root};
use crate::attachment::session_attachments;
use crate::browser::act::files::Roots;
use crate::browser::act::folder::Folder;
use crate::db::Db;
use crate::scratch_dir::scratch_dir_of;
use crate::util::native_path::canonicalize;

struct Stored {
    slug: Option<String>,
    artifact_ids: HashSet<String>,
    attached: HashSet<String>,
}

fn stored_of(conn: &Connection, session_id: &str) -> Result<Stored, rusqlite::Error> {
    let slug = conn
        .query_row(
            "SELECT w.slug FROM sessions s JOIN workspaces w ON w.id = s.workspace_id
             WHERE s.id = ?1",
            [session_id],
            |row| row.get(0),
        )
        .optional()?;
    let artifact_ids = conn
        .prepare("SELECT id FROM session_artifacts WHERE session_id = ?1")?
        .query_map([session_id], |row| row.get(0))?
        .collect::<Result<_, _>>()?;
    Ok(Stored {
        slug,
        artifact_ids,
        attached: session_attachments(conn, session_id)?,
    })
}

fn mount_folders(mounts: &[MountRow]) -> Vec<PathBuf> {
    mounts
        .iter()
        .filter(|mount| mount.is_physical())
        .filter_map(|mount| mount.worktree_path.as_ref())
        .map(PathBuf::from)
        .collect()
}

fn artifact_folders(stored: &Stored) -> Vec<PathBuf> {
    let root = dirs::home_dir()
        .zip(stored.slug.as_deref())
        .and_then(|(home, slug)| mirror_root(&home, slug).ok());
    match root {
        Some(root) if !stored.artifact_ids.is_empty() => folders_of(&root, &stored.artifact_ids),
        _ => Vec::new(),
    }
}

fn is_scratch_turn(working_dir: Option<&Path>, scratch: Option<&Path>) -> bool {
    let scratch = scratch.and_then(|scratch| canonicalize(scratch).ok());
    working_dir.is_some() && working_dir == scratch.as_deref()
}

pub(super) fn roots_of(app: &AppHandle, peer: &Peer) -> Result<Roots, BridgeError> {
    let session_id = session_of(peer)?;
    let workspace_id = peer
        .scope
        .as_ref()
        .and_then(|scope| scope.workspace_id.clone())
        .unwrap_or_default();
    let mounts = session_mounts(app, &workspace_id, &session_id)?;
    let working_dir = peer
        .scope
        .as_ref()
        .and_then(|scope| scope.working_dir.as_deref());
    let scratch = scratch_dir_of(&session_id).ok();
    let (stored, own) = {
        let state = app.state::<Db>();
        let conn = state
            .0
            .lock()
            .map_err(|_| BridgeError::from("db mutex poisoned"))?;
        let stored =
            stored_of(&conn, &session_id).map_err(|error| BridgeError::from(error.to_string()))?;
        let own = match working_dir {
            Some(working_dir) => own_folder_of(OwnFolderParams {
                conn: &conn,
                session_id: &session_id,
                working_dir,
                data_root: scratch
                    .as_deref()
                    .and_then(Path::parent)
                    .and_then(Path::parent),
                home: dirs::home_dir().as_deref(),
            })
            .map_err(|error| BridgeError::from(error.to_string()))?,
            None => None,
        };
        (stored, own)
    };
    let mut folders = mount_folders(&mounts);
    let is_scratch_open = folders.is_empty() && is_scratch_turn(working_dir, scratch.as_deref());
    folders.extend(artifact_folders(&stored));
    let mut folders: Vec<Folder> = folders
        .iter()
        .filter_map(|path| Folder::held(path))
        .collect();
    let others = match own {
        Some(own) => {
            folders.push(own.root);
            own.others
        }
        None => Vec::new(),
    };
    Ok(Roots {
        folders,
        others,
        scratch: scratch.as_deref().and_then(Folder::held),
        is_scratch_open,
        attached: stored.attached.into_iter().collect(),
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::test_support::migrated_connection;

    fn mount(path: Option<&str>, is_attached: bool) -> MountRow {
        MountRow {
            id: "m1".into(),
            session_id: "s1".into(),
            project_id: None,
            mount_name: None,
            branch: "main".into(),
            base_branch: None,
            worktree_path: path.map(str::to_string),
            last_worktree_path: Some("/old/ledger-core".into()),
            repo_slug: None,
            repo_root: Some("/repos/ledger-core".into()),
            is_attached,
            disk_state: "present".into(),
            revision: 1,
        }
    }

    #[test]
    fn opens_only_the_folders_that_are_mounted_now() {
        let rows = [
            mount(Some("/work/ledger-core"), true),
            mount(Some("/work/notify-relay"), false),
            mount(None, true),
        ];

        assert_eq!(
            mount_folders(&rows),
            vec![PathBuf::from("/work/ledger-core")]
        );
    }

    fn seeded() -> Connection {
        let conn = migrated_connection();
        conn.execute_batch(
            r#"PRAGMA foreign_keys = OFF;
            INSERT INTO turn_events (id, session_id, agent_id, payload, created_at) VALUES
              ('e1', 's1', 'a1', '{"attachments":[{"relPath":".goodboy/attachments/i1-report.pdf"}]}', 1),
              ('e2', 's2', 'a2', '{"attachments":[{"relPath":".goodboy/attachments/i2-other.pdf"}]}', 1),
              ('e3', 's1', 'a1', '{"text":"\"attachments\" .goodboy/attachments/i3-forged.pdf"}', 1);
            "#,
        )
        .expect("events");
        conn
    }

    #[test]
    fn knows_the_attachments_of_this_session_and_of_no_other() {
        let stored = stored_of(&seeded(), "s1").expect("reads");

        assert_eq!(
            stored.attached,
            HashSet::from([".goodboy/attachments/i1-report.pdf".to_string()])
        );
    }

    #[test]
    fn the_own_folder_of_a_session_opens_only_for_a_turn_that_works_in_it() {
        let base = std::env::temp_dir().join(format!("goodboy-own-{}", rand::random::<u64>()));
        let (mine, other) = (base.join("mine"), base.join("other"));
        std::fs::create_dir_all(&mine).expect("folder");
        std::fs::create_dir_all(&other).expect("folder");
        let real = canonicalize(&mine).expect("real");

        assert!(is_scratch_turn(Some(&real), Some(&mine)));
        assert!(!is_scratch_turn(Some(&real), Some(&other)));
        assert!(!is_scratch_turn(Some(&real), Some(&base.join("gone"))));
        assert!(!is_scratch_turn(None, None));
        std::fs::remove_dir_all(&base).expect("removed");
    }
}
