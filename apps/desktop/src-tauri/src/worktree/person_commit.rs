use super::error::WorktreeError;
use super::git::{git, git_plain_paths, redact_credentials, resolve_commit};
use super::person_write::{write_in_background, PersonWrite};
use super::status::in_progress_operation;
use crate::bootstrap::hash_paths;
use crate::proc::git::Git;
use crate::worktree_writer::WriterLeases;
use serde::{Deserialize, Serialize};
use std::collections::{HashMap, HashSet};
use std::path::Path;
use std::time::Duration;
use tauri::{AppHandle, State};

const HOOKS_DEADLINE: Duration = Duration::from_secs(15 * 60);
const OUTPUT_KEPT: usize = 8 * 1024;
const LITERAL: [&str; 3] = ["--literal-pathspecs", "-c", "core.quotepath=false"];

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UncommittedFile {
    pub path: String,
    pub is_untracked: bool,
    pub content: Option<String>,
}

#[derive(Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct UncommittedFiles {
    pub branch: Option<String>,
    pub head: String,
    pub files: Vec<UncommittedFile>,
    pub is_mid_operation: bool,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CommitFilesArgs {
    pub worktree_path: String,
    pub branch: String,
    pub head: String,
    pub files: Vec<UncommittedFile>,
    pub message: String,
}

#[derive(Debug, PartialEq, Eq, Serialize)]
#[serde(
    tag = "kind",
    rename_all = "camelCase",
    rename_all_fields = "camelCase"
)]
pub enum CommitFilesOutcome {
    Committed { sha: String },
    BranchMoved,
    MidOperation,
    FilesChanged { paths: Vec<String> },
    Refused { output: String },
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UndoCommitArgs {
    pub worktree_path: String,
    pub branch: String,
    pub sha: String,
}

#[derive(Debug, PartialEq, Eq, Serialize)]
#[serde(tag = "kind", rename_all = "camelCase")]
pub enum UndoCommitOutcome {
    Undone,
    BranchMoved,
    Online,
}

#[tauri::command]
pub async fn worktree_uncommitted_files(
    worktree_path: String,
) -> Result<UncommittedFiles, WorktreeError> {
    tauri::async_runtime::spawn_blocking(move || uncommitted_files(Path::new(&worktree_path)))
        .await
        .map_err(|error| WorktreeError::Io(std::io::Error::other(error.to_string())))?
}

#[tauri::command]
pub async fn worktree_commit_files(
    app: AppHandle,
    leases: State<'_, WriterLeases>,
    args: CommitFilesArgs,
) -> Result<PersonWrite<CommitFilesOutcome>, WorktreeError> {
    let path = args.worktree_path.clone();
    let registry = leases.0.clone();
    write_in_background(app, registry, path, "person-commit", move || {
        commit_files(&args)
    })
    .await
}

#[tauri::command]
pub async fn worktree_undo_commit(
    app: AppHandle,
    leases: State<'_, WriterLeases>,
    args: UndoCommitArgs,
) -> Result<PersonWrite<UndoCommitOutcome>, WorktreeError> {
    let path = args.worktree_path.clone();
    let registry = leases.0.clone();
    write_in_background(app, registry, path, "person-undo", move || {
        undo_commit(&args)
    })
    .await
}

fn ensure_worktree(cwd: &Path) -> Result<(), WorktreeError> {
    if cwd.is_dir() {
        return Ok(());
    }
    Err(WorktreeError::RepoNotFound(
        cwd.to_string_lossy().into_owned(),
    ))
}

fn literal(cwd: &Path, args: &[&str]) -> Result<String, WorktreeError> {
    let argv: Vec<&str> = LITERAL.iter().chain(args.iter()).copied().collect();
    git(cwd, &argv)
}

pub(super) fn branch_name(cwd: &Path) -> Option<String> {
    git(cwd, &["symbolic-ref", "-q", "--short", "HEAD"])
        .ok()
        .map(|name| name.trim().to_string())
        .filter(|name| !name.is_empty())
}

struct Status {
    files: Vec<(String, bool)>,
    has_unmerged: bool,
}

fn status_of(cwd: &Path) -> Result<Status, WorktreeError> {
    let raw = git_plain_paths(
        cwd,
        &[
            "-c",
            "status.renames=false",
            "status",
            "--porcelain=v1",
            "-z",
            "--untracked-files=all",
            "--ignore-submodules=dirty",
        ],
    )?;
    let mut files = Vec::new();
    let mut has_unmerged = false;
    for entry in raw.split('\0').filter(|entry| entry.len() > 3) {
        let (state, path) = entry.split_at(2);
        has_unmerged = has_unmerged || state.contains('U') || matches!(state, "AA" | "DD");
        files.push((path[1..].to_string(), state == "??"));
    }
    Ok(Status {
        files,
        has_unmerged,
    })
}

fn submodule_at(folder: &Path) -> Option<String> {
    if !folder.join(".git").exists() {
        return None;
    }
    resolve_commit(folder, "HEAD")
        .ok()
        .map(|sha| format!("160000:{sha}"))
}

fn contents_of(
    cwd: &Path,
    paths: &[String],
) -> Result<HashMap<String, Option<String>>, WorktreeError> {
    let found = hash_paths(cwd, paths).map_err(|error| WorktreeError::Git {
        message: error.to_string(),
    })?;
    Ok(found
        .into_iter()
        .map(|(path, content)| {
            let text = content
                .map(|held| format!("{}:{}", held.mode, held.oid))
                .or_else(|| submodule_at(&cwd.join(&path)));
            (path, text)
        })
        .collect())
}

pub(super) fn uncommitted_files(cwd: &Path) -> Result<UncommittedFiles, WorktreeError> {
    ensure_worktree(cwd)?;
    let status = status_of(cwd)?;
    let paths: Vec<String> = status.files.iter().map(|(path, _)| path.clone()).collect();
    let mut contents = contents_of(cwd, &paths)?;
    Ok(UncommittedFiles {
        branch: branch_name(cwd),
        head: resolve_commit(cwd, "HEAD")?,
        files: status
            .files
            .into_iter()
            .map(|(path, is_untracked)| UncommittedFile {
                content: contents.remove(&path).flatten(),
                path,
                is_untracked,
            })
            .collect(),
        is_mid_operation: status.has_unmerged || in_progress_operation(cwd).is_some(),
    })
}

pub(super) fn is_mid_operation(cwd: &Path) -> Result<bool, WorktreeError> {
    Ok(in_progress_operation(cwd).is_some() || status_of(cwd)?.has_unmerged)
}

pub(super) fn is_at(cwd: &Path, branch: &str, head: &str) -> bool {
    branch_name(cwd).as_deref() == Some(branch)
        && resolve_commit(cwd, "HEAD").ok().as_deref() == Some(head)
}

fn changed_since(now: &UncommittedFiles, wanted: &[UncommittedFile]) -> Vec<String> {
    let held: HashMap<&str, &UncommittedFile> = now
        .files
        .iter()
        .map(|file| (file.path.as_str(), file))
        .collect();
    wanted
        .iter()
        .filter(|file| {
            held.get(file.path.as_str())
                .is_none_or(|found| found.content != file.content)
        })
        .map(|file| file.path.clone())
        .collect()
}

fn kept_output(stdout: &str, stderr: &str) -> String {
    let whole = redact_credentials(format!("{}\n{}", stdout.trim(), stderr.trim()).trim());
    let from = whole.len().saturating_sub(OUTPUT_KEPT);
    let start = (from..whole.len())
        .find(|at| whole.is_char_boundary(*at))
        .unwrap_or(0);
    whole[start..].to_string()
}

fn with_paths<'a>(args: &[&'a str], paths: &[&'a str]) -> Vec<&'a str> {
    args.iter().chain(paths.iter()).copied().collect()
}

pub(super) fn commit_files(args: &CommitFilesArgs) -> Result<CommitFilesOutcome, WorktreeError> {
    let cwd = Path::new(&args.worktree_path);
    ensure_worktree(cwd)?;
    if args.files.is_empty() || args.message.trim().is_empty() {
        return Err(WorktreeError::Git {
            message: "a commit needs a message and at least one file".into(),
        });
    }
    let now = uncommitted_files(cwd)?;
    if now.is_mid_operation {
        return Ok(CommitFilesOutcome::MidOperation);
    }
    let changed = changed_since(&now, &args.files);
    if !changed.is_empty() {
        return Ok(CommitFilesOutcome::FilesChanged { paths: changed });
    }
    if !is_at(cwd, &args.branch, &args.head) {
        return Ok(CommitFilesOutcome::BranchMoved);
    }
    let paths: Vec<&str> = args.files.iter().map(|file| file.path.as_str()).collect();
    let wanted: HashSet<&str> = paths.iter().copied().collect();
    let untracked: Vec<&str> = now
        .files
        .iter()
        .filter(|file| file.is_untracked && wanted.contains(file.path.as_str()))
        .map(|file| file.path.as_str())
        .collect();
    if !untracked.is_empty() {
        literal(
            cwd,
            &with_paths(&["add", "--intent-to-add", "--"], &untracked),
        )?;
    }
    let output = Git::new()
        .cwd(cwd)
        .args(LITERAL)
        .args(["commit", "--only", "--cleanup=whitespace", "--file=-", "--"])
        .args(&paths)
        .env("GIT_EDITOR", "true")
        .login_env()
        .batch_auth()
        .timeout(HOOKS_DEADLINE)
        .input(args.message.trim().as_bytes().to_vec())
        .output();
    let sha = resolve_commit(cwd, "HEAD")?;
    let is_done = output.as_ref().is_ok_and(|done| done.success()) && sha != args.head;
    if is_done {
        return Ok(CommitFilesOutcome::Committed { sha });
    }
    if !untracked.is_empty() && sha == args.head {
        crate::logging::note_failure(
            "intent to add reset",
            literal(cwd, &with_paths(&["reset", "--quiet", "--"], &untracked)),
        );
    }
    Ok(CommitFilesOutcome::Refused {
        output: match output {
            Ok(done) => kept_output(&done.stdout_lossy(), &done.stderr_redacted()),
            Err(error) => error.to_string(),
        },
    })
}

pub(super) fn is_online(cwd: &Path, sha: &str) -> Result<bool, WorktreeError> {
    Ok(!git(
        cwd,
        &[
            "for-each-ref",
            "--count=1",
            "--contains",
            sha,
            "refs/remotes",
        ],
    )?
    .trim()
    .is_empty())
}

pub(super) fn undo_commit(args: &UndoCommitArgs) -> Result<UndoCommitOutcome, WorktreeError> {
    let cwd = Path::new(&args.worktree_path);
    ensure_worktree(cwd)?;
    let sha = resolve_commit(cwd, &args.sha)?;
    if !is_at(cwd, &args.branch, &sha) || in_progress_operation(cwd).is_some() {
        return Ok(UndoCommitOutcome::BranchMoved);
    }
    if is_online(cwd, &sha)? {
        return Ok(UndoCommitOutcome::Online);
    }
    let parent = resolve_commit(cwd, &format!("{sha}^"))?;
    let touched = git_plain_paths(
        cwd,
        &[
            "diff-tree",
            "-r",
            "-z",
            "--name-only",
            "--no-renames",
            &parent,
            &sha,
        ],
    )?;
    let paths: Vec<&str> = touched
        .split('\0')
        .filter(|path| !path.is_empty())
        .collect();
    let set_index = |commit: &str| match paths.is_empty() {
        true => Ok(String::new()),
        false => literal(
            cwd,
            &with_paths(&["reset", "--quiet", commit, "--"], &paths),
        ),
    };
    set_index(&parent)?;
    let moved = git(
        cwd,
        &[
            "update-ref",
            "-m",
            "goodboy: undo commit",
            &format!("refs/heads/{}", args.branch),
            &parent,
            &sha,
        ],
    );
    if let Err(error) = moved {
        crate::logging::note_failure("undo commit index", set_index(&sha));
        return Err(error);
    }
    Ok(UndoCommitOutcome::Undone)
}

#[cfg(test)]
mod tests;
