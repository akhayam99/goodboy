use std::collections::HashSet;
use std::fs::{self, File};
use std::io::{self, Read};
use std::path::{Path, PathBuf};
use std::sync::Mutex;
use std::time::{Duration, SystemTime};

use base64::engine::general_purpose::STANDARD;
use base64::Engine as _;
use rusqlite::Connection;
use tauri::State;
use thiserror::Error;

use crate::db::Db;
use crate::dropped_paths::DroppedPaths;
use crate::util::native_path::same as same_place;
use crate::util::scoped_path::{open_file_within, resolve_within, ScopedPathError};

pub(crate) const ATTACH_SUBDIR: &str = ".goodboy/attachments";
const SETTLED_AFTER: Duration = Duration::from_secs(24 * 60 * 60);

pub(crate) const MAX_BYTES: usize = 15 * 1024 * 1024;

#[derive(Debug, Error)]
pub enum AttachmentError {
    #[error("io error: {0}")]
    Io(#[from] std::io::Error),
    #[error("invalid base64 payload: {0}")]
    Decode(#[from] base64::DecodeError),
    #[error("attachment exceeds {0} byte limit")]
    TooLarge(usize),
    #[error("attachment path escapes the worktree attachment directory")]
    InvalidPath,
    #[error("path was not dropped onto the window")]
    NotDropped,
    #[error("the dropped file was moved or deleted before it was read")]
    Gone,
    #[error("no permission to read the dropped file")]
    Denied,
    #[error("unsupported attachment type: {0}")]
    UnsupportedMime(String),
    #[error("sqlite error: {0}")]
    Sqlite(#[from] rusqlite::Error),
    #[error("connection mutex poisoned")]
    Poisoned,
}

impl AttachmentError {
    fn kind(&self) -> &'static str {
        match self {
            AttachmentError::Io(_) => "io",
            AttachmentError::Decode(_) => "decode",
            AttachmentError::TooLarge(_) => "too_large",
            AttachmentError::InvalidPath => "invalid_path",
            AttachmentError::NotDropped => "not_dropped",
            AttachmentError::Gone => "gone",
            AttachmentError::Denied => "denied",
            AttachmentError::UnsupportedMime(_) => "unsupported_mime",
            AttachmentError::Sqlite(_) => "sqlite",
            AttachmentError::Poisoned => "poisoned",
        }
    }
}

crate::util::impl_error_serialize!(AttachmentError);

impl From<ScopedPathError> for AttachmentError {
    fn from(error: ScopedPathError) -> Self {
        match error {
            ScopedPathError::Escapes => AttachmentError::InvalidPath,
            ScopedPathError::Unavailable => {
                AttachmentError::Io(std::io::Error::from(std::io::ErrorKind::NotFound))
            }
            ScopedPathError::Unsupported => {
                AttachmentError::Io(std::io::Error::from(std::io::ErrorKind::Unsupported))
            }
        }
    }
}

fn attachment_relative(rel_path: &str) -> Result<&Path, AttachmentError> {
    let relative = Path::new(rel_path);
    if !relative.starts_with(ATTACH_SUBDIR) {
        return Err(AttachmentError::InvalidPath);
    }
    Ok(relative)
}

pub(crate) fn sanitize_segment(name: &str) -> String {
    let base = Path::new(name)
        .file_name()
        .and_then(|s| s.to_str())
        .unwrap_or("image");
    let cleaned: String = base
        .chars()
        .map(|c| match c {
            'a'..='z' | 'A'..='Z' | '0'..='9' | '.' | '-' | '_' => c,
            _ => '_',
        })
        .collect();
    match cleaned.as_str() {
        "" | "." | ".." => "image".to_string(),
        _ => cleaned,
    }
}

pub(crate) fn mime_for(path: &Path) -> &'static str {
    match path
        .extension()
        .and_then(|e| e.to_str())
        .map(|e| e.to_ascii_lowercase())
        .as_deref()
    {
        Some("png") => "image/png",
        Some("jpg") | Some("jpeg") => "image/jpeg",
        Some("gif") => "image/gif",
        Some("webp") => "image/webp",
        Some("svg") => "image/svg+xml",
        Some("bmp") => "image/bmp",
        Some("pdf") => "application/pdf",
        Some("csv") => "text/csv",
        Some("tsv") => "text/tab-separated-values",
        Some("txt") | Some("log") => "text/plain",
        Some("md") | Some("markdown") => "text/markdown",
        Some("json") => "application/json",
        Some("xml") => "application/xml",
        Some("yaml") | Some("yml") => "application/yaml",
        Some("docx") => "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        Some("xlsx") => "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        _ => "application/octet-stream",
    }
}

fn is_allowed_mime(mime: &str) -> bool {
    mime.starts_with("image/")
        || matches!(
            mime,
            "application/pdf"
                | "text/csv"
                | "text/tab-separated-values"
                | "text/plain"
                | "text/markdown"
                | "application/json"
                | "application/xml"
                | "application/yaml"
                | "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                | "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        )
}

#[tauri::command]
pub async fn attachment_write(
    worktree_dir: String,
    attachment_id: String,
    file_name: String,
    data_base64: String,
) -> Result<String, AttachmentError> {
    tauri::async_runtime::spawn_blocking(move || {
        attachment_write_blocking(worktree_dir, attachment_id, file_name, data_base64)
    })
    .await
    .map_err(|e| AttachmentError::Io(std::io::Error::other(e.to_string())))?
}

fn attachment_write_blocking(
    worktree_dir: String,
    attachment_id: String,
    file_name: String,
    data_base64: String,
) -> Result<String, AttachmentError> {
    let bytes = STANDARD.decode(data_base64.as_bytes())?;
    if bytes.len() > MAX_BYTES {
        return Err(AttachmentError::TooLarge(MAX_BYTES));
    }

    crate::session_dir::migrate_legacy_marker(Path::new(&worktree_dir))?;
    fs::create_dir_all(Path::new(&worktree_dir).join(ATTACH_SUBDIR))?;
    let dir = resolve_within(Path::new(&worktree_dir), Path::new(ATTACH_SUBDIR))?;

    let stored = format!(
        "{}-{}",
        sanitize_segment(&attachment_id),
        sanitize_segment(&file_name)
    );
    fs::write(dir.join(&stored), &bytes)?;

    Ok(format!("{ATTACH_SUBDIR}/{stored}"))
}

#[derive(serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DroppedAttachment {
    file_name: String,
    mime_type: String,
    data_base64: String,
}

#[tauri::command]
pub async fn attachment_read_dropped(
    drops: State<'_, DroppedPaths>,
    abs_path: String,
) -> Result<DroppedAttachment, AttachmentError> {
    let file = claim_dropped(&drops, &abs_path)?;
    tauri::async_runtime::spawn_blocking(move || attachment_read_dropped_blocking(abs_path, file))
        .await
        .map_err(|e| AttachmentError::Io(std::io::Error::other(e.to_string())))?
}

fn dropped_read_error(error: io::Error) -> AttachmentError {
    match error.kind() {
        io::ErrorKind::NotFound => AttachmentError::Gone,
        io::ErrorKind::PermissionDenied => AttachmentError::Denied,
        io::ErrorKind::InvalidInput => AttachmentError::InvalidPath,
        _ => AttachmentError::Io(error),
    }
}

fn claim_dropped(drops: &DroppedPaths, abs_path: &str) -> Result<File, AttachmentError> {
    let Some(held) = drops.take(Path::new(abs_path)) else {
        return Err(AttachmentError::NotDropped);
    };
    held.map_err(dropped_read_error)
}

fn attachment_read_dropped_blocking(
    abs_path: String,
    file: File,
) -> Result<DroppedAttachment, AttachmentError> {
    let path = Path::new(&abs_path);
    let mime = mime_for(path);
    if !is_allowed_mime(mime) {
        return Err(AttachmentError::UnsupportedMime(mime.to_string()));
    }

    let meta = file.metadata().map_err(dropped_read_error)?;
    if !meta.is_file() {
        return Err(AttachmentError::InvalidPath);
    }
    if (meta.len() as usize) > MAX_BYTES {
        return Err(AttachmentError::TooLarge(MAX_BYTES));
    }

    let mut bytes = Vec::new();
    file.take(MAX_BYTES as u64 + 1)
        .read_to_end(&mut bytes)
        .map_err(dropped_read_error)?;
    if bytes.len() > MAX_BYTES {
        return Err(AttachmentError::TooLarge(MAX_BYTES));
    }

    let file_name = path
        .file_name()
        .and_then(|s| s.to_str())
        .unwrap_or("file")
        .to_string();

    Ok(DroppedAttachment {
        file_name,
        mime_type: mime.to_string(),
        data_base64: STANDARD.encode(&bytes),
    })
}

#[tauri::command]
pub async fn attachment_read(
    worktree_dir: String,
    rel_path: String,
) -> Result<String, AttachmentError> {
    tauri::async_runtime::spawn_blocking(move || attachment_read_blocking(worktree_dir, rel_path))
        .await
        .map_err(|e| AttachmentError::Io(std::io::Error::other(e.to_string())))?
}

fn attachment_read_blocking(
    worktree_dir: String,
    rel_path: String,
) -> Result<String, AttachmentError> {
    let relative = attachment_relative(&rel_path)?;
    let file = open_file_within(Path::new(&worktree_dir), relative)?;
    let mut bytes = Vec::new();
    file.take(MAX_BYTES as u64 + 1).read_to_end(&mut bytes)?;
    if bytes.len() > MAX_BYTES {
        return Err(AttachmentError::TooLarge(MAX_BYTES));
    }

    Ok(format!(
        "data:{};base64,{}",
        mime_for(relative),
        STANDARD.encode(&bytes)
    ))
}

#[tauri::command]
pub async fn attachment_delete(
    worktree_dir: String,
    rel_path: String,
) -> Result<(), AttachmentError> {
    tauri::async_runtime::spawn_blocking(move || attachment_delete_blocking(worktree_dir, rel_path))
        .await
        .map_err(|e| AttachmentError::Io(std::io::Error::other(e.to_string())))?
}

fn attachment_delete_blocking(
    worktree_dir: String,
    rel_path: String,
) -> Result<(), AttachmentError> {
    let relative = attachment_relative(&rel_path)?;
    let Some(file_name) = relative.file_name() else {
        return Err(AttachmentError::InvalidPath);
    };
    let directory = match resolve_within(
        Path::new(&worktree_dir),
        relative.parent().unwrap_or(Path::new(ATTACH_SUBDIR)),
    ) {
        Ok(directory) => directory,
        Err(ScopedPathError::Unavailable) => return Ok(()),
        Err(error) => return Err(error.into()),
    };
    match fs::remove_file(directory.join(file_name)) {
        Ok(()) => Ok(()),
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => Ok(()),
        Err(e) => Err(AttachmentError::Io(e)),
    }
}

#[tauri::command(async)]
pub fn attachment_cleanup_orphans(state: State<'_, Db>) -> Result<u64, AttachmentError> {
    cleanup_orphans(&state.0, crate::util::system_now())
}

fn cleanup_orphans(db: &Mutex<Connection>, now: SystemTime) -> Result<u64, AttachmentError> {
    let worktrees = {
        let conn = db.lock().map_err(|_| AttachmentError::Poisoned)?;
        attached_worktrees(&conn)?
    };
    let mut removed = 0;
    for worktree_path in worktrees {
        let stored = settled_files(Path::new(&worktree_path), now)?;
        if stored.is_empty() {
            continue;
        }
        let referenced = {
            let conn = db.lock().map_err(|_| AttachmentError::Poisoned)?;
            let mut referenced = HashSet::new();
            for spelling in spellings_of(&conn, &worktree_path)? {
                referenced.extend(referenced_paths(&conn, &spelling)?);
            }
            referenced
        };
        removed += remove_unreferenced(stored, &referenced)?;
    }
    Ok(removed)
}

fn attached_worktrees(conn: &Connection) -> Result<Vec<String>, rusqlite::Error> {
    conn.prepare(
        "SELECT DISTINCT sw.worktree_path
         FROM session_worktrees sw
         JOIN sessions s ON s.id = sw.session_id
         WHERE s.deleted_at IS NULL AND sw.worktree_path IS NOT NULL AND sw.is_attached = 1",
    )?
    .query_map([], |row| row.get(0))?
    .collect()
}

fn spellings_of(conn: &Connection, worktree_path: &str) -> Result<Vec<String>, rusqlite::Error> {
    let known = conn
        .prepare(
            "SELECT worktree_path FROM session_worktrees WHERE worktree_path IS NOT NULL
             UNION
             SELECT last_worktree_path FROM session_worktrees WHERE last_worktree_path IS NOT NULL",
        )?
        .query_map([], |row| row.get::<_, String>(0))?
        .collect::<Result<Vec<_>, _>>()?;
    Ok(known
        .into_iter()
        .filter(|path| {
            path == worktree_path || same_place(Path::new(path), Path::new(worktree_path))
        })
        .collect())
}

fn referenced_paths(
    conn: &Connection,
    worktree_path: &str,
) -> Result<HashSet<String>, rusqlite::Error> {
    let mut paths: HashSet<String> = conn
        .prepare(
            "SELECT ga.rel_path
             FROM session_worktrees sw
             JOIN goal_attachments ga
               ON ga.session_id = sw.session_id
               OR ga.workflow_run_id IN (
                 SELECT workflow_run_id
                 FROM session_workflows
                 WHERE session_id = sw.session_id
               )
             WHERE sw.worktree_path = ?1 OR sw.last_worktree_path = ?1",
        )?
        .query_map([worktree_path], |row| row.get(0))?
        .collect::<Result<_, _>>()?;
    let mut messages = conn.prepare(
        "SELECT payload FROM turn_events
         WHERE session_id IN (
             SELECT session_id FROM session_worktrees
             WHERE worktree_path = ?1 OR last_worktree_path = ?1
           )
           AND payload LIKE '%\"attachments\"%.goodboy/attachments/%'",
    )?;
    let mut rows = messages.query([worktree_path])?;
    while let Some(row) = rows.next()? {
        paths.extend(message_attachment_paths(&row.get::<_, String>(0)?));
    }
    Ok(paths)
}

pub(crate) fn session_attachments(
    conn: &Connection,
    session_id: &str,
) -> Result<HashSet<String>, rusqlite::Error> {
    let mut paths: HashSet<String> = conn
        .prepare(
            "SELECT rel_path FROM goal_attachments
             WHERE session_id = ?1
                OR workflow_run_id IN (
                  SELECT workflow_run_id FROM session_workflows WHERE session_id = ?1
                )",
        )?
        .query_map([session_id], |row| row.get(0))?
        .collect::<Result<_, _>>()?;
    let payloads = conn
        .prepare(
            "SELECT payload FROM turn_events
             WHERE session_id = ?1
               AND payload LIKE '%\"attachments\"%.goodboy/attachments/%'
             UNION ALL
             SELECT o.payload_json FROM auto_outbox o
             JOIN auto_trees t ON t.id = o.tree_id
             WHERE t.session_id = ?1 AND o.kind = 'user'
               AND o.payload_json LIKE '%\"images\"%.goodboy/attachments/%'",
        )?
        .query_map([session_id], |row| row.get::<_, String>(0))?
        .collect::<Result<Vec<_>, _>>()?;
    paths.extend(
        payloads
            .iter()
            .flat_map(|payload| message_attachment_paths(payload)),
    );
    Ok(paths)
}

fn message_attachment_paths(payload: &str) -> Vec<String> {
    #[derive(serde::Deserialize)]
    #[serde(rename_all = "camelCase")]
    struct Stored {
        rel_path: String,
    }
    #[derive(serde::Deserialize)]
    struct Message {
        #[serde(alias = "images")]
        attachments: Vec<Stored>,
    }
    serde_json::from_str::<Message>(payload)
        .map(|message| {
            message
                .attachments
                .into_iter()
                .map(|stored| stored.rel_path)
                .collect()
        })
        .unwrap_or_default()
}

struct StoredFile {
    path: PathBuf,
    rel_path: String,
}

fn settled_files(
    worktree_path: &Path,
    now: SystemTime,
) -> Result<Vec<StoredFile>, AttachmentError> {
    let attachment_dir = worktree_path.join(ATTACH_SUBDIR);
    if !attachment_dir.is_dir() {
        return Ok(Vec::new());
    }
    let entries = match fs::read_dir(&attachment_dir) {
        Ok(entries) => entries,
        Err(error) if error.kind() == std::io::ErrorKind::NotFound => return Ok(Vec::new()),
        Err(error) => return Err(AttachmentError::Io(error)),
    };
    let mut files = Vec::new();
    for entry in entries {
        let entry = entry?;
        let metadata = entry.metadata()?;
        let is_settled = metadata
            .modified()
            .ok()
            .and_then(|written| now.duration_since(written).ok())
            .is_some_and(|age| age >= SETTLED_AFTER);
        if !metadata.is_file() || !is_settled {
            continue;
        }
        files.push(StoredFile {
            path: entry.path(),
            rel_path: format!("{ATTACH_SUBDIR}/{}", entry.file_name().to_string_lossy()),
        });
    }
    Ok(files)
}

fn remove_unreferenced(
    stored: Vec<StoredFile>,
    referenced: &HashSet<String>,
) -> Result<u64, AttachmentError> {
    let mut removed = 0;
    for file in stored {
        if referenced.contains(&file.rel_path) {
            continue;
        }
        fs::remove_file(file.path)?;
        removed += 1;
    }
    Ok(removed)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn sanitize_strips_path_separators() {
        assert_eq!(sanitize_segment("../../etc/passwd"), "passwd");
        assert_eq!(sanitize_segment("a/b/c.png"), "c.png");
        assert_eq!(sanitize_segment(".."), "image");
        assert_eq!(sanitize_segment(""), "image");
        assert_eq!(sanitize_segment("my shot!.PNG"), "my_shot_.PNG");
    }

    #[test]
    fn cleanup_tolerates_a_legacy_marker_file_at_the_goodboy_path() {
        let dir = std::env::temp_dir().join(format!(
            "goodboy-attach-marker-{}-{}",
            std::process::id(),
            std::time::SystemTime::now()
                .duration_since(std::time::UNIX_EPOCH)
                .unwrap()
                .as_nanos()
        ));
        fs::create_dir_all(&dir).unwrap();
        fs::write(dir.join(".goodboy"), b"{}").unwrap();
        let files = settled_files(&dir, a_week_from_now()).unwrap();
        assert!(files.is_empty());
        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn write_migrates_a_legacy_marker_file_before_storing() {
        let dir = std::env::temp_dir().join(format!(
            "goodboy-attach-migrate-{}-{}",
            std::process::id(),
            std::time::SystemTime::now()
                .duration_since(std::time::UNIX_EPOCH)
                .unwrap()
                .as_nanos()
        ));
        fs::create_dir_all(&dir).unwrap();
        fs::write(dir.join(".goodboy"), b"{\"sessionId\":\"s\"}").unwrap();
        let png_b64 = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=";
        let rel = attachment_write_blocking(
            dir.to_string_lossy().to_string(),
            "att-1".to_string(),
            "shot.png".to_string(),
            png_b64.to_string(),
        )
        .unwrap();
        assert_eq!(rel, ".goodboy/attachments/att-1-shot.png");
        assert!(dir.join(".goodboy").is_dir());
        assert_eq!(
            fs::read(dir.join(".goodboy").join("session.json")).unwrap(),
            b"{\"sessionId\":\"s\"}"
        );
        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn write_then_read_roundtrips() {
        let dir = std::env::temp_dir().join(format!("goodboy-attach-{}", std::process::id()));
        let _ = fs::remove_dir_all(&dir);
        fs::create_dir_all(&dir).unwrap();

        let png_b64 = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=";
        let rel = attachment_write_blocking(
            dir.to_string_lossy().to_string(),
            "att-1".to_string(),
            "shot.png".to_string(),
            png_b64.to_string(),
        )
        .unwrap();
        assert_eq!(rel, ".goodboy/attachments/att-1-shot.png");

        let data_url = attachment_read_blocking(dir.to_string_lossy().to_string(), rel).unwrap();
        assert!(data_url.starts_with("data:image/png;base64,"));

        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn delete_removes_file_and_rejects_traversal() {
        let dir = std::env::temp_dir().join(format!("goodboy-attach-del-{}", std::process::id()));
        let _ = fs::remove_dir_all(&dir);
        fs::create_dir_all(&dir).unwrap();

        let png_b64 = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=";
        let rel = attachment_write_blocking(
            dir.to_string_lossy().to_string(),
            "att-del".to_string(),
            "shot.png".to_string(),
            png_b64.to_string(),
        )
        .unwrap();
        let full = Path::new(&dir).join(&rel);
        assert!(full.exists());

        attachment_delete_blocking(dir.to_string_lossy().to_string(), rel.clone()).unwrap();
        assert!(!full.exists());

        attachment_delete_blocking(dir.to_string_lossy().to_string(), rel).unwrap();

        let err = attachment_delete_blocking("/tmp".to_string(), "../../etc/passwd".to_string());
        assert!(matches!(err, Err(AttachmentError::InvalidPath)));
        let err = attachment_delete_blocking("/tmp".to_string(), "etc/passwd".to_string());
        assert!(matches!(err, Err(AttachmentError::InvalidPath)));

        let _ = fs::remove_dir_all(&dir);
    }

    fn a_week_from_now() -> SystemTime {
        crate::util::system_now() + Duration::from_secs(7 * 24 * 60 * 60)
    }

    fn session_in(worktree: &Path) -> Mutex<Connection> {
        let conn = crate::test_support::migrated_connection();
        conn.execute_batch("PRAGMA foreign_keys = OFF").unwrap();
        conn.execute_batch(
            "INSERT INTO workspaces (id, name, slug, created_at, updated_at)
             VALUES ('harborline', 'Harborline', 'harborline', 1, 1);
             INSERT INTO sessions (id, workspace_id, goal, state_kind, created_at, updated_at)
             VALUES ('s1', 'harborline', 'Fix the retry', 'idle', 1, 1);",
        )
        .unwrap();
        conn.execute(
            "INSERT INTO session_worktrees (id, session_id, worktree_path, branch, created_at)
             VALUES ('w1', 's1', ?1, 'fix/retry', 1)",
            [worktree.to_string_lossy()],
        )
        .unwrap();
        Mutex::new(conn)
    }

    fn store(worktree: &Path, name: &str) -> String {
        fs::write(worktree.join(ATTACH_SUBDIR).join(name), b"pixels").unwrap();
        format!("{ATTACH_SUBDIR}/{name}")
    }

    fn write_event(db: &Mutex<Connection>, id: &str, payload: &str) {
        db.lock()
            .unwrap()
            .execute(
                "INSERT INTO turn_events (id, session_id, agent_id, payload, created_at)
                 VALUES (?1, 's1', 'a1', ?2, 1)",
                [id, payload],
            )
            .unwrap();
    }

    #[test]
    fn cleanup_keeps_the_files_of_goals_and_of_sent_messages() {
        let dir = scoped_worktree("cleanup");
        let db = session_in(&dir);
        let of_goal = store(&dir, "goal.png");
        let of_message = store(&dir, "message.png");
        let orphan = store(&dir, "orphan.png");
        db.lock()
            .unwrap()
            .execute(
                "INSERT INTO goal_attachments (id, session_id, rel_path, kind, file_name, mime_type, created_at)
                 VALUES ('g1', 's1', ?1, 'image', 'goal.png', 'image/png', 1)",
                [&of_goal],
            )
            .unwrap();
        write_event(
            &db,
            "e1",
            &serde_json::json!({
                "kind": "user_text",
                "text": "look at this",
                "attachments": [{ "id": "m1", "relPath": of_message }],
            })
            .to_string(),
        );
        write_event(
            &db,
            "e2",
            &format!("{{\"attachments\": broken {ATTACH_SUBDIR}/"),
        );

        assert_eq!(cleanup_orphans(&db, a_week_from_now()).unwrap(), 1);

        assert!(dir.join(of_goal).is_file());
        assert!(dir.join(of_message).is_file());
        assert!(!dir.join(orphan).exists());
        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn a_stored_file_is_named_the_way_a_message_names_it() {
        let dir = scoped_worktree("stored-name");
        let written = store(&dir, "goal.png");

        let files = settled_files(&dir, a_week_from_now()).unwrap();

        assert_eq!(
            files
                .iter()
                .map(|file| file.rel_path.as_str())
                .collect::<Vec<_>>(),
            [written.as_str()]
        );
        let _ = fs::remove_dir_all(&dir);
    }

    #[cfg(windows)]
    #[test]
    fn cleanup_keeps_a_file_another_session_names_under_another_spelling_of_the_folder() {
        let dir = scoped_worktree("cleanup-spelling");
        let db = session_in(&dir);
        let of_goal = store(&dir, "goal.png");
        let spelled = dir.to_string_lossy().replace('\\', "/").to_lowercase();
        db.lock()
            .unwrap()
            .execute_batch(&format!(
                "INSERT INTO sessions (id, workspace_id, goal, state_kind, created_at, updated_at)
                 VALUES ('s2', 'harborline', 'Check the retry', 'idle', 1, 1);
                 INSERT INTO session_worktrees (id, session_id, worktree_path, branch, created_at)
                 VALUES ('w2', 's2', '{spelled}', 'fix/check', 1);
                 INSERT INTO goal_attachments (id, session_id, rel_path, kind, file_name, mime_type, created_at)
                 VALUES ('g2', 's2', '{of_goal}', 'image', 'goal.png', 'image/png', 1);"
            ))
            .unwrap();

        assert_eq!(cleanup_orphans(&db, a_week_from_now()).unwrap(), 0);

        assert!(dir.join(of_goal).is_file());
        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn cleanup_leaves_a_file_written_today_for_a_later_launch() {
        let dir = scoped_worktree("cleanup-fresh");
        let db = session_in(&dir);
        let fresh = store(&dir, "just-attached.png");

        assert_eq!(cleanup_orphans(&db, crate::util::system_now()).unwrap(), 0);

        assert!(dir.join(fresh).is_file());
        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn cleanup_removes_nothing_when_the_messages_cannot_be_read() {
        let dir = scoped_worktree("cleanup-broken");
        let db = session_in(&dir);
        let stored = store(&dir, "message.png");
        db.lock()
            .unwrap()
            .execute_batch("DROP TABLE turn_events")
            .unwrap();

        assert!(cleanup_orphans(&db, a_week_from_now()).is_err());

        assert!(dir.join(stored).is_file());
        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn read_rejects_traversal() {
        let err = attachment_read_blocking("/tmp".to_string(), "../../etc/passwd".to_string());
        assert!(matches!(err, Err(AttachmentError::InvalidPath)));
        let err = attachment_read_blocking("/tmp".to_string(), "etc/passwd".to_string());
        assert!(matches!(err, Err(AttachmentError::InvalidPath)));
    }

    fn drop_then_read(path: &Path) -> Result<DroppedAttachment, AttachmentError> {
        let drops = DroppedPaths::default();
        drops.record(&[path.to_path_buf()]);
        read_claimed(&drops, path)
    }

    fn read_claimed(
        drops: &DroppedPaths,
        path: &Path,
    ) -> Result<DroppedAttachment, AttachmentError> {
        let abs_path = path.to_string_lossy().to_string();
        let file = claim_dropped(drops, &abs_path)?;
        attachment_read_dropped_blocking(abs_path, file)
    }

    #[test]
    fn read_dropped_rejects_unsupported_type() {
        let dir = scoped_worktree("drop-bin");
        let blob = dir.join("payload.bin");
        fs::write(&blob, b"\x00\x01\x02").unwrap();
        let err = drop_then_read(&blob);
        assert!(matches!(err, Err(AttachmentError::UnsupportedMime(_))));
        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn read_dropped_accepts_documents() {
        let dir = scoped_worktree("drop-doc");
        let csv = dir.join("data.csv");
        fs::write(&csv, b"a,b\n1,2\n").unwrap();
        let out = drop_then_read(&csv).unwrap();
        assert_eq!(out.file_name, "data.csv");
        assert_eq!(out.mime_type, "text/csv");

        let pdf = dir.join("doc.pdf");
        fs::write(&pdf, b"%PDF-1.4\n").unwrap();
        let out = drop_then_read(&pdf).unwrap();
        assert_eq!(out.mime_type, "application/pdf");
        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn read_dropped_returns_image_bytes() {
        let dir = scoped_worktree("drop-img");
        let png = dir.join("shot.png");
        let png_b64 = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=";
        fs::write(&png, STANDARD.decode(png_b64).unwrap()).unwrap();
        let out = drop_then_read(&png).unwrap();
        assert_eq!(out.file_name, "shot.png");
        assert_eq!(out.mime_type, "image/png");
        assert_eq!(out.data_base64, png_b64);
        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn read_dropped_keeps_a_screenshot_the_tool_deleted_after_the_drop() {
        let dir = scoped_worktree("drop-unlinked");
        let png = dir.join("Screenshot northwind.png");
        fs::write(&png, b"pixels").unwrap();
        let drops = DroppedPaths::default();
        drops.record(std::slice::from_ref(&png));
        fs::remove_file(&png).unwrap();
        let out = read_claimed(&drops, &png).unwrap();
        assert_eq!(out.file_name, "Screenshot northwind.png");
        assert_eq!(out.data_base64, STANDARD.encode(b"pixels"));
        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn read_dropped_reports_a_file_gone_before_the_drop_was_read() {
        let dir = scoped_worktree("drop-gone");
        let err = drop_then_read(&dir.join("gone.png"));
        assert!(matches!(err, Err(AttachmentError::Gone)));
        assert_eq!(AttachmentError::Gone.kind(), "gone");
        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn read_dropped_reads_a_file_that_arrived_after_the_drop() {
        let dir = scoped_worktree("drop-late");
        let png = dir.join("late.png");
        let drops = DroppedPaths::default();
        drops.record(std::slice::from_ref(&png));
        fs::write(&png, b"late").unwrap();
        let out = read_claimed(&drops, &png).unwrap();
        assert_eq!(out.data_base64, STANDARD.encode(b"late"));
        let _ = fs::remove_dir_all(&dir);
    }

    #[cfg(unix)]
    #[test]
    fn read_dropped_reports_a_file_it_may_not_read() {
        use std::os::unix::fs::PermissionsExt;
        let dir = scoped_worktree("drop-denied");
        let png = dir.join("locked.png");
        fs::write(&png, b"pixels").unwrap();
        fs::set_permissions(&png, fs::Permissions::from_mode(0o000)).unwrap();
        if File::open(&png).is_ok() {
            let _ = fs::remove_dir_all(&dir);
            return;
        }
        let err = drop_then_read(&png);
        assert!(matches!(err, Err(AttachmentError::Denied)));
        assert_eq!(AttachmentError::Denied.kind(), "denied");
        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn read_dropped_refuses_a_folder() {
        let dir = scoped_worktree("drop-folder");
        let folder = dir.join("shots.png");
        fs::create_dir_all(&folder).unwrap();
        let err = drop_then_read(&folder);
        assert!(matches!(err, Err(AttachmentError::InvalidPath)));
        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn read_dropped_refuses_a_file_over_the_limit() {
        let dir = scoped_worktree("drop-large");
        let png = dir.join("huge.png");
        File::create(&png)
            .unwrap()
            .set_len(MAX_BYTES as u64 + 1)
            .unwrap();
        let err = drop_then_read(&png);
        assert!(matches!(err, Err(AttachmentError::TooLarge(_))));
        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn claim_dropped_refuses_a_path_that_was_never_dropped() {
        let drops = DroppedPaths::default();
        let err = claim_dropped(&drops, "/tmp/harborline/tool-config.json");
        assert!(matches!(err, Err(AttachmentError::NotDropped)));
    }

    #[test]
    fn claim_dropped_accepts_a_dropped_path_once() {
        let dir = scoped_worktree("drop-once");
        let pdf = dir.join("brief.pdf");
        fs::write(&pdf, b"%PDF-1.4\n").unwrap();
        let drops = DroppedPaths::default();
        drops.record(std::slice::from_ref(&pdf));
        assert!(read_claimed(&drops, &pdf).is_ok());
        let err = read_claimed(&drops, &pdf);
        assert!(matches!(err, Err(AttachmentError::NotDropped)));
        let _ = fs::remove_dir_all(&dir);
    }

    fn scoped_worktree(name: &str) -> std::path::PathBuf {
        let dir = std::env::temp_dir().join(format!(
            "goodboy-attach-{name}-{}-{}",
            std::process::id(),
            std::time::SystemTime::now()
                .duration_since(std::time::UNIX_EPOCH)
                .unwrap()
                .as_nanos()
        ));
        fs::create_dir_all(dir.join(ATTACH_SUBDIR)).unwrap();
        dir
    }

    #[cfg(unix)]
    #[test]
    fn read_refuses_a_symlink_planted_in_the_attachment_directory() {
        let dir = scoped_worktree("read-link");
        let outside = scoped_worktree("read-outside");
        fs::write(outside.join("secret.txt"), b"token").unwrap();
        std::os::unix::fs::symlink(
            outside.join("secret.txt"),
            dir.join(ATTACH_SUBDIR).join("x.txt"),
        )
        .unwrap();
        let err = attachment_read_blocking(
            dir.to_string_lossy().to_string(),
            format!("{ATTACH_SUBDIR}/x.txt"),
        );
        assert!(err.is_err());
        let _ = fs::remove_dir_all(&dir);
        let _ = fs::remove_dir_all(&outside);
    }

    #[cfg(unix)]
    #[test]
    fn read_refuses_an_attachment_directory_that_points_outside_the_worktree() {
        let dir = scoped_worktree("read-dir-link");
        let outside = scoped_worktree("read-dir-outside");
        fs::remove_dir_all(dir.join(ATTACH_SUBDIR)).unwrap();
        fs::write(outside.join(ATTACH_SUBDIR).join("x.txt"), b"token").unwrap();
        std::os::unix::fs::symlink(
            outside.join(ATTACH_SUBDIR),
            dir.join(".goodboy").join("attachments"),
        )
        .unwrap();
        let err = attachment_read_blocking(
            dir.to_string_lossy().to_string(),
            format!("{ATTACH_SUBDIR}/x.txt"),
        );
        assert!(matches!(err, Err(AttachmentError::InvalidPath)));
        let _ = fs::remove_dir_all(&dir);
        let _ = fs::remove_dir_all(&outside);
    }

    #[test]
    fn read_refuses_a_sibling_directory_that_shares_the_prefix() {
        let err = attachment_read_blocking(
            "/tmp".to_string(),
            ".goodboy/attachments-evil/x.txt".to_string(),
        );
        assert!(matches!(err, Err(AttachmentError::InvalidPath)));
    }

    #[cfg(unix)]
    #[test]
    fn delete_never_removes_through_a_directory_symlink() {
        let dir = scoped_worktree("delete-link");
        let outside = scoped_worktree("delete-outside");
        fs::remove_dir_all(dir.join(ATTACH_SUBDIR)).unwrap();
        let victim = outside.join(ATTACH_SUBDIR).join("x.txt");
        fs::write(&victim, b"keep").unwrap();
        std::os::unix::fs::symlink(
            outside.join(ATTACH_SUBDIR),
            dir.join(".goodboy").join("attachments"),
        )
        .unwrap();
        let err = attachment_delete_blocking(
            dir.to_string_lossy().to_string(),
            format!("{ATTACH_SUBDIR}/x.txt"),
        );
        assert!(matches!(err, Err(AttachmentError::InvalidPath)));
        assert!(victim.exists());
        let _ = fs::remove_dir_all(&dir);
        let _ = fs::remove_dir_all(&outside);
    }

    #[test]
    fn delete_of_a_missing_attachment_succeeds() {
        let dir = scoped_worktree("delete-missing");
        let result = attachment_delete_blocking(
            dir.to_string_lossy().to_string(),
            format!("{ATTACH_SUBDIR}/gone.png"),
        );
        assert!(result.is_ok());
        let _ = fs::remove_dir_all(&dir);
    }
}
