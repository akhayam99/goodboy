use std::collections::BTreeMap;
use std::path::{Path, PathBuf};
use std::sync::OnceLock;

use regex::Regex;
use serde::{Deserialize, Serialize};

use crate::util::MessageError;

pub(crate) mod trash;

use trash::{
    move_or_copy, move_path, newest_modified_ms, path_bytes, trash_dir_under, unique_in,
    MoveFailure,
};

const IDLE_MS: i64 = 24 * 60 * 60 * 1000;
const RELEASE_DB: &str = "data.db";
const WORKTREE_TRASH_PREFIX: &str = "goodboy-worktree-";

#[derive(Debug, Clone, Copy, Serialize, PartialEq, Eq)]
#[serde(rename_all = "kebab-case")]
pub enum CleanupKind {
    Scratch,
    Snapshot,
    DevCopy,
    BrowserStore,
}

#[derive(Debug, Clone, Copy, Serialize, PartialEq, Eq)]
#[serde(rename_all = "kebab-case")]
pub enum CleanupReason {
    Scratch,
    SnapshotOlder,
    SnapshotOtherName,
    DevCopy,
    BrowserStore,
}

#[derive(Debug, Clone, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct CleanupCandidate {
    pub id: String,
    pub kind: CleanupKind,
    pub name: String,
    pub paths: Vec<String>,
    pub bytes: u64,
    pub modified_at: i64,
    pub reason: CleanupReason,
}

#[derive(Debug, Clone, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct CleanupKept {
    pub name: String,
    pub bytes: u64,
}

#[derive(Debug, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct CleanupScan {
    pub offered: Vec<CleanupCandidate>,
    pub kept: Vec<CleanupKept>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct CleanupMove {
    pub from: String,
    pub to: String,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CleanupTrashRequest {
    pub ids: Vec<String>,
    #[serde(default)]
    pub protected_session_ids: Vec<String>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CleanupRestoreRequest {
    pub moves: Vec<CleanupMove>,
}

#[derive(Debug, Clone, Copy, Serialize, PartialEq, Eq)]
#[serde(rename_all = "kebab-case")]
pub enum CleanupRefusal {
    NotOffered,
    SessionActive,
}

#[derive(Debug, Serialize, PartialEq, Eq)]
#[serde(tag = "status", rename_all = "kebab-case")]
pub enum CleanupOutcome {
    Moved {
        id: String,
        moves: Vec<CleanupMove>,
    },
    Refused {
        id: String,
        reason: CleanupRefusal,
    },
    Failed {
        id: String,
        message: String,
        moved: Vec<CleanupMove>,
        stayed: Vec<String>,
    },
}

#[derive(Debug, Clone, Copy, Serialize, PartialEq, Eq)]
#[serde(rename_all = "kebab-case")]
pub enum CleanupRestoreRefusal {
    NotInTrash,
    UnknownPlace,
    GoneFromTrash,
    PlaceTaken,
}

#[derive(Debug, Serialize, PartialEq, Eq)]
#[serde(tag = "status", rename_all = "kebab-case")]
pub enum CleanupRestoreOutcome {
    Restored {
        path: String,
    },
    Refused {
        path: String,
        reason: CleanupRestoreRefusal,
    },
    Failed {
        path: String,
        message: String,
    },
}

pub(crate) struct CleanupRoots {
    pub data: PathBuf,
    pub live_db_name: String,
    pub home: Option<PathBuf>,
    pub trash: PathBuf,
    pub running_exe: Option<String>,
}

fn file_name_of(path: &Path) -> String {
    path.file_name()
        .and_then(|name| name.to_str())
        .unwrap_or_default()
        .to_string()
}

fn text_of(path: &Path) -> String {
    path.to_string_lossy().into_owned()
}

fn snapshot_pattern() -> &'static Regex {
    static PATTERN: OnceLock<Regex> = OnceLock::new();
    PATTERN.get_or_init(|| {
        Regex::new(r"^(?P<base>.+\.db)\.pre-m(?P<to>\d+)-from-m\d+-(?P<stamp>[0-9TZ]+)\.bak$")
            .expect("the snapshot pattern is valid")
    })
}

fn child_names(dir: &Path) -> Vec<String> {
    let Ok(entries) = std::fs::read_dir(dir) else {
        return Vec::new();
    };
    let mut names: Vec<String> = entries
        .flatten()
        .filter_map(|entry| entry.file_name().into_string().ok())
        .collect();
    names.sort();
    names
}

fn scan_scratch(roots: &CleanupRoots) -> Vec<CleanupCandidate> {
    let scratch = roots.data.join("scratch");
    child_names(&scratch)
        .into_iter()
        .filter(|name| crate::scratch_dir::validate_session_id(name).is_ok())
        .filter_map(|name| {
            let path = scratch.join(&name);
            let meta = std::fs::symlink_metadata(&path).ok()?;
            if !meta.file_type().is_dir() {
                return None;
            }
            Some(CleanupCandidate {
                id: format!("scratch:{name}"),
                kind: CleanupKind::Scratch,
                paths: vec![text_of(&path)],
                bytes: path_bytes(&path),
                modified_at: newest_modified_ms(&path, 0),
                reason: CleanupReason::Scratch,
                name,
            })
        })
        .collect()
}

struct SnapshotFile {
    name: String,
    base: String,
    version: u64,
    stamp: String,
}

fn snapshot_files(roots: &CleanupRoots) -> Vec<SnapshotFile> {
    child_names(&roots.data)
        .into_iter()
        .filter_map(|name| {
            let found = snapshot_pattern().captures(&name)?;
            Some(SnapshotFile {
                base: found["base"].to_string(),
                version: found["to"].parse().ok()?,
                stamp: found["stamp"].to_string(),
                name,
            })
        })
        .collect()
}

fn scan_snapshots(roots: &CleanupRoots) -> Vec<CleanupCandidate> {
    let files = snapshot_files(roots);
    let is_protected_base = |base: &str| base == roots.live_db_name || base == RELEASE_DB;
    let mut newest: BTreeMap<&str, (u64, &str)> = BTreeMap::new();
    for file in files.iter().filter(|file| is_protected_base(&file.base)) {
        let key = (file.version, file.stamp.as_str());
        let entry = newest.entry(file.base.as_str()).or_insert(key);
        if key > *entry {
            *entry = key;
        }
    }
    files
        .iter()
        .filter(|file| {
            newest
                .get(file.base.as_str())
                .is_none_or(|kept| (file.version, file.stamp.as_str()) != *kept)
        })
        .map(|file| {
            let path = roots.data.join(&file.name);
            CleanupCandidate {
                id: format!("snapshot:{}", file.name),
                kind: CleanupKind::Snapshot,
                name: file.name.clone(),
                paths: vec![text_of(&path)],
                bytes: path_bytes(&path),
                modified_at: newest_modified_ms(&path, 0),
                reason: match is_protected_base(&file.base) {
                    true => CleanupReason::SnapshotOlder,
                    false => CleanupReason::SnapshotOtherName,
                },
            }
        })
        .collect()
}

fn dev_copy_stem(name: &str) -> Option<&str> {
    let stem = name
        .strip_suffix("-wal")
        .or_else(|| name.strip_suffix("-shm"))
        .unwrap_or(name);
    let middle = stem.strip_prefix("data.")?.strip_suffix(".db")?;
    (!middle.is_empty()).then_some(stem)
}

fn scan_dev_copies(roots: &CleanupRoots, now_ms: i64) -> Vec<CleanupCandidate> {
    let mut families: BTreeMap<String, Vec<String>> = BTreeMap::new();
    for name in child_names(&roots.data) {
        let Some(stem) = dev_copy_stem(&name) else {
            continue;
        };
        if stem == roots.live_db_name || stem == RELEASE_DB {
            continue;
        }
        families.entry(stem.to_string()).or_default().push(name);
    }
    families
        .into_iter()
        .filter_map(|(stem, names)| {
            let paths: Vec<PathBuf> = names.iter().map(|name| roots.data.join(name)).collect();
            let modified_at = paths
                .iter()
                .map(|path| newest_modified_ms(path, 0))
                .max()
                .unwrap_or(0);
            if now_ms.saturating_sub(modified_at) < IDLE_MS {
                return None;
            }
            Some(CleanupCandidate {
                id: format!("dev-copy:{stem}"),
                kind: CleanupKind::DevCopy,
                name: stem,
                bytes: paths.iter().map(|path| path_bytes(path)).sum(),
                paths: paths.iter().map(|path| text_of(path)).collect(),
                modified_at,
                reason: CleanupReason::DevCopy,
            })
        })
        .collect()
}

pub(crate) fn scan_browser_stores(
    home: &Path,
    running_exe: Option<&str>,
    now_ms: i64,
) -> Vec<CleanupCandidate> {
    let parents = [
        home.join("Library").join("WebKit"),
        home.join("Library").join("Caches"),
    ];
    let mut stores: BTreeMap<String, Vec<PathBuf>> = BTreeMap::new();
    for parent in &parents {
        for name in child_names(parent) {
            if !name.starts_with("goodboy-") || Some(name.as_str()) == running_exe {
                continue;
            }
            let path = parent.join(&name);
            let is_dir = std::fs::symlink_metadata(&path)
                .map(|meta| meta.file_type().is_dir())
                .unwrap_or(false);
            if is_dir {
                stores.entry(name).or_default().push(path);
            }
        }
    }
    stores
        .into_iter()
        .filter_map(|(name, paths)| {
            let modified_at = paths
                .iter()
                .map(|path| newest_modified_ms(path, 2))
                .max()
                .unwrap_or(0);
            if now_ms.saturating_sub(modified_at) < IDLE_MS {
                return None;
            }
            Some(CleanupCandidate {
                id: format!("browser-store:{name}"),
                kind: CleanupKind::BrowserStore,
                bytes: paths.iter().map(|path| path_bytes(path)).sum(),
                paths: paths.iter().map(|path| text_of(path)).collect(),
                modified_at,
                reason: CleanupReason::BrowserStore,
                name,
            })
        })
        .collect()
}

pub(crate) fn scan_kept(roots: &CleanupRoots) -> Vec<CleanupKept> {
    let models = roots.data.join("models");
    child_names(&models)
        .into_iter()
        .map(|name| CleanupKept {
            bytes: path_bytes(&models.join(&name)),
            name,
        })
        .collect()
}

pub(crate) fn scan(roots: &CleanupRoots, now_ms: i64) -> Vec<CleanupCandidate> {
    let mut found = scan_scratch(roots);
    found.extend(scan_snapshots(roots));
    found.extend(scan_dev_copies(roots, now_ms));
    if cfg!(target_os = "macos") {
        if let Some(home) = roots.home.as_deref() {
            found.extend(scan_browser_stores(
                home,
                roots.running_exe.as_deref(),
                now_ms,
            ));
        }
    }
    found
}

fn trash_candidate(roots: &CleanupRoots, candidate: &CleanupCandidate) -> CleanupOutcome {
    trash_candidate_with(roots, candidate, &mut move_or_copy)
}

fn trash_candidate_with(
    roots: &CleanupRoots,
    candidate: &CleanupCandidate,
    mover: &mut dyn FnMut(&Path, &Path) -> Result<(), MoveFailure>,
) -> CleanupOutcome {
    let id = candidate.id.clone();
    if let Err(error) = std::fs::create_dir_all(&roots.trash) {
        return CleanupOutcome::Failed {
            id,
            message: error.to_string(),
            moved: Vec::new(),
            stayed: candidate.paths.clone(),
        };
    }
    let mut moved = Vec::new();
    for (index, from) in candidate.paths.iter().enumerate() {
        let source = Path::new(from);
        let to = unique_in(&roots.trash, &file_name_of(source));
        match mover(source, &to) {
            Ok(()) => moved.push(CleanupMove {
                from: from.clone(),
                to: text_of(&to),
            }),
            Err(failure) => {
                if matches!(failure, MoveFailure::CopiedOriginalLeft(_)) {
                    moved.push(CleanupMove {
                        from: from.clone(),
                        to: text_of(&to),
                    });
                }
                return CleanupOutcome::Failed {
                    id,
                    message: failure.into_error().to_string(),
                    moved,
                    stayed: candidate.paths[index..].to_vec(),
                };
            }
        }
    }
    CleanupOutcome::Moved { id, moves: moved }
}

pub(crate) fn trash_ids(
    roots: &CleanupRoots,
    now_ms: i64,
    request: &CleanupTrashRequest,
) -> Vec<CleanupOutcome> {
    let offered = scan(roots, now_ms);
    request
        .ids
        .iter()
        .map(|id| {
            let Some(candidate) = offered.iter().find(|candidate| &candidate.id == id) else {
                return CleanupOutcome::Refused {
                    id: id.clone(),
                    reason: CleanupRefusal::NotOffered,
                };
            };
            let is_protected = request
                .protected_session_ids
                .iter()
                .any(|session| candidate.id == format!("scratch:{session}"));
            if is_protected {
                return CleanupOutcome::Refused {
                    id: id.clone(),
                    reason: CleanupRefusal::SessionActive,
                };
            }
            trash_candidate(roots, candidate)
        })
        .collect()
}

fn restore_parents(roots: &CleanupRoots) -> Vec<PathBuf> {
    let mut parents = vec![roots.data.clone(), roots.data.join("scratch")];
    if let Some(home) = roots.home.as_deref() {
        parents.push(home.join("Library").join("WebKit"));
        parents.push(home.join("Library").join("Caches"));
    }
    parents
}

fn restore_problem(roots: &CleanupRoots, step: &CleanupMove) -> Option<CleanupRestoreRefusal> {
    let trashed = Path::new(&step.to);
    let original = Path::new(&step.from);
    if trashed.parent() != Some(roots.trash.as_path()) {
        return Some(CleanupRestoreRefusal::NotInTrash);
    }
    let is_known_parent = original
        .parent()
        .is_some_and(|parent| restore_parents(roots).iter().any(|known| known == parent));
    if !is_known_parent {
        return Some(CleanupRestoreRefusal::UnknownPlace);
    }
    if std::fs::symlink_metadata(trashed).is_err() {
        return Some(CleanupRestoreRefusal::GoneFromTrash);
    }
    if std::fs::symlink_metadata(original).is_ok() {
        return Some(CleanupRestoreRefusal::PlaceTaken);
    }
    None
}

pub(crate) fn restore_moves(
    roots: &CleanupRoots,
    request: &CleanupRestoreRequest,
) -> Vec<CleanupRestoreOutcome> {
    request
        .moves
        .iter()
        .map(|step| {
            let path = step.from.clone();
            if let Some(reason) = restore_problem(roots, step) {
                return CleanupRestoreOutcome::Refused { path, reason };
            }
            match move_path(Path::new(&step.to), Path::new(&step.from)) {
                Ok(()) => CleanupRestoreOutcome::Restored { path },
                Err(error) => CleanupRestoreOutcome::Failed {
                    path,
                    message: error.to_string(),
                },
            }
        })
        .collect()
}

pub(crate) fn is_worktree_trash_name(name: &str) -> bool {
    name.starts_with(WORKTREE_TRASH_PREFIX)
}

pub(crate) fn live_roots() -> Option<CleanupRoots> {
    let data = crate::app_paths::data_dir().ok()?;
    let live_db_name = crate::db::resolve_db_path()
        .ok()
        .map(|path| file_name_of(&path))
        .unwrap_or_else(|| RELEASE_DB.to_string());
    let home = dirs::home_dir();
    let trash = trash_dir_under(home.as_deref(), &data);
    let running_exe = std::env::current_exe()
        .ok()
        .map(|path| file_name_of(&path))
        .filter(|name| !name.is_empty());
    Some(CleanupRoots {
        data,
        live_db_name,
        home,
        trash,
        running_exe,
    })
}

fn no_roots() -> MessageError {
    MessageError::Failed("Goodboy's data folder is not available".to_string())
}

fn joined<T>(result: Result<T, tauri::Error>) -> Result<T, MessageError> {
    result.map_err(|error| MessageError::Failed(error.to_string()))
}

#[tauri::command]
pub async fn cleanup_scan() -> Result<CleanupScan, MessageError> {
    let roots = live_roots().ok_or_else(no_roots)?;
    joined(
        tauri::async_runtime::spawn_blocking(move || CleanupScan {
            offered: scan(&roots, crate::util::now_ms()),
            kept: scan_kept(&roots),
        })
        .await,
    )
}

#[tauri::command]
pub async fn cleanup_trash(
    request: CleanupTrashRequest,
) -> Result<Vec<CleanupOutcome>, MessageError> {
    let roots = live_roots().ok_or_else(no_roots)?;
    joined(
        tauri::async_runtime::spawn_blocking(move || {
            trash_ids(&roots, crate::util::now_ms(), &request)
        })
        .await,
    )
}

#[tauri::command]
pub async fn cleanup_restore(
    request: CleanupRestoreRequest,
) -> Result<Vec<CleanupRestoreOutcome>, MessageError> {
    let roots = live_roots().ok_or_else(no_roots)?;
    joined(tauri::async_runtime::spawn_blocking(move || restore_moves(&roots, &request)).await)
}

#[cfg(test)]
mod tests;
