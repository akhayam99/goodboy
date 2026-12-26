use super::owner_tree::{diff_of, TempIndex};
use crate::worktree::error::WorktreeError;
use crate::worktree::git::git;
use crate::worktree::signed_commit::{commit_as_person, Committed, TreeCommit};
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
) -> Result<Committed, WorktreeError> {
    let patch = diff_of(cwd, &format!("{fix}^"), fix)?;
    if patch.trim().is_empty() {
        return Ok(Committed::Made(parent.to_string()));
    }
    index.apply(cwd, &patch)?;
    let tree = index.write_tree(cwd)?;
    let authored = authored_of(cwd, fix)?;
    commit_as_person(
        cwd,
        &TreeCommit {
            tree: &tree,
            parent,
            message: &authored.message,
            author_name: &authored.name,
            author_email: &authored.email,
            author_date: &authored.date,
        },
    )
}

fn build(cwd: &Path, head: &str, fixes: &[String]) -> Result<Committed, WorktreeError> {
    let index = TempIndex::new(cwd, "fix-commits")?;
    index.run(cwd, &["read-tree", head])?;
    let mut tip = head.to_string();
    for fix in fixes {
        match commit_onto(cwd, &index, &tip, fix)? {
            Committed::Made(sha) => tip = sha,
            refused => return Ok(refused),
        }
    }
    Ok(Committed::Made(tip))
}

pub(super) fn commits_of(cwd: &Path, head: &str, fixes: &[String]) -> Option<Committed> {
    build(cwd, head, fixes)
        .ok()
        .filter(|made| *made != Committed::Made(head.to_string()))
}
