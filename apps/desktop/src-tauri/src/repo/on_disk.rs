use std::path::Path;

use crate::proc::git_head::{dirs_of_dot_git, has_ref, is_plain_branch_name, GitDirs};
use crate::proc::ownership::is_owned_by_this_user;

const HEAD_REF: &str = "ref: refs/heads/";
const ORIGIN_REF: &str = "ref: refs/remotes/origin/";
const COMMIT_ID_LENGTH: usize = 40;
const KEYS_FOR_GIT: [&str; 3] = ["worktree", "bare", "repositoryformatversion"];
const PLAIN_VALUES: [&str; 2] = ["bare=false", "repositoryformatversion=0"];
const SECTIONS_FOR_GIT: [&str; 2] = ["[include", "[extensions"];

#[derive(Debug, Clone, PartialEq, Eq)]
pub(super) struct RepoOnDisk {
    pub(super) branch: Option<String>,
    pub(super) has_commit: bool,
    pub(super) default_branch: Option<String>,
}

fn is_plain_line(line: &str) -> bool {
    let line: String = line
        .chars()
        .filter(|letter| !letter.is_whitespace())
        .collect::<String>()
        .to_ascii_lowercase();
    if SECTIONS_FOR_GIT
        .iter()
        .any(|section| line.starts_with(section))
    {
        return false;
    }
    let after_section = line.split_once(']').map_or("", |(_, rest)| rest);
    [line.as_str(), after_section].iter().all(|entry| {
        PLAIN_VALUES.contains(entry) || !KEYS_FOR_GIT.iter().any(|key| entry.starts_with(key))
    })
}

fn has_plain_config(common_dir: &Path) -> bool {
    std::fs::read_to_string(common_dir.join("config"))
        .is_ok_and(|config| config.lines().all(is_plain_line))
}

fn is_file(path: &Path) -> bool {
    std::fs::symlink_metadata(path).is_ok_and(|found| found.is_file())
}

fn is_trusted(root: &Path, dot_git: &Path, dirs: &GitDirs) -> bool {
    [root, dot_git, dirs.head_dir.as_path()]
        .into_iter()
        .all(is_owned_by_this_user)
}

fn is_checkout(dot_git: &Path, dirs: &GitDirs) -> bool {
    (dot_git.is_dir() || dirs.head_dir != dirs.common_dir)
        && is_file(&dirs.head_dir.join("HEAD"))
        && dirs.common_dir.join("objects").is_dir()
        && dirs.common_dir.join("refs").is_dir()
}

fn origin_branch(common_dir: &Path) -> Option<String> {
    let head = std::fs::read_to_string(common_dir.join("refs/remotes/origin/HEAD")).ok()?;
    let name = head.trim().strip_prefix(ORIGIN_REF)?;
    (!name.is_empty()).then(|| name.to_string())
}

fn is_commit_id(text: &str) -> bool {
    text.len() == COMMIT_ID_LENGTH && text.bytes().all(|byte| byte.is_ascii_hexdigit())
}

pub(super) fn read(root: &Path) -> Option<RepoOnDisk> {
    let dot_git = root.join(".git");
    let dirs = dirs_of_dot_git(root, &dot_git)?;
    if !is_checkout(&dot_git, &dirs)
        || !is_trusted(root, &dot_git, &dirs)
        || !has_plain_config(&dirs.common_dir)
    {
        return None;
    }
    let text = std::fs::read_to_string(dirs.head_dir.join("HEAD")).ok()?;
    let head = text.trim();
    let default_branch = origin_branch(&dirs.common_dir);
    if is_commit_id(head) {
        return Some(RepoOnDisk {
            branch: None,
            has_commit: true,
            default_branch,
        });
    }
    let name = head.strip_prefix(HEAD_REF)?;
    if !is_plain_branch_name(name) {
        return None;
    }
    Some(RepoOnDisk {
        branch: Some(name.to_string()),
        has_commit: has_ref(&dirs.common_dir, name),
        default_branch: default_branch.or_else(|| Some(name.to_string())),
    })
}

#[cfg(test)]
mod tests;
