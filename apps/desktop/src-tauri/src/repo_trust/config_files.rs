use crate::proc::git::Git;
use crate::util::lock_or_recover;
use sha2::{Digest, Sha256};
use std::collections::{HashMap, HashSet};
use std::path::{Path, PathBuf};
use std::sync::{LazyLock, Mutex};

use super::file_stamp::FileStamp;
use super::folders_above::{folders_above, folders_above_a_new_one, is_home, SERVERS_FILE};
use super::folders_below::folders_below;
use super::git_config::program_configs;
use super::inert::{area_of, Area, FILES_THAT_RUN_NOTHING};
use super::provider_walk::{Found, ProviderWalk, Reason, FOLDERS_READ_BELOW, PROVIDER_FOLDERS};

pub(super) const CONFIG_FILES: [&str; 16] = [
    ".claude/settings.json",
    ".claude/settings.local.json",
    ".codex/config.toml",
    ".cursor/cli.json",
    ".cursor/hooks.json",
    ".cursor/mcp.json",
    ".gemini/settings.json",
    ".github/copilot/settings.json",
    ".github/copilot/settings.local.json",
    ".github/lsp.json",
    ".github/mcp.json",
    ".mcp.json",
    ".opencode/opencode.json",
    ".opencode/opencode.jsonc",
    "opencode.json",
    "opencode.jsonc",
];

const COUNTED_SINCE_SKILLS: [&str; 3] = [
    ".github/copilot/settings.local.json",
    ".github/lsp.json",
    ".github/mcp.json",
];

const CODE_FOLDERS: [&str; 4] = [
    ".opencode/plugin",
    ".opencode/plugins",
    ".opencode/tool",
    ".opencode/tools",
];

const ABOVE: &str = "above/";

const SETTINGS_OF_ONE_FOLDER: [&str; 2] = [".claude/settings.json", ".claude/settings.local.json"];

const HOOK_FOLDER: &str = ".github/hooks";

#[derive(Debug, Clone, PartialEq, Eq)]
enum Source {
    File(FileStamp),
    LinkOutside(PathBuf),
    GitPrograms(String),
    Unseen(&'static str),
}

#[derive(Debug, Clone, PartialEq, Eq)]
struct Counted {
    name: String,
    hashed_name: String,
    path: PathBuf,
    source: Source,
    is_newly_counted: bool,
    area: Area,
}

impl Counted {
    fn is_above(&self) -> bool {
        Path::new(&self.name).is_absolute()
    }

    fn was_counted_before_skills(&self) -> bool {
        !self.is_newly_counted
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

struct Walk {
    root: PathBuf,
    seen: HashSet<PathBuf>,
}

pub(super) fn repository_folders(dir: &Path) -> Vec<(String, PathBuf)> {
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

fn top_of(dir: &Path) -> PathBuf {
    repository_folders(dir)
        .pop()
        .map_or_else(|| dir.to_path_buf(), |(_, folder)| folder)
}

fn is_readable_file(path: &Path) -> bool {
    path.is_file() && std::fs::File::open(path).is_ok()
}

fn loads_from_above(found: &Found) -> bool {
    !SETTINGS_OF_ONE_FOLDER.contains(&found.place.as_str())
        && !matches!(found.reason, Reason::Unread)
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

fn tracked_of(dir: &Path, counted: &[Counted]) -> Option<HashSet<String>> {
    super::git_dir_of(dir)?;
    let names: Vec<&String> = counted
        .iter()
        .filter(|one| !one.is_above() && !matches!(one.source, Source::GitPrograms(_)))
        .map(|one| &one.name)
        .collect();
    if names.is_empty() {
        return Some(HashSet::new());
    }
    let output = Git::new()
        .arg("-C")
        .arg(dir)
        .args(["--literal-pathspecs", "-c", "core.fsmonitor=false"])
        .args(["ls-files", "-z", "--"])
        .args(names)
        .output()
        .ok()
        .filter(|output| output.success())?;
    Some(
        output
            .stdout_lossy()
            .split('\0')
            .map(str::to_string)
            .collect(),
    )
}

impl ConfigFiles {
    fn add_file(&mut self, name: &str, path: &Path) -> bool {
        let Some(stamp) = FileStamp::of(path) else {
            return false;
        };
        self.counted.push(Counted {
            name: name.to_string(),
            hashed_name: name.to_string(),
            path: path.to_path_buf(),
            source: Source::File(stamp),
            is_newly_counted: false,
            area: Area::Other,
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
            hashed_name: name.to_string(),
            path: folder.to_path_buf(),
            source: Source::LinkOutside(real),
            is_newly_counted: false,
            area: Area::Other,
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

    fn add_found(&mut self, prefix: &str, found: Found) {
        let name = format!("{prefix}{}", found.place);
        let hashed_name = match Path::new(prefix).is_absolute() {
            true => format!("{ABOVE}{}", found.place),
            false => name.clone(),
        };
        let source = match found.reason {
            Reason::LinkOutside(target) => Source::LinkOutside(target),
            Reason::TooMuch => Source::Unseen("too much to read"),
            Reason::Unread => Source::Unseen("not readable"),
            Reason::File => {
                FileStamp::of(&found.path).map_or(Source::Unseen("not readable"), Source::File)
            }
        };
        let shown = format!("{prefix}{}", found.shown);
        if !self.shown.contains(&shown) {
            self.shown.push(shown);
        }
        self.counted.push(Counted {
            name,
            hashed_name,
            area: area_of(&found.place),
            path: found.path,
            source,
            is_newly_counted: true,
        });
    }

    fn add_folders(
        &mut self,
        places: &[(String, PathBuf)],
        names: &[&str],
        walk: &mut ProviderWalk,
    ) {
        let known: HashSet<String> = self
            .counted
            .iter()
            .map(|counted| counted.name.clone())
            .collect();
        for (prefix, folder) in places {
            for found in names.iter().flat_map(|name| walk.folder(folder, name)) {
                if !known.contains(&format!("{prefix}{}", found.place)) {
                    self.add_found(prefix, found);
                }
            }
        }
    }

    fn add_servers_of(&mut self, folders: &[PathBuf]) {
        for folder in folders {
            let path = folder.join(SERVERS_FILE);
            if is_readable_file(&path) {
                self.add_found(
                    &format!("{}/", folder.to_string_lossy()),
                    Found {
                        place: SERVERS_FILE.to_string(),
                        path,
                        reason: Reason::File,
                        shown: SERVERS_FILE.to_string(),
                    },
                );
            }
        }
    }

    fn add_above(&mut self, dir: &Path, top: &Path) {
        let folders = folders_above(top);
        self.add_servers_of(&folders);
        if super::git_dir_of(dir).is_some() {
            return;
        }
        for folder in folders {
            let mut walk = ProviderWalk::new(&folder);
            let prefix = format!("{}/", folder.to_string_lossy());
            for found in PROVIDER_FOLDERS
                .iter()
                .flat_map(|name| walk.folder(&folder, name))
                .filter(loads_from_above)
            {
                self.add_found(&prefix, found);
            }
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
                hashed_name: config.name.clone(),
                name: config.name,
                path: config.path,
                source: Source::GitPrograms(programs),
                is_newly_counted: false,
                area: Area::Other,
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
        }
        let mut walk = ProviderWalk::new(root);
        let own: Vec<(String, PathBuf)> = folders
            .iter()
            .filter(|(_, folder)| !is_home(folder))
            .cloned()
            .collect();
        files.add_folders(&own, &PROVIDER_FOLDERS, &mut walk);
        let below: Vec<(String, PathBuf)> = folders_below(dir)
            .into_iter()
            .map(|name| (format!("{name}/"), dir.join(name)))
            .collect();
        files.add_folders(&below, &FOLDERS_READ_BELOW, &mut walk);
        files.add_above(dir, root);
        files.sort();
        files
    }

    fn sort(&mut self) {
        self.counted
            .sort_by(|left, right| left.name.cmp(&right.name));
        self.shown.sort();
    }

    pub(super) fn shown(&self) -> Vec<String> {
        self.shown.clone()
    }

    pub(super) fn shows_the_servers_of_a_new_folder(&self, dir: &Path) -> bool {
        let shown: HashSet<PathBuf> = self
            .counted
            .iter()
            .filter_map(|counted| crate::util::native_path::canonicalize(&counted.path).ok())
            .collect();
        folders_above_a_new_one(&top_of(dir))
            .iter()
            .map(|folder| folder.join(SERVERS_FILE))
            .filter(|path| is_readable_file(path))
            .all(|path| {
                crate::util::native_path::canonicalize(&path)
                    .is_ok_and(|real| shown.contains(&real))
            })
    }

    pub(super) fn in_a_new_folder(mut self, dir: &Path) -> Self {
        let Some(tracked) = tracked_of(dir, &self.counted) else {
            return self;
        };
        self.counted.retain(|counted| {
            let inside = format!("{}/", counted.name);
            matches!(counted.source, Source::GitPrograms(_))
                || tracked.contains(&counted.name)
                || tracked.iter().any(|name| name.starts_with(&inside))
        });
        self.add_servers_of(&folders_above_a_new_one(&top_of(dir)));
        self.sort();
        self
    }

    pub(super) fn holds_any_in(&self, areas: &[Area]) -> bool {
        self.counted
            .iter()
            .any(|counted| areas.contains(&counted.area))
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
                Source::Unseen(reason) => reason.as_bytes().to_vec(),
            };
            hasher.update(file.hashed_name.as_bytes());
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
