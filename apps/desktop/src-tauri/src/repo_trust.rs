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
mod folders_above;
mod folders_below;
mod git_config;
mod git_program;
mod head;
mod inert;
pub(crate) mod outside_code;
mod provider_holds;
mod provider_walk;
mod unheld_config;

pub(crate) use acts_by_itself::acts_by_itself;
use config_files::{repository_folders, ConfigFiles};
pub use git_program::GitUse;
pub(crate) use provider_holds::{
    codex_trust_args, held_elsewhere, withholds_project_config, HeldElsewhere,
};
use provider_holds::{held_of, holds_agent_text};
pub use unheld_config::unheld_config_problem;

pub const ENTRIES_KEY: &str = "repo_trust.entries";

const OPENCODE_DISABLE_PROJECT_CONFIG: &str = "OPENCODE_DISABLE_PROJECT_CONFIG";
const OPENCODE_DISABLE_EXTERNAL_SKILLS: &str = "OPENCODE_DISABLE_EXTERNAL_SKILLS";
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
    pub is_text_held: bool,
    pub has_held_skills: bool,
    pub has_held_agents: bool,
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

fn inspect_found(dir: &Path, found: &ConfigFiles) -> Inspection {
    let repo_key = repo_key_of(dir);
    let is_outside = outside_code::holds_outside_code(dir);
    let digest = found.digest(dir);
    let answer = digest
        .as_deref()
        .and_then(|digest| entry_for(&repo_key, digest));
    let state = match (&digest, answer) {
        (None, _) => TrustState::None,
        (Some(_), _) if is_outside => TrustState::Fork,
        (Some(_), Some(entry)) if entry.is_trusted => TrustState::Trusted,
        (Some(_), Some(_)) => TrustState::Declined,
        (Some(_), None) => TrustState::Ask,
    };
    let is_held = is_outside || !matches!(state, TrustState::None | TrustState::Trusted);
    let held = match is_held {
        true => held_of(dir, found, is_outside),
        false => HeldElsewhere::default(),
    };
    Inspection {
        repo_key,
        state,
        files: found.shown(),
        digest,
        digest_before_skills: found.digest_before_skills(dir),
        is_outside,
        is_text_held: is_outside && holds_agent_text(dir),
        has_held_skills: held.has_skills,
        has_held_agents: held.has_agents,
    }
}

pub fn inspect(dir: &Path) -> Inspection {
    inspect_found(dir, &ConfigFiles::find(dir))
}

fn inspect_a_new_folder(dir: &Path) -> Inspection {
    let files = ConfigFiles::find(dir);
    let is_all_shown = files.shows_the_servers_of_a_new_folder(dir);
    let inspection = inspect_found(dir, &files.in_a_new_folder(dir));
    match is_all_shown {
        true => inspection,
        false => Inspection {
            digest: None,
            digest_before_skills: None,
            ..inspection
        },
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
    let dir = dir.filter(|dir| !dir.is_empty());
    if dir.is_some_and(|dir| !withholds_project_config(dir)) {
        return;
    }
    command.env(OPENCODE_DISABLE_PROJECT_CONFIG, "1");
    if dir.is_some() {
        command.env(OPENCODE_DISABLE_EXTERNAL_SKILLS, "1");
    }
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
pub async fn repo_trust_inspect(
    path: String,
    is_new_folder: Option<bool>,
) -> Result<Inspection, MessageError> {
    tauri::async_runtime::spawn_blocking(move || {
        let dir = Path::new(&path);
        crate::logging::note_failure("outside branch mark", outside_code::keep_mark(dir));
        match is_new_folder {
            Some(true) => inspect_a_new_folder(dir),
            _ => inspect(dir),
        }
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
