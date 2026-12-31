use std::collections::{BTreeMap, BTreeSet};

use super::plan::{bucket_of, entry_order, Bucket, EntryKind, PlanEntry, RootFiles, ROOT_SAMPLE};

const IGNORE_FILE: &str = ".gitignore";

#[derive(Debug, Clone, Default, PartialEq, Eq)]
pub(super) struct FolderFiles {
    pub tracked: BTreeSet<String>,
    pub fresh: BTreeSet<String>,
    pub changed: BTreeSet<String>,
    pub removed: BTreeSet<String>,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub(super) struct PlannedEntry {
    pub entry: PlanEntry,
    pub paths: Vec<String>,
}

#[derive(Debug, PartialEq, Eq)]
pub(super) struct Unmerged(pub usize);

fn is_unmerged(code: &str) -> bool {
    code.contains('U') || code == "AA" || code == "DD"
}

fn is_gone(code: &str) -> bool {
    code.ends_with('D') || code == "D "
}

pub(super) fn read_status(raw: &str, tracked: BTreeSet<String>) -> Result<FolderFiles, Unmerged> {
    let mut files = FolderFiles {
        tracked,
        ..FolderFiles::default()
    };
    let mut unmerged = 0;
    for row in raw.split('\0') {
        let (Some(code), Some(path)) = (row.get(..2), row.get(3..)) else {
            continue;
        };
        if is_unmerged(code) {
            unmerged += 1;
            continue;
        }
        let path = path.to_string();
        match (files.tracked.contains(&path), is_gone(code)) {
            (true, true) => files.removed.insert(path),
            (true, false) => files.changed.insert(path),
            (false, true) => false,
            (false, false) => files.fresh.insert(path),
        };
    }
    if unmerged > 0 {
        return Err(Unmerged(unmerged));
    }
    let changed = &files.changed;
    files.removed.retain(|path| !changed.contains(path));
    Ok(files)
}

fn included_bucket(path: &str) -> Bucket {
    Bucket {
        kind: EntryKind::Included,
        key: match path.split_once('/') {
            Some((folder, _)) => format!("{folder}/"),
            None => path.to_string(),
        },
        ignore: Vec::new(),
    }
}

struct Row {
    planned: PlannedEntry,
    has_tracked: bool,
    has_change: bool,
}

impl Row {
    fn of(bucket: &Bucket) -> Self {
        Self {
            planned: PlannedEntry {
                entry: PlanEntry::of(bucket),
                paths: Vec::new(),
            },
            has_tracked: false,
            has_change: false,
        }
    }

    fn closed(self) -> PlannedEntry {
        let mut planned = self.planned;
        if planned.entry.kind == EntryKind::Included {
            planned.entry.can_toggle = !self.has_tracked && planned.entry.key != IGNORE_FILE;
            planned.entry.is_changed = self.has_tracked && self.has_change;
        }
        planned
    }
}

pub(super) fn publish_entries(
    files: &FolderFiles,
    has_goodboy_sessions: bool,
) -> Vec<PlannedEntry> {
    let mut rows: BTreeMap<(EntryKind, String), Row> = BTreeMap::new();
    let tracked = files.tracked.iter().map(|path| (path, true));
    let fresh = files.fresh.iter().map(|path| (path, false));
    for (path, is_tracked) in tracked.chain(fresh) {
        let bucket = match is_tracked {
            true => included_bucket(path),
            false => bucket_of(path, has_goodboy_sessions, RootFiles::OneByOne),
        };
        let row = rows
            .entry((bucket.kind, bucket.key.clone()))
            .or_insert_with(|| Row::of(&bucket));
        let is_removed = files.removed.contains(path);
        row.has_tracked |= is_tracked;
        row.has_change |= !is_tracked || is_removed || files.changed.contains(path);
        row.planned.entry.add_ignore(bucket.ignore);
        if is_removed {
            continue;
        }
        row.planned.entry.files = row.planned.entry.files.saturating_add(1);
        if row.planned.entry.sample.len() < ROOT_SAMPLE {
            let sample = path.trim_end_matches('/').to_string();
            row.planned.entry.sample.push(sample);
        }
        row.planned.paths.push(path.clone());
    }
    let mut planned: Vec<PlannedEntry> = rows.into_values().map(Row::closed).collect();
    planned.sort_by(|left, right| entry_order(&left.entry, &right.entry));
    planned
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
