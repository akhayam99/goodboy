pub(crate) mod history;
mod plan;
mod publish_commit;
mod publish_entries;
pub(crate) mod publish_plan;
mod secret_contents;
mod secret_names;
mod undo;

use std::collections::BTreeSet;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicU64, Ordering};

use serde::{Deserialize, Serialize};
use thiserror::Error;

use crate::proc::git::Git;
use crate::repo::{has_commit, repo_state, RepoState};

pub use plan::PlanEntry;
pub(crate) use secret_names::{is_likely_secret_name, is_secret_name};
use undo::Undo;

const DEFAULT_BRANCH: &str = "main";
const FIRST_COMMIT_MESSAGE: &str = "Initial commit";
const FALLBACK_AUTHOR_NAME: &str = "Goodboy";
const FALLBACK_AUTHOR_EMAIL: &str = "goodboy@localhost";
const GOODBOY_IGNORE: &str = crate::ignore_file::GOODBOY_IGNORE_ENTRY;

static SCRATCH_SEQUENCE: AtomicU64 = AtomicU64::new(0);

#[derive(Debug, Error)]
pub enum FolderGitError {
    #[error("folder not found: {0}")]
    NotFound(String),
    #[error("{code}")]
    Refused { code: &'static str },
    #[error("{0} is already tracked with git")]
    AlreadyTracked(String),
    #[error("this folder is inside the git repository at {0}")]
    InsideRepository(String),
    #[error("{0} is not a path Goodboy offered to put in the first commit")]
    UnknownEntry(String),
    #[error("git still does not leave out {0}, so the first commit would carry it")]
    IgnoreNotApplied(String),
    #[error(
        "{0} looks like it holds secrets and was about to be committed. Nothing was committed"
    )]
    SecretStaged(String),
    #[error("{0}")]
    SecretInHistory(String),
    #[error("{0}")]
    HoldsKey(String),
    #[error("{0}")]
    NotReady(String),
    #[error("Git has no name and email for this commit. Write them, then retry.")]
    AuthorMissing,
    #[error("There are no files to publish yet.")]
    NothingToPublish,
    #[error("The files changed since you looked. Check the list, then press Publish.")]
    ListChanged,
    #[error("The .gitignore here is a link, so git does not read it. Put a file in its place, then retry.")]
    IgnoreIsLink,
    #[error("{message}")]
    RollbackFailed { message: String },
    #[error("git failed: {message}")]
    Git { message: String },
    #[error("io error: {0}")]
    Io(#[from] std::io::Error),
}

crate::util::impl_error_serialize!(FolderGitError);

impl FolderGitError {
    fn kind(&self) -> &'static str {
        match self {
            FolderGitError::NotFound(_) => "not_found",
            FolderGitError::Refused { code } => code,
            FolderGitError::AlreadyTracked(_) => "already_tracked",
            FolderGitError::InsideRepository(_) => "inside_repository",
            FolderGitError::UnknownEntry(_) => "unknown_entry",
            FolderGitError::IgnoreNotApplied(_) => "ignore_not_applied",
            FolderGitError::SecretStaged(_) => "secret_staged",
            FolderGitError::SecretInHistory(_) => "secret_in_history",
            FolderGitError::HoldsKey(_) => "holds_key",
            FolderGitError::NotReady(_) => "not_ready",
            FolderGitError::AuthorMissing => "author_missing",
            FolderGitError::NothingToPublish => "nothing_to_publish",
            FolderGitError::ListChanged => "list_changed",
            FolderGitError::IgnoreIsLink => "ignore_is_link",
            FolderGitError::RollbackFailed { .. } => "rollback_failed",
            FolderGitError::Git { .. } => "git",
            FolderGitError::Io(_) => "io",
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum PlanStart {
    NoGit,
    NoCommits,
    Changes,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CommitAuthor {
    pub name: String,
    pub email: String,
    pub is_fallback: bool,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct FirstCommitPlan {
    pub root_path: String,
    pub start: PlanStart,
    pub branch: String,
    pub author: CommitAuthor,
    pub entries: Vec<PlanEntry>,
    pub has_ignore_file: bool,
    pub secrets_in_history: Vec<String>,
    pub nested: Vec<String>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct FirstCommitArgs {
    pub path: String,
    #[serde(default)]
    pub include: Vec<String>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct FirstCommit {
    pub root_path: String,
    pub branch: String,
    pub commit: String,
    pub files: u32,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum ProbeState {
    None,
    Empty,
    Tracked,
    Above,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct FolderGitProbe {
    pub path: String,
    pub state: ProbeState,
    pub root_path: Option<String>,
    pub branch: Option<String>,
    pub commit_count: u32,
    pub remote_url: Option<String>,
    pub has_remote_branch: bool,
}

async fn blocking<T, F>(work: F) -> Result<T, FolderGitError>
where
    T: Send + 'static,
    F: FnOnce() -> Result<T, FolderGitError> + Send + 'static,
{
    tauri::async_runtime::spawn_blocking(work)
        .await
        .map_err(|error| FolderGitError::Io(std::io::Error::other(error.to_string())))?
}

#[tauri::command]
pub async fn folder_git_first_commit_plan(path: String) -> Result<FirstCommitPlan, FolderGitError> {
    blocking(move || first_commit_plan_blocking(&path)).await
}

#[tauri::command]
pub async fn folder_git_make_first_commit(
    args: FirstCommitArgs,
) -> Result<FirstCommit, FolderGitError> {
    blocking(move || make_first_commit_blocking(&args)).await
}

#[tauri::command]
pub async fn folder_git_author_name(path: String) -> Result<Option<String>, FolderGitError> {
    blocking(move || author_name_blocking(&path)).await
}

pub(crate) fn author_name_blocking(path: &str) -> Result<Option<String>, FolderGitError> {
    Ok(config_value(&canonical_folder(path)?, "user.name"))
}

#[tauri::command]
pub async fn folder_git_probe(path: String) -> Result<FolderGitProbe, FolderGitError> {
    blocking(move || probe_blocking(&path)).await
}

fn canonical_folder(path: &str) -> Result<PathBuf, FolderGitError> {
    let trimmed = path.trim();
    let candidate = Path::new(trimmed);
    if let Some(refusal) = crate::util::native_path::refusal_of(candidate) {
        return Err(FolderGitError::Refused {
            code: refusal.code(),
        });
    }
    if !candidate.is_absolute() || !candidate.is_dir() {
        return Err(FolderGitError::NotFound(trimmed.to_string()));
    }
    Ok(crate::util::native_path::canonicalize(candidate)?)
}

fn state_of(root: &Path) -> Result<RepoState, FolderGitError> {
    repo_state(root).map_err(|error| match error {
        crate::repo::RepoInitError::AlreadyRepo(found) => FolderGitError::AlreadyTracked(found),
        crate::repo::RepoInitError::Refused { code } => FolderGitError::Refused { code },
        other => FolderGitError::Git {
            message: other.to_string(),
        },
    })
}

fn start_of(root: &Path) -> Result<PlanStart, FolderGitError> {
    match state_of(root)? {
        RepoState::Absent => Ok(PlanStart::NoGit),
        RepoState::Nested(toplevel) => Err(FolderGitError::InsideRepository(toplevel)),
        RepoState::AtRoot if has_commit(root) => Err(FolderGitError::AlreadyTracked(
            root.to_string_lossy().into_owned(),
        )),
        RepoState::AtRoot => Ok(PlanStart::NoCommits),
    }
}

fn run(root: &Path, args: &[&str]) -> Result<String, FolderGitError> {
    Git::new()
        .cwd(root)
        .env("GIT_OPTIONAL_LOCKS", "0")
        .args(args)
        .stdout()
        .map_err(|error| FolderGitError::Git {
            message: error.to_string(),
        })
}

fn split_paths(raw: &str) -> Vec<String> {
    raw.split('\0')
        .filter(|path| !path.is_empty())
        .map(str::to_string)
        .collect()
}

fn is_left_by_undo(path: &str) -> bool {
    crate::file_versions::is_temp_name(path.rsplit('/').next().unwrap_or(path))
}

fn take_undo_copies_out_of_the_index(root: &Path) -> Result<(), FolderGitError> {
    let mut staged: BTreeSet<String> = split_paths(&run(root, &["ls-files", "-z", "--cached"])?)
        .into_iter()
        .filter(|path| is_left_by_undo(path))
        .collect();
    if staged.is_empty() {
        return Ok(());
    }
    if has_commit(root) {
        let committed = run(root, &["ls-tree", "-r", "-z", "--name-only", "HEAD"])?;
        for path in split_paths(&committed) {
            staged.remove(&path);
        }
    }
    publish_commit::take_out_of_the_index(root, &staged)
}

struct ScratchGitDir(PathBuf);

impl ScratchGitDir {
    fn create() -> Result<Self, FolderGitError> {
        let nanos = crate::util::now_nanos();
        let sequence = SCRATCH_SEQUENCE.fetch_add(1, Ordering::Relaxed);
        let dir = std::env::temp_dir().join(format!(
            "goodboy-first-commit-plan-{}-{nanos}-{sequence}",
            std::process::id()
        ));
        std::fs::create_dir_all(&dir)?;
        run(&dir, &["init", "--quiet", "--bare", "."])?;
        Ok(Self(dir))
    }
}

impl Drop for ScratchGitDir {
    fn drop(&mut self) {
        let _ = std::fs::remove_dir_all(&self.0);
    }
}

fn candidate_paths(root: &Path, start: PlanStart) -> Result<Vec<String>, FolderGitError> {
    let mut paths = every_path_git_sees(root, start)?;
    paths.retain(|path| !is_left_by_undo(path));
    Ok(paths)
}

fn every_path_git_sees(root: &Path, start: PlanStart) -> Result<Vec<String>, FolderGitError> {
    if start == PlanStart::NoCommits {
        let mut paths = split_paths(&run(
            root,
            &["ls-files", "-z", "--others", "--exclude-standard"],
        )?);
        let deleted = split_paths(&run(root, &["ls-files", "-z", "--deleted"])?);
        let added = split_paths(&run(root, &["ls-files", "-z", "--cached"])?);
        paths.extend(added.into_iter().filter(|path| !deleted.contains(path)));
        paths.sort();
        paths.dedup();
        return Ok(paths);
    }
    let scratch = ScratchGitDir::create()?;
    let git_dir = format!("--git-dir={}", scratch.0.to_string_lossy());
    let work_tree = format!("--work-tree={}", root.to_string_lossy());
    let raw = run(
        root,
        &[
            &git_dir,
            &work_tree,
            "ls-files",
            "-z",
            "--others",
            "--exclude-standard",
        ],
    )?;
    Ok(split_paths(&raw))
}

fn has_goodboy_sessions(root: &Path) -> bool {
    let Ok(children) = std::fs::read_dir(root.join("sessions")) else {
        return false;
    };
    children
        .flatten()
        .any(|child| child.path().join(".goodboy").exists())
}

fn config_value(root: &Path, key: &str) -> Option<String> {
    run(root, &["config", "--get", key])
        .ok()
        .map(|value| value.trim().to_string())
        .filter(|value| !value.is_empty())
}

fn author_of(root: &Path) -> CommitAuthor {
    match (
        config_value(root, "user.name"),
        config_value(root, "user.email"),
    ) {
        (Some(name), Some(email)) => CommitAuthor {
            name,
            email,
            is_fallback: false,
        },
        _ => CommitAuthor {
            name: FALLBACK_AUTHOR_NAME.to_string(),
            email: FALLBACK_AUTHOR_EMAIL.to_string(),
            is_fallback: true,
        },
    }
}

fn branch_of(root: &Path, start: PlanStart) -> String {
    if start == PlanStart::NoGit {
        return DEFAULT_BRANCH.to_string();
    }
    run(root, &["symbolic-ref", "--short", "HEAD"])
        .map(|found| found.trim().to_string())
        .ok()
        .filter(|found| !found.is_empty())
        .unwrap_or_else(|| DEFAULT_BRANCH.to_string())
}

pub(crate) fn first_commit_plan_blocking(path: &str) -> Result<FirstCommitPlan, FolderGitError> {
    let root = canonical_folder(path)?;
    let start = start_of(&root)?;
    let paths = candidate_paths(&root, start)?;
    let mut entries = plan::plan_entries(&paths, has_goodboy_sessions(&root));
    plan::keep_real_keys_out(&root, entries.iter_mut());
    let nested = plan::nested_repositories(&entries);
    Ok(FirstCommitPlan {
        root_path: root.to_string_lossy().into_owned(),
        start,
        branch: branch_of(&root, start),
        author: author_of(&root),
        entries,
        has_ignore_file: root.join(".gitignore").is_file(),
        secrets_in_history: Vec::new(),
        nested,
    })
}

fn goodboy_line_of(root: &Path) -> Option<String> {
    let home = dirs::home_dir().unwrap_or_else(|| PathBuf::from("/"));
    (!crate::goodboy_ignore::probe_ignored(root, &home)).then(|| GOODBOY_IGNORE.to_string())
}

fn lines_that_keep<'a>(
    root: &Path,
    going: impl Iterator<Item = &'a PlanEntry>,
    lines: &[String],
) -> Result<Vec<String>, FolderGitError> {
    let mut kept = Vec::new();
    for path in going.flat_map(|entry| plan::paths_hidden_by(entry, lines)) {
        if !is_ignored(root, path)? {
            kept.push(format!("!{}", plan::exact_ignore_line(path)));
        }
    }
    Ok(kept)
}

fn ignore_lines(
    entries: &[PlanEntry],
    include: &[String],
    root: &Path,
) -> Result<Vec<String>, FolderGitError> {
    let mut lines: Vec<String> = goodboy_line_of(root).into_iter().collect();
    for entry in entries {
        let is_kept_out = entry.is_left_out && !include.contains(&entry.key);
        if !is_kept_out {
            continue;
        }
        for line in &entry.ignore {
            if !lines.contains(line) {
                lines.push(line.clone());
            }
        }
    }
    let going = entries
        .iter()
        .filter(|entry| !entry.is_left_out || include.contains(&entry.key));
    lines.extend(lines_that_keep(root, going, &lines)?);
    Ok(lines)
}

fn write_shared_ignore(root: &Path, lines: &[String]) -> Result<(), FolderGitError> {
    let file = root.join(".gitignore");
    let is_link = std::fs::symlink_metadata(&file).is_ok_and(|meta| meta.is_symlink());
    if is_link && !lines.is_empty() {
        return Err(FolderGitError::IgnoreIsLink);
    }
    write_ignore(&file, lines)
}

fn write_ignore(file: &Path, lines: &[String]) -> Result<(), FolderGitError> {
    let entries: Vec<&str> = lines.iter().map(String::as_str).collect();
    crate::ignore_file::append_ignore_entries(file, &entries).map_err(|error| match error {
        crate::ignore_file::IgnoreWriteError::Io(inner) => FolderGitError::Io(inner),
        other => FolderGitError::Io(std::io::Error::other(other.to_string())),
    })?;
    Ok(())
}

pub(crate) fn is_ignored(root: &Path, path: &str) -> Result<bool, FolderGitError> {
    let output = Git::new()
        .cwd(root)
        .args(["check-ignore", "--no-index", "-q", "--", path])
        .output()
        .map_err(|error| FolderGitError::Git {
            message: error.to_string(),
        })?;
    match output.status.code() {
        Some(0) => Ok(true),
        Some(1) => Ok(false),
        _ => Err(FolderGitError::Git {
            message: format!(
                "git check-ignore {path} failed: {}",
                output.stderr_redacted().trim()
            ),
        }),
    }
}

fn verify_left_out(
    root: &Path,
    entries: &[PlanEntry],
    include: &[String],
) -> Result<(), FolderGitError> {
    for entry in entries {
        if !entry.is_left_out || include.contains(&entry.key) {
            continue;
        }
        for sample in &entry.sample {
            if !is_ignored(root, sample)? {
                return Err(FolderGitError::IgnoreNotApplied(sample.clone()));
            }
        }
    }
    Ok(())
}

fn verify_no_secret_staged(root: &Path) -> Result<u32, FolderGitError> {
    let staged = split_paths(&run(root, &["ls-files", "-z", "--cached"])?);
    for path in &staged {
        if history::is_secret_path(path) {
            return Err(FolderGitError::SecretStaged(path.clone()));
        }
    }
    Ok(u32::try_from(staged.len()).unwrap_or(u32::MAX))
}

fn made_commit(root: &Path, summary: &str) -> Result<String, FolderGitError> {
    let named = summary
        .lines()
        .next()
        .and_then(|line| line.split_once("] "))
        .and_then(|(head, _)| head.rsplit(' ').next())
        .filter(|sha| sha.len() >= 40 && sha.bytes().all(|byte| byte.is_ascii_hexdigit()));
    let Some(named) = named else {
        return Err(FolderGitError::Git {
            message: "git did not say which commit it made. Retry.".to_string(),
        });
    };
    let commit = format!("{named}^{{commit}}");
    Ok(run(root, &["rev-parse", "--verify", "--quiet", &commit])?
        .trim()
        .to_string())
}

fn commit(root: &Path, author: &CommitAuthor, message: &str) -> Result<String, FolderGitError> {
    let mut identity: Vec<String> = vec!["-c".to_string(), "core.abbrev=40".to_string()];
    if author.is_fallback {
        identity.push("-c".to_string());
        identity.push(format!("user.name={}", author.name));
        identity.push("-c".to_string());
        identity.push(format!("user.email={}", author.email));
    }
    let attempt = |signing: &[&str]| {
        let args: Vec<&str> = signing
            .iter()
            .copied()
            .chain(identity.iter().map(String::as_str))
            .chain(["commit", "-m", message])
            .collect();
        let output = Git::new()
            .cwd(root)
            .env("GIT_OPTIONAL_LOCKS", "0")
            .args(args)
            .output()
            .map_err(|error| FolderGitError::Git {
                message: error.to_string(),
            })?;
        if output.success() {
            return Ok(output.stdout_lossy());
        }
        Err(FolderGitError::Git {
            message: output.stderr_redacted().trim().to_string(),
        })
    };
    let summary = attempt(&[]).or_else(|_| attempt(&["-c", "commit.gpgsign=false"]))?;
    made_commit(root, &summary)
}

fn scaffold(
    root: &Path,
    plan: &FirstCommitPlan,
    include: &[String],
) -> Result<FirstCommit, FolderGitError> {
    if plan.start == PlanStart::NoGit {
        run(root, &["init", "--quiet"])?;
        run(root, &["symbolic-ref", "HEAD", "refs/heads/main"])?;
    }
    write_shared_ignore(root, &ignore_lines(&plan.entries, include, root)?)?;
    verify_left_out(root, &plan.entries, include)?;
    run(root, &["add", "--all", "--", "."])?;
    take_undo_copies_out_of_the_index(root)?;
    let files = verify_no_secret_staged(root)?;
    let sha = commit(root, &plan.author, FIRST_COMMIT_MESSAGE)?;
    Ok(FirstCommit {
        root_path: plan.root_path.clone(),
        branch: plan.branch.clone(),
        commit: sha,
        files,
    })
}

pub(crate) fn make_first_commit_blocking(
    args: &FirstCommitArgs,
) -> Result<FirstCommit, FolderGitError> {
    let plan = first_commit_plan_blocking(&args.path)?;
    for key in &args.include {
        let is_offered = plan
            .entries
            .iter()
            .any(|entry| entry.can_toggle && &entry.key == key);
        if !is_offered {
            return Err(FolderGitError::UnknownEntry(key.clone()));
        }
    }
    let root = PathBuf::from(&plan.root_path);
    let undo = Undo::capture(&root, plan.start)?;
    scaffold(&root, &plan, &args.include).map_err(|cause| undo.apply(&root, None, cause))
}

fn remote_of(root: &Path) -> Option<String> {
    let remotes = run(root, &["remote"]).ok()?;
    let first = remotes
        .lines()
        .map(str::trim)
        .find(|name| !name.is_empty())?;
    config_value(root, &format!("remote.{first}.url"))
        .map(|url| crate::publish::without_password(&url))
}

pub(crate) fn has_remote_branch(root: &Path) -> Result<bool, FolderGitError> {
    let refs = run(
        root,
        &["for-each-ref", "--format=%(refname)", "refs/remotes/"],
    )?;
    Ok(refs
        .lines()
        .any(|name| !name.is_empty() && !name.ends_with("/HEAD")))
}

pub(crate) fn probe_blocking(path: &str) -> Result<FolderGitProbe, FolderGitError> {
    let root = canonical_folder(path)?;
    let trimmed = path.trim().to_string();
    let found = match state_of(&root) {
        Ok(found) => found,
        Err(FolderGitError::AlreadyTracked(_)) => RepoState::AtRoot,
        Err(other) => return Err(other),
    };
    let blank = |state: ProbeState, root_path: Option<String>| FolderGitProbe {
        path: trimmed.clone(),
        state,
        root_path,
        branch: None,
        commit_count: 0,
        remote_url: None,
        has_remote_branch: false,
    };
    match found {
        RepoState::Absent => Ok(blank(ProbeState::None, None)),
        RepoState::Nested(toplevel) => Ok(blank(ProbeState::Above, Some(toplevel))),
        RepoState::AtRoot => {
            let root_path = Some(root.to_string_lossy().into_owned());
            let branch = Some(branch_of(&root, PlanStart::NoCommits));
            let remote_url = remote_of(&root);
            let has_remote_branch = has_remote_branch(&root)?;
            if !has_commit(&root) {
                return Ok(FolderGitProbe {
                    branch,
                    remote_url,
                    has_remote_branch,
                    ..blank(ProbeState::Empty, root_path)
                });
            }
            let commit_count = run(&root, &["rev-list", "--count", "HEAD"])
                .ok()
                .and_then(|raw| raw.trim().parse::<u32>().ok())
                .unwrap_or(0);
            Ok(FolderGitProbe {
                branch,
                remote_url,
                commit_count,
                has_remote_branch,
                ..blank(ProbeState::Tracked, root_path)
            })
        }
    }
}

#[cfg(test)]
mod publish_exact_tests;
#[cfg(test)]
mod publish_look_tests;
#[cfg(test)]
mod publish_tests;
#[cfg(test)]
mod temp_tests;
#[cfg(test)]
mod tests;
