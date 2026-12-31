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

pub(super) const ROOT_SAMPLE: usize = 3;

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

fn is_secret_reading(name: &str) -> bool {
    if name.starts_with(ENV_PREFIX) || SECRET_NAMES.contains(&name) {
        return true;
    }
    name.rsplit_once('.')
        .is_some_and(|(stem, extension)| !stem.is_empty() && SECRET_EXTENSIONS.contains(&extension))
}

pub(crate) fn is_secret_name(name: &str) -> bool {
    is_secret_reading(&as_the_disk_reads(name))
}

fn secret_patterns(name: &str) -> Vec<String> {
    let reading = as_the_disk_reads(name);
    if reading.starts_with(ENV_PREFIX) {
        let written: String = name.chars().take(ENV_PREFIX.len()).collect();
        return as_written_too(format!("{ENV_PREFIX}*"), format!("{written}*"));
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
    if is_secret_name(last) {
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
        entry.files = entry.files.saturating_add(1);
        if entry.sample.len() < ROOT_SAMPLE {
            entry.sample.push(path.trim_end_matches('/').to_string());
        }
    }
    let mut entries: Vec<PlanEntry> = grouped.into_values().collect();
    entries.sort_by(entry_order);
    entries
}
