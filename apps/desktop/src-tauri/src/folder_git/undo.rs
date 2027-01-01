use std::path::{Path, PathBuf};

use super::{run, FolderGitError, PlanStart};

struct SavedFile {
    label: &'static str,
    path: PathBuf,
    bytes: Option<Vec<u8>>,
}

impl SavedFile {
    fn read(label: &'static str, path: PathBuf) -> std::io::Result<Self> {
        let bytes = read_if_present(&path)?;
        Ok(Self { label, path, bytes })
    }

    fn restore(&self) -> Option<String> {
        let now = read_if_present(&self.path);
        if now.as_ref().is_ok_and(|found| found == &self.bytes) {
            return None;
        }
        let restored = match self.bytes.as_ref() {
            Some(previous) => std::fs::write(&self.path, previous),
            None => remove_if_present(&self.path),
        };
        restored
            .err()
            .map(|error| format!("restoring {} failed: {error}", self.label))
    }
}

pub(super) struct Undo {
    created_git: bool,
    index: Option<SavedFile>,
    files: Vec<SavedFile>,
    head: Option<String>,
}

fn read_if_present(path: &Path) -> std::io::Result<Option<Vec<u8>>> {
    match std::fs::read(path) {
        Ok(bytes) => Ok(Some(bytes)),
        Err(error) if error.kind() == std::io::ErrorKind::NotFound => Ok(None),
        Err(error) => Err(error),
    }
}

fn remove_if_present(path: &Path) -> std::io::Result<()> {
    match std::fs::remove_file(path) {
        Err(error) if error.kind() != std::io::ErrorKind::NotFound => Err(error),
        _ => Ok(()),
    }
}

pub(super) fn git_files_of(root: &Path) -> Result<(PathBuf, PathBuf), FolderGitError> {
    let raw = run(
        root,
        &[
            "rev-parse",
            "--git-path",
            "index",
            "--git-path",
            "info/exclude",
        ],
    )?;
    let mut lines = raw.lines().map(|line| root.join(line.trim()));
    match (lines.next(), lines.next()) {
        (Some(index), Some(exclude)) => Ok((index, exclude)),
        _ => Err(FolderGitError::Git {
            message: "git did not say where it keeps its files".to_string(),
        }),
    }
}

pub(super) fn head_of(root: &Path) -> Option<String> {
    run(root, &["rev-parse", "--verify", "--quiet", "HEAD^{commit}"])
        .ok()
        .map(|found| found.trim().to_string())
        .filter(|found| !found.is_empty())
}

pub(super) fn parent_of(root: &Path, commit: &str) -> Option<String> {
    let parent = format!("{commit}^");
    run(root, &["rev-parse", "--verify", "--quiet", &parent])
        .ok()
        .map(|found| found.trim().to_string())
        .filter(|found| !found.is_empty())
}

impl Undo {
    pub(super) fn capture(root: &Path, start: PlanStart) -> Result<Self, FolderGitError> {
        let ignore = SavedFile::read(".gitignore", root.join(".gitignore"))?;
        if start == PlanStart::NoGit {
            return Ok(Self {
                created_git: true,
                index: None,
                files: vec![ignore],
                head: None,
            });
        }
        let (index, exclude) = git_files_of(root)?;
        Ok(Self {
            created_git: false,
            index: Some(SavedFile::read("the git index", index)?),
            files: vec![
                SavedFile::read("the list of files git skips", exclude)?,
                ignore,
            ],
            head: head_of(root),
        })
    }

    fn take_back(root: &Path, made: &str) -> Option<String> {
        if head_of(root).as_deref() != Some(made) {
            return None;
        }
        let taken = match parent_of(root, made) {
            Some(parent) => run(root, &["update-ref", "HEAD", &parent, made]),
            None => run(root, &["update-ref", "-d", "HEAD", made]),
        };
        taken
            .err()
            .map(|error| format!("taking the commit back failed: {error}"))
    }

    fn restore_index(&self, root: &Path, head: Option<&str>) -> Option<String> {
        if head == self.head.as_deref() {
            return self.index.as_ref().and_then(SavedFile::restore);
        }
        run(root, &["reset", "--quiet"])
            .err()
            .map(|error| format!("restoring the git index failed: {error}"))
    }

    pub(super) fn apply(
        &self,
        root: &Path,
        made: Option<&str>,
        cause: FolderGitError,
    ) -> FolderGitError {
        let mut failures: Vec<String> = Vec::new();
        failures.extend(made.and_then(|sha| Self::take_back(root, sha)));
        let head = head_of(root);
        if self.created_git && head.is_none() {
            if let Err(error) = std::fs::remove_dir_all(root.join(".git")) {
                if error.kind() != std::io::ErrorKind::NotFound {
                    failures.push(format!("removing .git failed: {error}"));
                }
            }
        }
        if !self.created_git || head.is_some() {
            failures.extend(self.restore_index(root, head.as_deref()));
        }
        failures.extend(self.files.iter().filter_map(SavedFile::restore));
        if failures.is_empty() {
            return cause;
        }
        FolderGitError::RollbackFailed {
            message: format!("{cause}. {} left behind", failures.join(", ")),
        }
    }
}
