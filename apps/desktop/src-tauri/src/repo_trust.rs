use crate::providers::cli_args::Cli;
use crate::util::lock_or_recover;
use crate::util::MessageError;
use rusqlite::Connection;
use serde::{Deserialize, Serialize};
use std::path::{Path, PathBuf};
use std::process::Command;
use std::sync::Mutex;

mod acts_by_itself;
mod config_files;
mod file_stamp;
mod git_config;
mod git_program;
pub(crate) mod outside_code;
mod skills;
mod unheld_config;

pub(crate) use acts_by_itself::acts_by_itself;
use config_files::ConfigFiles;
pub use git_program::GitUse;
pub use unheld_config::unheld_config_problem;

pub const ENTRIES_KEY: &str = "repo_trust.entries";

const OPENCODE_DISABLE_PROJECT_CONFIG: &str = "OPENCODE_DISABLE_PROJECT_CONFIG";
const UNTRUSTED_GIT_CONFIG: [&str; 6] = [
    "-c",
    "core.fsmonitor=false",
    "-c",
    "core.sshCommand=ssh",
    "-c",
    "core.hooksPath=/dev/null",
];
const NO_HOOKS: (&str, &str) = ("core.hooksPath", "/dev/null");
const MAX_ENTRIES_PER_REPO: usize = 24;

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TrustEntry {
    pub repo_key: String,
    pub digest: String,
    pub is_trusted: bool,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "kebab-case")]
pub enum TrustState {
    None,
    Trusted,
    Ask,
    Declined,
    Fork,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Inspection {
    pub repo_key: String,
    pub state: TrustState,
    pub files: Vec<String>,
    pub digest: Option<String>,
    pub digest_before_skills: Option<String>,
    pub is_outside: bool,
}

static ENTRIES: Mutex<Vec<TrustEntry>> = Mutex::new(Vec::new());

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct GitOverrides {
    pub args: Vec<String>,
    pub envs: Vec<(String, String)>,
}

fn git_folder_in(folder: &Path) -> Option<PathBuf> {
    let dot_git = folder.join(".git");
    if dot_git.is_dir() {
        return Some(dot_git);
    }
    let text = std::fs::read_to_string(&dot_git).ok()?;
    let target = text.trim().strip_prefix("gitdir:")?.trim();
    Some(folder.join(target))
}

fn git_dir_of(dir: &Path) -> Option<PathBuf> {
    let holder = dir
        .ancestors()
        .find(|ancestor| ancestor.join(".git").exists())?;
    git_folder_in(holder)
}

fn common_folder_of(git_dir: PathBuf) -> PathBuf {
    match std::fs::read_to_string(git_dir.join("commondir")) {
        Ok(relative) => git_dir.join(relative.trim()),
        Err(_) => git_dir,
    }
}

pub fn repo_key_of(dir: &Path) -> String {
    let chosen = git_dir_of(dir)
        .map(common_folder_of)
        .unwrap_or_else(|| dir.to_path_buf());
    crate::util::native_path::canonicalize(&chosen)
        .unwrap_or(chosen)
        .to_string_lossy()
        .into_owned()
}

fn entry_for(repo_key: &str, digest: &str) -> Option<TrustEntry> {
    lock_or_recover(&ENTRIES)
        .iter()
        .rev()
        .find(|entry| entry.repo_key == repo_key && entry.digest == digest)
        .cloned()
}

pub fn inspect(dir: &Path) -> Inspection {
    let found = ConfigFiles::find(dir);
    let files = found.shown();
    let repo_key = repo_key_of(dir);
    let is_outside = outside_code::holds_outside_code(dir);
    let digest_before_skills = found.digest_before_skills(dir);
    let Some(digest) = found.digest(dir) else {
        return Inspection {
            repo_key,
            state: TrustState::None,
            files,
            digest: None,
            digest_before_skills,
            is_outside,
        };
    };
    let state = match (is_outside, entry_for(&repo_key, &digest)) {
        (true, _) => TrustState::Fork,
        (false, Some(entry)) if entry.is_trusted => TrustState::Trusted,
        (false, Some(_)) => TrustState::Declined,
        (false, None) => TrustState::Ask,
    };
    Inspection {
        repo_key,
        state,
        files,
        digest: Some(digest),
        digest_before_skills,
        is_outside,
    }
}

pub fn loads_config(dir: &str) -> bool {
    if dir.is_empty() {
        return true;
    }
    matches!(
        inspect(Path::new(dir)).state,
        TrustState::None | TrustState::Trusted
    )
}

pub(crate) fn withholds_skills(dir: &str) -> bool {
    !loads_config(dir) && ConfigFiles::find(Path::new(dir)).has_skills()
}

pub fn withholds_git_config(dir: &Path) -> bool {
    let Some(digest) = ConfigFiles::find(dir).digest(dir) else {
        return false;
    };
    !entry_for(&repo_key_of(dir), &digest).is_some_and(|entry| entry.is_trusted)
}

pub fn untrusted_git_config(dir: &Path, git_use: GitUse) -> GitOverrides {
    let mut overrides = GitOverrides {
        args: Vec::new(),
        envs: Vec::new(),
    };
    if !withholds_git_config(dir) {
        if outside_code::holds_outside_code(dir) {
            let (key, value) = NO_HOOKS;
            overrides
                .args
                .extend(["-c".to_string(), format!("{key}={value}")]);
        }
        return overrides;
    }
    overrides
        .args
        .extend(UNTRUSTED_GIT_CONFIG.map(str::to_string));
    for (index, (key, value)) in git_config::settings_without_programs(dir, git_use)
        .into_iter()
        .enumerate()
    {
        if !key.contains('=') {
            overrides
                .args
                .extend(["-c".to_string(), format!("{key}={value}")]);
            continue;
        }
        let name = format!("GOODBOY_GIT_VALUE_{index}");
        overrides.args.push(format!("--config-env={key}={name}"));
        overrides.envs.push((name, value));
    }
    overrides
}

fn withhold_git_programs(command: &mut Command, dir: &str) {
    let dir = Path::new(dir);
    let mut settings = match withholds_git_config(dir) {
        true => git_config::settings_without_programs(dir, GitUse::Write),
        false => Vec::new(),
    };
    if outside_code::holds_outside_code(dir) {
        let (key, value) = NO_HOOKS;
        settings.push((key.to_string(), value.to_string()));
    }
    if !settings.is_empty() {
        crate::proc::git_env::append_git_config(command, &settings);
    }
}

pub fn withhold_config_env(command: &mut Command, binary: &str, dir: Option<&str>) {
    if let Some(dir) = dir.filter(|dir| !dir.is_empty()) {
        withhold_git_programs(command, dir);
    }
    if Cli::of_binary(binary) != Some(Cli::Opencode) {
        return;
    }
    let is_loading = dir.filter(|dir| !dir.is_empty()).is_some_and(loads_config);
    if is_loading {
        return;
    }
    command.env(OPENCODE_DISABLE_PROJECT_CONFIG, "1");
}

fn newest_entries(entries: Vec<TrustEntry>) -> Vec<TrustEntry> {
    let mut kept: Vec<TrustEntry> = Vec::new();
    for entry in entries.into_iter().rev() {
        let count = kept
            .iter()
            .filter(|other| other.repo_key == entry.repo_key)
            .count();
        if count < MAX_ENTRIES_PER_REPO {
            kept.push(entry);
        }
    }
    kept.reverse();
    kept
}

pub fn hydrate(conn: &Connection) {
    let raw: Option<String> = conn
        .query_row(
            "SELECT value FROM settings WHERE key = ?1",
            [ENTRIES_KEY],
            |row| row.get(0),
        )
        .ok();
    let Some(raw) = raw else {
        return;
    };
    match serde_json::from_str::<Vec<TrustEntry>>(&raw) {
        Ok(entries) => *lock_or_recover(&ENTRIES) = newest_entries(entries),
        Err(error) => log::warn!("[goodboy] the repository trust records are unreadable: {error}"),
    }
}

#[tauri::command]
pub async fn repo_trust_inspect(path: String) -> Result<Inspection, MessageError> {
    tauri::async_runtime::spawn_blocking(move || {
        let dir = Path::new(&path);
        crate::logging::note_failure("outside branch mark", outside_code::keep_mark(dir));
        inspect(dir)
    })
    .await
    .map_err(|error| MessageError::Failed(error.to_string()))
}

#[tauri::command]
pub fn repo_trust_apply(app: tauri::AppHandle) -> Result<(), MessageError> {
    use tauri::Manager;
    let Some(database) = app.try_state::<crate::db::Db>() else {
        return Err(MessageError::Failed(
            "the local database is not open, so the trust list did not reload".to_string(),
        ));
    };
    hydrate(&lock_or_recover(&database.0));
    Ok(())
}

#[cfg(test)]
pub(crate) fn add_entry_for_test(entry: TrustEntry) {
    lock_or_recover(&ENTRIES).push(entry);
}

#[cfg(test)]
mod tests;
