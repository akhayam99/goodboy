use std::collections::HashSet;
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::PoisonError;

use serde::{Deserialize, Serialize};

use super::folder_links::{is_link, put_file, put_link, remove_entry, target_of};
use super::folder_presence::refuse_missing_folder;
use super::folder_store::{
    copy_file_into, derived_uuid, folder_lock, has_staging, load_index, locate_folder, mirror_hash,
    open_folder, stored_name_for, write_json_atomic, FolderPaths, Store,
};
use super::folder_turns::{
    kept_of, read_session_turns, read_turn, require_run_id, require_uuid, ChangeKind, TurnChange,
    TurnKind, TurnManifest,
};
use super::{FileVersionsError, FinalizedVersion};
use crate::util::disk_name::as_the_disk_reads;
use crate::util::path_spelling::{give_spelling, path_on_disk};

const MAX_READ_BYTES: u64 = 2 * 1024 * 1024;

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct FolderCheckArgs {
    pub(super) folder_path: String,
    pub(super) session_id: String,
    pub(super) run_id: String,
    pub(super) relative_paths: Option<Vec<String>>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct FolderCheckResult {
    pub(super) changed_since: Vec<String>,
    pub(super) pending: Vec<String>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct FolderRestoreArgs {
    pub(super) folder_path: String,
    pub(super) session_id: String,
    pub(super) run_id: String,
    pub(super) restore_run_id: String,
    pub(super) relative_paths: Option<Vec<String>>,
    #[serde(default)]
    pub(super) is_forced: bool,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum RestoreStatus {
    Restored,
    ChangedSince,
    NothingToRestore,
    LeftBehindLinks,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct FolderRestoreResult {
    pub(super) status: RestoreStatus,
    pub(super) changed_since: Vec<String>,
    pub(super) left_behind_links: Vec<String>,
    pub(super) turn: Option<TurnManifest>,
    pub(super) kept: Vec<FinalizedVersion>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum ReadSide {
    Before,
    After,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct FolderReadArgs {
    pub(super) folder_path: String,
    pub(super) session_id: String,
    pub(super) run_id: String,
    pub(super) relative_path: String,
    pub(super) side: ReadSide,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum ReadKind {
    Text,
    Binary,
    Missing,
    Unavailable,
    TooLarge,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct FolderReadResult {
    pub(super) kind: ReadKind,
    pub(super) text: Option<String>,
    pub(super) size_bytes: Option<u64>,
}

#[derive(Default)]
struct Current {
    hash: Option<String>,
    size_bytes: Option<u64>,
    held_as: Option<String>,
    link: Option<String>,
}

impl Current {
    fn is_as_before(&self, change: &TurnChange) -> bool {
        self.hash == change.before_hash && self.link == change.before_link
    }

    fn is_changed_since(&self, change: &TurnChange) -> bool {
        self.link.is_some() || (self.hash != change.after_hash && self.hash != change.before_hash)
    }
}

fn current_of(root: &Path, relative_path: &str) -> Result<Current, FileVersionsError> {
    let path = super::resolve_session_path(root, relative_path, false)?;
    let held_as = path_on_disk(root, relative_path);
    let is_spelled_so = held_as.as_deref() == Some(relative_path);
    if is_spelled_so && is_link(&path) {
        return Ok(Current {
            held_as,
            link: Some(target_of(&path)?),
            ..Current::default()
        });
    }
    let metadata = fs::symlink_metadata(&path)
        .ok()
        .filter(|found| is_spelled_so && found.file_type().is_file());
    let Some(metadata) = metadata else {
        return Ok(Current {
            held_as,
            ..Current::default()
        });
    };
    Ok(Current {
        hash: Some(super::hash_file(&path)?),
        size_bytes: Some(metadata.len()),
        held_as,
        link: None,
    })
}

fn are_halves_of_one_rename(root: &Path, left: &TurnChange, right: &TurnChange) -> bool {
    if left.before_hash.is_some() == right.before_hash.is_some() {
        return false;
    }
    let held = path_on_disk(root, &left.relative_path);
    held.is_some() && held == path_on_disk(root, &right.relative_path)
}

fn select<'a>(
    root: &Path,
    turn: &'a TurnManifest,
    relative_paths: &Option<Vec<String>>,
) -> Result<Vec<&'a TurnChange>, FileVersionsError> {
    let Some(paths) = relative_paths else {
        return Ok(turn.changes.iter().collect());
    };
    let mut selected = Vec::new();
    for path in paths {
        let change = turn
            .changes
            .iter()
            .find(|change| &change.relative_path == path)
            .ok_or(FileVersionsError::InvalidRelativePath)?;
        selected.push(change);
    }
    Ok(turn
        .changes
        .iter()
        .filter(|change| {
            paths.contains(&change.relative_path)
                || selected
                    .iter()
                    .any(|chosen| are_halves_of_one_rename(root, chosen, change))
        })
        .collect())
}

fn load_turn(
    folder: &FolderPaths,
    session_id: &str,
    run_id: &str,
) -> Result<TurnManifest, FileVersionsError> {
    read_turn(folder, session_id, run_id)?.ok_or(FileVersionsError::TurnMissing)
}

struct Pending<'a> {
    change: &'a TurnChange,
    current: Current,
}

struct Plan<'a> {
    pending: Vec<Pending<'a>>,
    changed_since: Vec<String>,
    left_behind_links: Vec<String>,
}

fn plan<'a>(
    folder: &FolderPaths,
    changes: Vec<&'a TurnChange>,
) -> Result<Plan<'a>, FileVersionsError> {
    let mut pending = Vec::new();
    let mut changed_since = Vec::new();
    let mut left_behind_links = Vec::new();
    let new_names: HashSet<&str> = changes
        .iter()
        .filter(|change| change.before_hash.is_none())
        .map(|change| change.relative_path.as_str())
        .collect();
    for change in changes {
        let mut current = match current_of(&folder.root, &change.relative_path) {
            Err(FileVersionsError::BehindLink(path)) => {
                left_behind_links.push(path);
                continue;
            }
            found => found?,
        };
        if current.is_as_before(change) {
            continue;
        }
        let named_by_hand = current
            .held_as
            .clone()
            .filter(|held| held != &change.relative_path && !new_names.contains(held.as_str()));
        if let Some(held) = named_by_hand {
            current = current_of(&folder.root, &held)?;
        }
        if current.is_changed_since(change) {
            changed_since.push(change.relative_path.clone());
        }
        pending.push(Pending { change, current });
    }
    Ok(Plan {
        pending,
        changed_since,
        left_behind_links,
    })
}

pub(super) fn check_folder_restore(
    store: &Store,
    args: FolderCheckArgs,
) -> Result<FolderCheckResult, FileVersionsError> {
    require_uuid(&args.session_id, FileVersionsError::InvalidSessionId)?;
    require_run_id(&args.run_id)?;
    let folder = open_folder(store, &args.folder_path)?;
    let turn = load_turn(&folder, &args.session_id, &args.run_id)?;
    let Plan {
        pending,
        changed_since,
        ..
    } = plan(&folder, select(&folder.root, &turn, &args.relative_paths)?)?;
    Ok(FolderCheckResult {
        changed_since,
        pending: pending
            .iter()
            .map(|item| item.change.relative_path.clone())
            .collect(),
    })
}

fn refuse_a_folder_in_the_way(
    folder: &FolderPaths,
    pending: &[Pending<'_>],
) -> Result<(), FileVersionsError> {
    let taken = pending
        .iter()
        .map(|item| &item.change.relative_path)
        .find(|relative| {
            fs::symlink_metadata(folder.root.join(relative)).is_ok_and(|found| found.is_dir())
        });
    match taken {
        Some(relative) => Err(FileVersionsError::FolderInTheWay(relative.clone())),
        None => Ok(()),
    }
}

fn stored_copy(
    store: &Store,
    session_id: &str,
    change: &TurnChange,
) -> Result<Option<PathBuf>, FileVersionsError> {
    let Some(stored_name) = &change.stored_name else {
        return Ok(None);
    };
    if change.is_pruned {
        return Ok(None);
    }
    let name = super::validate_stored_name(stored_name)?;
    let path = store.session_store(session_id).join(name);
    Ok(path.is_file().then_some(path))
}

enum Before {
    Nothing,
    File(PathBuf),
    Link(String),
}

fn before_of(
    store: &Store,
    session_id: &str,
    change: &TurnChange,
) -> Result<Before, FileVersionsError> {
    if let Some(leads_to) = &change.before_link {
        return Ok(Before::Link(leads_to.clone()));
    }
    if change.before_hash.is_none() {
        return Ok(Before::Nothing);
    }
    stored_copy(store, session_id, change)?
        .map(Before::File)
        .ok_or(FileVersionsError::StoredCopyMissing)
}

pub(super) fn restore_folder_turn(
    store: &Store,
    args: FolderRestoreArgs,
) -> Result<FolderRestoreResult, FileVersionsError> {
    require_uuid(&args.session_id, FileVersionsError::InvalidSessionId)?;
    require_run_id(&args.run_id)?;
    require_run_id(&args.restore_run_id)?;
    let folder = open_folder(store, &args.folder_path)?;
    let lock = folder_lock(&folder.key);
    let _guard = lock.lock().unwrap_or_else(PoisonError::into_inner);
    if has_staging(&folder) {
        return Err(FileVersionsError::FolderBusy);
    }
    if folder
        .turn_path(&args.session_id, &args.restore_run_id)
        .exists()
    {
        return Err(FileVersionsError::StagingAlreadyExists);
    }
    refuse_missing_folder(&folder.root, &load_index(&folder)?)?;
    let turn = load_turn(&folder, &args.session_id, &args.run_id)?;
    let Plan {
        pending,
        changed_since,
        left_behind_links,
    } = plan(&folder, select(&folder.root, &turn, &args.relative_paths)?)?;
    if pending.is_empty() {
        let status = match left_behind_links.is_empty() {
            true => RestoreStatus::NothingToRestore,
            false => RestoreStatus::LeftBehindLinks,
        };
        return Ok(FolderRestoreResult {
            status,
            changed_since,
            left_behind_links,
            turn: None,
            kept: Vec::new(),
        });
    }
    refuse_a_folder_in_the_way(&folder, &pending)?;
    if !changed_since.is_empty() && !args.is_forced {
        return Ok(FolderRestoreResult {
            status: RestoreStatus::ChangedSince,
            changed_since,
            left_behind_links,
            turn: None,
            kept: Vec::new(),
        });
    }
    let befores = pending
        .iter()
        .map(|item| before_of(store, &turn.session_id, item.change))
        .collect::<Result<Vec<Before>, FileVersionsError>>()?;
    let session_store = store.session_store(&args.session_id);
    let started_at_ms = crate::util::now_ms();
    let mut kept_copies = Vec::new();
    for item in &pending {
        kept_copies.push(keep_current(
            &folder,
            &session_store,
            &args.restore_run_id,
            item,
        )?);
    }
    let mut applied: Vec<TurnChange> = Vec::new();
    let mut failure: Option<FileVersionsError> = None;
    let mut written: HashSet<&str> = HashSet::new();
    for index in in_safe_order(&pending) {
        let item = &pending[index];
        if let Err(error) = apply_one(&folder, item, &befores[index], &written) {
            failure = Some(error);
            break;
        }
        if !matches!(befores[index], Before::Nothing) {
            written.insert(&item.change.relative_path);
        }
        applied.push(restored_change(item, kept_copies[index].take()));
    }
    applied.sort_by(|left, right| left.relative_path.cmp(&right.relative_path));
    let manifest = TurnManifest {
        version: turn.version,
        session_id: args.session_id.clone(),
        run_id: args.restore_run_id.clone(),
        folder_id: turn.folder_id.clone(),
        folder_path: folder.root.to_string_lossy().into_owned(),
        kind: TurnKind::Restore,
        restores_run_id: Some(args.run_id.clone()),
        started_at_ms,
        finished_at_ms: crate::util::now_ms(),
        changes: applied,
        skipped: Vec::new(),
    };
    if !manifest.changes.is_empty() {
        write_json_atomic(
            &folder.turn_path(&args.session_id, &args.restore_run_id),
            &manifest,
        )?;
    }
    if let Some(error) = failure {
        return Err(error);
    }
    Ok(FolderRestoreResult {
        status: RestoreStatus::Restored,
        changed_since,
        left_behind_links,
        kept: kept_of(&manifest),
        turn: Some(manifest),
    })
}

fn in_safe_order(pending: &[Pending<'_>]) -> Vec<usize> {
    let old_half_of = |index: usize| {
        let item = &pending[index];
        if item.change.before_hash.is_some() {
            return None;
        }
        pending.iter().position(|other| {
            other.change.before_hash.is_some()
                && other.current.held_as.as_deref() == Some(item.change.relative_path.as_str())
        })
    };
    let mut order: Vec<usize> = (0..pending.len()).collect();
    order.sort_by_key(|index| match old_half_of(*index) {
        Some(old) => (old, true),
        None => (*index, false),
    });
    order
}

struct KeptCopy {
    version_id: String,
    stored_name: String,
}

fn keep_current(
    folder: &FolderPaths,
    session_store: &Path,
    restore_run_id: &str,
    item: &Pending<'_>,
) -> Result<Option<KeptCopy>, FileVersionsError> {
    let held = item
        .current
        .held_as
        .as_ref()
        .filter(|_| item.current.hash.is_some());
    let Some(held) = held else {
        return Ok(None);
    };
    let relative = &item.change.relative_path;
    let version_id = derived_uuid(&[restore_run_id, &folder.key, relative]);
    let stored_name = stored_name_for(&version_id, relative)?;
    let source = super::resolve_session_path(&folder.root, held, false)?;
    copy_file_into(&source, &session_store.join(&stored_name), true)?;
    Ok(Some(KeptCopy {
        version_id,
        stored_name,
    }))
}

pub(super) fn is_put_back(root: &Path, relative: &str, written: &HashSet<&str>) -> bool {
    let Some(held) = path_on_disk(root, relative) else {
        return false;
    };
    let reading = as_the_disk_reads(&held);
    written.contains(held.as_str())
        || written.iter().any(|name| {
            as_the_disk_reads(name) == reading
                && path_on_disk(root, name).as_deref() == Some(held.as_str())
        })
}

fn apply_one(
    folder: &FolderPaths,
    item: &Pending<'_>,
    before: &Before,
    written: &HashSet<&str>,
) -> Result<(), FileVersionsError> {
    let relative = &item.change.relative_path;
    if matches!(before, Before::Nothing) {
        if is_put_back(&folder.root, relative, written) {
            return Ok(());
        }
        let target = super::resolve_session_path(&folder.root, relative, false)?;
        return remove_entry(&target);
    }
    if let Some((parents, _)) = relative.rsplit_once('/') {
        give_spelling(&folder.root, parents)?;
    }
    let target = super::resolve_session_path(&folder.root, relative, true)?;
    match before {
        Before::Nothing => {}
        Before::File(source) => put_file(source, &target)?,
        Before::Link(leads_to) => put_link(leads_to, &target)?,
    }
    give_spelling(&folder.root, relative)?;
    Ok(())
}

fn restored_change(item: &Pending<'_>, kept: Option<KeptCopy>) -> TurnChange {
    let had_something = item.current.hash.is_some() || item.current.link.is_some();
    let has_something = item.change.before_hash.is_some() || item.change.before_link.is_some();
    let change = match (had_something, has_something) {
        (false, true) => ChangeKind::Added,
        (true, false) => ChangeKind::Deleted,
        _ => ChangeKind::Modified,
    };
    let (version_id, stored_name) = kept.map(|kept| (kept.version_id, kept.stored_name)).unzip();
    TurnChange {
        relative_path: item.change.relative_path.clone(),
        change,
        before_hash: item.current.hash.clone(),
        after_hash: item.change.before_hash.clone(),
        before_size_bytes: item.current.size_bytes,
        after_size_bytes: item.change.before_size_bytes,
        version_id,
        stored_name,
        is_pruned: false,
        before_link: item.current.link.clone(),
    }
}

fn read_source(path: &Path) -> Result<FolderReadResult, FileVersionsError> {
    let size = fs::metadata(path)?.len();
    if size > MAX_READ_BYTES {
        return Ok(FolderReadResult {
            kind: ReadKind::TooLarge,
            text: None,
            size_bytes: Some(size),
        });
    }
    let bytes = fs::read(path)?;
    let text = String::from_utf8(bytes)
        .ok()
        .filter(|text| !text.contains('\0'));
    let kind = match text {
        Some(_) => ReadKind::Text,
        None => ReadKind::Binary,
    };
    Ok(FolderReadResult {
        kind,
        text,
        size_bytes: Some(size),
    })
}

fn find_after_copy(
    store: &Store,
    folder: &FolderPaths,
    relative_path: &str,
    hash: &str,
) -> Result<Option<PathBuf>, FileVersionsError> {
    let current = match current_of(&folder.root, relative_path) {
        Err(FileVersionsError::BehindLink(_)) => Current::default(),
        found => found?,
    };
    if current.hash.as_deref() == Some(hash) {
        return Ok(Some(super::resolve_session_path(
            &folder.root,
            relative_path,
            false,
        )?));
    }
    let index = load_index(folder)?;
    if let Some(entry) = index.entries.get(relative_path) {
        let mirror = folder.mirror_path(relative_path);
        if mirror.is_file() && mirror_hash(folder, relative_path, entry)? == hash {
            return Ok(Some(mirror));
        }
    }
    let Ok(sessions) = fs::read_dir(folder.turns_dir()) else {
        return Ok(None);
    };
    for session in sessions {
        let session_id = session?.file_name().to_string_lossy().into_owned();
        for turn in read_session_turns(folder, &session_id)? {
            for change in &turn.changes {
                if change.relative_path != relative_path
                    || change.before_hash.as_deref() != Some(hash)
                {
                    continue;
                }
                if let Some(path) = stored_copy(store, &session_id, change)? {
                    return Ok(Some(path));
                }
            }
        }
    }
    Ok(None)
}

pub(super) fn read_folder_version(
    store: &Store,
    args: FolderReadArgs,
) -> Result<FolderReadResult, FileVersionsError> {
    require_uuid(&args.session_id, FileVersionsError::InvalidSessionId)?;
    require_run_id(&args.run_id)?;
    let folder = locate_folder(store, &args.folder_path)?;
    let turn = load_turn(&folder, &args.session_id, &args.run_id)?;
    let change = turn
        .changes
        .iter()
        .find(|change| change.relative_path == args.relative_path)
        .ok_or(FileVersionsError::InvalidRelativePath)?;
    let missing = FolderReadResult {
        kind: ReadKind::Missing,
        text: None,
        size_bytes: None,
    };
    let unavailable = FolderReadResult {
        kind: ReadKind::Unavailable,
        text: None,
        size_bytes: None,
    };
    let source = match args.side {
        ReadSide::Before => {
            if change.before_hash.is_none() {
                return Ok(missing);
            }
            stored_copy(store, &turn.session_id, change)?
        }
        ReadSide::After => {
            let Some(hash) = &change.after_hash else {
                return Ok(missing);
            };
            find_after_copy(store, &folder, &change.relative_path, hash)?
        }
    };
    match source {
        Some(path) => read_source(&path),
        None => Ok(unavailable),
    }
}
