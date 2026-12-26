use super::error::WorktreeError;
use super::git::{git, RunGit};
use super::inspect::{canonical_path, common_git_dir_with};
use crate::folder_git::is_secret_name;
use crate::reproducible_dirs::{
    is_rebuilt_at_any_depth, is_rebuilt_dir, is_rebuilt_file, is_rebuilt_inside,
};
use std::path::{Path, PathBuf};

const MAX_COMPARED_ENTRIES: usize = 500;
const MAX_COMPARED_BYTES: u64 = 10 * 1024 * 1024;
const MAX_SAMPLES: usize = 5;
const GOODBOY_DIR: &str = ".goodboy/";
const ATTACHMENTS_DIR: &str = "attachments";
const ATTACHMENTS_ENTRY: &str = ".goodboy/attachments/";

pub(crate) struct IgnoredFilesAtRisk {
    pub(crate) count: u32,
    pub(crate) samples: Vec<String>,
}

struct CompareBudget {
    entries: usize,
    bytes: u64,
}

impl CompareBudget {
    fn spend(&mut self, bytes: u64) -> bool {
        if self.entries == 0 || self.bytes < bytes {
            return false;
        }
        self.entries -= 1;
        self.bytes -= bytes;
        true
    }
}

fn is_rebuilt_path(relative: &str) -> bool {
    let is_dir = relative.ends_with('/');
    let mut folders: Vec<&str> = relative
        .split('/')
        .filter(|part| !part.is_empty())
        .collect();
    let is_in_known_pair = folders
        .windows(2)
        .any(|pair| is_rebuilt_inside(pair[0], pair[1]));
    let name = folders.pop().unwrap_or_default();
    let is_inside_rebuilt = is_in_known_pair || folders.into_iter().any(is_rebuilt_at_any_depth);
    if is_dir {
        return is_inside_rebuilt || is_rebuilt_dir(name);
    }
    !is_secret_name(name) && (is_inside_rebuilt || is_rebuilt_file(name))
}

fn is_attachments_only(worktree_path: &Path, entry: &str) -> bool {
    entry == ATTACHMENTS_ENTRY
        || (entry == GOODBOY_DIR && holds_only_attachments(&worktree_path.join(entry)))
}

fn holds_only_attachments(folder: &Path) -> bool {
    std::fs::read_dir(folder).is_ok_and(|mut entries| {
        entries.all(|entry| entry.is_ok_and(|entry| entry.file_name() == ATTACHMENTS_DIR))
    })
}

fn has_same_content(copy: &Path, original: &Path) -> bool {
    match (std::fs::read(copy), std::fs::read(original)) {
        (Ok(left), Ok(right)) => left == right,
        _ => false,
    }
}

fn holds_nothing_new(copy: &Path, original: Option<&Path>, budget: &mut CompareBudget) -> bool {
    let Ok(meta) = std::fs::symlink_metadata(copy) else {
        return false;
    };
    if meta.file_type().is_symlink() {
        return budget.spend(0);
    }
    if meta.is_dir() {
        if !budget.spend(0) {
            return false;
        }
        let Ok(mut entries) = std::fs::read_dir(copy) else {
            return false;
        };
        return entries.all(|entry| {
            entry.is_ok_and(|entry| {
                let name = entry.file_name();
                let source = original.map(|folder| folder.join(&name));
                holds_nothing_new(&copy.join(&name), source.as_deref(), budget)
            })
        });
    }
    let Some(original) = original else {
        return false;
    };
    let is_same_size = std::fs::symlink_metadata(original)
        .is_ok_and(|source| source.is_file() && source.len() == meta.len());
    meta.is_file() && is_same_size && budget.spend(meta.len()) && has_same_content(copy, original)
}

fn main_checkout_with(worktree_path: &Path, run_git: RunGit<'_>) -> Option<PathBuf> {
    let common = common_git_dir_with(worktree_path, run_git)?;
    if common.file_name()? != ".git" {
        return None;
    }
    let root = common.parent()?.to_path_buf();
    (canonical_path(worktree_path)? != root).then_some(root)
}

fn listed_ignored_with(
    worktree_path: &Path,
    run_git: RunGit<'_>,
) -> Result<Vec<String>, WorktreeError> {
    let raw = run_git(
        worktree_path,
        &[
            "ls-files",
            "--others",
            "--ignored",
            "--exclude-standard",
            "--directory",
            "-z",
        ],
    )?;
    let mut listed: Vec<&str> = raw
        .split_terminator('\0')
        .filter(|line| !line.is_empty())
        .collect();
    listed.sort_unstable();
    Ok(listed
        .iter()
        .enumerate()
        .filter(|(index, entry)| {
            let has_listed_child = entry.ends_with('/')
                && listed
                    .get(index + 1)
                    .is_some_and(|next| next.starts_with(**entry));
            !has_listed_child
        })
        .map(|(_, entry)| entry.to_string())
        .collect())
}

pub(crate) fn ignored_files_at_risk_with(
    worktree_path: &Path,
    run_git: RunGit<'_>,
) -> Option<IgnoredFilesAtRisk> {
    let mut at_risk: Vec<String> = listed_ignored_with(worktree_path, run_git)
        .ok()?
        .into_iter()
        .filter(|entry| !is_rebuilt_path(entry))
        .filter(|entry| !is_attachments_only(worktree_path, entry))
        .collect();
    if !at_risk.is_empty() {
        let main_checkout = main_checkout_with(worktree_path, run_git);
        let mut budget = CompareBudget {
            entries: MAX_COMPARED_ENTRIES,
            bytes: MAX_COMPARED_BYTES,
        };
        at_risk.retain(|entry| {
            let original = main_checkout.as_deref().map(|root| root.join(entry));
            !holds_nothing_new(&worktree_path.join(entry), original.as_deref(), &mut budget)
        });
    }
    at_risk.sort_by(|a, b| a.len().cmp(&b.len()).then_with(|| a.cmp(b)));
    let count = u32::try_from(at_risk.len()).ok()?;
    let samples = at_risk.into_iter().take(MAX_SAMPLES).collect();
    Some(IgnoredFilesAtRisk { count, samples })
}

pub(crate) fn ignored_files_at_risk(worktree_path: &Path) -> Option<IgnoredFilesAtRisk> {
    ignored_files_at_risk_with(worktree_path, &mut |cwd, args| git(cwd, args))
}

#[cfg(test)]
mod tests;
