use super::error::WorktreeError;
use super::git::{git, git_plain_paths, resolve_commit, validated_rev};
use serde::{Deserialize, Serialize};
use std::path::{Component, Path};

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SetAsideArgs {
    pub worktree_path: String,
    pub base: String,
    pub paths: Vec<String>,
    pub message: String,
}

#[derive(Debug, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct SetAside {
    pub patch: String,
    pub head: String,
    pub is_committed: bool,
}

#[tauri::command]
pub async fn worktree_set_aside_paths(args: SetAsideArgs) -> Result<SetAside, WorktreeError> {
    tauri::async_runtime::spawn_blocking(move || set_aside_paths_blocking(args))
        .await
        .map_err(|e| WorktreeError::Io(std::io::Error::other(e.to_string())))?
}

fn refusal(message: String) -> WorktreeError {
    WorktreeError::Git { message }
}

fn is_plain_relative(path: &str) -> bool {
    let relative = Path::new(path);
    let is_plain = !path.is_empty()
        && relative.is_relative()
        && relative
            .components()
            .all(|part| matches!(part, Component::Normal(_)));
    let is_git_dir = relative
        .components()
        .next()
        .is_some_and(|part| part.as_os_str() == ".git");
    is_plain && !is_git_dir
}

fn exists_in(root: &Path, base: &str, path: &str) -> bool {
    git(root, &["cat-file", "-e", &format!("{base}:{path}")]).is_ok()
}

fn patch_of(root: &Path, base: &str, paths: &[String]) -> Result<String, WorktreeError> {
    for path in paths {
        let _ = git(
            root,
            &["--literal-pathspecs", "add", "--intent-to-add", "--", path],
        );
    }
    let mut args = vec!["--literal-pathspecs", "diff", base, "--"];
    args.extend(paths.iter().map(String::as_str));
    git_plain_paths(root, &args)
}

fn restore_path(root: &Path, base: &str, path: &str) -> Result<(), WorktreeError> {
    if exists_in(root, base, path) {
        git(
            root,
            &["--literal-pathspecs", "checkout", base, "--", path],
        )?;
        return Ok(());
    }
    git(
        root,
        &[
            "--literal-pathspecs",
            "rm",
            "--force",
            "--cached",
            "--ignore-unmatch",
            "--quiet",
            "--",
            path,
        ],
    )?;
    match std::fs::remove_file(root.join(path)) {
        Err(error) if error.kind() != std::io::ErrorKind::NotFound => Err(error.into()),
        _ => Ok(()),
    }
}

fn staged_paths(root: &Path, paths: &[String]) -> Result<Vec<String>, WorktreeError> {
    let mut args = vec![
        "--literal-pathspecs",
        "diff",
        "--cached",
        "--name-only",
        "-z",
        "HEAD",
        "--",
    ];
    args.extend(paths.iter().map(String::as_str));
    let listed = git_plain_paths(root, &args)?;
    Ok(listed
        .split('\0')
        .filter(|path| !path.is_empty())
        .map(str::to_string)
        .collect())
}

pub(super) fn set_aside_paths_blocking(args: SetAsideArgs) -> Result<SetAside, WorktreeError> {
    let root = Path::new(&args.worktree_path);
    if !root.exists() {
        return Err(WorktreeError::RepoNotFound(args.worktree_path));
    }
    if args.paths.is_empty() {
        return Err(refusal("no paths to set aside".to_string()));
    }
    if let Some(bad) = args.paths.iter().find(|path| !is_plain_relative(path)) {
        return Err(refusal(format!("{bad} is not inside the folder")));
    }
    let base = resolve_commit(root, validated_rev(&args.base)?)?;
    let patch = patch_of(root, &base, &args.paths)?;
    for path in &args.paths {
        restore_path(root, &base, path)?;
    }
    let committed = staged_paths(root, &args.paths)?;
    let is_committed = !committed.is_empty();
    if is_committed {
        let mut commit = vec![
            "--literal-pathspecs",
            "commit",
            "--quiet",
            "-m",
            args.message.as_str(),
            "--",
        ];
        commit.extend(committed.iter().map(String::as_str));
        git(root, &commit)?;
    }
    let head = git(root, &["rev-parse", "HEAD"])?.trim().to_string();
    Ok(SetAside {
        patch,
        head,
        is_committed,
    })
}

#[cfg(test)]
mod tests;
