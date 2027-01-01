use super::base::{normalized_base, resolve_base};
use super::error::WorktreeError;
use super::git::{commit_exists, git};
use super::many_paths::{counts_since, held_by, tracked_among, LineCounts};
use super::names_on_disk::NamesOnDisk;
use super::snapshot::{dirty_paths, entries_of, SnapshotEntry, SNAPSHOT_FILE_LIMIT};
use serde::{Deserialize, Serialize};
use std::collections::{BTreeMap, BTreeSet, HashMap, HashSet};
use std::path::Path;

const COUNT_LIMIT_BYTES: u64 = 1_048_576;

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TurnBefore {
    pub head: String,
    pub entries: Vec<SnapshotEntry>,
}

#[derive(Debug, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct TurnFile {
    pub path: String,
    pub status: &'static str,
    pub additions: Option<u32>,
    pub deletions: Option<u32>,
}

#[derive(Debug, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct TurnFiles {
    pub own: Vec<TurnFile>,
    pub from_base: Vec<String>,
    pub is_partial: bool,
}

fn split_paths(raw: &str) -> BTreeSet<String> {
    raw.split('\0')
        .filter(|path| !path.is_empty())
        .map(str::to_string)
        .collect()
}

fn committed_paths(cwd: &Path, before_head: &str, head: &str) -> BTreeSet<String> {
    if before_head == head {
        return BTreeSet::new();
    }
    git(cwd, &["diff", "--name-only", "-z", before_head, head])
        .map(|raw| split_paths(&raw))
        .unwrap_or_default()
}

fn branch_own_paths(cwd: &Path, base_branch: Option<&str>) -> Option<BTreeSet<String>> {
    let (_, merge_base) = resolve_base(cwd, normalized_base(base_branch))?;
    git(cwd, &["diff", "--name-only", "-z", &merge_base, "HEAD"])
        .ok()
        .map(|raw| split_paths(&raw))
}

fn dirty_changed(
    cwd: &Path,
    names: &NamesOnDisk,
    before: &TurnBefore,
) -> Result<BTreeSet<String>, WorktreeError> {
    let porcelain = git(
        cwd,
        &["status", "--porcelain=v1", "-z", "--untracked-files=all"],
    )?;
    let before_hashes: BTreeMap<&str, &str> = before
        .entries
        .iter()
        .map(|entry| (entry.path.as_str(), entry.hash.as_str()))
        .collect();
    Ok(entries_of(cwd, names, &dirty_paths(&porcelain))
        .into_iter()
        .filter(|entry| before_hashes.get(entry.path.as_str()) != Some(&entry.hash.as_str()))
        .map(|entry| entry.path)
        .collect())
}

fn untracked_lines(path: &Path) -> Option<u32> {
    let meta = std::fs::symlink_metadata(path).ok()?;
    if !meta.is_file() || meta.len() > COUNT_LIMIT_BYTES {
        return None;
    }
    let bytes = std::fs::read(path).ok()?;
    if bytes.contains(&0) {
        return None;
    }
    Some(String::from_utf8_lossy(&bytes).lines().count() as u32)
}

struct FactsSince<'a> {
    cwd: &'a Path,
    names: &'a NamesOnDisk<'a>,
    existed: HashSet<String>,
    counts: HashMap<String, Option<LineCounts>>,
    tracked: HashSet<String>,
}

impl<'a> FactsSince<'a> {
    fn read(
        cwd: &'a Path,
        names: &'a NamesOnDisk<'a>,
        known_head: Option<&str>,
        before_head: &str,
        paths: &[&str],
    ) -> Self {
        let mut facts = Self {
            cwd,
            names,
            existed: HashSet::new(),
            counts: HashMap::new(),
            tracked: HashSet::new(),
        };
        if let Some(head) = known_head {
            facts.existed = held_by(cwd, head, paths);
            facts.counts = counts_since(cwd, head, paths);
        }
        if !before_head.is_empty() {
            let uncounted: Vec<&str> = paths
                .iter()
                .copied()
                .filter(|path| facts.counted(path).is_none())
                .collect();
            facts.tracked = tracked_among(cwd, &uncounted);
        }
        facts
    }

    fn counted(&self, path: &str) -> Option<LineCounts> {
        self.counts.get(path).copied().flatten()
    }

    fn file(&self, path: &str) -> TurnFile {
        let status = match (self.names.holds_file(path), self.existed.contains(path)) {
            (false, _) => "deleted",
            (true, false) => "added",
            (true, true) => "modified",
        };
        let (additions, deletions) = match self.counted(path) {
            Some((added, removed)) => (Some(added), Some(removed)),
            None if self.tracked.contains(path) => (None, None),
            None => (untracked_lines(&self.cwd.join(path)), Some(0)),
        };
        TurnFile {
            path: path.to_string(),
            status,
            additions,
            deletions,
        }
    }
}

pub(super) fn worktree_turn_files_blocking(
    worktree_path: String,
    before: TurnBefore,
    base_branch: Option<String>,
) -> Result<TurnFiles, WorktreeError> {
    let cwd = Path::new(&worktree_path);
    if !cwd.exists() {
        return Err(WorktreeError::RepoNotFound(worktree_path));
    }
    let head = git(cwd, &["rev-parse", "HEAD"])
        .map(|out| out.trim().to_string())
        .unwrap_or_default();
    let known_head = Some(before.head.as_str())
        .filter(|sha| !sha.is_empty() && (*sha == head || commit_exists(cwd, sha)));
    let committed = known_head.map_or_else(BTreeSet::new, |sha| committed_paths(cwd, sha, &head));
    let names = NamesOnDisk::of(cwd);
    let edited = dirty_changed(cwd, &names, &before)?;
    let branch_own = branch_own_paths(cwd, base_branch.as_deref());
    let mut own_paths: BTreeSet<String> = edited.clone();
    let mut from_base: Vec<String> = Vec::new();
    for path in committed {
        let is_branch_own = branch_own
            .as_ref()
            .is_none_or(|owned| owned.contains(&path));
        if is_branch_own || edited.contains(&path) {
            own_paths.insert(path);
            continue;
        }
        from_base.push(path);
    }
    let is_partial = own_paths.len() > SNAPSHOT_FILE_LIMIT;
    let listed: Vec<&str> = own_paths
        .iter()
        .take(SNAPSHOT_FILE_LIMIT)
        .map(String::as_str)
        .collect();
    let facts = FactsSince::read(cwd, &names, known_head, &before.head, &listed);
    let own = listed.iter().map(|path| facts.file(path)).collect();
    Ok(TurnFiles {
        own,
        from_base,
        is_partial,
    })
}

#[tauri::command]
pub async fn worktree_turn_files(
    worktree_path: String,
    before: TurnBefore,
    base_branch: Option<String>,
) -> Result<TurnFiles, WorktreeError> {
    tauri::async_runtime::spawn_blocking(move || {
        worktree_turn_files_blocking(worktree_path, before, base_branch)
    })
    .await
    .map_err(|e| WorktreeError::Io(std::io::Error::other(e.to_string())))?
}

#[cfg(test)]
mod tests;
