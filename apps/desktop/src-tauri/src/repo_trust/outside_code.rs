use super::git_config::settings_of;
use super::{common_folder_of, git_dir_of};
use crate::proc::git::{Git, GitError};
use crate::util::native_path::is_windows_text;
use std::path::{Path, PathBuf};

const BRANCH_MARK: &str = "goodboyOutside";
const FOLDER_MARK: &str = "goodboy-outside";
const THIS_REPOSITORY: &str = ".";
const HEAD_FILES: [&str; 3] = ["rebase-merge/head-name", "rebase-apply/head-name", "HEAD"];

struct BranchFacts {
    is_marked: bool,
    remote: Option<String>,
}

fn is_remote_elsewhere(remote: &str, is_windows: bool) -> bool {
    remote.contains("://")
        || remote.contains('@')
        || remote.starts_with('/')
        || (is_windows && is_windows_text(remote))
}

fn is_remote_a_url(remote: &str) -> bool {
    is_remote_elsewhere(remote, cfg!(windows))
}

fn branch_of(git_dir: &Path) -> Option<String> {
    HEAD_FILES.iter().find_map(|file| {
        let text = std::fs::read_to_string(git_dir.join(file)).ok()?;
        let name = text.trim();
        let name = name.strip_prefix("ref: ").unwrap_or(name);
        name.strip_prefix("refs/heads/").map(str::to_string)
    })
}

fn facts_of(common: &Path, branch: &str) -> BranchFacts {
    let settings = settings_of(&common.join("config"));
    let value_of = |name: &str| {
        let key = format!("branch.{branch}.{name}");
        settings
            .iter()
            .rev()
            .find(|setting| setting.key == key)
            .map(|setting| setting.value.trim().to_string())
    };
    BranchFacts {
        is_marked: value_of(&BRANCH_MARK.to_ascii_lowercase()).as_deref() == Some("true"),
        remote: value_of("remote").filter(|remote| !remote.is_empty() && remote != THIS_REPOSITORY),
    }
}

pub(crate) fn is_branch_outside(repo: &Path, branch: &str) -> bool {
    let Some(git_dir) = git_dir_of(repo) else {
        return false;
    };
    let facts = facts_of(&common_folder_of(git_dir), branch);
    facts.is_marked || facts.remote.as_deref().is_some_and(is_remote_a_url)
}

pub(crate) fn is_branch_followed(repo: &Path, branch: &str) -> bool {
    git_dir_of(repo)
        .map(common_folder_of)
        .is_some_and(|common| facts_of(&common, branch).remote.is_some())
}

pub fn holds_outside_code(dir: &Path) -> bool {
    let Some(git_dir) = git_dir_of(dir) else {
        return false;
    };
    let common = common_folder_of(git_dir.clone());
    let facts = branch_of(&git_dir).map(|branch| facts_of(&common, &branch));
    if let Some(facts) = facts {
        if facts.is_marked {
            return true;
        }
        if let Some(remote) = facts.remote {
            return is_remote_a_url(&remote);
        }
    }
    git_dir.join(FOLDER_MARK).exists()
}

pub(crate) fn mark_branch(repo: &Path, branch: &str) -> Result<(), GitError> {
    Git::new()
        .cwd(repo)
        .args([
            "config",
            "--local",
            &format!("branch.{branch}.{BRANCH_MARK}"),
            "true",
        ])
        .stdout()
        .map(|_| ())
}

pub(crate) fn mark_folder(worktree: &Path) -> std::io::Result<()> {
    let git_dir: PathBuf = git_dir_of(worktree)
        .ok_or_else(|| std::io::Error::other("the new folder is not a worktree"))?;
    std::fs::write(git_dir.join(FOLDER_MARK), "")
}

pub(crate) fn unmark_folder(worktree: &Path) -> std::io::Result<()> {
    let Some(git_dir) = git_dir_of(worktree) else {
        return Ok(());
    };
    match std::fs::remove_file(git_dir.join(FOLDER_MARK)) {
        Err(error) if error.kind() != std::io::ErrorKind::NotFound => Err(error),
        _ => Ok(()),
    }
}

pub(crate) fn carry_mark(source: &Path, copy: &Path) -> std::io::Result<()> {
    if !holds_outside_code(source) {
        return Ok(());
    }
    mark_folder(copy)
}

pub(crate) fn keep_mark(dir: &Path) -> Result<(), GitError> {
    let Some(git_dir) = git_dir_of(dir) else {
        return Ok(());
    };
    let Some(branch) = branch_of(&git_dir) else {
        return Ok(());
    };
    let is_marked = facts_of(&common_folder_of(git_dir), &branch).is_marked;
    if is_marked || !holds_outside_code(dir) {
        return Ok(());
    }
    mark_branch(dir, &branch)
}

#[cfg(test)]
mod tests;
