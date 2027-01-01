use crate::util::lock_or_recover;
use sha2::{Digest, Sha256};
use std::collections::{HashMap, HashSet};
use std::path::{Path, PathBuf};
use std::sync::{LazyLock, Mutex};

use super::file_stamp::FileStamp;
use super::git_config::program_configs;
use super::skills;

pub(super) const CONFIG_FILES: [&str; 15] = [
    ".claude/settings.json",
    ".claude/settings.local.json",
    ".codex/config.toml",
    ".cursor/cli.json",
    ".cursor/hooks.json",
    ".cursor/mcp.json",
    ".gemini/settings.json",
    ".github/copilot/settings.json",
    ".github/copilot/settings.local.json",
    ".github/mcp.json",
    ".mcp.json",
    ".opencode/opencode.json",
    ".opencode/opencode.jsonc",
    "opencode.json",
    "opencode.jsonc",
];

const COUNTED_SINCE_SKILLS: [&str; 2] = [".github/copilot/settings.local.json", ".github/mcp.json"];

const CODE_FOLDERS: [&str; 4] = [
    ".opencode/plugin",
    ".opencode/plugins",
    ".opencode/tool",
    ".opencode/tools",
];

const HOOK_FOLDER: &str = ".github/hooks";

const FILES_THAT_RUN_NOTHING: [&str; 3] = [".DS_Store", ".gitignore", ".gitkeep"];

#[derive(Debug, Clone, PartialEq, Eq)]
enum Source {
    File(FileStamp),
    LinkOutside(PathBuf),
    GitPrograms(String),
}

#[derive(Debug, Clone, PartialEq, Eq)]
struct Counted {
    name: String,
    path: PathBuf,
    source: Source,
    is_skill: bool,
}

impl Counted {
    fn was_counted_before_skills(&self) -> bool {
        !self.is_skill
            && !COUNTED_SINCE_SKILLS
                .iter()
                .any(|file| self.name.trim_start_matches("../") == *file)
    }
}

#[derive(Debug, Default)]
pub(super) struct ConfigFiles {
    counted: Vec<Counted>,
    shown: Vec<String>,
}

type Digests = HashMap<PathBuf, (Vec<Counted>, String)>;

static DIGESTS: LazyLock<Mutex<Digests>> = LazyLock::new(|| Mutex::new(HashMap::new()));

struct SkillPlace<'a> {
    name: String,
    kind: &'a str,
}

struct Walk {
    root: PathBuf,
    seen: HashSet<PathBuf>,
}

fn repository_folders(dir: &Path) -> Vec<(String, PathBuf)> {
    let depth = dir
        .ancestors()
        .position(|ancestor| ancestor.join(".git").exists())
        .unwrap_or(0);
    dir.ancestors()
        .take(depth + 1)
        .enumerate()
        .map(|(level, folder)| ("../".repeat(level), folder.to_path_buf()))
        .collect()
}

fn entries_of(folder: &Path) -> Vec<(String, PathBuf)> {
    let Ok(entries) = std::fs::read_dir(folder) else {
        return Vec::new();
    };
    entries
        .flatten()
        .map(|entry| {
            let name = entry.file_name().to_string_lossy().into_owned();
            (name, entry.path())
        })
        .filter(|(name, _)| !FILES_THAT_RUN_NOTHING.contains(&name.as_str()))
        .collect()
}

impl ConfigFiles {
    fn add_file(&mut self, name: &str, path: &Path) -> bool {
        let Some(stamp) = FileStamp::of(path) else {
            return false;
        };
        self.counted.push(Counted {
            name: name.to_string(),
            path: path.to_path_buf(),
            source: Source::File(stamp),
            is_skill: false,
        });
        true
    }

    fn add_shown_file(&mut self, name: String, path: &Path) {
        if self.add_file(&name, path) {
            self.shown.push(name);
        }
    }

    fn add_link_outside(&mut self, name: &str, folder: &Path, walk: &Walk) -> bool {
        let Ok(real) = crate::util::native_path::canonicalize(folder) else {
            return false;
        };
        if real.starts_with(&walk.root) {
            return false;
        }
        self.counted.push(Counted {
            name: name.to_string(),
            path: folder.to_path_buf(),
            source: Source::LinkOutside(real),
            is_skill: false,
        });
        true
    }

    fn add_folder(&mut self, name: &str, folder: &Path, walk: &mut Walk) -> bool {
        if self.add_link_outside(name, folder, walk) {
            return true;
        }
        let is_new =
            crate::util::native_path::canonicalize(folder).is_ok_and(|real| walk.seen.insert(real));
        if !is_new {
            return false;
        }
        let mut has_any = false;
        for (entry, path) in entries_of(folder) {
            let entry_name = format!("{name}/{entry}");
            has_any |= match path.is_dir() {
                true => self.add_folder(&entry_name, &path, walk),
                false => self.add_file(&entry_name, &path),
            };
        }
        has_any
    }

    fn add_code_folder(&mut self, name: &str, folder: &Path, walk: &mut Walk) {
        if !folder.is_dir() {
            return;
        }
        if self.add_link_outside(name, folder, walk) {
            self.shown.push(format!("{name}/"));
            return;
        }
        for (entry, path) in entries_of(folder) {
            let entry_name = format!("{name}/{entry}");
            if !path.is_dir() {
                self.add_shown_file(entry_name, &path);
                continue;
            }
            if self.add_folder(&entry_name, &path, walk) {
                self.shown.push(format!("{entry_name}/"));
            }
        }
    }

    fn add_hooks(&mut self, name: &str, folder: &Path) {
        for (entry, path) in entries_of(folder) {
            if entry.to_ascii_lowercase().ends_with(".json") {
                self.add_shown_file(format!("{name}/{entry}"), &path);
            }
        }
    }

    fn add_skills_in(&mut self, place: &SkillPlace<'_>, folder: &Path, walk: &mut Walk) {
        if self.add_link_outside(&place.name, folder, walk) {
            self.shown.push(format!("{}/", place.name));
            return;
        }
        let is_new =
            crate::util::native_path::canonicalize(folder).is_ok_and(|real| walk.seen.insert(real));
        if !is_new {
            return;
        }
        for (entry, path) in entries_of(folder) {
            let name = format!("{}/{entry}", place.name);
            if path.is_dir() {
                if !skills::FOLDERS_WITHOUT_SKILLS.contains(&entry.as_str()) {
                    self.add_skills_in(&SkillPlace { name, ..*place }, &path, walk);
                }
                continue;
            }
            if skills::is_skill_file(place.kind, &entry) && skills::acts_by_itself(&path) {
                self.add_shown_file(name, &path);
            }
        }
    }

    fn add_skills(&mut self, prefix: &str, folder: &Path, walk: &mut Walk) {
        let before = self.counted.len();
        for kind in skills::SKILL_FOLDERS {
            let place = SkillPlace {
                name: format!("{prefix}{kind}"),
                kind,
            };
            self.add_skills_in(&place, &folder.join(kind), walk);
        }
        for counted in &mut self.counted[before..] {
            counted.is_skill = true;
        }
    }

    fn add_git_programs(&mut self, dir: &Path) {
        for config in program_configs(dir) {
            let programs = config
                .settings
                .iter()
                .map(|setting| format!("{}\n{}\0", setting.key, setting.value))
                .collect();
            self.shown.push(config.name.clone());
            self.counted.push(Counted {
                name: config.name,
                path: config.path,
                source: Source::GitPrograms(programs),
                is_skill: false,
            });
        }
    }

    pub(super) fn find(dir: &Path) -> Self {
        let mut files = Self::default();
        files.add_git_programs(dir);
        let folders = repository_folders(dir);
        let root = folders.last().map_or(dir, |(_, folder)| folder);
        let mut walk = Walk {
            root: crate::util::native_path::canonicalize(root)
                .unwrap_or_else(|_| root.to_path_buf()),
            seen: HashSet::new(),
        };
        for (prefix, folder) in &folders {
            for name in CONFIG_FILES {
                files.add_shown_file(format!("{prefix}{name}"), &folder.join(name));
            }
            for name in CODE_FOLDERS {
                files.add_code_folder(&format!("{prefix}{name}"), &folder.join(name), &mut walk);
            }
            files.add_hooks(&format!("{prefix}{HOOK_FOLDER}"), &folder.join(HOOK_FOLDER));
            files.add_skills(prefix, folder, &mut walk);
        }
        for below in skills::folders_below(dir) {
            files.add_skills(&format!("{below}/"), &dir.join(&below), &mut walk);
        }
        files
            .counted
            .sort_by(|left, right| left.name.cmp(&right.name));
        files.shown.sort();
        files
    }

    pub(super) fn shown(&self) -> Vec<String> {
        self.shown.clone()
    }

    pub(super) fn has_skills(&self) -> bool {
        self.counted.iter().any(|counted| counted.is_skill)
    }

    pub(super) fn digest_before_skills(&self, dir: &Path) -> Option<String> {
        if self.counted.iter().all(Counted::was_counted_before_skills) {
            return self.digest(dir);
        }
        let counted: Vec<Counted> = self
            .counted
            .iter()
            .filter(|counted| counted.was_counted_before_skills())
            .cloned()
            .collect();
        let before = Self {
            counted,
            shown: Vec::new(),
        };
        (!before.counted.is_empty()).then(|| before.hash())
    }

    pub(super) fn digest(&self, dir: &Path) -> Option<String> {
        if self.counted.is_empty() {
            return None;
        }
        let known = lock_or_recover(&DIGESTS)
            .get(dir)
            .filter(|(counted, _)| *counted == self.counted)
            .map(|(_, digest)| digest.clone());
        if known.is_some() {
            return known;
        }
        let digest = self.hash();
        lock_or_recover(&DIGESTS).insert(dir.to_path_buf(), (self.counted.clone(), digest.clone()));
        Some(digest)
    }

    fn hash(&self) -> String {
        let mut hasher = Sha256::new();
        for file in &self.counted {
            let content = match &file.source {
                Source::File(_) => std::fs::read(&file.path).unwrap_or_default(),
                Source::LinkOutside(target) => target.to_string_lossy().into_owned().into_bytes(),
                Source::GitPrograms(programs) => programs.clone().into_bytes(),
            };
            hasher.update(file.name.as_bytes());
            hasher.update([0]);
            hasher.update(content.len().to_le_bytes());
            hasher.update(&content);
        }
        hasher
            .finalize()
            .iter()
            .map(|byte| format!("{byte:02x}"))
            .collect()
    }
}
