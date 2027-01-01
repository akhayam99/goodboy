use super::error::WorktreeError;
use super::git::git;
use crate::proc::git::END_OF_OPTIONS;
use std::path::Path;

pub(super) fn tip_of(repo_path: &Path, reference: &str) -> Option<String> {
    git(
        repo_path,
        &[
            "rev-parse",
            "--verify",
            "--quiet",
            &format!("{reference}^{{commit}}"),
        ],
    )
    .ok()
    .map(|raw| raw.trim().to_string())
    .filter(|sha| !sha.is_empty())
}

fn has_branch(repo_path: &Path, name: &str) -> bool {
    tip_of(repo_path, &format!("refs/heads/{name}")).is_some()
}

pub(super) struct NewBranch<'a> {
    repo_path: &'a Path,
    name: &'a str,
    made_at: Option<String>,
}

impl<'a> NewBranch<'a> {
    pub(super) fn starting_at(repo_path: &'a Path, name: &'a str, start: &str) -> Self {
        let made_at = (!has_branch(repo_path, name))
            .then(|| tip_of(repo_path, start))
            .flatten();
        Self {
            repo_path,
            name,
            made_at,
        }
    }

    pub(super) fn just_made(repo_path: &'a Path, name: &'a str) -> Self {
        Self {
            repo_path,
            name,
            made_at: tip_of(repo_path, &format!("refs/heads/{name}")),
        }
    }

    pub(super) fn or_undo<T>(self, made: Result<T, WorktreeError>) -> Result<T, WorktreeError> {
        if made.is_err() {
            self.forget();
        }
        made
    }

    fn forget(&self) {
        let tip = tip_of(self.repo_path, &format!("refs/heads/{}", self.name));
        if tip.is_none() || tip != self.made_at {
            return;
        }
        let removed = git(
            self.repo_path,
            &["branch", "--quiet", "-D", END_OF_OPTIONS, self.name],
        );
        crate::logging::note_failure("new branch undo", removed);
    }
}
