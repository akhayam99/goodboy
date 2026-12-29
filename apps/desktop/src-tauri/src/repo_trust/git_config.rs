use super::file_stamp::FileStamp;
use super::git_program::{is_include, GitSetting, GitUse};
use crate::proc::git::Git;
use crate::util::lock_or_recover;
use std::collections::{HashMap, HashSet};
use std::path::{Path, PathBuf};
use std::sync::{LazyLock, Mutex};

type Read = HashMap<PathBuf, (FileStamp, Vec<GitSetting>)>;

static READ: LazyLock<Mutex<Read>> = LazyLock::new(|| Mutex::new(HashMap::new()));

#[derive(Debug, Clone, PartialEq, Eq)]
pub(super) struct ProgramConfig {
    pub name: String,
    pub path: PathBuf,
    pub settings: Vec<GitSetting>,
}

fn is_git_folder(dir: &Path) -> bool {
    std::fs::symlink_metadata(dir.join("HEAD")).is_ok()
        && (dir.join("commondir").is_file()
            || (dir.join("objects").is_dir() && dir.join("refs").is_dir()))
}

fn folder_git_uses(dir: &Path) -> Option<PathBuf> {
    dir.ancestors().find_map(|folder| {
        super::git_folder_in(folder)
            .into_iter()
            .chain(std::iter::once(folder.to_path_buf()))
            .find(|candidate| is_git_folder(candidate))
    })
}

#[derive(Default)]
struct Submodules {
    seen: HashSet<PathBuf>,
    configs: Vec<(String, PathBuf)>,
}

impl Submodules {
    fn add(&mut self, name: &str, folder: &Path) {
        let Ok(entries) = std::fs::read_dir(folder) else {
            return;
        };
        for entry in entries.flatten() {
            let path = entry.path();
            let is_new = path.is_dir()
                && crate::util::native_path::canonicalize(&path)
                    .is_ok_and(|real| self.seen.insert(real));
            if !is_new {
                continue;
            }
            let entry_name = format!("{name}/{}", entry.file_name().to_string_lossy());
            if !is_git_folder(&path) {
                self.add(&entry_name, &path);
                continue;
            }
            self.configs
                .push((format!("{entry_name}/config"), path.join("config")));
            self.add(&format!("{entry_name}/modules"), &path.join("modules"));
        }
    }
}

fn config_files_of(dir: &Path) -> Vec<(String, PathBuf)> {
    let Some(own) = folder_git_uses(dir) else {
        return Vec::new();
    };
    let common = super::common_folder_of(own.clone());
    let mut configs = vec![
        (".git/config".to_string(), common.join("config")),
        (
            ".git/config.worktree".to_string(),
            own.join("config.worktree"),
        ),
    ];
    let mut submodules = Submodules::default();
    for folder in [&common, &own] {
        submodules.add(".git/modules", &folder.join("modules"));
    }
    submodules
        .configs
        .sort_by(|left, right| left.0.cmp(&right.0));
    configs.append(&mut submodules.configs);
    configs
}

fn parsed(listing: &str) -> Vec<GitSetting> {
    listing
        .split('\0')
        .filter(|entry| !entry.is_empty())
        .map(|entry| {
            let (key, value) = entry.split_once('\n').unwrap_or((entry, ""));
            GitSetting {
                key: key.to_string(),
                value: value.to_string(),
            }
        })
        .collect()
}

fn settings_from_git(path: &Path) -> Option<Vec<GitSetting>> {
    let text = std::fs::read(path).ok()?;
    let output = Git::new()
        .args(["config", "--file", "-", "--no-includes", "--null", "--list"])
        .input(text.clone())
        .output()
        .ok()?;
    Some(match output.success() {
        true => parsed(&output.stdout_lossy()),
        false => vec![GitSetting::unread(&text)],
    })
}

pub(super) fn settings_of(path: &Path) -> Vec<GitSetting> {
    settings_read_by(path, settings_from_git)
}

fn settings_read_by(
    path: &Path,
    read: impl Fn(&Path) -> Option<Vec<GitSetting>>,
) -> Vec<GitSetting> {
    let Some(stamp) = FileStamp::of(path) else {
        return Vec::new();
    };
    let known = lock_or_recover(&READ)
        .get(path)
        .filter(|(seen, _)| *seen == stamp)
        .map(|(_, settings)| settings.clone());
    if let Some(settings) = known {
        return settings;
    }
    let Some(settings) = read(path) else {
        return vec![GitSetting::unread(&[])];
    };
    lock_or_recover(&READ).insert(path.to_path_buf(), (stamp, settings.clone()));
    settings
}

fn included_path(from: &Path, value: &str) -> Option<PathBuf> {
    if let Some(rest) = value.strip_prefix("~/") {
        return dirs::home_dir().map(|home| home.join(rest));
    }
    from.parent().map(|folder| folder.join(value))
}

fn add_programs(path: &Path, seen: &mut HashSet<PathBuf>, programs: &mut Vec<GitSetting>) {
    if !seen.insert(path.to_path_buf()) {
        return;
    }
    for setting in settings_of(path) {
        if !setting.runs_a_program() {
            continue;
        }
        let included = is_include(&setting.key)
            .then(|| included_path(path, &setting.value))
            .flatten();
        programs.push(setting);
        if let Some(included) = included {
            add_programs(&included, seen, programs);
        }
    }
}

pub(super) fn program_configs(dir: &Path) -> Vec<ProgramConfig> {
    config_files_of(dir)
        .into_iter()
        .filter_map(|(name, path)| {
            let mut settings = Vec::new();
            add_programs(&path, &mut HashSet::new(), &mut settings);
            (!settings.is_empty()).then_some(ProgramConfig {
                name,
                path,
                settings,
            })
        })
        .collect()
}

pub(super) fn settings_without_programs(dir: &Path, git_use: GitUse) -> Vec<(String, String)> {
    let mut settings: Vec<(String, String)> = Vec::new();
    for setting in program_configs(dir)
        .iter()
        .flat_map(|config| &config.settings)
        .flat_map(|setting| setting.without_the_program(git_use))
    {
        if !settings.contains(&setting) {
            settings.push(setting);
        }
    }
    settings
}

#[cfg(test)]
mod tests;
