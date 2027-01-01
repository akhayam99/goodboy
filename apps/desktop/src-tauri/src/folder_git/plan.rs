use std::cmp::Ordering;
use std::collections::BTreeMap;
use std::path::Path;

use serde::Serialize;

use super::secret_contents::contents_on_disk;
use super::secret_names::{
    as_written_too, is_example_name, is_likely_secret_to_commit, is_secret_name,
    is_secret_to_commit, secret_patterns,
};

const ROOT_SAMPLE: usize = 3;

pub(crate) const ROOT_KEY: &str = ".";

#[derive(Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum EntryKind {
    Included,
    Dependencies,
    Output,
    Secret,
    System,
    Goodboy,
    Repository,
}

impl EntryKind {
    fn is_left_out(self) -> bool {
        !matches!(self, EntryKind::Included)
    }

    fn can_toggle(self) -> bool {
        matches!(self, EntryKind::Dependencies | EntryKind::Output)
    }
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PlanEntry {
    pub key: String,
    pub kind: EntryKind,
    pub files: u32,
    pub sample: Vec<String>,
    pub is_left_out: bool,
    pub can_toggle: bool,
    pub is_changed: bool,
    pub ignore: Vec<String>,
    #[serde(skip)]
    pub is_likely_secret: bool,
    #[serde(skip)]
    pub secret_like_paths: Vec<String>,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub(super) struct Bucket {
    pub kind: EntryKind,
    pub key: String,
    pub is_likely_secret: bool,
    pub ignore: Vec<String>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(super) enum RootFiles {
    Together,
    OneByOne,
}

impl Bucket {
    pub(super) fn of(kind: EntryKind, key: String, ignore: Vec<String>) -> Self {
        Self {
            kind,
            key,
            is_likely_secret: false,
            ignore,
        }
    }
}

impl PlanEntry {
    pub(super) fn of(bucket: &Bucket) -> Self {
        Self {
            key: bucket.key.clone(),
            kind: bucket.kind,
            files: 0,
            sample: Vec::new(),
            is_left_out: bucket.kind.is_left_out(),
            can_toggle: bucket.kind.can_toggle() || bucket.is_likely_secret,
            is_changed: false,
            is_likely_secret: bucket.is_likely_secret,
            ignore: Vec::new(),
            secret_like_paths: Vec::new(),
        }
    }

    pub(super) fn add_path(&mut self, path: &str) {
        self.files = self.files.saturating_add(1);
        if self.sample.len() < ROOT_SAMPLE {
            self.sample.push(path.trim_end_matches('/').to_string());
        }
        for found in secret_like_paths(path) {
            if !self.secret_like_paths.contains(&found) {
                self.secret_like_paths.push(found);
            }
        }
    }

    pub(super) fn add_ignore(&mut self, lines: Vec<String>) {
        for line in lines {
            if !self.ignore.contains(&line) {
                self.ignore.push(line);
            }
        }
    }
}

pub(super) fn bucket_of(path: &str, has_goodboy_sessions: bool, root_files: RootFiles) -> Bucket {
    let parts: Vec<&str> = path.split('/').filter(|part| !part.is_empty()).collect();
    let first = parts.first().copied().unwrap_or_default();
    let last = parts.last().copied().unwrap_or_default();
    if path.ends_with('/') {
        return Bucket::of(
            EntryKind::Repository,
            path.to_string(),
            vec![format!("/{path}")],
        );
    }
    if first == ".goodboy" && parts.len() > 1 {
        return Bucket::of(
            EntryKind::Goodboy,
            ".goodboy/".to_string(),
            vec!["/.goodboy".to_string()],
        );
    }
    if first == "sessions" && parts.len() > 1 && has_goodboy_sessions {
        return Bucket::of(
            EntryKind::Goodboy,
            "sessions/".to_string(),
            vec!["/sessions/".to_string()],
        );
    }
    if is_secret_to_commit(last) {
        let patterns = secret_patterns(last);
        return match patterns.first().cloned() {
            Some(key) => Bucket::of(EntryKind::Secret, key, patterns),
            None => Bucket::of(
                EntryKind::Secret,
                last.to_string(),
                vec![exact_ignore_line(path)],
            ),
        };
    }
    let folders = &parts[..parts.len().saturating_sub(1)];
    if let Some(found) = folders
        .iter()
        .find(|part| crate::reproducible_dirs::is_dependency(part))
    {
        return Bucket::of(
            EntryKind::Dependencies,
            format!("{found}/"),
            vec![format!("{found}/")],
        );
    }
    if is_likely_secret_to_commit(last) {
        return Bucket {
            is_likely_secret: true,
            ..Bucket::of(
                EntryKind::Secret,
                path.to_string(),
                vec![exact_ignore_line(path)],
            )
        };
    }
    if parts.len() > 1 && crate::reproducible_dirs::is_output_at_top(first) {
        return Bucket::of(
            EntryKind::Output,
            format!("{first}/"),
            vec![format!("/{first}/")],
        );
    }
    if let Some(known) = crate::reproducible_dirs::system_file_of(last) {
        return Bucket::of(
            EntryKind::System,
            known.to_string(),
            as_written_too(known.to_string(), last.to_string()),
        );
    }
    if parts.len() <= 1 {
        return Bucket::of(
            EntryKind::Included,
            match root_files {
                RootFiles::Together => ROOT_KEY.to_string(),
                RootFiles::OneByOne => path.to_string(),
            },
            Vec::new(),
        );
    }
    Bucket::of(EntryKind::Included, format!("{first}/"), Vec::new())
}

fn secret_like_paths(path: &str) -> Vec<String> {
    let folders = path
        .char_indices()
        .filter(|(_, letter)| *letter == '/')
        .filter(|(end, _)| is_secret_name(last_name(&path[..*end])))
        .map(|(end, _)| path[..=end].to_string());
    let example = is_example_name(last_name(path)).then(|| path.to_string());
    folders.chain(example).collect()
}

fn last_name(path: &str) -> &str {
    let path = path.trim_end_matches('/');
    path.rsplit('/').next().unwrap_or(path)
}

pub(super) fn exact_ignore_line(path: &str) -> String {
    let mut line = String::from("/");
    for letter in path.chars() {
        if matches!(letter, '\\' | '*' | '?' | '[' | ' ') {
            line.push('\\');
        }
        line.push(letter);
    }
    line
}

pub(super) fn paths_hidden_by<'a>(entry: &'a PlanEntry, lines: &[String]) -> Vec<&'a str> {
    entry
        .secret_like_paths
        .iter()
        .map(String::as_str)
        .filter(|path| {
            secret_patterns(last_name(path))
                .iter()
                .any(|pattern| lines.contains(pattern))
        })
        .collect()
}

pub(super) fn keep_real_keys_out<'a>(
    root: &Path,
    entries: impl Iterator<Item = &'a mut PlanEntry>,
) {
    for entry in entries.filter(|entry| entry.is_likely_secret) {
        entry.can_toggle = contents_on_disk(&root.join(&entry.key)).held.is_none();
    }
}

pub(crate) fn nested_repositories(entries: &[PlanEntry]) -> Vec<String> {
    entries
        .iter()
        .filter(|entry| entry.kind == EntryKind::Repository)
        .map(|entry| entry.key.trim_end_matches('/').to_string())
        .collect()
}

pub(super) fn entry_order(left: &PlanEntry, right: &PlanEntry) -> Ordering {
    left.kind
        .cmp(&right.kind)
        .then((left.key == ROOT_KEY).cmp(&(right.key == ROOT_KEY)))
        .then(right.files.cmp(&left.files))
        .then(left.key.cmp(&right.key))
}

pub(crate) fn plan_entries(paths: &[String], has_goodboy_sessions: bool) -> Vec<PlanEntry> {
    let mut grouped: BTreeMap<(EntryKind, String), PlanEntry> = BTreeMap::new();
    for path in paths {
        let bucket = bucket_of(path, has_goodboy_sessions, RootFiles::Together);
        let entry = grouped
            .entry((bucket.kind, bucket.key.clone()))
            .or_insert_with(|| PlanEntry::of(&bucket));
        entry.add_ignore(bucket.ignore);
        entry.add_path(path);
    }
    let mut entries: Vec<PlanEntry> = grouped.into_values().collect();
    entries.sort_by(entry_order);
    entries
}
