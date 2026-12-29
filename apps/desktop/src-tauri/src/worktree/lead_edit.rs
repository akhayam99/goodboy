use super::base::{default_base_name, resolve_origin_head, KNOWN_DEFAULT_BRANCHES};
use super::error::WorktreeError;
use super::git::git;
use super::status::{current_branch_name, in_progress_operation};
use serde::{Deserialize, Serialize};
use std::path::{Path, PathBuf};
use thiserror::Error;

#[derive(Debug, Error)]
pub enum LeadEditError {
    #[error("{message}")]
    Refused { code: &'static str, message: String },
    #[error("git failed: {message}")]
    Git { message: String },
    #[error("io error: {0}")]
    Io(#[from] std::io::Error),
}

crate::util::impl_error_serialize!(LeadEditError);

impl From<WorktreeError> for LeadEditError {
    fn from(error: WorktreeError) -> Self {
        LeadEditError::Git {
            message: error.to_string(),
        }
    }
}

impl LeadEditError {
    fn kind(&self) -> &'static str {
        match self {
            LeadEditError::Refused { code, .. } => code,
            LeadEditError::Git { .. } => "git",
            LeadEditError::Io(_) => "io",
        }
    }
}

fn refused(code: &'static str, message: impl Into<String>) -> LeadEditError {
    LeadEditError::Refused {
        code,
        message: message.into(),
    }
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LeadEditPartArgs {
    pub file: String,
    pub old_text: String,
    pub new_text: String,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LeadEditApplyArgs {
    pub worktree_path: String,
    pub expected_branch: String,
    pub base_branch: Option<String>,
    pub edit_key: String,
    pub message: String,
    pub edits: Vec<LeadEditPartArgs>,
}

#[derive(Debug, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct LeadEditFileStat {
    pub path: String,
    pub added: u32,
    pub removed: u32,
}

#[derive(Debug, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct LeadEditApplied {
    pub sha: String,
    pub parent_sha: String,
    pub branch: String,
    pub files: Vec<LeadEditFileStat>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LeadEditUndoArgs {
    pub worktree_path: String,
    pub expected_branch: String,
    pub sha: String,
    pub parent_sha: String,
}

#[tauri::command]
pub async fn worktree_lead_edit_apply(
    args: LeadEditApplyArgs,
) -> Result<LeadEditApplied, LeadEditError> {
    tauri::async_runtime::spawn_blocking(move || lead_edit_apply_blocking(args))
        .await
        .map_err(|e| LeadEditError::Io(std::io::Error::other(e.to_string())))?
}

#[tauri::command]
pub async fn worktree_lead_edit_undo(args: LeadEditUndoArgs) -> Result<(), LeadEditError> {
    tauri::async_runtime::spawn_blocking(move || lead_edit_undo_blocking(args))
        .await
        .map_err(|e| LeadEditError::Io(std::io::Error::other(e.to_string())))?
}

fn head_of(root: &Path) -> Result<String, LeadEditError> {
    Ok(git(root, &["rev-parse", "HEAD"])?.trim().to_string())
}

fn guard_branch(root: &Path, expected: &str) -> Result<String, LeadEditError> {
    let Some(branch) = current_branch_name(root) else {
        return Err(refused(
            "detached",
            "the folder is not on a branch, so the edit was not applied",
        ));
    };
    if branch != expected {
        return Err(refused(
            "branch_moved",
            format!("the folder is on {branch} now, not on {expected}"),
        ));
    }
    if in_progress_operation(root).is_some() {
        return Err(refused(
            "operation_in_progress",
            "a merge, rebase or cherry-pick is in progress in that folder",
        ));
    }
    Ok(branch)
}

fn safe_target(root: &Path, file: &str) -> Result<PathBuf, LeadEditError> {
    let relative = Path::new(file);
    let is_plain = !file.is_empty()
        && relative.is_relative()
        && relative
            .components()
            .all(|part| matches!(part, std::path::Component::Normal(_)));
    if !is_plain {
        return Err(refused(
            "bad_path",
            format!("{file} is not inside the folder"),
        ));
    }
    let target = root.join(relative);
    let meta = std::fs::symlink_metadata(&target).map_err(|_| {
        refused(
            "not_tracked",
            format!("{file} does not exist: the app never creates a file"),
        )
    })?;
    if meta.file_type().is_symlink() || !meta.is_file() {
        return Err(refused("bad_path", format!("{file} is not a plain file")));
    }
    Ok(target)
}

fn guard_clean_tracked(root: &Path, file: &str) -> Result<(), LeadEditError> {
    if git(
        root,
        &[
            "--literal-pathspecs",
            "ls-files",
            "--error-unmatch",
            "--",
            file,
        ],
    )
    .is_err()
    {
        return Err(refused(
            "not_tracked",
            format!("{file} is not tracked by git: the app never creates a file"),
        ));
    }
    let status = git(
        root,
        &["--literal-pathspecs", "status", "--porcelain", "--", file],
    )?;
    if !status.trim().is_empty() {
        return Err(refused(
            "not_clean",
            format!("{file} has a change that is not committed yet"),
        ));
    }
    Ok(())
}

struct Staged {
    target: PathBuf,
    file: String,
    original: String,
    next: String,
}

fn has_windows_line_ends(text: &str) -> bool {
    let lines = text.matches('\n').count();
    lines > 0 && lines == text.matches("\r\n").count()
}

fn with_line_ends_of(file: &str, text: &str) -> String {
    match has_windows_line_ends(file) {
        true => text.replace("\r\n", "\n").replace('\n', "\r\n"),
        false => text.to_string(),
    }
}

fn staged_of(root: &Path, edits: &[LeadEditPartArgs]) -> Result<Vec<Staged>, LeadEditError> {
    let mut staged: Vec<Staged> = Vec::new();
    for part in edits {
        let position = staged.iter().position(|found| found.file == part.file);
        let index = match position {
            Some(index) => index,
            None => {
                let target = safe_target(root, &part.file)?;
                guard_clean_tracked(root, &part.file)?;
                let original = std::fs::read(&target)?;
                let original = String::from_utf8(original).map_err(|_| {
                    refused("not_text", format!("{} is not a text file", part.file))
                })?;
                staged.push(Staged {
                    target,
                    file: part.file.clone(),
                    next: original.clone(),
                    original,
                });
                staged.len() - 1
            }
        };
        let entry = &mut staged[index];
        let old_text = with_line_ends_of(&entry.original, &part.old_text);
        let new_text = with_line_ends_of(&entry.original, &part.new_text);
        let count = entry.next.matches(old_text.as_str()).count();
        if count == 0 {
            return Err(refused(
                "stale",
                format!(
                    "the text to replace is not in {} as written: read the file again",
                    part.file
                ),
            ));
        }
        if count > 1 {
            return Err(refused(
                "ambiguous",
                format!(
                    "the text to replace is in {} {count} times: add the words around it",
                    part.file
                ),
            ));
        }
        entry.next = entry.next.replacen(&old_text, &new_text, 1);
    }
    Ok(staged)
}

fn roll_back(root: &Path, staged: &[Staged]) -> Vec<String> {
    let files: Vec<&str> = staged.iter().map(|entry| entry.file.as_str()).collect();
    let mut args = vec!["--literal-pathspecs", "checkout", "HEAD", "--"];
    args.extend(files);
    let _ = git(root, &args);
    staged
        .iter()
        .filter(|entry| {
            std::fs::read(&entry.target).map_or(true, |now| now != entry.original.as_bytes())
        })
        .filter(|entry| std::fs::write(&entry.target, &entry.original).is_err())
        .map(|entry| entry.file.clone())
        .collect()
}

fn write_and_commit(root: &Path, staged: &[Staged], message: &str) -> Result<(), String> {
    for entry in staged {
        std::fs::write(&entry.target, &entry.next)
            .map_err(|error| format!("{} was not written: {error}", entry.file))?;
    }
    let files: Vec<&str> = staged.iter().map(|entry| entry.file.as_str()).collect();
    let mut add = vec!["--literal-pathspecs", "add", "--"];
    add.extend(files.iter().copied());
    let mut commit = vec![
        "--literal-pathspecs",
        "commit",
        "--quiet",
        "-m",
        message,
        "--",
    ];
    commit.extend(files.iter().copied());
    git(root, &add)
        .and_then(|_| git(root, &commit))
        .map(|_| ())
        .map_err(|error| error.to_string())
}

fn normalized_base(base: &str) -> String {
    let base = base.trim();
    let base = base.strip_prefix("refs/heads/").unwrap_or(base);
    let base = base.strip_prefix("refs/remotes/origin/").unwrap_or(base);
    base.strip_prefix("origin/").unwrap_or(base).to_string()
}

fn is_main_checkout(root: &Path) -> bool {
    let dir_of = |flag: &str| {
        git(root, &["rev-parse", "--path-format=absolute", flag])
            .ok()
            .map(|found| found.trim().to_string())
    };
    match (dir_of("--git-dir"), dir_of("--git-common-dir")) {
        (Some(dir), Some(common)) => dir == common,
        _ => false,
    }
}

fn guard_base(root: &Path, branch: &str, given: Option<&str>) -> Result<(), LeadEditError> {
    let detected: Vec<String> = given
        .map(normalized_base)
        .into_iter()
        .chain(resolve_origin_head(root))
        .chain(default_base_name(root, false))
        .filter(|base| !base.is_empty())
        .collect();
    if detected.is_empty() && is_main_checkout(root) {
        return Err(refused(
            "base_unknown",
            "your own folder has no base branch to compare with, so the edit was not applied",
        ));
    }
    let is_base =
        detected.iter().any(|base| base == branch) || KNOWN_DEFAULT_BRANCHES.contains(&branch);
    if is_base {
        return Err(refused(
            "base_branch",
            format!("the folder is on {branch}, the base branch: the edit goes to an agent"),
        ));
    }
    Ok(())
}

fn edit_key_of(raw: &str) -> Result<&str, LeadEditError> {
    let is_plain = !raw.is_empty()
        && raw.len() <= 120
        && raw
            .chars()
            .all(|found| found.is_ascii_alphanumeric() || matches!(found, '-' | '_' | ':'));
    match is_plain {
        true => Ok(raw),
        false => Err(refused("bad_key", "the edit has no usable key")),
    }
}

fn applied_of(
    root: &Path,
    parent_sha: String,
    branch: String,
    staged: &[Staged],
) -> LeadEditApplied {
    let sha = head_of(root).unwrap_or_default();
    let files = stats_of(root, &parent_sha, &sha).unwrap_or_else(|_| {
        staged
            .iter()
            .map(|entry| LeadEditFileStat {
                path: entry.file.clone(),
                added: 0,
                removed: 0,
            })
            .collect()
    });
    LeadEditApplied {
        sha,
        parent_sha,
        branch,
        files,
    }
}

fn earlier_edit_of(root: &Path, branch: &str, trailer: &str) -> Option<LeadEditApplied> {
    let found = git(
        root,
        &[
            "log",
            "-n",
            "200",
            "--format=%H",
            "--fixed-strings",
            &format!("--grep={trailer}"),
            "HEAD",
        ],
    )
    .ok()?;
    let sha = found.lines().next().unwrap_or_default().trim().to_string();
    if sha.is_empty() {
        return None;
    }
    let parent_sha = git(root, &["rev-parse", &format!("{sha}^")])
        .ok()?
        .trim()
        .to_string();
    let files = stats_of(root, &parent_sha, &sha).unwrap_or_default();
    Some(LeadEditApplied {
        sha,
        parent_sha,
        branch: branch.to_string(),
        files,
    })
}

fn stats_of(root: &Path, parent: &str, sha: &str) -> Result<Vec<LeadEditFileStat>, LeadEditError> {
    let raw = git(
        root,
        &[
            "-c",
            "core.quotepath=false",
            "diff",
            "--numstat",
            parent,
            sha,
        ],
    )?;
    Ok(raw
        .lines()
        .filter_map(|line| {
            let mut cells = line.splitn(3, '\t');
            let added = cells.next()?.parse::<u32>().unwrap_or(0);
            let removed = cells.next()?.parse::<u32>().unwrap_or(0);
            let path = cells.next()?.to_string();
            Some(LeadEditFileStat {
                path,
                added,
                removed,
            })
        })
        .collect())
}

pub(super) fn lead_edit_apply_blocking(
    args: LeadEditApplyArgs,
) -> Result<LeadEditApplied, LeadEditError> {
    let root = Path::new(&args.worktree_path);
    if !root.is_dir() {
        return Err(refused("mount_missing", "the folder is not on disk"));
    }
    let branch = guard_branch(root, &args.expected_branch)?;
    guard_base(root, &branch, args.base_branch.as_deref())?;
    let trailer = format!("Goodboy-Lead-Edit: {}", edit_key_of(&args.edit_key)?);
    if let Some(earlier) = earlier_edit_of(root, &branch, &trailer) {
        return Ok(earlier);
    }
    let staged = staged_of(root, &args.edits)?;
    let parent_sha = head_of(root)?;
    let message = format!("{}\n\n{trailer}", args.message);
    if let Err(reason) = write_and_commit(root, &staged, &message) {
        let stuck = roll_back(root, &staged);
        return Err(match stuck.is_empty() {
            true => refused(
                "commit_failed",
                format!("{reason}. The files were put back as they were"),
            ),
            false => refused(
                "restore_failed",
                format!(
                    "{reason}. These files were not put back, check git status: {}",
                    stuck.join(", ")
                ),
            ),
        });
    }
    Ok(applied_of(root, parent_sha, branch, &staged))
}

pub(super) fn lead_edit_undo_blocking(args: LeadEditUndoArgs) -> Result<(), LeadEditError> {
    let root = Path::new(&args.worktree_path);
    if !root.is_dir() {
        return Err(refused("mount_missing", "the folder is not on disk"));
    }
    guard_branch(root, &args.expected_branch)?;
    let head = head_of(root)?;
    let parent = git(root, &["rev-parse", &format!("{}^", args.sha)])
        .map(|found| found.trim().to_string())
        .unwrap_or_default();
    if head != args.sha || parent != args.parent_sha {
        return Err(refused(
            "head_moved",
            "the branch has a newer commit on top of the edit, so it is not undone here",
        ));
    }
    let remotes = git(root, &["branch", "--remotes", "--contains", &args.sha])?;
    if !remotes.trim().is_empty() {
        return Err(refused(
            "pushed",
            "the edit was already pushed, so it is not undone here",
        ));
    }
    let names = git(
        root,
        &["diff", "--name-only", "-z", &args.parent_sha, &args.sha],
    )?;
    let files: Vec<&str> = names.split('\0').filter(|name| !name.is_empty()).collect();
    let mut status = vec!["--literal-pathspecs", "status", "--porcelain", "--"];
    status.extend(files.iter().copied());
    if !git(root, &status)?.trim().is_empty() {
        return Err(refused(
            "not_clean",
            "a file of the edit has a newer change of yours, so it is not undone here",
        ));
    }
    git(root, &["reset", "--soft", &args.parent_sha])
        .map_err(|error| refused("reset_failed", error.to_string()))?;
    let mut restore = vec![
        "--literal-pathspecs",
        "checkout",
        args.parent_sha.as_str(),
        "--",
    ];
    restore.extend(files.iter().copied());
    git(root, &restore).map_err(|error| refused("reset_failed", error.to_string()))?;
    Ok(())
}

#[cfg(test)]
mod tests;
