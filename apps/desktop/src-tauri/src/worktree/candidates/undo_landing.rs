use super::branch_move::{
    ensure_nothing_untracked_in_the_way, move_branch, BranchMove, BranchTarget,
};
use super::journal_path;
use super::owner_tree::{
    branch_of, drop_recovery_trees, owner_tree_now, parse_journal, paths_between, write_journal,
    Journal, APPLIED, COMMITTED, TAKEN_BACK,
};
use crate::worktree::error::WorktreeError;
use crate::worktree::git::{git, is_ancestor, resolve_commit};
use crate::worktree::person_commit::is_online;
use crate::worktree::person_write::{write_in_background, PersonWrite};
use crate::worktree_writer::WriterLeases;
use serde::Serialize;
use std::collections::HashMap;
use std::path::{Path, PathBuf};
use std::time::Duration;
use tauri::{AppHandle, State};

const KEEP_FOR: Duration = Duration::from_secs(30 * 24 * 60 * 60);
const IN_THE_WAY: &str = "files of the fix changed since";

#[derive(Debug, PartialEq, Eq, Serialize)]
#[serde(tag = "kind", rename_all = "camelCase")]
pub enum UndoLandingOutcome {
    Undone,
    ChangedSince,
    CommittedSince,
    Buried,
    Online,
    OtherBranch,
    NotKept,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum LandingNow {
    Files,
    Commit,
}

#[tauri::command]
pub async fn worktree_undo_candidate(
    app: AppHandle,
    leases: State<'_, WriterLeases>,
    worktree_path: String,
    candidate_id: String,
) -> Result<PersonWrite<UndoLandingOutcome>, WorktreeError> {
    let registry = leases.0.clone();
    let path = worktree_path.clone();
    write_in_background(app, registry, path, "person-undo", move || {
        undo_landing(Path::new(&worktree_path), &candidate_id)
    })
    .await
}

#[tauri::command]
pub async fn worktree_candidate_landings(
    worktree_path: String,
    candidate_ids: Vec<String>,
) -> Result<HashMap<String, LandingNow>, WorktreeError> {
    tauri::async_runtime::spawn_blocking(move || {
        landings_now(Path::new(&worktree_path), &candidate_ids)
    })
    .await
    .map_err(|error| WorktreeError::Io(std::io::Error::other(error.to_string())))?
}

struct Undo<'a> {
    cwd: &'a Path,
    id: &'a str,
    journal: PathBuf,
    candidate: String,
    entry: Journal,
}

fn settle(undo: &Undo<'_>) -> Result<UndoLandingOutcome, WorktreeError> {
    let entry = Journal {
        state: TAKEN_BACK.to_string(),
        ..undo.entry.clone()
    };
    write_journal(&undo.journal, &undo.candidate, &entry)?;
    drop_recovery_trees(undo.cwd, undo.id);
    Ok(UndoLandingOutcome::Undone)
}

fn has_tree(cwd: &Path, tree: &str) -> bool {
    git(cwd, &["cat-file", "-t", tree]).is_ok_and(|kind| kind.trim() == "tree")
}

fn undo_commits(undo: &Undo<'_>, tip: &str) -> Result<UndoLandingOutcome, WorktreeError> {
    let target = BranchTarget::capture(undo.cwd)?;
    if !is_ancestor(undo.cwd, tip, &target.head) {
        return Ok(UndoLandingOutcome::NotKept);
    }
    if is_online(undo.cwd, tip)? {
        return Ok(UndoLandingOutcome::Online);
    }
    if target.head != tip {
        return Ok(UndoLandingOutcome::Buried);
    }
    let touched = paths_between(undo.cwd, &undo.entry.head, tip)?;
    let (_, current) = owner_tree_now(undo.cwd, tip, &touched)?;
    if !paths_between(undo.cwd, &current, tip)?.is_empty() {
        return Ok(UndoLandingOutcome::ChangedSince);
    }
    move_branch(BranchMove {
        path: undo.cwd,
        target: &target,
        to: &undo.entry.head,
        in_the_way: IN_THE_WAY,
    })?;
    settle(undo)
}

fn undo_files(undo: &Undo<'_>) -> Result<UndoLandingOutcome, WorktreeError> {
    let Journal { pre, post, .. } = &undo.entry;
    if !has_tree(undo.cwd, pre) || !has_tree(undo.cwd, post) {
        return Ok(UndoLandingOutcome::NotKept);
    }
    let paths = paths_between(undo.cwd, pre, post)?;
    let is_touched = |changed: Vec<String>| changed.iter().any(|path| paths.contains(path));
    let head = resolve_commit(undo.cwd, "HEAD")?;
    if head != undo.entry.head && !is_touched(paths_between(undo.cwd, &head, post)?) {
        return Ok(UndoLandingOutcome::CommittedSince);
    }
    let (owner, current) = owner_tree_now(undo.cwd, &head, &paths)?;
    if is_touched(paths_between(undo.cwd, &current, post)?) {
        return Ok(UndoLandingOutcome::ChangedSince);
    }
    ensure_nothing_untracked_in_the_way(undo.cwd, &|args| owner.run(undo.cwd, args), post, pre)?;
    owner.run(undo.cwd, &["read-tree", "-m", "-u", post, pre])?;
    settle(undo)
}

pub(super) fn undo_landing(cwd: &Path, id: &str) -> Result<UndoLandingOutcome, WorktreeError> {
    if !cwd.is_dir() {
        return Err(WorktreeError::RepoNotFound(
            cwd.to_string_lossy().into_owned(),
        ));
    }
    let journal = journal_path(cwd, id)?;
    let Ok(recorded) = std::fs::read_to_string(&journal) else {
        return Ok(UndoLandingOutcome::NotKept);
    };
    let Ok(entry) = parse_journal(&recorded) else {
        return Ok(UndoLandingOutcome::NotKept);
    };
    if entry.branch != branch_of(cwd) {
        return Ok(UndoLandingOutcome::OtherBranch);
    }
    let undo = Undo {
        cwd,
        id,
        journal,
        candidate: recorded
            .lines()
            .next()
            .unwrap_or_default()
            .trim()
            .to_string(),
        entry,
    };
    match (undo.entry.state.as_str(), undo.entry.tip.as_deref()) {
        (COMMITTED, Some(tip)) => undo_commits(&undo, tip),
        (APPLIED, _) => undo_files(&undo),
        (TAKEN_BACK, _) => Ok(UndoLandingOutcome::Undone),
        _ => Ok(UndoLandingOutcome::NotKept),
    }
}

fn landing_now(
    cwd: &Path,
    head: &str,
    entry: &Journal,
) -> Result<Option<LandingNow>, WorktreeError> {
    if entry.branch != branch_of(cwd) {
        return Ok(None);
    }
    if entry.state == TAKEN_BACK {
        return Ok(Some(match entry.tip {
            Some(_) => LandingNow::Commit,
            None => LandingNow::Files,
        }));
    }
    if let (COMMITTED, Some(tip)) = (entry.state.as_str(), entry.tip.as_deref()) {
        let is_here = is_ancestor(cwd, tip, head) && !is_online(cwd, tip)?;
        return Ok(is_here.then_some(LandingNow::Commit));
    }
    let Journal { pre, post, .. } = entry;
    if entry.state != APPLIED || !has_tree(cwd, pre) || !has_tree(cwd, post) {
        return Ok(None);
    }
    if head == entry.head {
        return Ok(Some(LandingNow::Files));
    }
    let paths = paths_between(cwd, pre, post)?;
    let is_open = paths_between(cwd, head, post)?
        .iter()
        .any(|path| paths.contains(path));
    Ok(is_open.then_some(LandingNow::Files))
}

pub(super) fn landings_now(
    cwd: &Path,
    ids: &[String],
) -> Result<HashMap<String, LandingNow>, WorktreeError> {
    let mut found = HashMap::new();
    if !cwd.is_dir() {
        return Ok(found);
    }
    let head = resolve_commit(cwd, "HEAD")?;
    for id in ids {
        let Ok(recorded) = std::fs::read_to_string(journal_path(cwd, id)?) else {
            continue;
        };
        let Ok(entry) = parse_journal(&recorded) else {
            continue;
        };
        if let Some(landing) = landing_now(cwd, &head, &entry)? {
            found.insert(id.clone(), landing);
        }
    }
    Ok(found)
}

pub(super) fn drop_old_landings(cwd: &Path, journal: &Path) {
    let Some(entries) = journal.parent().and_then(|dir| std::fs::read_dir(dir).ok()) else {
        return;
    };
    for entry in entries.flatten() {
        let path = entry.path();
        let is_old = entry
            .metadata()
            .and_then(|meta| meta.modified())
            .is_ok_and(|at| at.elapsed().is_ok_and(|age| age > KEEP_FOR));
        if !is_old || path.extension().is_none_or(|kind| kind != "journal") {
            continue;
        }
        if let Some(id) = path.file_stem().and_then(|stem| stem.to_str()) {
            drop_recovery_trees(cwd, id);
        }
    }
}
