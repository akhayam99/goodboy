use super::inert::{self, Area};
use std::path::{Path, PathBuf};

pub(super) const PROVIDER_FOLDERS: [&str; 13] = [
    ".agent",
    ".agents",
    ".claude",
    ".codex",
    ".cursor",
    ".gemini",
    ".github/agents",
    ".github/copilot",
    ".github/extensions",
    ".github/hooks",
    ".github/skills",
    ".grok",
    ".opencode",
];
pub(super) const FOLDERS_OF_ADDED_AGENTS: [&str; 10] = [
    ".cline",
    ".clinerules",
    ".devin",
    ".factory",
    ".goose",
    ".junie",
    ".kimi",
    ".kiro",
    ".qwen",
    ".vibe",
];
pub(super) const FOLDERS_READ_BELOW: [&str; 3] =
    [".claude/skills", ".claude/commands", ".claude/agents"];

const PLUGIN_MARK: &str = "-plugin";
const MAX_ENTRIES: usize = 5_000;
const MAX_DEPTH: usize = 12;

#[derive(Debug, Clone, PartialEq, Eq)]
pub(super) enum Reason {
    File,
    LinkOutside(PathBuf),
    Unread,
    TooMuch,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub(super) struct Found {
    pub place: String,
    pub path: PathBuf,
    pub reason: Reason,
    pub shown: String,
}

#[derive(Debug, Clone, Copy)]
struct Rule<'a> {
    whole: Option<&'a str>,
    is_data: bool,
}

pub(super) struct ProviderWalk {
    root: PathBuf,
    left: usize,
    above: Vec<PathBuf>,
    found: Vec<Found>,
}

struct Entry {
    name: String,
    path: PathBuf,
}

enum Target {
    Folder(PathBuf),
    File,
    Outside(PathBuf),
    Unread,
}

fn entries_of(folder: &Path) -> Option<Vec<Entry>> {
    let mut entries: Vec<Entry> = std::fs::read_dir(folder)
        .ok()?
        .map(|entry| {
            entry.map(|entry| Entry {
                name: entry.file_name().to_string_lossy().into_owned(),
                path: entry.path(),
            })
        })
        .collect::<Result<_, _>>()
        .ok()?;
    entries.retain(|entry| !inert::FILES_THAT_RUN_NOTHING.contains(&entry.name.as_str()));
    entries.sort_by(|left, right| left.name.cmp(&right.name));
    Some(entries)
}

fn is_folder_of_all_skills(place: &str) -> bool {
    inert::area_of(place) == Area::Skills && place.split('/').count() == 2
}

fn holds_a_plugin(entries: &[Entry], has_to_be_marked: bool) -> bool {
    entries.iter().any(|entry| {
        entry.name.starts_with('.') && (!has_to_be_marked || entry.name.ends_with(PLUGIN_MARK))
    })
}

impl ProviderWalk {
    pub(super) fn new(root: &Path) -> Self {
        Self {
            root: crate::util::native_path::canonicalize(root)
                .unwrap_or_else(|_| root.to_path_buf()),
            left: MAX_ENTRIES,
            above: Vec::new(),
            found: Vec::new(),
        }
    }

    fn target_of(&self, path: &Path) -> Target {
        let Ok(own) = std::fs::symlink_metadata(path) else {
            return Target::Unread;
        };
        if own.is_file() {
            return Target::File;
        }
        let Ok(real) = crate::util::native_path::canonicalize(path) else {
            return match std::fs::read_link(path) {
                Ok(named) => Target::Outside(named),
                Err(_) => Target::Unread,
            };
        };
        if !real.starts_with(&self.root) {
            return Target::Outside(real);
        }
        match std::fs::metadata(&real) {
            Ok(metadata) if metadata.is_dir() => Target::Folder(real),
            Ok(metadata) if metadata.is_file() => Target::File,
            _ => Target::Unread,
        }
    }

    fn add(&mut self, place: &str, path: &Path, reason: Reason, rule: Rule<'_>) {
        let shown = match rule.whole {
            Some(whole) => format!("{whole}/"),
            None if path.is_dir() => format!("{place}/"),
            None => place.to_string(),
        };
        self.found.push(Found {
            place: place.to_string(),
            path: path.to_path_buf(),
            reason,
            shown,
        });
    }

    fn look_at(&mut self, place: &str, path: &Path, rule: Rule<'_>) {
        if inert::is_never_loaded(place) {
            return;
        }
        let name = place.rsplit('/').next().unwrap_or(place);
        let is_left_out = rule.whole.is_none() && rule.is_data && !inert::is_skill_file(name);
        match self.target_of(path) {
            Target::Outside(_) if is_left_out && !path.is_dir() => {}
            Target::Outside(real) => self.add(place, path, Reason::LinkOutside(real), rule),
            Target::Unread => self.add(place, path, Reason::Unread, rule),
            Target::Folder(real) => self.enter(place, path, real, rule),
            Target::File if is_left_out => {}
            Target::File if rule.whole.is_none() && inert::is_inert(place, path) => {}
            Target::File => self.add(place, path, Reason::File, rule),
        }
    }

    fn enter(&mut self, place: &str, path: &Path, real: PathBuf, rule: Rule<'_>) {
        let Some(entries) = entries_of(path) else {
            self.add(place, path, Reason::Unread, rule);
            return;
        };
        let is_circle = self.above.contains(&real);
        if is_circle || self.above.len() == MAX_DEPTH || self.left < entries.len() {
            self.add(place, path, Reason::TooMuch, rule);
            return;
        }
        self.left -= entries.len();
        let is_skills = inert::area_of(place) == Area::Skills;
        let is_first = is_folder_of_all_skills(place);
        let is_plugin = is_skills && holds_a_plugin(&entries, is_first || rule.is_data);
        let has_skill =
            is_skills && !is_first && entries.iter().any(|one| inert::is_skill_file(&one.name));
        let whole = rule.whole.or_else(|| is_plugin.then_some(place));
        self.above.push(real);
        for entry in entries {
            let is_data = rule.is_data || has_skill && inert::is_data_folder(&entry.name);
            let inside = format!("{place}/{}", entry.name);
            let is_hidden = is_first && entry.name.starts_with('.');
            let whole = whole.or_else(|| is_hidden.then_some(inside.as_str()));
            self.look_at(&inside, &entry.path, Rule { whole, is_data });
        }
        self.above.pop();
    }

    pub(super) fn folder(&mut self, folder: &Path, name: &str) -> Vec<Found> {
        let path = folder.join(name);
        if std::fs::symlink_metadata(&path).is_ok() {
            let rule = Rule {
                whole: None,
                is_data: false,
            };
            self.look_at(name, &path, rule);
        }
        std::mem::take(&mut self.found)
    }
}
