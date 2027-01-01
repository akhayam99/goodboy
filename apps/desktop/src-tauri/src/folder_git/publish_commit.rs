use std::collections::BTreeSet;
use std::path::Path;

use super::history::is_secret_path;
use super::plan::{exact_ignore_line, EntryKind};
use super::publish_entries::PlannedEntry;
use super::publish_plan::{
    names_of, path_set, read_publish, refuse_known_secrets, CommitAllArgs, CommitAllAuthor,
    PublishRead,
};
use super::undo::Undo;
use super::{
    author_of, commit, goodboy_line_of, lines_that_keep, run, write_ignore, CommitAuthor,
    FirstCommit, FolderGitError, PlanStart,
};
use crate::proc::git::Git;

const IGNORE_FILE: &str = ".gitignore";

struct Choice<'a> {
    kept_out: Vec<&'a PlannedEntry>,
    going: Vec<&'a PlannedEntry>,
}

fn choice_of<'a>(
    rows: &'a [PlannedEntry],
    args: &CommitAllArgs,
) -> Result<Choice<'a>, FolderGitError> {
    let is_offered = |key: &String, is_left_out: bool| {
        rows.iter().any(|row| {
            row.entry.can_toggle && row.entry.is_left_out == is_left_out && &row.entry.key == key
        })
    };
    if let Some(key) = args.include.iter().find(|key| !is_offered(key, true)) {
        return Err(FolderGitError::UnknownEntry(key.clone()));
    }
    if let Some(key) = args.leave_out.iter().find(|key| !is_offered(key, false)) {
        return Err(FolderGitError::UnknownEntry(key.clone()));
    }
    let is_kept_out = |row: &&PlannedEntry| match row.entry.is_left_out {
        true => !(row.entry.can_toggle && args.include.contains(&row.entry.key)),
        false => row.entry.can_toggle && args.leave_out.contains(&row.entry.key),
    };
    let (kept_out, going) = rows.iter().partition(is_kept_out);
    Ok(Choice { kept_out, going })
}

fn is_named_only_here(row: &PlannedEntry) -> bool {
    matches!(row.entry.kind, EntryKind::Included | EntryKind::Repository)
}

fn write_ignores(
    root: &Path,
    exclude: &Path,
    start: PlanStart,
    choice: &Choice,
) -> Result<(), FolderGitError> {
    let mut shared: Vec<String> = match start {
        PlanStart::Changes => Vec::new(),
        PlanStart::NoGit | PlanStart::NoCommits => goodboy_line_of(root).into_iter().collect(),
    };
    let mut private: Vec<String> = Vec::new();
    for row in &choice.kept_out {
        if is_named_only_here(row) {
            private.push(exact_ignore_line(&row.entry.key));
            continue;
        }
        for line in &row.entry.ignore {
            if !shared.contains(line) {
                shared.push(line.clone());
            }
        }
    }
    let going = choice.going.iter().map(|row| &row.entry);
    shared.extend(lines_that_keep(root, going, &shared)?);
    write_ignore(&root.join(IGNORE_FILE), &shared)?;
    write_ignore(exclude, &private)
}

fn take_out_of_the_index(root: &Path, paths: &BTreeSet<String>) -> Result<(), FolderGitError> {
    if paths.is_empty() {
        return Ok(());
    }
    let staged = path_set(&names_of(root, &["ls-files", "-z", "--cached"])?);
    let mut input = String::new();
    for path in staged.intersection(paths) {
        input.push_str(path);
        input.push('\0');
    }
    if input.is_empty() {
        return Ok(());
    }
    Git::new()
        .cwd(root)
        .args(["update-index", "-z", "--force-remove", "--stdin"])
        .input(input)
        .stdout()
        .map(|_| ())
        .map_err(|error| FolderGitError::Git {
            message: error.to_string(),
        })
}

fn is_in(paths: &BTreeSet<String>, path: &str) -> bool {
    paths.contains(path) || paths.contains(&format!("{path}/"))
}

fn checked_names(
    raw: &str,
    kept_out: &BTreeSet<String>,
) -> Result<BTreeSet<String>, FolderGitError> {
    let names = path_set(raw);
    for name in &names {
        if is_secret_path(name) {
            return Err(FolderGitError::SecretStaged(name.clone()));
        }
        if is_in(kept_out, name) {
            return Err(FolderGitError::IgnoreNotApplied(name.clone()));
        }
    }
    Ok(names)
}

fn has_staged_change(root: &Path) -> Result<bool, FolderGitError> {
    let names = names_of(
        root,
        &[
            "diff",
            "--cached",
            "--name-only",
            "-z",
            "--no-renames",
            "HEAD",
        ],
    )?;
    Ok(!names.is_empty())
}

fn signer_of(root: &Path, given: Option<&CommitAllAuthor>) -> Result<CommitAuthor, FolderGitError> {
    if let Some(author) = given {
        let (name, email) = (author.name.trim(), author.email.trim());
        if name.is_empty() || email.is_empty() {
            return Err(FolderGitError::AuthorMissing);
        }
        return Ok(CommitAuthor {
            name: name.to_string(),
            email: email.to_string(),
            is_fallback: true,
        });
    }
    let author = author_of(root);
    if author.is_fallback {
        return Err(FolderGitError::AuthorMissing);
    }
    Ok(author)
}

fn commit_what_goes(
    read: &PublishRead,
    args: &CommitAllArgs,
    choice: &Choice,
) -> Result<FirstCommit, FolderGitError> {
    let root = read.root.as_path();
    if read.start == PlanStart::NoGit {
        run(root, &["init", "--quiet"])?;
        run(root, &["symbolic-ref", "HEAD", "refs/heads/main"])?;
    }
    let (_, exclude) = super::undo::git_files_of(root)?;
    let kept_out: BTreeSet<String> = choice
        .kept_out
        .iter()
        .flat_map(|row| row.paths.iter().cloned())
        .collect();
    write_ignores(root, &exclude, read.start, choice)?;
    if read.start != PlanStart::NoGit {
        take_out_of_the_index(root, &kept_out)?;
    }
    run(root, &["add", "--all", "--", "."])?;
    let staged = checked_names(&names_of(root, &["ls-files", "-z", "--cached"])?, &kept_out)?;
    if staged.iter().all(|name| name == IGNORE_FILE) && read.start != PlanStart::Changes {
        return Err(FolderGitError::NothingToPublish);
    }
    if read.start != PlanStart::Changes || has_staged_change(root)? {
        let signer = signer_of(root, args.author.as_ref())?;
        commit(root, &signer, &args.message)?;
    }
    let committed = checked_names(
        &names_of(root, &["ls-tree", "-r", "-z", "--name-only", "HEAD"])?,
        &kept_out,
    )?;
    Ok(FirstCommit {
        root_path: root.to_string_lossy().into_owned(),
        branch: read.branch.clone(),
        commit: run(root, &["rev-parse", "HEAD"])?.trim().to_string(),
        files: u32::try_from(committed.len()).unwrap_or(u32::MAX),
    })
}

pub(crate) fn commit_all_blocking(args: &CommitAllArgs) -> Result<FirstCommit, FolderGitError> {
    let read = read_publish(&args.path)?;
    refuse_known_secrets(&read)?;
    let choice = choice_of(&read.rows, args)?;
    let undo = Undo::capture(&read.root, read.start)?;
    commit_what_goes(&read, args, &choice).map_err(|cause| undo.apply(&read.root, cause))
}
