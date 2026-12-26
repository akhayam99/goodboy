use super::owner_tree::{diff_of, TempIndex};
use crate::proc::git::Git;
use crate::worktree::error::WorktreeError;
use crate::worktree::git::git;
use std::path::Path;

struct Authored {
    name: String,
    email: String,
    date: String,
    message: String,
}

fn authored_of(cwd: &Path, commit: &str) -> Result<Authored, WorktreeError> {
    let raw = git(
        cwd,
        &[
            "log",
            "-1",
            "--no-show-signature",
            "--format=%an%x00%ae%x00%aI%x00%B",
            commit,
        ],
    )?;
    let fields: Vec<&str> = raw.splitn(4, '\0').collect();
    let [name, email, date, message] = fields.as_slice() else {
        return Err(WorktreeError::Git {
            message: "the fix commit is unreadable".into(),
        });
    };
    Ok(Authored {
        name: name.to_string(),
        email: email.to_string(),
        date: date.to_string(),
        message: message.to_string(),
    })
}

fn commit_onto(
    cwd: &Path,
    index: &TempIndex,
    parent: &str,
    fix: &str,
) -> Result<String, WorktreeError> {
    let patch = diff_of(cwd, &format!("{fix}^"), fix)?;
    if patch.trim().is_empty() {
        return Ok(parent.to_string());
    }
    index.apply(cwd, &patch)?;
    let tree = index.write_tree(cwd)?;
    let authored = authored_of(cwd, fix)?;
    let created = Git::new()
        .cwd(cwd)
        .args(["commit-tree", &tree, "-p", parent])
        .env("GIT_AUTHOR_NAME", &authored.name)
        .env("GIT_AUTHOR_EMAIL", &authored.email)
        .env("GIT_AUTHOR_DATE", &authored.date)
        .input(authored.message.into_bytes())
        .stdout()?;
    Ok(created.trim().to_string())
}

fn build(cwd: &Path, head: &str, fixes: &[String]) -> Result<String, WorktreeError> {
    let index = TempIndex::new(cwd, "fix-commits")?;
    index.run(cwd, &["read-tree", head])?;
    fixes.iter().try_fold(head.to_string(), |parent, fix| {
        commit_onto(cwd, &index, &parent, fix)
    })
}

pub(super) fn commits_of(cwd: &Path, head: &str, fixes: &[String]) -> Option<String> {
    build(cwd, head, fixes).ok().filter(|tip| tip != head)
}
