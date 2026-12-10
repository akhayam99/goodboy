use crate::providers::cli_args::Cli;
use crate::util::lock_or_recover;
use crate::util::MessageError;
use rusqlite::Connection;
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use std::path::{Path, PathBuf};
use std::process::Command;
use std::sync::Mutex;

pub const ENTRIES_KEY: &str = "repo_trust.entries";

const ALWAYS_CONFIG_FILES: [&str; 7] = [
    ".claude/settings.json",
    ".claude/settings.local.json",
    ".codex/config.toml",
    ".cursor/cli.json",
    ".cursor/hooks.json",
    ".cursor/mcp.json",
    ".mcp.json",
];

const MCP_CONFIG_FILES: [&str; 3] = [
    ".gemini/settings.json",
    ".opencode/opencode.json",
    "opencode.json",
];

const OPENCODE_DISABLE_PROJECT_CONFIG: &str = "OPENCODE_DISABLE_PROJECT_CONFIG";
const UNTRUSTED_GIT_CONFIG: [&str; 6] = [
    "-c",
    "core.fsmonitor=false",
    "-c",
    "core.sshCommand=ssh",
    "-c",
    "core.hooksPath=/dev/null",
];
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
}

static ENTRIES: Mutex<Vec<TrustEntry>> = Mutex::new(Vec::new());

fn declares_mcp(path: &Path) -> bool {
    std::fs::read_to_string(path)
        .map(|text| text.to_ascii_lowercase().contains("mcp"))
        .unwrap_or(false)
}

fn config_files(dir: &Path) -> Vec<String> {
    let mut found: Vec<String> = ALWAYS_CONFIG_FILES
        .iter()
        .filter(|name| dir.join(name).is_file())
        .map(|name| name.to_string())
        .collect();
    found.extend(
        MCP_CONFIG_FILES
            .iter()
            .filter(|name| declares_mcp(&dir.join(name)))
            .map(|name| name.to_string()),
    );
    found.sort();
    found
}

fn digest_of(dir: &Path, files: &[String]) -> Option<String> {
    if files.is_empty() {
        return None;
    }
    let mut hasher = Sha256::new();
    for name in files {
        let content = std::fs::read(dir.join(name)).unwrap_or_default();
        hasher.update(name.as_bytes());
        hasher.update([0]);
        hasher.update(content.len().to_le_bytes());
        hasher.update(&content);
    }
    Some(
        hasher
            .finalize()
            .iter()
            .map(|byte| format!("{byte:02x}"))
            .collect(),
    )
}

fn git_dir_of(dir: &Path) -> Option<PathBuf> {
    for ancestor in dir.ancestors() {
        let dot_git = ancestor.join(".git");
        if dot_git.is_dir() {
            return Some(dot_git);
        }
        if dot_git.is_file() {
            let text = std::fs::read_to_string(&dot_git).ok()?;
            let target = text.trim().strip_prefix("gitdir:")?.trim();
            return Some(ancestor.join(target));
        }
    }
    None
}

pub fn repo_key_of(dir: &Path) -> String {
    let common =
        git_dir_of(dir).map(
            |git_dir| match std::fs::read_to_string(git_dir.join("commondir")) {
                Ok(relative) => git_dir.join(relative.trim()),
                Err(_) => git_dir,
            },
        );
    let chosen = common.unwrap_or_else(|| dir.to_path_buf());
    std::fs::canonicalize(&chosen)
        .unwrap_or(chosen)
        .to_string_lossy()
        .into_owned()
}

fn is_remote_a_url(remote: &str) -> bool {
    remote.contains("://") || remote.contains('@') || remote.starts_with('/')
}

fn is_fork_branch(dir: &Path) -> bool {
    use crate::proc::git::Git;
    let Ok(branch) = Git::new()
        .cwd(dir)
        .args(["symbolic-ref", "--short", "-q", "HEAD"])
        .stdout()
    else {
        return false;
    };
    let branch = branch.trim();
    if branch.is_empty() {
        return false;
    }
    Git::new()
        .cwd(dir)
        .args(["config", "--get", &format!("branch.{branch}.remote")])
        .stdout()
        .map(|remote| is_remote_a_url(remote.trim()))
        .unwrap_or(false)
}

fn entry_for(repo_key: &str, digest: &str) -> Option<TrustEntry> {
    lock_or_recover(&ENTRIES)
        .iter()
        .rev()
        .find(|entry| entry.repo_key == repo_key && entry.digest == digest)
        .cloned()
}

pub fn inspect(dir: &Path) -> Inspection {
    let files = config_files(dir);
    let repo_key = repo_key_of(dir);
    let Some(digest) = digest_of(dir, &files) else {
        return Inspection {
            repo_key,
            state: TrustState::None,
            files,
            digest: None,
        };
    };
    let state = match (is_fork_branch(dir), entry_for(&repo_key, &digest)) {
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
    let files = config_files(dir);
    let Some(digest) = digest_of(dir, &files) else {
        return false;
    };
    !entry_for(&repo_key_of(dir), &digest).is_some_and(|entry| entry.is_trusted)
}

pub fn untrusted_git_config(dir: &Path) -> &'static [&'static str] {
    match withholds_git_config(dir) {
        true => &UNTRUSTED_GIT_CONFIG,
        false => &[],
    }
}

pub fn withhold_config_env(command: &mut Command, binary: &str, dir: Option<&str>) {
    if Cli::of_binary(binary) != Some(Cli::Opencode) {
        return;
    }
    if dir.is_none_or(loads_config) {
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
    tauri::async_runtime::spawn_blocking(move || inspect(Path::new(&path)))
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
