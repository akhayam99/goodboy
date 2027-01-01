use std::cmp::Ordering;
use std::collections::BTreeMap;

use serde::Serialize;

use crate::util::disk_name::as_the_disk_reads;

const SECRET_NAMES: &[&str] = &[
    "id_rsa",
    "id_rsa.pub",
    "id_dsa",
    "id_dsa.pub",
    "id_ecdsa",
    "id_ecdsa.pub",
    "id_ed25519",
    "id_ed25519.pub",
    ".npmrc",
    ".pypirc",
    ".netrc",
    ".pgpass",
    "credentials",
    "credentials.json",
];

const SECRET_EXTENSIONS: &[&str] = &["pem", "key", "p12", "pfx", "jks", "keystore"];

const ENV_PREFIX: &str = ".env";
const ENV_PATTERNS: &[&str] = &["", "rc", ".*", "-*", "_*", "rc.*", "rc-*", "rc_*"];
const EXAMPLE_ENDINGS: &[&str] = &[".example", ".sample", ".template", ".dist"];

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
    pub secret_like_paths: Vec<String>,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub(super) struct Bucket {
    pub kind: EntryKind,
    pub key: String,
    pub ignore: Vec<String>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(super) enum RootFiles {
    Together,
    OneByOne,
}

impl PlanEntry {
    pub(super) fn of(bucket: &Bucket) -> Self {
        Self {
            key: bucket.key.clone(),
            kind: bucket.kind,
            files: 0,
            sample: Vec::new(),
            is_left_out: bucket.kind.is_left_out(),
            can_toggle: bucket.kind.can_toggle(),
            is_changed: false,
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

fn is_env_reading(name: &str) -> bool {
    name.strip_prefix(ENV_PREFIX)
        .map(|rest| rest.strip_prefix("rc").unwrap_or(rest))
        .is_some_and(|rest| rest.is_empty() || rest.starts_with(['.', '-', '_']))
}

fn is_secret_reading(name: &str) -> bool {
    if is_env_reading(name) || SECRET_NAMES.contains(&name) {
        return true;
    }
    name.rsplit_once('.')
        .is_some_and(|(stem, extension)| !stem.is_empty() && SECRET_EXTENSIONS.contains(&extension))
}

pub(crate) fn is_secret_name(name: &str) -> bool {
    is_secret_reading(&as_the_disk_reads(name))
}

fn is_example_name(name: &str) -> bool {
    let reading = as_the_disk_reads(name);
    is_env_reading(&reading)
        && EXAMPLE_ENDINGS
            .iter()
            .any(|ending| reading.ends_with(ending))
}

pub(super) fn is_secret_to_commit(name: &str) -> bool {
    is_secret_name(name) && !is_example_name(name)
}

fn env_patterns(name: &str) -> Vec<String> {
    let written: String = name.chars().take(ENV_PREFIX.len()).collect();
    let own = match written == ENV_PREFIX {
        true => Vec::new(),
        false => vec![name.to_string(), format!("{written}.*")],
    };
    ENV_PATTERNS
        .iter()
        .map(|rest| format!("{ENV_PREFIX}{rest}"))
        .chain(own)
        .collect()
}

fn secret_patterns(name: &str) -> Vec<String> {
    let reading = as_the_disk_reads(name);
    if is_env_reading(&reading) {
        return env_patterns(name);
    }
    if SECRET_NAMES.contains(&reading.as_str()) {
        return as_written_too(reading, name.to_string());
    }
    match (reading.rsplit_once('.'), name.rsplit_once('.')) {
        (Some((_, extension)), Some((_, written))) => {
            as_written_too(format!("*.{extension}"), format!("*.{written}"))
        }
        _ => as_written_too(reading, name.to_string()),
    }
}

fn as_written_too(pattern: String, written: String) -> Vec<String> {
    if pattern == written {
        return vec![pattern];
    }
    vec![pattern, written]
}

pub(super) fn bucket_of(path: &str, has_goodboy_sessions: bool, root_files: RootFiles) -> Bucket {
    let parts: Vec<&str> = path.split('/').filter(|part| !part.is_empty()).collect();
    let first = parts.first().copied().unwrap_or_default();
    let last = parts.last().copied().unwrap_or_default();
    if path.ends_with('/') {
        return Bucket {
            kind: EntryKind::Repository,
            key: path.to_string(),
            ignore: vec![format!("/{path}")],
        };
    }
    if first == ".goodboy" && parts.len() > 1 {
        return Bucket {
            kind: EntryKind::Goodboy,
            key: ".goodboy/".to_string(),
            ignore: vec!["/.goodboy".to_string()],
        };
    }
    if first == "sessions" && parts.len() > 1 && has_goodboy_sessions {
        return Bucket {
            kind: EntryKind::Goodboy,
            key: "sessions/".to_string(),
            ignore: vec!["/sessions/".to_string()],
        };
    }
    if is_secret_to_commit(last) {
        let patterns = secret_patterns(last);
        return Bucket {
            kind: EntryKind::Secret,
            key: patterns[0].clone(),
            ignore: patterns,
        };
    }
    let folders = &parts[..parts.len().saturating_sub(1)];
    if let Some(found) = folders
        .iter()
        .find(|part| crate::reproducible_dirs::is_dependency(part))
    {
        return Bucket {
            kind: EntryKind::Dependencies,
            key: format!("{found}/"),
            ignore: vec![format!("{found}/")],
        };
    }
    if parts.len() > 1 && crate::reproducible_dirs::is_output_at_top(first) {
        return Bucket {
            kind: EntryKind::Output,
            key: format!("{first}/"),
            ignore: vec![format!("/{first}/")],
        };
    }
    if let Some(known) = crate::reproducible_dirs::system_file_of(last) {
        return Bucket {
            kind: EntryKind::System,
            key: known.to_string(),
            ignore: as_written_too(known.to_string(), last.to_string()),
        };
    }
    if parts.len() <= 1 {
        return Bucket {
            kind: EntryKind::Included,
            key: match root_files {
                RootFiles::Together => ROOT_KEY.to_string(),
                RootFiles::OneByOne => path.to_string(),
            },
            ignore: Vec::new(),
        };
    }
    Bucket {
        kind: EntryKind::Included,
        key: format!("{first}/"),
        ignore: Vec::new(),
    }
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
