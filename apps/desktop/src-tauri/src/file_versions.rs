use std::collections::HashSet;
use std::fs;
use std::io::Read;
use std::path::{Component, Path, PathBuf};

use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use thiserror::Error;

use crate::util::path_spelling::{give_spelling, is_spelled_so};
use folder_store::copy_atomic;

pub(crate) mod folder_commands;
mod folder_left_out;
mod folder_links;
pub(crate) mod folder_presence;
mod folder_progress;
mod folder_prune;
mod folder_rekey;
mod folder_restore;
mod folder_store;
#[cfg(test)]
mod folder_tests;
mod folder_turns;

pub(crate) use folder_links::is_left_by_undo;
pub(crate) use folder_prune::saved_versions_bytes_blocking;

const FILE_VERSIONS_DIR: &str = "file-versions";
const STAGING_DIR: &str = "staging";
const MANIFEST_FILE: &str = "manifest.json";
const DEFAULT_SIZE_CAP_BYTES: u64 = 15 * 1024 * 1024;

#[derive(Debug, Error)]
pub enum FileVersionsError {
    #[error("home directory is unavailable")]
    HomeUnavailable,
    #[error("session id must be a uuid")]
    InvalidSessionId,
    #[error("run id must be a uuid")]
    InvalidRunId,
    #[error("stored name is invalid")]
    InvalidStoredName,
    #[error("relative path is invalid")]
    InvalidRelativePath,
    #[error("session directory not found")]
    SessionDirNotFound,
    #[error("session marker is missing")]
    SessionMarkerMissing,
    #[error("session marker is invalid")]
    SessionMarkerInvalid,
    #[error("session marker does not match session id")]
    SessionMarkerMismatch,
    #[error("{0} wasn't touched: it is a link now")]
    IsLink(String),
    #[error("{}", behind_a_link(.0))]
    BehindLink(Vec<String>),
    #[error("staging already exists for run")]
    StagingAlreadyExists,
    #[error("staging is missing for run")]
    StagingMissing,
    #[error("staged copy is missing for {0}")]
    MissingStagedCopy(String),
    #[error("staging contains unexpected entry")]
    UnexpectedStagingEntry,
    #[error("stored copy not found")]
    StoredCopyMissing,
    #[error("manifest contains duplicate relative path")]
    DuplicateRelativePath,
    #[error("folder not found")]
    FolderNotFound,
    #[error("this folder cannot keep saved versions")]
    FolderRefused,
    #[error("a turn is writing in this folder")]
    FolderBusy,
    #[error("A folder is now at {0}. Move or rename it, then restore again.")]
    FolderInTheWay(String),
    #[error("that turn has no saved changes")]
    TurnMissing,
    #[error("the first copy was cancelled")]
    Cancelled,
    #[error("saved versions already exist for the destination folder")]
    FolderVersionsExist,
    #[error("io error: {0}")]
    Io(#[from] std::io::Error),
    #[error("json error: {0}")]
    Json(#[from] serde_json::Error),
}

crate::util::impl_error_serialize!(FileVersionsError);

fn behind_a_link(paths: &[String]) -> String {
    match paths {
        [] => "a folder is a link now".to_string(),
        [path] => format!("{path} wasn't touched: its folder is a link now"),
        [first, second] => {
            format!("{first} and {second} weren't touched: their folder is a link now")
        }
        [first, rest @ ..] => format!(
            "{first} and {} more files weren't touched: their folder is a link now",
            rest.len()
        ),
    }
}

impl FileVersionsError {
    fn kind(&self) -> &'static str {
        match self {
            FileVersionsError::HomeUnavailable => "home_unavailable",
            FileVersionsError::InvalidSessionId => "invalid_session_id",
            FileVersionsError::InvalidRunId => "invalid_run_id",
            FileVersionsError::InvalidStoredName => "invalid_stored_name",
            FileVersionsError::InvalidRelativePath => "invalid_relative_path",
            FileVersionsError::SessionDirNotFound => "session_dir_not_found",
            FileVersionsError::SessionMarkerMissing => "session_marker_missing",
            FileVersionsError::SessionMarkerInvalid => "session_marker_invalid",
            FileVersionsError::SessionMarkerMismatch => "session_marker_mismatch",
            FileVersionsError::IsLink(_) => "is_link",
            FileVersionsError::BehindLink(_) => "behind_link",
            FileVersionsError::StagingAlreadyExists => "staging_already_exists",
            FileVersionsError::StagingMissing => "staging_missing",
            FileVersionsError::MissingStagedCopy(_) => "missing_staged_copy",
            FileVersionsError::UnexpectedStagingEntry => "unexpected_staging_entry",
            FileVersionsError::StoredCopyMissing => "stored_copy_missing",
            FileVersionsError::DuplicateRelativePath => "duplicate_relative_path",
            FileVersionsError::FolderNotFound => "folder_not_found",
            FileVersionsError::FolderRefused => "folder_refused",
            FileVersionsError::FolderBusy => "folder_busy",
            FileVersionsError::FolderInTheWay(_) => "folder_in_the_way",
            FileVersionsError::TurnMissing => "turn_missing",
            FileVersionsError::Cancelled => "cancelled",
            FileVersionsError::FolderVersionsExist => "folder_versions_exist",
            FileVersionsError::Io(_) => "io",
            FileVersionsError::Json(_) => "json",
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SnapshotManifestEntry {
    relative_path: String,
    size_bytes: u64,
    content_hash: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct SnapshotManifestDocument {
    session_dir: String,
    session_id: String,
    run_id: String,
    manifest: Vec<SnapshotManifestEntry>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SnapshotSkippedEntry {
    relative_path: String,
    reason: String,
    size_bytes: Option<u64>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct BeginSnapshotResult {
    manifest: Vec<SnapshotManifestEntry>,
    skipped: Vec<SnapshotSkippedEntry>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct BeginSnapshotArgs {
    session_dir: String,
    session_id: String,
    run_id: String,
    size_cap_bytes: Option<u64>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct FinalizedVersion {
    id: String,
    relative_path: String,
    stored_name: String,
    size_bytes: u64,
    content_hash: String,
    change_kind: String,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct FinalizeSnapshotResult {
    kept: Vec<FinalizedVersion>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct StagedSnapshotRun {
    session_id: String,
    run_id: String,
    session_dir: String,
    manifest: Vec<SnapshotManifestEntry>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SkippedStagedSnapshotRun {
    session_id: String,
    run_id: String,
    reason: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ListStagedSnapshotsResult {
    runs: Vec<StagedSnapshotRun>,
    skipped: Vec<SkippedStagedSnapshotRun>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct FinalizeSnapshotArgs {
    session_dir: String,
    session_id: String,
    run_id: String,
    manifest: Vec<SnapshotManifestEntry>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RestoreVersionArgs {
    session_dir: String,
    session_id: String,
    relative_path: String,
    stored_name: String,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DeleteVersionArgs {
    session_id: String,
    stored_name: String,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PurgeSessionArgs {
    session_id: String,
}

#[tauri::command]
pub async fn file_versions_begin_snapshot(
    args: BeginSnapshotArgs,
) -> Result<BeginSnapshotResult, FileVersionsError> {
    tauri::async_runtime::spawn_blocking(move || {
        let root = file_versions_root()?;
        begin_snapshot_with_root(&root, args)
    })
    .await
    .map_err(|e| FileVersionsError::Io(std::io::Error::other(e.to_string())))?
}

#[tauri::command]
pub async fn file_versions_finalize_snapshot(
    args: FinalizeSnapshotArgs,
) -> Result<FinalizeSnapshotResult, FileVersionsError> {
    tauri::async_runtime::spawn_blocking(move || {
        let root = file_versions_root()?;
        finalize_snapshot_with_root(&root, args)
    })
    .await
    .map_err(|e| FileVersionsError::Io(std::io::Error::other(e.to_string())))?
}

#[tauri::command]
pub async fn file_versions_list_staged_snapshots(
) -> Result<ListStagedSnapshotsResult, FileVersionsError> {
    tauri::async_runtime::spawn_blocking(move || {
        let root = file_versions_root()?;
        list_staged_snapshots_with_root(&root)
    })
    .await
    .map_err(|e| FileVersionsError::Io(std::io::Error::other(e.to_string())))?
}

#[tauri::command]
pub async fn file_versions_restore(args: RestoreVersionArgs) -> Result<(), FileVersionsError> {
    tauri::async_runtime::spawn_blocking(move || {
        let root = file_versions_root()?;
        restore_version_with_root(&root, args)
    })
    .await
    .map_err(|e| FileVersionsError::Io(std::io::Error::other(e.to_string())))?
}

#[tauri::command]
pub async fn file_versions_delete(args: DeleteVersionArgs) -> Result<(), FileVersionsError> {
    tauri::async_runtime::spawn_blocking(move || {
        let root = file_versions_root()?;
        delete_version_with_root(&root, args)
    })
    .await
    .map_err(|e| FileVersionsError::Io(std::io::Error::other(e.to_string())))?
}

#[tauri::command]
pub async fn file_versions_purge_session(args: PurgeSessionArgs) -> Result<(), FileVersionsError> {
    tauri::async_runtime::spawn_blocking(move || {
        let root = file_versions_root()?;
        purge_session_with_root(&root, args)
    })
    .await
    .map_err(|e| FileVersionsError::Io(std::io::Error::other(e.to_string())))?
}

fn begin_snapshot_with_root(
    root: &Path,
    args: BeginSnapshotArgs,
) -> Result<BeginSnapshotResult, FileVersionsError> {
    validate_uuid(&args.session_id)
        .then_some(())
        .ok_or(FileVersionsError::InvalidSessionId)?;
    validate_uuid(&args.run_id)
        .then_some(())
        .ok_or(FileVersionsError::InvalidRunId)?;
    let session_root = ensure_session_root(&args.session_dir, &args.session_id)?;
    let run_dir = run_staging_dir(root, &args.session_id, &args.run_id);
    if run_dir.exists() {
        if run_dir.join(MANIFEST_FILE).is_file() {
            return Err(FileVersionsError::StagingAlreadyExists);
        }
        fs::remove_dir_all(&run_dir)?;
    }
    let size_cap = args.size_cap_bytes.unwrap_or(DEFAULT_SIZE_CAP_BYTES);
    let (manifest, skipped) = collect_manifest(&session_root, size_cap)?;
    fs::create_dir_all(&run_dir)?;
    cleaned_on_error(&run_dir, || {
        for entry in &manifest {
            let source = resolve_session_path(&session_root, &entry.relative_path, false)?;
            if !source.is_file() {
                return Err(FileVersionsError::MissingStagedCopy(
                    entry.relative_path.clone(),
                ));
            }
            copy_atomic(&source, &staged_path(&run_dir, &entry.relative_path))?;
        }
        let metadata = SnapshotManifestDocument {
            session_dir: session_root.to_string_lossy().to_string(),
            session_id: args.session_id.clone(),
            run_id: args.run_id.clone(),
            manifest: manifest.clone(),
        };
        fs::write(run_dir.join(MANIFEST_FILE), serde_json::to_vec(&metadata)?)?;
        Ok(())
    })?;
    Ok(BeginSnapshotResult { manifest, skipped })
}

fn cleaned_on_error<T>(
    run_dir: &Path,
    work: impl FnOnce() -> Result<T, FileVersionsError>,
) -> Result<T, FileVersionsError> {
    let result = work();
    if result.is_err() {
        let _ = fs::remove_dir_all(run_dir);
    }
    result
}

fn finalize_snapshot_with_root(
    root: &Path,
    args: FinalizeSnapshotArgs,
) -> Result<FinalizeSnapshotResult, FileVersionsError> {
    validate_uuid(&args.session_id)
        .then_some(())
        .ok_or(FileVersionsError::InvalidSessionId)?;
    validate_uuid(&args.run_id)
        .then_some(())
        .ok_or(FileVersionsError::InvalidRunId)?;
    let session_root = ensure_session_root(&args.session_dir, &args.session_id)?;
    let run_dir = run_staging_dir(root, &args.session_id, &args.run_id);
    if !run_dir.is_dir() {
        return Err(FileVersionsError::StagingMissing);
    }
    let session_store = session_store_dir(root, &args.session_id);
    fs::create_dir_all(&session_store)?;

    let mut kept = Vec::new();
    let mut seen = HashSet::new();

    for entry in args.manifest {
        if !seen.insert(entry.relative_path.clone()) {
            return Err(FileVersionsError::DuplicateRelativePath);
        }
        let staged = staged_path(&run_dir, &entry.relative_path);
        if !staged.is_file() {
            return Err(FileVersionsError::MissingStagedCopy(
                entry.relative_path.clone(),
            ));
        }
        let current_hash = current_file_hash(&session_root, &entry.relative_path)?;
        if current_hash.as_deref() == Some(entry.content_hash.as_str()) {
            fs::remove_file(staged)?;
            continue;
        }
        let id = crate::util::uuid_v4();
        let file_name = file_name_from_relative_path(&entry.relative_path)?;
        let stored_name = format!(
            "{}-{}",
            crate::attachment::sanitize_segment(&id),
            crate::attachment::sanitize_segment(file_name)
        );
        let stored = session_store.join(&stored_name);
        crate::proc::rename::replace(&staged, &stored)?;
        let change_kind = match current_hash {
            Some(_) => "modified".to_string(),
            None => "deleted".to_string(),
        };
        kept.push(FinalizedVersion {
            id,
            relative_path: entry.relative_path,
            stored_name,
            size_bytes: entry.size_bytes,
            content_hash: entry.content_hash,
            change_kind,
        });
    }

    clear_staging_dir(&run_dir)?;

    Ok(FinalizeSnapshotResult { kept })
}

fn restore_version_with_root(
    root: &Path,
    args: RestoreVersionArgs,
) -> Result<(), FileVersionsError> {
    validate_uuid(&args.session_id)
        .then_some(())
        .ok_or(FileVersionsError::InvalidSessionId)?;
    let stored_name = validate_stored_name(&args.stored_name)?;
    let session_root = ensure_session_root(&args.session_dir, &args.session_id)?;
    let session_store = session_store_dir(root, &args.session_id);
    let source = session_store.join(stored_name);
    if !source.is_file() {
        return Err(FileVersionsError::StoredCopyMissing);
    }
    let target = resolve_session_path(&session_root, &args.relative_path, true)?;
    if folder_links::is_link(&target) {
        return Err(FileVersionsError::IsLink(args.relative_path));
    }
    copy_atomic(&source, &target)?;
    give_spelling(&session_root, args.relative_path.trim())?;
    Ok(())
}

fn delete_version_with_root(root: &Path, args: DeleteVersionArgs) -> Result<(), FileVersionsError> {
    validate_uuid(&args.session_id)
        .then_some(())
        .ok_or(FileVersionsError::InvalidSessionId)?;
    let stored_name = validate_stored_name(&args.stored_name)?;
    let target = session_store_dir(root, &args.session_id).join(stored_name);
    match fs::remove_file(target) {
        Ok(()) => Ok(()),
        Err(err) if err.kind() == std::io::ErrorKind::NotFound => Ok(()),
        Err(err) => Err(FileVersionsError::Io(err)),
    }
}

fn purge_session_with_root(root: &Path, args: PurgeSessionArgs) -> Result<(), FileVersionsError> {
    validate_uuid(&args.session_id)
        .then_some(())
        .ok_or(FileVersionsError::InvalidSessionId)?;
    let session_dir = session_store_dir(root, &args.session_id);
    match fs::remove_dir_all(session_dir) {
        Ok(()) => Ok(()),
        Err(err) if err.kind() == std::io::ErrorKind::NotFound => Ok(()),
        Err(err) => Err(FileVersionsError::Io(err)),
    }
}

fn list_staged_snapshots_with_root(
    root: &Path,
) -> Result<ListStagedSnapshotsResult, FileVersionsError> {
    if !root.is_dir() {
        return Ok(ListStagedSnapshotsResult {
            runs: Vec::new(),
            skipped: Vec::new(),
        });
    }
    let mut runs = Vec::new();
    let mut skipped = Vec::new();
    for session_entry in fs::read_dir(root)? {
        let session_entry = session_entry?;
        let session_path = session_entry.path();
        if !session_path.is_dir() {
            continue;
        }
        let session_id = session_entry.file_name().to_string_lossy().to_string();
        let staging_dir = session_path.join(STAGING_DIR);
        if !staging_dir.is_dir() {
            continue;
        }
        for run_entry in fs::read_dir(staging_dir)? {
            let run_entry = run_entry?;
            let run_path = run_entry.path();
            if !run_path.is_dir() {
                continue;
            }
            let run_id = run_entry.file_name().to_string_lossy().to_string();
            let manifest_path = run_path.join(MANIFEST_FILE);
            if !manifest_path.is_file() {
                skipped.push(SkippedStagedSnapshotRun {
                    session_id: session_id.clone(),
                    run_id: run_id.clone(),
                    reason: "manifest_missing".to_string(),
                });
                continue;
            }
            let raw = match fs::read(&manifest_path) {
                Ok(raw) => raw,
                Err(_) => {
                    skipped.push(SkippedStagedSnapshotRun {
                        session_id: session_id.clone(),
                        run_id: run_id.clone(),
                        reason: "manifest_unreadable".to_string(),
                    });
                    continue;
                }
            };
            let parsed = match serde_json::from_slice::<SnapshotManifestDocument>(&raw) {
                Ok(parsed) => parsed,
                Err(_) => {
                    skipped.push(SkippedStagedSnapshotRun {
                        session_id: session_id.clone(),
                        run_id: run_id.clone(),
                        reason: "manifest_invalid".to_string(),
                    });
                    continue;
                }
            };
            if parsed.session_id != session_id || parsed.run_id != run_id {
                skipped.push(SkippedStagedSnapshotRun {
                    session_id: session_id.clone(),
                    run_id: run_id.clone(),
                    reason: "manifest_mismatch".to_string(),
                });
                continue;
            }
            runs.push(StagedSnapshotRun {
                session_id: session_id.clone(),
                run_id: run_id.clone(),
                session_dir: parsed.session_dir,
                manifest: parsed.manifest,
            });
        }
    }
    runs.sort_by(|left, right| {
        left.session_id
            .cmp(&right.session_id)
            .then(left.run_id.cmp(&right.run_id))
    });
    skipped.sort_by(|left, right| {
        left.session_id
            .cmp(&right.session_id)
            .then(left.run_id.cmp(&right.run_id))
    });
    Ok(ListStagedSnapshotsResult { runs, skipped })
}

pub(crate) fn rekey_folder_versions(from: &str, to: &str) -> Result<bool, FileVersionsError> {
    let store = folder_store::Store::from_home()?;
    folder_rekey::rekey_folder(&store, Path::new(from), Path::new(to))
}

fn file_versions_root() -> Result<PathBuf, FileVersionsError> {
    let dir = crate::app_paths::data_dir().map_err(|_| FileVersionsError::HomeUnavailable)?;
    Ok(dir.join(FILE_VERSIONS_DIR))
}

fn session_store_dir(root: &Path, session_id: &str) -> PathBuf {
    root.join(session_id)
}

fn run_staging_dir(root: &Path, session_id: &str, run_id: &str) -> PathBuf {
    session_store_dir(root, session_id)
        .join(STAGING_DIR)
        .join(run_id)
}

fn validate_stored_name(stored_name: &str) -> Result<String, FileVersionsError> {
    let trimmed = stored_name.trim();
    if trimmed.is_empty() {
        return Err(FileVersionsError::InvalidStoredName);
    }
    let sanitized = crate::attachment::sanitize_segment(trimmed);
    if sanitized != trimmed {
        return Err(FileVersionsError::InvalidStoredName);
    }
    Ok(sanitized)
}

fn ensure_session_root(session_dir: &str, session_id: &str) -> Result<PathBuf, FileVersionsError> {
    let trimmed = session_dir.trim();
    if trimmed.is_empty() {
        return Err(FileVersionsError::SessionDirNotFound);
    }
    let root = PathBuf::from(trimmed);
    let canonical = crate::util::native_path::canonicalize(root)
        .map_err(|_| FileVersionsError::SessionDirNotFound)?;
    if !canonical.is_dir() {
        return Err(FileVersionsError::SessionDirNotFound);
    }
    let marker = crate::session_dir::marker_read(&canonical).map_err(|error| match error {
        crate::session_dir::SessionDirError::Io(io_error)
            if matches!(
                io_error.kind(),
                std::io::ErrorKind::NotFound | std::io::ErrorKind::IsADirectory
            ) =>
        {
            FileVersionsError::SessionMarkerMissing
        }
        crate::session_dir::SessionDirError::Io(io_error) => FileVersionsError::Io(io_error),
        _ => FileVersionsError::SessionMarkerInvalid,
    })?;
    if marker.session_id != session_id {
        return Err(FileVersionsError::SessionMarkerMismatch);
    }
    Ok(canonical)
}

fn collect_manifest(
    session_root: &Path,
    size_cap_bytes: u64,
) -> Result<(Vec<SnapshotManifestEntry>, Vec<SnapshotSkippedEntry>), FileVersionsError> {
    let mut manifest = Vec::new();
    let mut skipped = Vec::new();
    let mut stack = vec![session_root.to_path_buf()];

    while let Some(dir) = stack.pop() {
        for entry in fs::read_dir(&dir)? {
            let entry = entry?;
            let path = entry.path();
            let rel = relative_path(session_root, &path)?;
            let file_name = entry.file_name().to_string_lossy().to_string();
            if file_name.starts_with('.') {
                skipped.push(SnapshotSkippedEntry {
                    relative_path: rel,
                    reason: "dotfile".to_string(),
                    size_bytes: None,
                });
                continue;
            }
            let metadata = fs::symlink_metadata(&path)?;
            if metadata.file_type().is_dir() {
                stack.push(path);
                continue;
            }
            if !metadata.file_type().is_file() {
                skipped.push(SnapshotSkippedEntry {
                    relative_path: rel,
                    reason: "not_regular_file".to_string(),
                    size_bytes: None,
                });
                continue;
            }
            if metadata.len() > size_cap_bytes {
                skipped.push(SnapshotSkippedEntry {
                    relative_path: rel,
                    reason: "too_large".to_string(),
                    size_bytes: Some(metadata.len()),
                });
                continue;
            }
            manifest.push(SnapshotManifestEntry {
                relative_path: rel,
                size_bytes: metadata.len(),
                content_hash: hash_file(&path)?,
            });
        }
    }

    manifest.sort_by(|left, right| left.relative_path.cmp(&right.relative_path));
    skipped.sort_by(|left, right| left.relative_path.cmp(&right.relative_path));
    Ok((manifest, skipped))
}

fn current_file_hash(
    session_root: &Path,
    relative_path: &str,
) -> Result<Option<String>, FileVersionsError> {
    let path = match resolve_session_path(session_root, relative_path, false) {
        Err(FileVersionsError::BehindLink(_)) => return Ok(None),
        resolved => resolved?,
    };
    let is_file = fs::symlink_metadata(&path).is_ok_and(|found| found.file_type().is_file());
    if !is_file || !is_spelled_so(session_root, relative_path) {
        return Ok(None);
    }
    Ok(Some(hash_file(&path)?))
}

fn clear_staging_dir(run_dir: &Path) -> Result<(), FileVersionsError> {
    if !run_dir.is_dir() {
        return Ok(());
    }
    for entry in fs::read_dir(run_dir)? {
        let entry = entry?;
        let path = entry.path();
        if path.is_file() {
            fs::remove_file(path)?;
            continue;
        }
        return Err(FileVersionsError::UnexpectedStagingEntry);
    }
    fs::remove_dir(run_dir)?;
    if let Some(staging_parent) = run_dir.parent() {
        if staging_parent.is_dir() && fs::read_dir(staging_parent)?.next().is_none() {
            fs::remove_dir(staging_parent)?;
        }
    }
    Ok(())
}

fn staged_path(run_dir: &Path, relative_path: &str) -> PathBuf {
    let mut hasher = Sha256::new();
    hasher.update(relative_path.as_bytes());
    let digest = format!("{:x}", hasher.finalize());
    run_dir.join(format!("{digest}.bin"))
}

fn file_name_from_relative_path(relative_path: &str) -> Result<&str, FileVersionsError> {
    let path = Path::new(relative_path);
    path.file_name()
        .and_then(|segment| segment.to_str())
        .ok_or(FileVersionsError::InvalidRelativePath)
}

fn resolve_session_path(
    session_root: &Path,
    relative_path: &str,
    create_parent: bool,
) -> Result<PathBuf, FileVersionsError> {
    let components = parse_relative_components(relative_path)?;
    let (file_name, parent_components) = components
        .split_last()
        .ok_or(FileVersionsError::InvalidRelativePath)?;
    let mut current = session_root.to_path_buf();
    for component in parent_components {
        current.push(component);
        match fs::symlink_metadata(&current) {
            Ok(found) if found.is_dir() => {}
            Ok(found) if found.file_type().is_symlink() => {
                return Err(FileVersionsError::BehindLink(vec![
                    relative_path.to_string()
                ]));
            }
            Ok(_) => return Err(FileVersionsError::InvalidRelativePath),
            Err(error) if error.kind() != std::io::ErrorKind::NotFound => {
                return Err(FileVersionsError::Io(error));
            }
            Err(_) if create_parent => fs::create_dir(&current)?,
            Err(_) => {}
        }
    }
    Ok(current.join(file_name))
}

fn parse_relative_components(relative_path: &str) -> Result<Vec<String>, FileVersionsError> {
    let trimmed = relative_path.trim();
    if trimmed.is_empty() {
        return Err(FileVersionsError::InvalidRelativePath);
    }
    let parsed = Path::new(trimmed);
    if parsed.is_absolute() {
        return Err(FileVersionsError::InvalidRelativePath);
    }
    let mut components = Vec::new();
    for component in parsed.components() {
        match component {
            Component::Normal(segment) => components.push(segment.to_string_lossy().to_string()),
            _ => return Err(FileVersionsError::InvalidRelativePath),
        }
    }
    if components.is_empty() {
        return Err(FileVersionsError::InvalidRelativePath);
    }
    Ok(components)
}

fn relative_path(root: &Path, path: &Path) -> Result<String, FileVersionsError> {
    let rel = path
        .strip_prefix(root)
        .map_err(|_| FileVersionsError::InvalidRelativePath)?;
    let mut parts = Vec::new();
    for component in rel.components() {
        match component {
            Component::Normal(segment) => parts.push(segment.to_string_lossy().to_string()),
            _ => return Err(FileVersionsError::InvalidRelativePath),
        }
    }
    if parts.is_empty() {
        return Err(FileVersionsError::InvalidRelativePath);
    }
    Ok(parts.join("/"))
}

fn hash_file(path: &Path) -> Result<String, FileVersionsError> {
    let mut file = fs::File::open(path)?;
    let mut hasher = Sha256::new();
    let mut buffer = [0u8; 16 * 1024];
    loop {
        let read = file.read(&mut buffer)?;
        if read == 0 {
            break;
        }
        hasher.update(&buffer[..read]);
    }
    Ok(format!("{:x}", hasher.finalize()))
}

fn validate_uuid(value: &str) -> bool {
    let bytes = value.as_bytes();
    if bytes.len() != 36 {
        return false;
    }
    for (index, byte) in bytes.iter().enumerate() {
        if matches!(index, 8 | 13 | 18 | 23) {
            if *byte != b'-' {
                return false;
            }
            continue;
        }
        if !byte.is_ascii_hexdigit() {
            return false;
        }
    }
    true
}

#[cfg(test)]
mod tests {
    use super::*;

    const SESSION_ID: &str = "11111111-1111-4111-8111-111111111111";
    const RUN_ID: &str = "22222222-2222-4222-8222-222222222222";

    fn temp_dir(name: &str) -> PathBuf {
        std::env::temp_dir().join(format!(
            "goodboy-file-versions-{name}-{}-{}",
            std::process::id(),
            std::time::SystemTime::now()
                .duration_since(std::time::UNIX_EPOCH)
                .unwrap()
                .as_nanos()
        ))
    }

    fn create_session_dir(base: &Path, session_id: &str) -> PathBuf {
        let created =
            crate::session_dir::session_dir_create_blocking(crate::session_dir::CreateArgs {
                base_path: base.to_string_lossy().into_owned(),
                slug: "study-plan".to_string(),
                directory_name: None,
                session_id: session_id.to_string(),
                workspace_id: "workspace-1".to_string(),
            })
            .unwrap();
        PathBuf::from(created.worktree_path)
    }

    #[test]
    fn restore_rejects_invalid_relative_paths_and_marker_mismatch() {
        let store_root = temp_dir("restore-invalid-store");
        let session_base = temp_dir("restore-invalid-session");
        let session_root = create_session_dir(&session_base, SESSION_ID);
        let session_store = session_store_dir(&store_root, SESSION_ID);
        fs::create_dir_all(&session_store).unwrap();
        fs::write(session_store.join("copy.bin"), b"snapshot").unwrap();

        let absolute = restore_version_with_root(
            &store_root,
            RestoreVersionArgs {
                session_dir: session_root.to_string_lossy().to_string(),
                session_id: SESSION_ID.to_string(),
                relative_path: "/tmp/escape.txt".to_string(),
                stored_name: "copy.bin".to_string(),
            },
        );
        assert!(matches!(
            absolute,
            Err(FileVersionsError::InvalidRelativePath)
        ));

        let parent = restore_version_with_root(
            &store_root,
            RestoreVersionArgs {
                session_dir: session_root.to_string_lossy().to_string(),
                session_id: SESSION_ID.to_string(),
                relative_path: "../escape.txt".to_string(),
                stored_name: "copy.bin".to_string(),
            },
        );
        assert!(matches!(
            parent,
            Err(FileVersionsError::InvalidRelativePath)
        ));

        let mismatch = restore_version_with_root(
            &store_root,
            RestoreVersionArgs {
                session_dir: session_root.to_string_lossy().to_string(),
                session_id: "33333333-3333-4333-8333-333333333333".to_string(),
                relative_path: "safe.txt".to_string(),
                stored_name: "copy.bin".to_string(),
            },
        );
        assert!(matches!(
            mismatch,
            Err(FileVersionsError::SessionMarkerMismatch)
        ));

        let _ = fs::remove_dir_all(store_root);
        let _ = fs::remove_dir_all(session_base);
    }

    #[cfg(unix)]
    #[test]
    fn restore_rejects_symlink_escape() {
        let store_root = temp_dir("symlink-store");
        let session_base = temp_dir("symlink-session");
        let session_root = create_session_dir(&session_base, SESSION_ID);
        let outside = temp_dir("symlink-outside");
        fs::create_dir_all(&outside).unwrap();
        std::os::unix::fs::symlink(&outside, session_root.join("link")).unwrap();
        let session_store = session_store_dir(&store_root, SESSION_ID);
        fs::create_dir_all(&session_store).unwrap();
        fs::write(session_store.join("copy.bin"), b"snapshot").unwrap();

        let result = restore_version_with_root(
            &store_root,
            RestoreVersionArgs {
                session_dir: session_root.to_string_lossy().to_string(),
                session_id: SESSION_ID.to_string(),
                relative_path: "link/escape.txt".to_string(),
                stored_name: "copy.bin".to_string(),
            },
        );
        assert!(matches!(result, Err(FileVersionsError::BehindLink(_))));

        let _ = fs::remove_dir_all(store_root);
        let _ = fs::remove_dir_all(session_base);
        let _ = fs::remove_dir_all(outside);
    }

    #[test]
    fn begin_and_finalize_keeps_only_modified_and_deleted_files() {
        let store_root = temp_dir("begin-finalize-store");
        let session_base = temp_dir("begin-finalize-session");
        let session_root = create_session_dir(&session_base, SESSION_ID);
        fs::write(session_root.join("unchanged.txt"), b"same").unwrap();
        fs::write(session_root.join("modified.txt"), b"before").unwrap();
        fs::write(session_root.join("deleted.txt"), b"remove").unwrap();
        fs::write(session_root.join(".ignored"), b"hidden").unwrap();

        let begin = begin_snapshot_with_root(
            &store_root,
            BeginSnapshotArgs {
                session_dir: session_root.to_string_lossy().to_string(),
                session_id: SESSION_ID.to_string(),
                run_id: RUN_ID.to_string(),
                size_cap_bytes: Some(1024),
            },
        )
        .unwrap();
        assert_eq!(begin.manifest.len(), 3);
        assert!(begin
            .manifest
            .iter()
            .any(|entry| entry.relative_path == "unchanged.txt"));
        assert!(begin
            .manifest
            .iter()
            .any(|entry| entry.relative_path == "modified.txt"));
        assert!(begin
            .manifest
            .iter()
            .any(|entry| entry.relative_path == "deleted.txt"));
        assert!(begin
            .skipped
            .iter()
            .any(|entry| entry.relative_path == ".goodboy" && entry.reason == "dotfile"));

        fs::write(session_root.join("modified.txt"), b"after").unwrap();
        fs::remove_file(session_root.join("deleted.txt")).unwrap();

        let finalize = finalize_snapshot_with_root(
            &store_root,
            FinalizeSnapshotArgs {
                session_dir: session_root.to_string_lossy().to_string(),
                session_id: SESSION_ID.to_string(),
                run_id: RUN_ID.to_string(),
                manifest: begin.manifest,
            },
        )
        .unwrap();

        assert_eq!(finalize.kept.len(), 2);
        assert!(finalize
            .kept
            .iter()
            .any(|entry| entry.relative_path == "modified.txt" && entry.change_kind == "modified"));
        assert!(finalize
            .kept
            .iter()
            .any(|entry| entry.relative_path == "deleted.txt" && entry.change_kind == "deleted"));
        assert!(finalize
            .kept
            .iter()
            .all(|entry| session_store_dir(&store_root, SESSION_ID)
                .join(&entry.stored_name)
                .is_file()));

        let run_dir = run_staging_dir(&store_root, SESSION_ID, RUN_ID);
        assert!(!run_dir.exists());

        let _ = fs::remove_dir_all(store_root);
        let _ = fs::remove_dir_all(session_base);
    }

    #[test]
    fn list_staged_snapshots_reads_manifest_back_for_recovery() {
        let store_root = temp_dir("list-staged-store");
        let session_base = temp_dir("list-staged-session");
        let session_root = create_session_dir(&session_base, SESSION_ID);
        fs::write(session_root.join("tracked.txt"), b"before").unwrap();

        let begin = begin_snapshot_with_root(
            &store_root,
            BeginSnapshotArgs {
                session_dir: session_root.to_string_lossy().to_string(),
                session_id: SESSION_ID.to_string(),
                run_id: RUN_ID.to_string(),
                size_cap_bytes: Some(1024),
            },
        )
        .unwrap();

        let listed = list_staged_snapshots_with_root(&store_root).unwrap();
        assert_eq!(listed.runs.len(), 1);
        let first = listed.runs.first().unwrap();
        assert_eq!(first.session_id, SESSION_ID);
        assert_eq!(first.run_id, RUN_ID);
        assert_eq!(
            first.session_dir,
            crate::util::native_path::canonicalize(&session_root)
                .unwrap()
                .to_string_lossy()
                .to_string()
        );
        assert_eq!(first.manifest.len(), begin.manifest.len());

        fs::write(session_root.join("tracked.txt"), b"after").unwrap();
        let _ = finalize_snapshot_with_root(
            &store_root,
            FinalizeSnapshotArgs {
                session_dir: session_root.to_string_lossy().to_string(),
                session_id: SESSION_ID.to_string(),
                run_id: RUN_ID.to_string(),
                manifest: begin.manifest,
            },
        )
        .unwrap();

        let after_finalize = list_staged_snapshots_with_root(&store_root).unwrap();
        assert_eq!(after_finalize.runs.len(), 0);

        let _ = fs::remove_dir_all(store_root);
        let _ = fs::remove_dir_all(session_base);
    }

    const RUN_ID_2: &str = "44444444-4444-4444-8444-444444444444";
    const OTHER_SESSION_ID: &str = "55555555-5555-4555-8555-555555555555";

    struct Fixture {
        base: PathBuf,
        store: PathBuf,
        session: PathBuf,
    }

    impl Fixture {
        fn new(name: &str) -> Self {
            let base = temp_dir(name);
            let store = base.join("store");
            let session = create_session_dir(&base.join("folder"), SESSION_ID);
            Self {
                base,
                store,
                session,
            }
        }

        fn write(&self, relative: &str, bytes: &[u8]) {
            let path = self.session.join(relative);
            fs::create_dir_all(path.parent().unwrap()).unwrap();
            fs::write(path, bytes).unwrap();
        }

        fn read(&self, relative: &str) -> Vec<u8> {
            fs::read(self.session.join(relative)).unwrap()
        }

        fn begin(&self, run_id: &str) -> BeginSnapshotResult {
            begin_snapshot_with_root(
                &self.store,
                BeginSnapshotArgs {
                    session_dir: self.session.to_string_lossy().to_string(),
                    session_id: SESSION_ID.to_string(),
                    run_id: run_id.to_string(),
                    size_cap_bytes: Some(1024),
                },
            )
            .unwrap()
        }

        fn finalize(
            &self,
            run_id: &str,
            manifest: Vec<SnapshotManifestEntry>,
        ) -> Vec<FinalizedVersion> {
            finalize_snapshot_with_root(
                &self.store,
                FinalizeSnapshotArgs {
                    session_dir: self.session.to_string_lossy().to_string(),
                    session_id: SESSION_ID.to_string(),
                    run_id: run_id.to_string(),
                    manifest,
                },
            )
            .unwrap()
            .kept
        }

        fn restore(&self, relative_path: &str, stored_name: &str) -> Result<(), FileVersionsError> {
            restore_version_with_root(
                &self.store,
                RestoreVersionArgs {
                    session_dir: self.session.to_string_lossy().to_string(),
                    session_id: SESSION_ID.to_string(),
                    relative_path: relative_path.to_string(),
                    stored_name: stored_name.to_string(),
                },
            )
        }

        fn stored_name(kept: &[FinalizedVersion], relative_path: &str) -> String {
            kept.iter()
                .find(|entry| entry.relative_path == relative_path)
                .unwrap()
                .stored_name
                .clone()
        }
    }

    impl Drop for Fixture {
        fn drop(&mut self) {
            let _ = fs::remove_dir_all(&self.base);
        }
    }

    const BINARY: &[u8] = &[0x00, 0xff, 0x10, 0x80, 0x0a, 0x0d, 0xc3, 0x28, 0x00, 0x7f];

    #[cfg(unix)]
    #[test]
    fn restore_never_writes_in_the_file_a_link_leads_to() {
        let fx = Fixture::new("restore-over-link");
        fx.write("notes.txt", b"old notes");
        fx.write("plan.txt", b"plan");
        let begin = fx.begin(RUN_ID);
        fs::remove_file(fx.session.join("notes.txt")).unwrap();
        std::os::unix::fs::symlink("plan.txt", fx.session.join("notes.txt")).unwrap();
        let kept = fx.finalize(RUN_ID, begin.manifest);

        let result = fx.restore("notes.txt", &Fixture::stored_name(&kept, "notes.txt"));

        assert_eq!(
            result.unwrap_err().to_string(),
            "notes.txt wasn't touched: it is a link now"
        );
        assert_eq!(fx.read("plan.txt"), b"plan");
    }

    #[cfg(unix)]
    #[test]
    fn a_turn_ends_and_keeps_its_copies_when_a_folder_became_a_link() {
        let fx = Fixture::new("finalize-behind-link");
        fx.write("docs/plan.txt", b"plan");
        let begin = fx.begin(RUN_ID);
        let moved = fx.base.join("archive");
        fs::rename(fx.session.join("docs"), &moved).unwrap();
        std::os::unix::fs::symlink(&moved, fx.session.join("docs")).unwrap();

        let kept = fx.finalize(RUN_ID, begin.manifest);

        assert_eq!(kept.len(), 1);
        assert_eq!(kept[0].change_kind, "deleted");
        assert_eq!(fs::read(moved.join("plan.txt")).unwrap(), b"plan");
    }

    #[test]
    fn restore_brings_back_the_exact_snapshot_bytes_after_edit_and_delete() {
        let fx = Fixture::new("restore-roundtrip");
        fx.write("notes.txt", b"snapshot text\nline two\n");
        fx.write("assets/blob.bin", BINARY);
        fx.write("kept.txt", b"never touched");

        let begin = fx.begin(RUN_ID);
        fs::write(fx.session.join("notes.txt"), b"agent rewrote everything").unwrap();
        fs::remove_file(fx.session.join("assets/blob.bin")).unwrap();
        let kept = fx.finalize(RUN_ID, begin.manifest);

        assert_eq!(kept.len(), 2);
        fx.restore("notes.txt", &Fixture::stored_name(&kept, "notes.txt"))
            .unwrap();
        fx.restore(
            "assets/blob.bin",
            &Fixture::stored_name(&kept, "assets/blob.bin"),
        )
        .unwrap();

        assert_eq!(fx.read("notes.txt"), b"snapshot text\nline two\n");
        assert_eq!(fx.read("assets/blob.bin"), BINARY);
        assert_eq!(fx.read("kept.txt"), b"never touched");
    }

    #[test]
    fn restore_recreates_a_directory_the_agent_removed() {
        let fx = Fixture::new("restore-parent");
        fx.write("deep/er/still/file.txt", b"buried");

        let begin = fx.begin(RUN_ID);
        fs::remove_dir_all(fx.session.join("deep")).unwrap();
        let kept = fx.finalize(RUN_ID, begin.manifest);

        fx.restore(
            "deep/er/still/file.txt",
            &Fixture::stored_name(&kept, "deep/er/still/file.txt"),
        )
        .unwrap();

        assert_eq!(fx.read("deep/er/still/file.txt"), b"buried");
    }

    #[test]
    fn restore_only_touches_the_requested_file() {
        let fx = Fixture::new("restore-scope");
        fx.write("a.txt", b"a before");
        fx.write("b.txt", b"b before");

        let begin = fx.begin(RUN_ID);
        fs::write(fx.session.join("a.txt"), b"a after").unwrap();
        fs::write(fx.session.join("b.txt"), b"b after").unwrap();
        let kept = fx.finalize(RUN_ID, begin.manifest);

        fx.restore("a.txt", &Fixture::stored_name(&kept, "a.txt"))
            .unwrap();

        assert_eq!(fx.read("a.txt"), b"a before");
        assert_eq!(fx.read("b.txt"), b"b after");
    }

    #[test]
    fn each_snapshot_run_keeps_its_own_restorable_copy() {
        let fx = Fixture::new("restore-two-runs");
        fx.write("f.txt", b"v1");

        let first = fx.begin(RUN_ID);
        fs::write(fx.session.join("f.txt"), b"v2").unwrap();
        let first_kept = fx.finalize(RUN_ID, first.manifest);

        let second = fx.begin(RUN_ID_2);
        fs::write(fx.session.join("f.txt"), b"v3").unwrap();
        let second_kept = fx.finalize(RUN_ID_2, second.manifest);

        let first_name = Fixture::stored_name(&first_kept, "f.txt");
        let second_name = Fixture::stored_name(&second_kept, "f.txt");
        assert_ne!(first_name, second_name);

        fx.restore("f.txt", &first_name).unwrap();
        assert_eq!(fx.read("f.txt"), b"v1");
        fx.restore("f.txt", &second_name).unwrap();
        assert_eq!(fx.read("f.txt"), b"v2");
    }

    #[test]
    fn restore_of_a_missing_copy_fails_and_leaves_the_file_alone() {
        let fx = Fixture::new("restore-missing");
        fx.write("f.txt", b"current");

        let result = fx.restore("f.txt", "no-such-copy.bin");

        assert!(matches!(result, Err(FileVersionsError::StoredCopyMissing)));
        assert_eq!(fx.read("f.txt"), b"current");
    }

    #[test]
    fn restore_refuses_a_stored_name_that_climbs_out_of_the_store() {
        let fx = Fixture::new("restore-stored-name");
        fx.write("f.txt", b"current");
        fs::create_dir_all(&fx.store).unwrap();
        fs::write(fx.store.join("outside.bin"), b"planted").unwrap();

        for hostile in ["../outside.bin", "..", "a/b.bin", "", "   "] {
            let result = fx.restore("f.txt", hostile);
            assert!(
                matches!(result, Err(FileVersionsError::InvalidStoredName)),
                "{hostile:?} must be rejected"
            );
        }
        assert_eq!(fx.read("f.txt"), b"current");
    }

    #[test]
    fn restore_refuses_a_session_id_that_is_not_a_uuid() {
        let fx = Fixture::new("restore-bad-session");
        let result = restore_version_with_root(
            &fx.store,
            RestoreVersionArgs {
                session_dir: fx.session.to_string_lossy().to_string(),
                session_id: "../evil".to_string(),
                relative_path: "f.txt".to_string(),
                stored_name: "copy.bin".to_string(),
            },
        );
        assert!(matches!(result, Err(FileVersionsError::InvalidSessionId)));
    }

    #[test]
    fn delete_version_removes_only_that_copy_and_is_idempotent() {
        let fx = Fixture::new("delete-version");
        fx.write("a.txt", b"a before");
        fx.write("b.txt", b"b before");
        let begin = fx.begin(RUN_ID);
        fs::write(fx.session.join("a.txt"), b"a after").unwrap();
        fs::write(fx.session.join("b.txt"), b"b after").unwrap();
        let kept = fx.finalize(RUN_ID, begin.manifest);
        let a_name = Fixture::stored_name(&kept, "a.txt");
        let b_name = Fixture::stored_name(&kept, "b.txt");
        let delete = |name: &str| {
            delete_version_with_root(
                &fx.store,
                DeleteVersionArgs {
                    session_id: SESSION_ID.to_string(),
                    stored_name: name.to_string(),
                },
            )
        };

        delete(&a_name).unwrap();
        delete(&a_name).unwrap();

        assert!(matches!(
            fx.restore("a.txt", &a_name),
            Err(FileVersionsError::StoredCopyMissing)
        ));
        fx.restore("b.txt", &b_name).unwrap();
        assert_eq!(fx.read("b.txt"), b"b before");
    }

    #[test]
    fn delete_version_refuses_a_stored_name_that_climbs_out_of_the_store() {
        let fx = Fixture::new("delete-stored-name");
        fs::create_dir_all(&fx.store).unwrap();
        fs::write(fx.store.join("outside.bin"), b"planted").unwrap();

        let result = delete_version_with_root(
            &fx.store,
            DeleteVersionArgs {
                session_id: SESSION_ID.to_string(),
                stored_name: "../outside.bin".to_string(),
            },
        );

        assert!(matches!(result, Err(FileVersionsError::InvalidStoredName)));
        assert!(fx.store.join("outside.bin").is_file());
    }

    #[test]
    fn purge_session_removes_that_session_and_leaves_the_others() {
        let fx = Fixture::new("purge-session");
        fx.write("f.txt", b"before");
        let begin = fx.begin(RUN_ID);
        fs::write(fx.session.join("f.txt"), b"after").unwrap();
        let kept = fx.finalize(RUN_ID, begin.manifest);
        let other_dir = session_store_dir(&fx.store, OTHER_SESSION_ID);
        fs::create_dir_all(&other_dir).unwrap();
        fs::write(other_dir.join("other-copy.bin"), b"other session").unwrap();
        let purge = |session_id: &str| {
            purge_session_with_root(
                &fx.store,
                PurgeSessionArgs {
                    session_id: session_id.to_string(),
                },
            )
        };

        purge(SESSION_ID).unwrap();
        purge(SESSION_ID).unwrap();

        assert!(!session_store_dir(&fx.store, SESSION_ID).exists());
        assert!(matches!(
            fx.restore("f.txt", &Fixture::stored_name(&kept, "f.txt")),
            Err(FileVersionsError::StoredCopyMissing)
        ));
        assert_eq!(
            fs::read(other_dir.join("other-copy.bin")).unwrap(),
            b"other session"
        );
    }

    #[test]
    fn purge_session_refuses_ids_that_could_reach_outside_the_store() {
        let fx = Fixture::new("purge-hostile");
        fs::create_dir_all(&fx.store).unwrap();
        fs::write(fx.base.join("sibling.txt"), b"must survive").unwrap();

        for hostile in ["..", "../session", ".", ""] {
            let result = purge_session_with_root(
                &fx.store,
                PurgeSessionArgs {
                    session_id: hostile.to_string(),
                },
            );
            assert!(
                matches!(result, Err(FileVersionsError::InvalidSessionId)),
                "{hostile:?} must be rejected"
            );
        }
        assert!(fx.base.join("sibling.txt").is_file());
        assert!(fx.session.join(".goodboy").join("session.json").is_file());
        assert!(fx.store.is_dir());
    }

    #[test]
    fn begin_skips_oversized_files_and_refuses_a_second_run_with_the_same_id() {
        let fx = Fixture::new("begin-cap");
        fx.write("small.txt", b"ok");
        fx.write("huge.bin", &vec![7u8; 2048]);

        let begin = fx.begin(RUN_ID);

        assert_eq!(begin.manifest.len(), 1);
        assert_eq!(begin.manifest[0].relative_path, "small.txt");
        assert!(begin
            .skipped
            .iter()
            .any(|entry| entry.relative_path == "huge.bin"
                && entry.reason == "too_large"
                && entry.size_bytes == Some(2048)));

        let again = begin_snapshot_with_root(
            &fx.store,
            BeginSnapshotArgs {
                session_dir: fx.session.to_string_lossy().to_string(),
                session_id: SESSION_ID.to_string(),
                run_id: RUN_ID.to_string(),
                size_cap_bytes: Some(1024),
            },
        );
        assert!(matches!(
            again,
            Err(FileVersionsError::StagingAlreadyExists)
        ));
    }

    #[test]
    fn begin_sweeps_a_staging_folder_left_without_a_manifest() {
        let fx = Fixture::new("begin-sweep");
        fx.write("small.txt", b"ok");
        let leaked = run_staging_dir(&fx.store, SESSION_ID, RUN_ID);
        fs::create_dir_all(&leaked).unwrap();
        fs::write(leaked.join("stray.bin"), b"half a copy").unwrap();

        let begin = fx.begin(RUN_ID);

        assert_eq!(begin.manifest.len(), 1);
        assert!(leaked.join(MANIFEST_FILE).is_file());
        assert!(!leaked.join("stray.bin").exists());
    }

    #[test]
    fn a_failed_staging_leaves_no_run_folder_to_block_the_retry() {
        let fx = Fixture::new("begin-clean");
        let run_dir = run_staging_dir(&fx.store, SESSION_ID, RUN_ID);
        fs::create_dir_all(&run_dir).unwrap();
        fs::write(run_dir.join("half.bin"), b"half a copy").unwrap();

        let failed: Result<(), FileVersionsError> = cleaned_on_error(&run_dir, || {
            Err(FileVersionsError::MissingStagedCopy(
                "small.txt".to_string(),
            ))
        });

        assert!(matches!(
            failed,
            Err(FileVersionsError::MissingStagedCopy(_))
        ));
        assert!(!run_dir.exists());
        fx.write("small.txt", b"ok");
        assert_eq!(fx.begin(RUN_ID).manifest.len(), 1);
    }

    #[test]
    fn a_staging_that_succeeded_keeps_its_run_folder() {
        let fx = Fixture::new("begin-keep");
        let run_dir = run_staging_dir(&fx.store, SESSION_ID, RUN_ID);
        fs::create_dir_all(&run_dir).unwrap();

        let kept: Result<u8, FileVersionsError> = cleaned_on_error(&run_dir, || Ok(1));

        assert!(matches!(kept, Ok(1)));
        assert!(run_dir.is_dir());
    }

    fn temp_copies_in(dir: &Path) -> Vec<String> {
        fs::read_dir(dir)
            .unwrap()
            .filter_map(|entry| entry.ok())
            .map(|entry| entry.file_name().to_string_lossy().into_owned())
            .filter(|name| name.ends_with(".tmp"))
            .collect()
    }

    #[test]
    fn a_restore_replaces_the_file_whole_and_leaves_no_temp_copy_behind() {
        let fx = Fixture::new("restore-atomic");
        fx.write("memo.txt", b"after");
        let session_store = session_store_dir(&fx.store, SESSION_ID);
        fs::create_dir_all(&session_store).unwrap();
        fs::write(session_store.join("copy.bin"), b"before").unwrap();

        restore_version_with_root(
            &fx.store,
            RestoreVersionArgs {
                session_dir: fx.session.to_string_lossy().to_string(),
                session_id: SESSION_ID.to_string(),
                relative_path: "memo.txt".to_string(),
                stored_name: "copy.bin".to_string(),
            },
        )
        .unwrap();

        assert_eq!(fs::read(fx.session.join("memo.txt")).unwrap(), b"before");
        assert!(temp_copies_in(&fx.session).is_empty());
    }

    #[test]
    fn a_restore_onto_a_folder_fails_and_leaves_the_folder_and_no_temp_copy() {
        let fx = Fixture::new("restore-onto-folder");
        fx.write("memo/inner.txt", b"keep");
        let session_store = session_store_dir(&fx.store, SESSION_ID);
        fs::create_dir_all(&session_store).unwrap();
        fs::write(session_store.join("copy.bin"), b"before").unwrap();

        let result = restore_version_with_root(
            &fx.store,
            RestoreVersionArgs {
                session_dir: fx.session.to_string_lossy().to_string(),
                session_id: SESSION_ID.to_string(),
                relative_path: "memo".to_string(),
                stored_name: "copy.bin".to_string(),
            },
        );

        assert!(result.is_err());
        assert_eq!(
            fs::read(fx.session.join("memo/inner.txt")).unwrap(),
            b"keep"
        );
        assert!(temp_copies_in(&fx.session).is_empty());
    }

    #[test]
    fn finalize_refuses_a_run_that_was_never_staged_and_duplicate_manifest_paths() {
        let fx = Fixture::new("finalize-guards");
        fx.write("f.txt", b"before");

        let never_staged = finalize_snapshot_with_root(
            &fx.store,
            FinalizeSnapshotArgs {
                session_dir: fx.session.to_string_lossy().to_string(),
                session_id: SESSION_ID.to_string(),
                run_id: RUN_ID.to_string(),
                manifest: Vec::new(),
            },
        );
        assert!(matches!(
            never_staged,
            Err(FileVersionsError::StagingMissing)
        ));

        let begin = fx.begin(RUN_ID);
        let mut doubled = begin.manifest.clone();
        doubled.extend(begin.manifest);
        let duplicate = finalize_snapshot_with_root(
            &fx.store,
            FinalizeSnapshotArgs {
                session_dir: fx.session.to_string_lossy().to_string(),
                session_id: SESSION_ID.to_string(),
                run_id: RUN_ID.to_string(),
                manifest: doubled,
            },
        );
        assert!(matches!(
            duplicate,
            Err(FileVersionsError::DuplicateRelativePath)
        ));
    }

    #[test]
    fn list_staged_snapshots_reports_why_a_run_was_skipped() {
        let fx = Fixture::new("list-skipped");
        let staging = |session: &str, run: &str| {
            let dir = run_staging_dir(&fx.store, session, run);
            fs::create_dir_all(&dir).unwrap();
            dir
        };
        staging(SESSION_ID, RUN_ID);
        let broken = staging(SESSION_ID, RUN_ID_2);
        fs::write(broken.join(MANIFEST_FILE), b"{not json").unwrap();
        let mismatch = staging(OTHER_SESSION_ID, RUN_ID);
        let document = serde_json::json!({
            "sessionDir": "/nowhere",
            "sessionId": SESSION_ID,
            "runId": RUN_ID,
            "manifest": []
        });
        fs::write(
            mismatch.join(MANIFEST_FILE),
            serde_json::to_vec(&document).unwrap(),
        )
        .unwrap();

        let listed = list_staged_snapshots_with_root(&fx.store).unwrap();

        assert!(listed.runs.is_empty());
        let reasons: Vec<(String, String, String)> = listed
            .skipped
            .iter()
            .map(|entry| {
                (
                    entry.session_id.clone(),
                    entry.run_id.clone(),
                    entry.reason.clone(),
                )
            })
            .collect();
        assert_eq!(
            reasons,
            vec![
                (
                    SESSION_ID.to_string(),
                    RUN_ID.to_string(),
                    "manifest_missing".to_string()
                ),
                (
                    SESSION_ID.to_string(),
                    RUN_ID_2.to_string(),
                    "manifest_invalid".to_string()
                ),
                (
                    OTHER_SESSION_ID.to_string(),
                    RUN_ID.to_string(),
                    "manifest_mismatch".to_string()
                ),
            ]
        );
    }

    fn begin_in(fx_store: &Path, session: &Path) -> Result<BeginSnapshotResult, FileVersionsError> {
        begin_snapshot_with_root(
            fx_store,
            BeginSnapshotArgs {
                session_dir: session.to_string_lossy().to_string(),
                session_id: SESSION_ID.to_string(),
                run_id: RUN_ID.to_string(),
                size_cap_bytes: Some(1024),
            },
        )
    }

    #[test]
    fn captures_in_a_fresh_session_folder() {
        let base = temp_dir("fresh-session-folder");
        let session = create_session_dir(&base.join("folder"), SESSION_ID);
        assert!(session.join(".goodboy").is_dir());
        fs::write(session.join("notes.txt"), b"before").unwrap();

        let begin = begin_in(&base.join("store"), &session).unwrap();

        assert_eq!(begin.manifest.len(), 1);
        assert_eq!(begin.manifest[0].relative_path, "notes.txt");
        assert!(begin
            .skipped
            .iter()
            .any(|entry| entry.relative_path == ".goodboy" && entry.reason == "dotfile"));
        let _ = fs::remove_dir_all(base);
    }

    #[test]
    fn captures_in_a_session_folder_with_the_legacy_marker_file() {
        let base = temp_dir("legacy-marker-folder");
        let session = base.join("folder");
        fs::create_dir_all(&session).unwrap();
        let marker = serde_json::json!({
            "sessionId": SESSION_ID,
            "workspaceId": "workspace-1",
            "createdAt": "2026-08-02T00:00:00Z"
        });
        fs::write(
            session.join(".goodboy"),
            serde_json::to_vec(&marker).unwrap(),
        )
        .unwrap();
        fs::write(session.join("notes.txt"), b"before").unwrap();

        let begin = begin_in(&base.join("store"), &session).unwrap();

        assert_eq!(begin.manifest.len(), 1);
        let _ = fs::remove_dir_all(base);
    }

    #[test]
    fn refuses_a_session_folder_with_a_missing_or_broken_marker() {
        let base = temp_dir("broken-marker-folder");
        let session = base.join("folder");
        fs::create_dir_all(&session).unwrap();
        assert!(matches!(
            begin_in(&base.join("store"), &session),
            Err(FileVersionsError::SessionMarkerMissing)
        ));

        fs::create_dir_all(session.join(".goodboy")).unwrap();
        assert!(matches!(
            begin_in(&base.join("store"), &session),
            Err(FileVersionsError::SessionMarkerMissing)
        ));

        fs::write(session.join(".goodboy").join("session.json"), b"{not json").unwrap();
        assert!(matches!(
            begin_in(&base.join("store"), &session),
            Err(FileVersionsError::SessionMarkerInvalid)
        ));
        let _ = fs::remove_dir_all(base);
    }
}
