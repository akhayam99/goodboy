use std::collections::{BTreeMap, BTreeSet};
use std::path::Path;

use super::history::{is_looked_at, needs_a_look, LookedAt};
use super::plan::{exact_ignore_line, EntryKind};
use super::publish_entries::PlannedEntry;
use super::publish_plan::{
    names_of, path_set, read_publish, refuse_known_secrets, AgreedCommit, CommitAllArgs,
    CommitAllAuthor, PublishRead,
};
use super::secret_contents::read_blobs;
use super::undo::{parent_of, Undo};
use super::{
    author_of, goodboy_line_of, lines_that_keep, run, take_undo_copies_out_of_the_index,
    write_ignore, write_shared_ignore, CommitAuthor, FirstCommit, FolderGitError, PlanStart,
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
        || row.entry.is_likely_secret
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
    write_shared_ignore(root, &shared)?;
    write_ignore(exclude, &private)
}

pub(super) fn take_out_of_the_index(
    root: &Path,
    paths: &BTreeSet<String>,
) -> Result<(), FolderGitError> {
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

struct Agreed<'a> {
    root: &'a Path,
    going: BTreeSet<String>,
    kept_out: BTreeSet<String>,
    ticked: BTreeSet<String>,
    looked_at: &'a [LookedAt],
}

type BlobByPath = BTreeMap<String, String>;

fn blobs_of(raw: &str) -> BlobByPath {
    raw.split('\0')
        .filter_map(|row| row.split_once('\t'))
        .filter_map(|(facts, path)| {
            let blob = facts.split(' ').find(|fact| fact.len() >= 40)?;
            Some((path.to_string(), blob.to_string()))
        })
        .collect()
}

impl<'a> Agreed<'a> {
    fn of(root: &'a Path, choice: &Choice, looked_at: &'a [LookedAt]) -> Self {
        let paths_in = |rows: &[&PlannedEntry]| {
            rows.iter()
                .flat_map(|row| row.paths.iter().cloned())
                .collect()
        };
        Self {
            root,
            going: paths_in(&choice.going),
            kept_out: paths_in(&choice.kept_out),
            ticked: choice
                .going
                .iter()
                .filter(|row| row.entry.is_likely_secret)
                .map(|row| row.entry.key.clone())
                .collect(),
            looked_at,
        }
    }

    fn refuse_secrets(&self, files: &BlobByPath) -> Result<(), FolderGitError> {
        let secrets: Vec<(&String, &String)> = files
            .iter()
            .filter(|(path, _)| needs_a_look(path))
            .collect();
        for (path, blob) in &secrets {
            if !self.ticked.contains(*path) && !is_looked_at(self.looked_at, path, blob) {
                return Err(FolderGitError::SecretStaged((*path).clone()));
            }
        }
        let blobs: Vec<&str> = secrets.iter().map(|(_, blob)| blob.as_str()).collect();
        let contents = read_blobs(self.root, &blobs)?;
        for (path, blob) in secrets {
            if let Some(held) = contents.get(blob).and_then(|read| read.held) {
                return Err(FolderGitError::HoldsKey(format!(
                    "{path} holds {} and would go online.",
                    held.label()
                )));
            }
        }
        Ok(())
    }

    fn checked(&self, raw: &str) -> Result<BlobByPath, FolderGitError> {
        let files = blobs_of(raw);
        self.refuse_secrets(&files)?;
        if let Some(name) = files.keys().find(|name| is_in(&self.kept_out, name)) {
            return Err(FolderGitError::IgnoreNotApplied(name.clone()));
        }
        let names: BTreeSet<String> = files.keys().cloned().collect();
        let has_surprise = names
            .symmetric_difference(&self.going)
            .any(|name| name != IGNORE_FILE);
        match has_surprise {
            true => Err(FolderGitError::ListChanged),
            false => Ok(files),
        }
    }

    fn looked_at_with(&self, files: &BlobByPath) -> Vec<LookedAt> {
        let ticked = self.ticked.iter().filter_map(|path| {
            files.get(path).map(|blob| LookedAt {
                path: path.clone(),
                blobs: vec![blob.clone()],
            })
        });
        self.looked_at.iter().cloned().chain(ticked).collect()
    }
}

fn changes_since(root: &Path, from: &str, to: &[&str]) -> Result<BTreeSet<String>, FolderGitError> {
    let args: Vec<&str> = ["diff", "--name-only", "-z", "--no-renames"]
        .into_iter()
        .chain(to.iter().copied())
        .chain([from, "--"])
        .collect();
    Ok(path_set(&names_of(root, &args)?))
}

fn refuse_unseen_changes(
    read: &PublishRead,
    changes: &BTreeSet<String>,
) -> Result<(), FolderGitError> {
    let has_unseen = changes
        .difference(&read.pending)
        .any(|name| name != IGNORE_FILE);
    match has_unseen {
        true => Err(FolderGitError::ListChanged),
        false => Ok(()),
    }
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
    made: &mut Option<String>,
) -> Result<AgreedCommit, FolderGitError> {
    let root = read.root.as_path();
    if read.start == PlanStart::NoGit {
        run(root, &["init", "--quiet"])?;
        run(root, &["symbolic-ref", "HEAD", "refs/heads/main"])?;
    }
    let (_, exclude) = super::undo::git_files_of(root)?;
    let agreed = Agreed::of(root, choice, &args.looked_at);
    write_ignores(root, &exclude, read.start, choice)?;
    if read.start != PlanStart::NoGit {
        take_out_of_the_index(root, &agreed.kept_out)?;
    }
    run(root, &["add", "--all", "--", "."])?;
    take_undo_copies_out_of_the_index(root)?;
    let staged = agreed.checked(&names_of(root, &["ls-files", "-s", "-z"])?)?;
    if staged.keys().all(|name| name == IGNORE_FILE) && read.start != PlanStart::Changes {
        return Err(FolderGitError::NothingToPublish);
    }
    let changes = match read.head.as_deref() {
        Some(head) => changes_since(root, head, &["--cached"])?,
        None => staged.into_keys().collect(),
    };
    refuse_unseen_changes(read, &changes)?;
    let commit = match (read.head.as_deref(), changes.is_empty()) {
        (Some(head), true) => head.to_string(),
        _ => {
            let signer = signer_of(root, args.author.as_ref())?;
            let sha = super::commit(root, &signer, &args.message)?;
            *made = Some(sha.clone());
            refuse_another_parent(read, &sha)?;
            sha
        }
    };
    let committed = agreed.checked(&names_of(root, &["ls-tree", "-r", "-z", &commit])?)?;
    if let Some(head) = read.head.as_deref() {
        refuse_unseen_changes(read, &changes_since(root, &commit, &[head])?)?;
    }
    Ok(AgreedCommit {
        made: FirstCommit {
            root_path: root.to_string_lossy().into_owned(),
            branch: read.branch.clone(),
            commit,
            files: u32::try_from(committed.len()).unwrap_or(u32::MAX),
        },
        looked_at: agreed.looked_at_with(&committed),
    })
}

fn refuse_another_parent(read: &PublishRead, sha: &str) -> Result<(), FolderGitError> {
    match parent_of(&read.root, sha) == read.head {
        true => Ok(()),
        false => Err(FolderGitError::ListChanged),
    }
}

pub(crate) fn commit_all_blocking(args: &CommitAllArgs) -> Result<AgreedCommit, FolderGitError> {
    let read = read_publish(&args.path)?;
    refuse_known_secrets(&read, &args.looked_at)?;
    if read.list_id() != args.list_id {
        return Err(FolderGitError::ListChanged);
    }
    commit_read(&read, args)
}

pub(super) fn commit_read(
    read: &PublishRead,
    args: &CommitAllArgs,
) -> Result<AgreedCommit, FolderGitError> {
    refuse_known_secrets(read, &args.looked_at)?;
    let choice = choice_of(&read.rows, args)?;
    let undo = Undo::capture(&read.root, read.start)?;
    let mut made = None;
    commit_what_goes(read, args, &choice, &mut made)
        .map_err(|cause| undo.apply(&read.root, made.as_deref(), cause))
}
