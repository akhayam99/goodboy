use super::base::{normalized_base, resolve_base};
use super::candidates::TempIndex;
use super::disk_modes::DiskModes;
use super::error::WorktreeError;
use super::file_sides::confined_path;
use super::git::{git, git_as_written, resolve_commit};
use super::person_commit::{branch_name, is_at, is_mid_operation};
use super::person_write::{write_in_background, PersonWrite};
use super::restored_text::keep_text;
use crate::bootstrap::hash_paths;
use crate::proc::git::Git;
use crate::util::composed_name::is_composed_alike;
use crate::util::disk_name::as_the_disk_reads;
use crate::util::path_spelling::{give_spelling, is_spelled_so, path_on_disk};
use crate::worktree_writer::WriterLeases;
use serde::{Deserialize, Serialize};
use std::path::{Path, PathBuf};
use tauri::{AppHandle, State};

const GITLINK_MODE: &str = "160000";
const LINK_MODE: &str = "120000";

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct FileVersion {
    pub oid: String,
    pub mode: String,
}

#[derive(Debug, PartialEq, Eq, Serialize)]
#[serde(tag = "kind", rename_all = "camelCase")]
pub enum FileRestoreOutcome {
    Restored {
        before: Option<FileVersion>,
        after: Option<FileVersion>,
        #[serde(rename = "heldAs", skip_serializing_if = "Option::is_none")]
        held_as: Option<String>,
    },
    SameAlready,
    ChangedSince,
    BranchMoved,
    MidOperation,
    FolderReplaced,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RestoreFileArgs {
    pub worktree_path: String,
    pub base_branch: Option<String>,
    pub branch: String,
    pub head: String,
    pub path: String,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PutBackFileArgs {
    pub worktree_path: String,
    pub branch: String,
    pub path: String,
    pub before: Option<FileVersion>,
    pub after: Option<FileVersion>,
    pub held_as: Option<String>,
}

#[tauri::command]
pub async fn worktree_restore_file(
    app: AppHandle,
    leases: State<'_, WriterLeases>,
    args: RestoreFileArgs,
) -> Result<PersonWrite<FileRestoreOutcome>, WorktreeError> {
    let path = args.worktree_path.clone();
    let registry = leases.0.clone();
    write_in_background(app, registry, path, "person-restore", move || {
        restore_file(&args)
    })
    .await
}

#[tauri::command]
pub async fn worktree_put_back_file(
    app: AppHandle,
    leases: State<'_, WriterLeases>,
    args: PutBackFileArgs,
) -> Result<PersonWrite<FileRestoreOutcome>, WorktreeError> {
    let path = args.worktree_path.clone();
    let registry = leases.0.clone();
    write_in_background(app, registry, path, "person-undo", move || {
        put_back_file(&args)
    })
    .await
}

fn refused(message: &str) -> WorktreeError {
    WorktreeError::Git {
        message: message.to_string(),
    }
}

fn root_of(path: &str) -> Result<PathBuf, WorktreeError> {
    crate::util::native_path::canonicalize(path)
        .map_err(|_| WorktreeError::RepoNotFound(path.to_string()))
}

fn is_folder_replaced(root: &Path, rel: &str) -> bool {
    Path::new(rel)
        .ancestors()
        .skip(1)
        .filter(|parent| !parent.as_os_str().is_empty())
        .filter_map(|parent| std::fs::symlink_metadata(root.join(parent)).ok())
        .any(|found| !found.is_dir())
}

fn version_on_disk(root: &Path, rel: &str) -> Result<Option<FileVersion>, WorktreeError> {
    let found =
        hash_paths(root, &[rel.to_string()]).map_err(|error| refused(&error.to_string()))?;
    let Some(held) = found.get(rel).cloned().flatten() else {
        if std::fs::symlink_metadata(root.join(rel)).is_ok() {
            return Err(refused("only a file can be restored"));
        }
        return Ok(None);
    };
    Ok(Some(FileVersion {
        oid: held.oid,
        mode: held.mode,
    }))
}

fn is_same_version(root: &Path, left: &Option<FileVersion>, right: &Option<FileVersion>) -> bool {
    match (left, right) {
        (None, None) => true,
        (Some(left), Some(right)) => {
            left.oid == right.oid
                && (left.mode == right.mode
                    || DiskModes::of(root).are_same(&left.mode, &right.mode))
        }
        _ => false,
    }
}

fn is_object_kept(root: &Path, rel: &str, version: &FileVersion) -> Result<bool, WorktreeError> {
    let input = match version.mode == LINK_MODE {
        true => std::fs::read_link(root.join(rel))?
            .to_string_lossy()
            .into_owned()
            .into_bytes(),
        false => Vec::new(),
    };
    let args: &[&str] = match version.mode == LINK_MODE {
        true => &["hash-object", "-w", "--stdin"],
        false => &["hash-object", "-w", "--", rel],
    };
    let kept = Git::new().cwd(root).args(args).input(input).stdout()?;
    Ok(kept.trim() == version.oid)
}

fn version_at(root: &Path, tree: &str, rel: &str) -> Result<Option<FileVersion>, WorktreeError> {
    let listed = git_as_written(
        root,
        &["--literal-pathspecs", "ls-tree", "-z", tree, "--", rel],
    )?;
    let Some(entry) = listed.split('\0').find(|entry| !entry.is_empty()) else {
        return Ok(None);
    };
    let fields: Vec<&str> = entry.split_whitespace().take(3).collect();
    if fields.len() < 3 || fields[1] != "blob" || fields[0] == GITLINK_MODE {
        return Err(refused("only a file can be restored"));
    }
    Ok(Some(FileVersion {
        oid: fields[2].to_string(),
        mode: fields[0].to_string(),
    }))
}

fn write_version(
    root: &Path,
    rel: &str,
    version: Option<&FileVersion>,
) -> Result<(), WorktreeError> {
    let Some(version) = version else {
        std::fs::remove_file(root.join(rel))?;
        return Ok(());
    };
    let index = TempIndex::new(root, "restore-file")?;
    let entry = format!("{},{},{rel}", version.mode, version.oid);
    index.run(root, &["update-index", "--add", "--cacheinfo", &entry])?;
    index.run(root, &["checkout-index", "--force", "--quiet", "--", rel])?;
    Ok(())
}

struct Names {
    held: Option<String>,
    wanted: String,
}

impl Names {
    fn of(root: &Path, rel: &str, wanted: &str) -> Self {
        Self {
            held: path_on_disk(root, rel).filter(|held| held != wanted),
            wanted: wanted.to_string(),
        }
    }

    fn is_renamed(&self) -> bool {
        self.held
            .as_deref()
            .is_some_and(|held| !is_composed_alike(held, &self.wanted))
    }
}

fn spelling_in(root: &Path, tree: &str, rel: &str) -> Result<Option<String>, WorktreeError> {
    let reading = as_the_disk_reads(rel);
    let listed = git(root, &["ls-tree", "-r", "-z", "--name-only", tree])?;
    Ok(listed
        .split('\0')
        .filter(|name| *name != rel && as_the_disk_reads(name) == reading)
        .find(|name| path_on_disk(root, name).is_some_and(|held| is_composed_alike(&held, rel)))
        .map(str::to_string))
}

fn replace(
    root: &Path,
    names: Names,
    before: Option<FileVersion>,
    after: Option<FileVersion>,
    is_kept_first: bool,
) -> Result<FileRestoreOutcome, WorktreeError> {
    let rel = names.wanted.as_str();
    if !names.is_renamed() && is_same_version(root, &before, &after) {
        return Ok(FileRestoreOutcome::SameAlready);
    }
    if let Some(version) = before.as_ref() {
        if !is_object_kept(root, rel, version)? {
            return Ok(FileRestoreOutcome::ChangedSince);
        }
    }
    if !is_same_version(root, &version_on_disk(root, rel)?, &before) {
        return Ok(FileRestoreOutcome::ChangedSince);
    }
    if !is_same_version(root, &before, &after) {
        if let Some(version) = before.as_ref().filter(|_| is_kept_first) {
            keep_text(root, rel, &version.mode, &version.oid)?;
        }
        write_version(root, rel, after.as_ref())?;
    }
    give_spelling(root, rel)?;
    Ok(FileRestoreOutcome::Restored {
        before,
        after,
        held_as: names.held,
    })
}

pub(super) fn restore_file(args: &RestoreFileArgs) -> Result<FileRestoreOutcome, WorktreeError> {
    let root = root_of(&args.worktree_path)?;
    let rel = confined_path(&root, &args.path)?;
    if is_folder_replaced(&root, &rel) {
        return Ok(FileRestoreOutcome::FolderReplaced);
    }
    if is_mid_operation(&root)? {
        return Ok(FileRestoreOutcome::MidOperation);
    }
    let head = resolve_commit(&root, &args.head).unwrap_or_default();
    if !is_at(&root, &args.branch, &head) {
        return Ok(FileRestoreOutcome::BranchMoved);
    }
    let (_, base) = resolve_base(&root, normalized_base(args.base_branch.as_deref()))
        .ok_or_else(|| refused("no merge base with the base branch"))?;
    let after = version_at(&root, &base, &rel)?;
    if after.is_some() {
        let names = Names::of(&root, &rel, &rel);
        return replace(&root, names, version_on_disk(&root, &rel)?, after, true);
    }
    if !is_spelled_so(&root, &rel) {
        return Ok(FileRestoreOutcome::SameAlready);
    }
    let wanted = spelling_in(&root, &base, &rel)?.unwrap_or_else(|| rel.clone());
    let after = version_at(&root, &base, &wanted)?;
    let names = Names::of(&root, &rel, &wanted);
    replace(&root, names, version_on_disk(&root, &rel)?, after, true)
}

pub(super) fn put_back_file(args: &PutBackFileArgs) -> Result<FileRestoreOutcome, WorktreeError> {
    let root = root_of(&args.worktree_path)?;
    let rel = confined_path(&root, &args.path)?;
    if is_folder_replaced(&root, &rel) {
        return Ok(FileRestoreOutcome::FolderReplaced);
    }
    if is_mid_operation(&root)? {
        return Ok(FileRestoreOutcome::MidOperation);
    }
    if branch_name(&root).as_deref() != Some(args.branch.as_str()) {
        return Ok(FileRestoreOutcome::BranchMoved);
    }
    if !is_same_version(&root, &version_on_disk(&root, &rel)?, &args.after) {
        return Ok(FileRestoreOutcome::ChangedSince);
    }
    if let Some(version) = args.before.as_ref() {
        let is_kept =
            git(&root, &["cat-file", "-t", &version.oid]).is_ok_and(|kind| kind.trim() == "blob");
        if !is_kept {
            return Err(refused("the text from before is no longer kept"));
        }
    }
    let held = match args.held_as.as_deref() {
        Some(held) => confined_path(&root, held)?,
        None => rel.clone(),
    };
    if as_the_disk_reads(&held) != as_the_disk_reads(&rel) {
        return Err(refused("the name from before is another file"));
    }
    let names = Names::of(&root, &rel, &held);
    replace(&root, names, args.after.clone(), args.before.clone(), false)
}

#[cfg(test)]
mod tests;
