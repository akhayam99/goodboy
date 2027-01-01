use std::collections::BTreeMap;
use std::path::Path;
use std::time::Duration;

use serde::{Deserialize, Serialize};

use super::secret_contents::{bytes_on_disk, contents_of, read_blobs, HeldKey, SecretHint};
use super::secret_names::{is_likely_secret_to_commit, is_secret_to_commit};
use super::FolderGitError;
use crate::proc::git::Git;
use crate::util::path_groups::path_groups;
use crate::worktree::{TempIndex, WorktreeError};

const HISTORY_TIMEOUT: Duration = Duration::from_secs(300);
const COMMIT_MARK: char = '\u{1}';
const SUBMODULE: &str = "160000";
const LISTED: [&str; 7] = [
    "-c",
    "core.precomposeunicode=false",
    "--literal-pathspecs",
    "ls-files",
    "-s",
    "-z",
    "--",
];

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SecretVersion {
    pub blob: String,
    pub commit: Option<String>,
    pub date: Option<i64>,
    pub title: Option<String>,
    pub held: Option<HeldKey>,
    pub hint: Option<SecretHint>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct HistorySecret {
    pub path: String,
    pub versions: Vec<SecretVersion>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LookedAt {
    pub path: String,
    pub blobs: Vec<String>,
}

impl HistorySecret {
    fn held(&self) -> Option<HeldKey> {
        self.versions.iter().find_map(|version| version.held)
    }

    fn is_looked_at(&self, looked_at: &[LookedAt]) -> bool {
        self.versions
            .iter()
            .all(|version| is_looked_at(looked_at, &self.path, &version.blob))
    }
}

pub(super) fn is_looked_at(looked_at: &[LookedAt], path: &str, blob: &str) -> bool {
    looked_at
        .iter()
        .any(|seen| seen.path == path && seen.blobs.iter().any(|known| known == blob))
}

pub(crate) fn is_secret_path(path: &str) -> bool {
    is_secret_to_commit(path.rsplit('/').next().unwrap_or(path))
}

pub(super) fn needs_a_look(path: &str) -> bool {
    if is_secret_path(path) {
        return true;
    }
    let (folders, name) = path.rsplit_once('/').unwrap_or(("", path));
    is_likely_secret_to_commit(name)
        && !folders
            .split('/')
            .any(crate::reproducible_dirs::is_dependency)
}

fn log(root: &Path, tip: &str, options: &[&str], paths: &[&str]) -> Result<String, FolderGitError> {
    let output = Git::new()
        .cwd(root)
        .env("GIT_OPTIONAL_LOCKS", "0")
        .env("GIT_NO_REPLACE_OBJECTS", "1")
        .env("GIT_LITERAL_PATHSPECS", "1")
        .args([
            "log",
            "-z",
            "-m",
            "--root",
            "--no-renames",
            "--no-show-signature",
        ])
        .args(options)
        .args([tip, "--"])
        .args(paths)
        .timeout(HISTORY_TIMEOUT)
        .output()
        .map_err(|error| FolderGitError::Git {
            message: error.to_string(),
        })?;
    if !output.success() {
        return Err(FolderGitError::Git {
            message: output.stderr_redacted().trim().to_string(),
        });
    }
    Ok(output.stdout_lossy())
}

fn secret_paths(root: &Path, tip: &str) -> Result<Vec<String>, FolderGitError> {
    let raw = log(
        root,
        tip,
        &["--format=", "--name-only", "--diff-filter=A"],
        &[],
    )?;
    let mut found: Vec<String> = raw
        .split('\0')
        .map(|name| name.trim_start_matches('\n'))
        .filter(|name| !name.is_empty() && needs_a_look(name))
        .map(str::to_string)
        .collect();
    found.sort();
    found.dedup();
    Ok(found)
}

type VersionsByPath = BTreeMap<String, Vec<SecretVersion>>;

fn blob_written(row: &str) -> Option<&str> {
    let mut parts = row.trim_start_matches(':').split(' ');
    let (_, mode, _, blob) = (parts.next()?, parts.next()?, parts.next()?, parts.next()?);
    let is_gone = blob.bytes().all(|byte| byte == b'0');
    (mode != SUBMODULE && !is_gone).then_some(blob)
}

fn add_versions(raw: &str, found: &mut VersionsByPath) {
    let mut fields = raw.split('\0');
    let (mut commit, mut date, mut title) = (None, None, None);
    while let Some(field) = fields.next() {
        let field = field.trim_start_matches('\n');
        if let Some(sha) = field.strip_prefix(COMMIT_MARK) {
            commit = Some(sha.to_string());
            date = fields.next().and_then(|found| found.parse().ok());
            title = fields.next().map(str::to_string);
            continue;
        }
        if !field.starts_with(':') {
            continue;
        }
        let (Some(path), Some(blob)) = (fields.next(), blob_written(field)) else {
            continue;
        };
        let Some(versions) = found.get_mut(path) else {
            continue;
        };
        versions.retain(|version| version.blob != blob);
        versions.push(SecretVersion {
            blob: blob.to_string(),
            commit: commit.clone(),
            date,
            title: title.clone(),
            held: None,
            hint: None,
        });
    }
}

pub(crate) fn secrets_in_history(
    root: &Path,
    tip: &str,
) -> Result<Vec<HistorySecret>, FolderGitError> {
    let paths = secret_paths(root, tip)?;
    let mut found: VersionsByPath = paths.iter().cloned().map(|path| (path, vec![])).collect();
    for group in path_groups(&paths) {
        let raw = log(
            root,
            tip,
            &[
                "--full-history",
                "--raw",
                "--no-abbrev",
                "--format=%x01%H%x00%ct%x00%s",
            ],
            &group,
        )?;
        add_versions(&raw, &mut found);
    }
    let blobs: Vec<&str> = found
        .values()
        .flatten()
        .map(|version| version.blob.as_str())
        .collect();
    let contents = read_blobs(root, &blobs)?;
    for version in found.values_mut().flatten() {
        if let Some(read) = contents.get(&version.blob) {
            version.held = read.held;
            version.hint = read.hint;
        }
    }
    Ok(found
        .into_iter()
        .filter(|(_, versions)| !versions.is_empty())
        .map(|(path, versions)| HistorySecret { path, versions })
        .collect())
}

fn blobs_git_would_add(
    root: &Path,
    paths: &[String],
) -> Result<BTreeMap<String, String>, WorktreeError> {
    let index = TempIndex::copy_of_the_real_one(root, "look")?;
    index.note_from_disk(root, paths)?;
    let mut found = BTreeMap::new();
    for group in path_groups(paths) {
        let args = [&LISTED[..], &group[..]].concat();
        for row in index.run(root, &args)?.split('\0') {
            let Some((facts, path)) = row.split_once('\t') else {
                continue;
            };
            if let Some(blob) = facts.split(' ').nth(1) {
                found.insert(path.to_string(), blob.to_string());
            }
        }
    }
    Ok(found)
}

pub(super) fn add_what_waits(
    root: &Path,
    secrets: &mut [HistorySecret],
    is_waiting: impl Fn(&str) -> bool,
) -> Result<(), FolderGitError> {
    let waiting: Vec<String> = secrets
        .iter()
        .filter(|secret| is_waiting(&secret.path))
        .map(|secret| secret.path.clone())
        .collect();
    if waiting.is_empty() {
        return Ok(());
    }
    let blobs = blobs_git_would_add(root, &waiting).map_err(|error| FolderGitError::Git {
        message: error.to_string(),
    })?;
    for secret in secrets.iter_mut().filter(|secret| is_waiting(&secret.path)) {
        let blob = blobs.get(&secret.path).ok_or_else(|| FolderGitError::Git {
            message: format!("git did not read {}", secret.path),
        })?;
        if secret.versions.iter().any(|version| &version.blob == blob) {
            continue;
        }
        let read = contents_of(&bytes_on_disk(&root.join(&secret.path)).unwrap_or_default());
        secret.versions.insert(
            0,
            SecretVersion {
                blob: blob.clone(),
                commit: None,
                date: None,
                title: None,
                held: read.held,
                hint: read.hint,
            },
        );
    }
    Ok(())
}

pub(crate) fn secret_in_history_line(
    secrets: &[HistorySecret],
    looked_at: &[LookedAt],
) -> Option<String> {
    let held = secrets
        .iter()
        .find_map(|secret| secret.held().map(|held| (secret, held)));
    if let Some((secret, held)) = held {
        return Some(format!(
            "{} holds {} and would go online.",
            secret.path,
            held.label()
        ));
    }
    let mut unseen = secrets
        .iter()
        .filter(|secret| !secret.is_looked_at(looked_at));
    let first = &unseen.next()?.path;
    match unseen.count() {
        0 => Some(format!(
            "{first} is in an earlier commit and would go online."
        )),
        more => Some(format!(
            "{first} and {more} more are in earlier commits and would go online."
        )),
    }
}
