use std::fs;
use std::path::{Path, PathBuf};
use std::sync::Mutex;
use std::time::{Duration, Instant, SystemTime};

use serde::Serialize;
use serde_json::{Map, Value};
use sha2::{Digest, Sha256};

const AUTH_FILE: &str = "mcp-auth.json";
const SEED_FILE: &str = "goodboy-mcp-seed.json";
const ORIGIN_FILE: &str = "goodboy-mcp-origin.json";
const BASE_LIMIT: usize = 83;
const DIR_LIMIT: usize = 91;
const HASH_LENGTH: usize = 7;
const STAMP_KEYS: [&str; 4] = ["saved_at", "issued_at", "obtained_at", "expires_at"];
const LIST_TIMEOUT: Duration = Duration::from_secs(20);

static GUARD: Mutex<()> = Mutex::new(());

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(crate) enum CarryReason {
    MainUnreadable,
    WorktreeUnreadable,
    WriteFailed,
    SignInInUse,
}

impl CarryReason {
    pub(crate) fn code(self) -> &'static str {
        match self {
            CarryReason::MainUnreadable => "cursor_sign_in_main_unreadable",
            CarryReason::WorktreeUnreadable => "cursor_sign_in_worktree_unreadable",
            CarryReason::WriteFailed => "cursor_sign_in_write_failed",
            CarryReason::SignInInUse => "cursor_sign_in_in_use",
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum RunKind {
    Seeded,
    Unenforced,
}

static LIVE: Mutex<Vec<(PathBuf, RunKind)>> = Mutex::new(Vec::new());

fn live_kinds_in(dir: &Path) -> Vec<RunKind> {
    LIVE.lock()
        .unwrap_or_else(|poisoned| poisoned.into_inner())
        .iter()
        .filter(|(live_dir, _)| live_dir == dir)
        .map(|(_, kind)| *kind)
        .collect()
}

pub(crate) struct LiveRun {
    dir: PathBuf,
    kind: RunKind,
}

impl Drop for LiveRun {
    fn drop(&mut self) {
        let mut live = LIVE.lock().unwrap_or_else(|poisoned| poisoned.into_inner());
        if let Some(index) = live
            .iter()
            .position(|(dir, kind)| *dir == self.dir && *kind == self.kind)
        {
            live.remove(index);
        }
    }
}

pub(crate) struct ProjectDirParams<'a> {
    pub(crate) data_dir: &'a Path,
    pub(crate) tmp_dir: &'a Path,
    pub(crate) cwd: &'a str,
}

fn slug_of(cwd: &str) -> String {
    let mut slug = String::new();
    for ch in cwd.chars() {
        let mapped = match ch.is_ascii_alphanumeric() {
            true => ch,
            false => '-',
        };
        if mapped == '-' && slug.ends_with('-') {
            continue;
        }
        slug.push(mapped);
    }
    slug.trim_matches('-').to_string()
}

fn length_of(path: &Path) -> usize {
    path.to_string_lossy().chars().count()
}

fn projects_base(data_dir: &Path, tmp_dir: &Path) -> PathBuf {
    let projects = data_dir.join("projects");
    if length_of(&projects) <= BASE_LIMIT {
        return projects;
    }
    if length_of(data_dir) <= BASE_LIMIT {
        return data_dir.to_path_buf();
    }
    let in_tmp = tmp_dir.join(".cursor");
    if length_of(&in_tmp) <= BASE_LIMIT {
        return in_tmp;
    }
    PathBuf::from("/tmp/.cursor")
}

pub(crate) fn project_dir_of(
    ProjectDirParams {
        data_dir,
        tmp_dir,
        cwd,
    }: ProjectDirParams<'_>,
) -> PathBuf {
    let full = projects_base(data_dir, tmp_dir).join(slug_of(cwd));
    PathBuf::from(within_the_limit(&full.to_string_lossy()))
}

fn within_the_limit(text: &str) -> String {
    if text.chars().count() <= DIR_LIMIT {
        return text.to_string();
    }
    let digest = Sha256::digest(text.as_bytes());
    let hash: String = digest
        .iter()
        .map(|byte| format!("{byte:02x}"))
        .collect::<String>()
        .chars()
        .take(HASH_LENGTH)
        .collect();
    let prefix: String = text.chars().take(BASE_LIMIT).collect();
    format!("{prefix}-{hash}")
}

fn data_dir() -> Option<PathBuf> {
    if let Some(path) = std::env::var_os("CURSOR_DATA_DIR") {
        if !path.is_empty() {
            return Some(PathBuf::from(path));
        }
    }
    Some(dirs::home_dir()?.join(".cursor"))
}

type Entries = Map<String, Value>;

fn read_entries(path: &Path) -> Result<Option<Entries>, ()> {
    let bytes = match fs::read(path) {
        Ok(bytes) => bytes,
        Err(error) if error.kind() == std::io::ErrorKind::NotFound => return Ok(None),
        Err(_) => return Err(()),
    };
    let Value::Object(entries) = serde_json::from_slice::<Value>(&bytes).map_err(|_| ())? else {
        return Err(());
    };
    let is_keyed = entries.values().all(|entry| {
        entry.as_object().is_some_and(|object| {
            !object.contains_key("access_token") && !object.contains_key("refresh_token")
        })
    });
    if !is_keyed {
        return Err(());
    }
    Ok(Some(entries))
}

fn tokens_of(entry: &Value) -> Option<&Value> {
    entry
        .get("tokens")
        .filter(|tokens| tokens.as_object().is_some_and(|object| !object.is_empty()))
}

fn has_client_info(entry: &Value) -> bool {
    entry.get("clientInfo").is_some_and(|info| !info.is_null())
}

fn fingerprint_of(tokens: &Value) -> String {
    let digest = Sha256::digest(tokens.to_string().as_bytes());
    digest
        .iter()
        .take(8)
        .map(|byte| format!("{byte:02x}"))
        .collect()
}

fn stamp_of(tokens: &Value) -> Option<(&'static str, f64)> {
    STAMP_KEYS.iter().find_map(|key| {
        tokens
            .get(*key)
            .and_then(Value::as_f64)
            .map(|value| (*key, value))
    })
}

fn modified_of(path: &Path) -> Option<SystemTime> {
    fs::metadata(path).and_then(|meta| meta.modified()).ok()
}

struct Side<'a> {
    entry: &'a Value,
    base: Option<&'a str>,
    modified: Option<SystemTime>,
}

fn is_changed(side: &Side<'_>) -> Option<bool> {
    let Some(tokens) = tokens_of(side.entry) else {
        return Some(false);
    };
    side.base.map(|base| fingerprint_of(tokens) != base)
}

fn incoming_wins(incoming: &Side<'_>, existing: Option<&Side<'_>>) -> bool {
    let Some(existing) = existing else {
        return true;
    };
    let Some(incoming_tokens) = tokens_of(incoming.entry) else {
        return tokens_of(existing.entry).is_none()
            && !has_client_info(existing.entry)
            && has_client_info(incoming.entry);
    };
    let Some(existing_tokens) = tokens_of(existing.entry) else {
        return true;
    };
    if incoming_tokens == existing_tokens {
        return false;
    }
    if let (Some((incoming_key, incoming_stamp)), Some((existing_key, existing_stamp))) =
        (stamp_of(incoming_tokens), stamp_of(existing_tokens))
    {
        if incoming_key == existing_key && incoming_stamp != existing_stamp {
            return incoming_stamp > existing_stamp;
        }
    }
    if let (Some(incoming_changed), Some(existing_changed)) =
        (is_changed(incoming), is_changed(existing))
    {
        if incoming_changed != existing_changed {
            return incoming_changed;
        }
    }
    match (incoming.modified, existing.modified) {
        (Some(incoming_time), Some(existing_time)) => incoming_time > existing_time,
        _ => false,
    }
}

fn is_unchanged_seed(side: &Side<'_>) -> bool {
    is_changed(side) == Some(false) && tokens_of(side.entry).is_some()
}

struct MergeParams<'a> {
    incoming: &'a Entries,
    existing: &'a Entries,
    bases: &'a Map<String, Value>,
    incoming_modified: Option<SystemTime>,
    existing_modified: Option<SystemTime>,
    is_incoming_worktree: bool,
}

struct Merged {
    entries: Entries,
    taken: Vec<String>,
}

fn merge_entries(params: MergeParams<'_>) -> Merged {
    let mut entries = params.existing.clone();
    let mut taken = Vec::new();
    for (key, entry) in params.incoming {
        let base = params.bases.get(key).and_then(Value::as_str);
        let incoming = Side {
            entry,
            base,
            modified: params.incoming_modified,
        };
        let existing = params.existing.get(key).map(|entry| Side {
            entry,
            base,
            modified: params.existing_modified,
        });
        if params.is_incoming_worktree && existing.is_none() && is_unchanged_seed(&incoming) {
            continue;
        }
        if incoming_wins(&incoming, existing.as_ref()) {
            entries.insert(key.clone(), entry.clone());
            taken.push(key.clone());
        }
    }
    Merged { entries, taken }
}

fn read_bases(path: &Path) -> Map<String, Value> {
    fs::read(path)
        .ok()
        .and_then(|bytes| serde_json::from_slice::<Value>(&bytes).ok())
        .and_then(|value| match value {
            Value::Object(map) => Some(map),
            _ => None,
        })
        .unwrap_or_default()
}

fn write_private(path: &Path, value: &Value) -> Result<(), CarryReason> {
    let parent = path.parent().ok_or(CarryReason::WriteFailed)?;
    fs::create_dir_all(parent).map_err(|_| CarryReason::WriteFailed)?;
    let bytes = serde_json::to_vec_pretty(value).map_err(|_| CarryReason::WriteFailed)?;
    crate::util::write_atomic_private(path, &bytes).map_err(|_| CarryReason::WriteFailed)
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub(crate) struct Carry {
    main_dir: PathBuf,
    worktree_dir: PathBuf,
}

impl Carry {
    pub(crate) fn new(main_dir: PathBuf, worktree_dir: PathBuf) -> Self {
        Self {
            main_dir,
            worktree_dir,
        }
    }

    fn seed_locked(&self) -> Result<usize, CarryReason> {
        let main_path = self.main_dir.join(AUTH_FILE);
        let worktree_path = self.worktree_dir.join(AUTH_FILE);
        let seed_path = self.worktree_dir.join(SEED_FILE);
        let main = read_entries(&main_path).map_err(|()| CarryReason::MainUnreadable)?;
        let Some(main) = main else {
            return Ok(0);
        };
        let existing = read_entries(&worktree_path)
            .map_err(|()| CarryReason::WorktreeUnreadable)?
            .unwrap_or_default();
        let mut bases = read_bases(&seed_path);
        let merged = merge_entries(MergeParams {
            incoming: &main,
            existing: &existing,
            bases: &bases,
            incoming_modified: modified_of(&main_path),
            existing_modified: modified_of(&worktree_path),
            is_incoming_worktree: false,
        });
        if !merged.taken.is_empty() {
            write_private(&worktree_path, &Value::Object(merged.entries.clone()))?;
            let origin_path = self.worktree_dir.join(ORIGIN_FILE);
            let mut origin = read_bases(&origin_path);
            for key in &merged.taken {
                origin.insert(key.clone(), Value::Bool(true));
            }
            write_private(&origin_path, &Value::Object(origin))?;
        }
        let mut is_bases_changed = false;
        for (key, entry) in &main {
            let Some(tokens) = tokens_of(entry) else {
                continue;
            };
            let fingerprint = Value::String(fingerprint_of(tokens));
            let is_synced = merged.entries.get(key).and_then(tokens_of) == Some(tokens);
            if bases.get(key) != Some(&fingerprint) && (is_synced || bases.contains_key(key)) {
                bases.insert(key.clone(), fingerprint);
                is_bases_changed = true;
            }
        }
        if is_bases_changed {
            write_private(&seed_path, &Value::Object(bases))?;
        }
        Ok(merged.taken.len())
    }

    pub(crate) fn begin(&self, can_enforce_mcp: bool) -> Result<LiveRun, CarryReason> {
        let _held = GUARD
            .lock()
            .unwrap_or_else(|poisoned| poisoned.into_inner());
        let live = live_kinds_in(&self.worktree_dir);
        let kind = match can_enforce_mcp {
            true => {
                if !live.contains(&RunKind::Unenforced) {
                    let _ = self.seed_locked();
                }
                RunKind::Seeded
            }
            false => {
                if live.contains(&RunKind::Seeded) {
                    return Err(CarryReason::SignInInUse);
                }
                self.withdraw_locked()?;
                RunKind::Unenforced
            }
        };
        LIVE.lock()
            .unwrap_or_else(|poisoned| poisoned.into_inner())
            .push((self.worktree_dir.clone(), kind));
        Ok(LiveRun {
            dir: self.worktree_dir.clone(),
            kind,
        })
    }

    fn withdraw_locked(&self) -> Result<usize, CarryReason> {
        let worktree_path = self.worktree_dir.join(AUTH_FILE);
        let seed_path = self.worktree_dir.join(SEED_FILE);
        self.sync_back_locked()?;
        let Some(mut worktree) =
            read_entries(&worktree_path).map_err(|()| CarryReason::WorktreeUnreadable)?
        else {
            return Ok(0);
        };
        let main = read_entries(&self.main_dir.join(AUTH_FILE))
            .map_err(|()| CarryReason::MainUnreadable)?
            .unwrap_or_default();
        let mut bases = read_bases(&seed_path);
        let origin_path = self.worktree_dir.join(ORIGIN_FILE);
        let mut origin = read_bases(&origin_path);
        let seeded: Vec<String> = worktree
            .iter()
            .filter(|(key, entry)| {
                if !origin.contains_key(*key) {
                    return false;
                }
                let Some(base) = bases.get(*key).and_then(Value::as_str) else {
                    return false;
                };
                let Some(tokens) = tokens_of(entry) else {
                    return false;
                };
                fingerprint_of(tokens) == base || main.get(*key).and_then(tokens_of) == Some(tokens)
            })
            .map(|(key, _)| key.clone())
            .collect();
        if seeded.is_empty() {
            return Ok(0);
        }
        for key in &seeded {
            worktree.remove(key);
            bases.remove(key);
            origin.remove(key);
        }
        write_private(&worktree_path, &Value::Object(worktree))?;
        write_private(&seed_path, &Value::Object(bases))?;
        write_private(&origin_path, &Value::Object(origin))?;
        Ok(seeded.len())
    }

    pub(crate) fn sync_back(&self) -> Result<usize, CarryReason> {
        let _held = GUARD
            .lock()
            .unwrap_or_else(|poisoned| poisoned.into_inner());
        self.sync_back_locked()
    }

    fn sync_back_locked(&self) -> Result<usize, CarryReason> {
        let main_path = self.main_dir.join(AUTH_FILE);
        let worktree_path = self.worktree_dir.join(AUTH_FILE);
        let seed_path = self.worktree_dir.join(SEED_FILE);
        let worktree =
            read_entries(&worktree_path).map_err(|()| CarryReason::WorktreeUnreadable)?;
        let Some(worktree) = worktree else {
            return Ok(0);
        };
        let existing = read_entries(&main_path)
            .map_err(|()| CarryReason::MainUnreadable)?
            .unwrap_or_default();
        let mut bases = read_bases(&seed_path);
        let merged = merge_entries(MergeParams {
            incoming: &worktree,
            existing: &existing,
            bases: &bases,
            incoming_modified: modified_of(&worktree_path),
            existing_modified: modified_of(&main_path),
            is_incoming_worktree: true,
        });
        if merged.taken.is_empty() {
            return Ok(0);
        }
        write_private(&main_path, &Value::Object(merged.entries))?;
        for key in &merged.taken {
            let Some(tokens) = worktree.get(key).and_then(tokens_of) else {
                continue;
            };
            bases.insert(key.clone(), Value::String(fingerprint_of(tokens)));
        }
        write_private(&seed_path, &Value::Object(bases))?;
        Ok(merged.taken.len())
    }
}

fn is_cursor_agent(binary: &str) -> bool {
    Path::new(binary)
        .file_name()
        .and_then(|value| value.to_str())
        == Some("cursor-agent")
}

pub(crate) fn carry_for(binary: &str, working_dir: &str) -> Option<Carry> {
    if !is_cursor_agent(binary) {
        return None;
    }
    let cwd = crate::util::native_path::canonicalize(working_dir).ok()?;
    let linked = crate::proc::git_head::linked_repo_of(&cwd)?;
    let relative = cwd.strip_prefix(&linked.checkout).ok()?;
    let main_cwd = linked.main.join(relative);
    let data = data_dir()?;
    let tmp = std::env::temp_dir();
    let dir_of = |path: &Path| {
        project_dir_of(ProjectDirParams {
            data_dir: &data,
            tmp_dir: &tmp,
            cwd: &path.to_string_lossy(),
        })
    };
    Some(Carry::new(dir_of(&main_cwd), dir_of(&cwd)))
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct McpServer {
    pub name: String,
    pub state: String,
    pub is_auth_needed: bool,
    pub can_login: bool,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
pub struct McpStatus {
    pub servers: Vec<McpServer>,
    pub reason: Option<&'static str>,
}

pub(crate) fn parse_mcp_list(text: &str) -> Vec<McpServer> {
    text.lines()
        .filter_map(|line| {
            let (name, state) = line.split_once(": ")?;
            let name = name.trim();
            let state = state.trim();
            if name.is_empty() || state.is_empty() || name.contains(char::is_whitespace) {
                return None;
            }
            let lowered = state.to_lowercase();
            Some(McpServer {
                name: name.to_string(),
                state: state.to_string(),
                is_auth_needed: lowered.contains("authentication")
                    || lowered.contains("needs_auth"),
                can_login: !name.starts_with("plugin-") && !name.starts_with("plugin:"),
            })
        })
        .collect()
}

pub(crate) fn status_of(repo_path: &str) -> McpStatus {
    let reason_only = |reason| McpStatus {
        servers: Vec::new(),
        reason: Some(reason),
    };
    if !Path::new(repo_path).is_dir() {
        return reason_only("no_folder");
    }
    if crate::path_env::which("cursor-agent").is_none() {
        return reason_only("not_installed");
    }
    let mut command = crate::path_env::command("cursor-agent");
    command.args(["mcp", "list"]).current_dir(repo_path);
    let Ok(output) = crate::proc::probe::run(command, Instant::now() + LIST_TIMEOUT) else {
        return reason_only("spawn_failed");
    };
    if output.timed_out {
        return reason_only("timed_out");
    }
    if output.code != Some(0) {
        return reason_only("exited");
    }
    McpStatus {
        servers: parse_mcp_list(&output.stdout),
        reason: None,
    }
}

#[tauri::command]
pub async fn cursor_mcp_status(repo_path: String) -> McpStatus {
    tauri::async_runtime::spawn_blocking(move || status_of(&repo_path))
        .await
        .unwrap_or_else(|_| McpStatus {
            servers: Vec::new(),
            reason: Some("spawn_failed"),
        })
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;
    use std::sync::atomic::{AtomicU64, Ordering};

    static NEXT: AtomicU64 = AtomicU64::new(0);

    fn scratch(label: &str) -> PathBuf {
        let dir = std::env::temp_dir().join(format!(
            "goodboy-mcp-auth-{label}-{}-{}",
            std::process::id(),
            NEXT.fetch_add(1, Ordering::Relaxed)
        ));
        fs::create_dir_all(&dir).expect("scratch");
        dir
    }

    fn seed_of(carry: &Carry) -> Result<usize, CarryReason> {
        let _held = GUARD
            .lock()
            .unwrap_or_else(|poisoned| poisoned.into_inner());
        carry.seed_locked()
    }

    fn dir_of(cwd: &str) -> PathBuf {
        project_dir_of(ProjectDirParams {
            data_dir: Path::new("/Users/dev/.cursor"),
            tmp_dir: Path::new("/tmp"),
            cwd,
        })
    }

    fn name_of(cwd: &str) -> String {
        dir_of(cwd)
            .file_name()
            .and_then(|value| value.to_str())
            .unwrap_or_default()
            .to_string()
    }

    fn write(path: &Path, value: &Value) {
        fs::create_dir_all(path.parent().expect("parent")).expect("dir");
        fs::write(path, serde_json::to_vec(value).expect("json")).expect("write");
    }

    fn read(path: &Path) -> Value {
        serde_json::from_slice(&fs::read(path).expect("read")).expect("parse")
    }

    fn entry(access: &str, refresh: &str) -> Value {
        json!({
            "tokens": { "access_token": access, "refresh_token": refresh, "token_type": "Bearer" },
            "clientInfo": { "client_id": format!("client-{refresh}") }
        })
    }

    #[test]
    fn a_short_path_becomes_its_slug() {
        assert_eq!(
            dir_of("/Users/dev/code/payments-api"),
            PathBuf::from("/Users/dev/.cursor/projects/Users-dev-code-payments-api")
        );
    }

    #[test]
    fn dots_underscores_and_runs_of_separators_collapse_to_one_dash() {
        assert_eq!(
            name_of("/Users/dev/code/.claude/worktrees/fix_it"),
            "Users-dev-code-claude-worktrees-fix-it"
        );
    }

    #[test]
    fn a_path_at_the_limit_is_not_hashed() {
        let name = "a".repeat(DIR_LIMIT - "/Users/dev/.cursor/projects/".len());
        assert_eq!(name_of(&format!("/{name}")).len(), name.len());
    }

    #[test]
    fn a_long_path_keeps_83_characters_then_a_seven_character_hash_of_the_full_path() {
        let cwd = "/Users/dev/scratch/2752f343-13e6-45e2-ae50-8da02335c0c6-northwind-ledger";
        let dir = dir_of(cwd).to_string_lossy().into_owned();
        let full = Path::new("/Users/dev/.cursor")
            .join("projects")
            .join(slug_of(cwd))
            .to_string_lossy()
            .into_owned();
        assert!(full.len() > DIR_LIMIT);
        let digest = Sha256::digest(full.as_bytes());
        let hash: String = digest.iter().map(|byte| format!("{byte:02x}")).collect();
        assert_eq!(
            dir,
            format!("{}-{}", &full[..BASE_LIMIT], &hash[..HASH_LENGTH])
        );
        assert_eq!(dir.len(), BASE_LIMIT + 1 + HASH_LENGTH);
    }

    #[test]
    fn an_observed_truncation_is_reproduced() {
        let slug = slug_of("/Users/akhayam/goodboy/scratch/2752f343-13e6-45e2-ae50-8da02335c0c6");
        assert_eq!(
            within_the_limit(&format!("/Users/akhayam/.cursor/projects/{slug}")),
            "/Users/akhayam/.cursor/projects/Users-akhayam-goodboy-scratch-2752f343-13e6-45e2-ae-d165a4b"
        );
    }

    #[test]
    fn a_dot_directory_inside_a_long_path_leaves_a_double_dash_at_the_cut() {
        let dir = project_dir_of(ProjectDirParams {
            data_dir: Path::new("/Users/akhayam/.cursor"),
            tmp_dir: Path::new("/tmp"),
            cwd: "/Users/akhayam/nerd/goodboy/goodboy/.claude/worktrees/cursor-u20-long",
        });
        let name = dir
            .file_name()
            .and_then(|value| value.to_str())
            .unwrap_or_default();
        assert!(name.starts_with("Users-akhayam-nerd-goodboy-goodboy-claude-worktrees-"));
        assert_eq!(
            name.len(),
            BASE_LIMIT - "/Users/akhayam/.cursor/projects/".len() + 1 + HASH_LENGTH
        );
    }

    #[test]
    fn a_data_dir_too_long_for_projects_falls_back_like_the_cli() {
        let medium = format!("/Users/dev/{}", "m".repeat(66));
        let from_data = project_dir_of(ProjectDirParams {
            data_dir: Path::new(&medium),
            tmp_dir: Path::new("/tmp"),
            cwd: "/x",
        });
        assert_eq!(from_data, Path::new(&medium).join("x"));
        let long = format!("/Users/dev/{}", "l".repeat(90));
        let from_tmp = project_dir_of(ProjectDirParams {
            data_dir: Path::new(&long),
            tmp_dir: Path::new("/tmp"),
            cwd: "/x",
        });
        assert_eq!(from_tmp, PathBuf::from("/tmp/.cursor/x"));
    }

    #[test]
    fn parses_server_lines_and_flags_the_ones_that_need_login() {
        let servers = parse_mcp_list(
            "figma: requires_authentication\nlinear: ready\nplugin-acme-acme: requires_authentication\nnoise without colon\n",
        );
        assert_eq!(servers.len(), 3);
        assert!(servers[0].is_auth_needed && servers[0].can_login);
        assert!(!servers[1].is_auth_needed);
        assert!(servers[2].is_auth_needed && !servers[2].can_login);
    }

    #[test]
    fn seed_copies_an_entry_the_worktree_lacks() {
        let root = scratch("seed-copy");
        let main = root.join("main");
        let wt = root.join("wt");
        write(
            &main.join(AUTH_FILE),
            &json!({ "figma": entry("main-access", "main-refresh") }),
        );
        let carry = Carry::new(main, wt.clone());
        assert_eq!(seed_of(&carry), Ok(1));
        assert_eq!(
            read(&wt.join(AUTH_FILE)),
            json!({ "figma": entry("main-access", "main-refresh") })
        );
        assert_eq!(seed_of(&carry), Ok(0));
        fs::remove_dir_all(root).expect("cleanup");
    }

    #[cfg(unix)]
    #[test]
    fn seed_writes_the_file_private() {
        use std::os::unix::fs::PermissionsExt;
        let root = scratch("seed-mode");
        let main = root.join("main");
        let wt = root.join("wt");
        write(&main.join(AUTH_FILE), &json!({ "figma": entry("a", "r") }));
        seed_of(&Carry::new(main, wt.clone())).expect("seed");
        let mode = fs::metadata(wt.join(AUTH_FILE))
            .expect("meta")
            .permissions()
            .mode();
        assert_eq!(mode & 0o777, 0o600);
        let seed_mode = fs::metadata(wt.join(SEED_FILE))
            .expect("meta")
            .permissions()
            .mode();
        assert_eq!(seed_mode & 0o777, 0o600);
        fs::remove_dir_all(root).expect("cleanup");
    }

    #[test]
    fn seed_never_clobbers_an_entry_the_worktree_changed_itself() {
        let root = scratch("seed-keep");
        let main = root.join("main");
        let wt = root.join("wt");
        write(
            &main.join(AUTH_FILE),
            &json!({ "figma": entry("a1", "r1") }),
        );
        let carry = Carry::new(main.clone(), wt.clone());
        seed_of(&carry).expect("seed");
        write(&wt.join(AUTH_FILE), &json!({ "figma": entry("a2", "r2") }));
        write(
            &main.join(AUTH_FILE),
            &json!({ "figma": entry("a1", "r1") }),
        );
        assert_eq!(seed_of(&carry), Ok(0));
        assert_eq!(
            read(&wt.join(AUTH_FILE)),
            json!({ "figma": entry("a2", "r2") })
        );
        fs::remove_dir_all(root).expect("cleanup");
    }

    #[test]
    fn seed_replaces_an_unchanged_worktree_entry_when_main_rotated() {
        let root = scratch("seed-rotated");
        let main = root.join("main");
        let wt = root.join("wt");
        write(
            &main.join(AUTH_FILE),
            &json!({ "figma": entry("a1", "r1") }),
        );
        let carry = Carry::new(main.clone(), wt.clone());
        seed_of(&carry).expect("seed");
        write(
            &main.join(AUTH_FILE),
            &json!({ "figma": entry("a2", "r2") }),
        );
        assert_eq!(seed_of(&carry), Ok(1));
        assert_eq!(
            read(&wt.join(AUTH_FILE)),
            json!({ "figma": entry("a2", "r2") })
        );
        fs::remove_dir_all(root).expect("cleanup");
    }

    #[test]
    fn an_explicit_timestamp_beats_everything_else() {
        let stamped = |access: &str, saved: u64| json!({ "tokens": { "access_token": access, "saved_at": saved } });
        let root = scratch("seed-stamp");
        let main = root.join("main");
        let wt = root.join("wt");
        write(
            &main.join(AUTH_FILE),
            &json!({ "figma": stamped("old", 10) }),
        );
        write(&wt.join(AUTH_FILE), &json!({ "figma": stamped("new", 20) }));
        assert_eq!(seed_of(&Carry::new(main.clone(), wt.clone())), Ok(0));
        write(
            &main.join(AUTH_FILE),
            &json!({ "figma": stamped("newest", 30) }),
        );
        assert_eq!(seed_of(&Carry::new(main, wt.clone())), Ok(1));
        assert_eq!(
            read(&wt.join(AUTH_FILE)),
            json!({ "figma": stamped("newest", 30) })
        );
        fs::remove_dir_all(root).expect("cleanup");
    }

    #[test]
    fn seed_keeps_entries_main_does_not_have() {
        let root = scratch("seed-extra");
        let main = root.join("main");
        let wt = root.join("wt");
        write(&main.join(AUTH_FILE), &json!({ "figma": entry("a", "r") }));
        write(&wt.join(AUTH_FILE), &json!({ "linear": entry("l", "lr") }));
        seed_of(&Carry::new(main, wt.clone())).expect("seed");
        let merged = read(&wt.join(AUTH_FILE));
        assert_eq!(merged["linear"], entry("l", "lr"));
        assert_eq!(merged["figma"], entry("a", "r"));
        fs::remove_dir_all(root).expect("cleanup");
    }

    #[test]
    fn seed_without_a_main_file_does_nothing() {
        let root = scratch("seed-none");
        let carry = Carry::new(root.join("main"), root.join("wt"));
        assert_eq!(seed_of(&carry), Ok(0));
        assert!(!root.join("wt").exists());
        fs::remove_dir_all(root).expect("cleanup");
    }

    #[test]
    fn a_broken_worktree_file_is_left_alone() {
        let root = scratch("seed-broken");
        let main = root.join("main");
        let wt = root.join("wt");
        write(&main.join(AUTH_FILE), &json!({ "figma": entry("a", "r") }));
        fs::create_dir_all(&wt).expect("dir");
        fs::write(wt.join(AUTH_FILE), b"{not json").expect("write");
        assert_eq!(
            seed_of(&Carry::new(main, wt.clone())),
            Err(CarryReason::WorktreeUnreadable)
        );
        assert_eq!(fs::read(wt.join(AUTH_FILE)).expect("read"), b"{not json");
        fs::remove_dir_all(root).expect("cleanup");
    }

    #[test]
    fn a_rotated_refresh_token_goes_back_to_main() {
        let root = scratch("sync-rotated");
        let main = root.join("main");
        let wt = root.join("wt");
        write(
            &main.join(AUTH_FILE),
            &json!({ "figma": entry("a1", "r1") }),
        );
        let carry = Carry::new(main.clone(), wt.clone());
        seed_of(&carry).expect("seed");
        write(&wt.join(AUTH_FILE), &json!({ "figma": entry("a2", "r2") }));
        assert_eq!(carry.sync_back(), Ok(1));
        assert_eq!(
            read(&main.join(AUTH_FILE)),
            json!({ "figma": entry("a2", "r2") })
        );
        assert_eq!(carry.sync_back(), Ok(0));
        fs::remove_dir_all(root).expect("cleanup");
    }

    #[test]
    fn an_unchanged_worktree_entry_does_not_overwrite_a_newer_main() {
        let root = scratch("sync-stale");
        let main = root.join("main");
        let wt = root.join("wt");
        write(
            &main.join(AUTH_FILE),
            &json!({ "figma": entry("a1", "r1") }),
        );
        let carry = Carry::new(main.clone(), wt.clone());
        seed_of(&carry).expect("seed");
        write(
            &main.join(AUTH_FILE),
            &json!({ "figma": entry("a3", "r3") }),
        );
        assert_eq!(carry.sync_back(), Ok(0));
        assert_eq!(
            read(&main.join(AUTH_FILE)),
            json!({ "figma": entry("a3", "r3") })
        );
        fs::remove_dir_all(root).expect("cleanup");
    }

    #[test]
    fn a_login_made_in_the_worktree_reaches_main() {
        let root = scratch("sync-new");
        let main = root.join("main");
        let wt = root.join("wt");
        write(&wt.join(AUTH_FILE), &json!({ "figma": entry("a", "r") }));
        assert_eq!(Carry::new(main.clone(), wt).sync_back(), Ok(1));
        assert_eq!(
            read(&main.join(AUTH_FILE)),
            json!({ "figma": entry("a", "r") })
        );
        fs::remove_dir_all(root).expect("cleanup");
    }

    fn age(path: &Path, seconds: u64) {
        let file = fs::OpenOptions::new().write(true).open(path).expect("open");
        file.set_modified(SystemTime::now() - Duration::from_secs(seconds))
            .expect("age");
    }

    #[test]
    fn an_entry_deleted_from_main_during_a_run_is_not_recreated_from_the_unchanged_seed() {
        let root = scratch("sync-deleted");
        let main = root.join("main");
        let wt = root.join("wt");
        write(
            &main.join(AUTH_FILE),
            &json!({ "figma": entry("a1", "r1"), "linear": entry("a9", "r9") }),
        );
        let carry = Carry::new(main.clone(), wt.clone());
        seed_of(&carry).expect("seed");
        write(
            &main.join(AUTH_FILE),
            &json!({ "linear": entry("a9", "r9") }),
        );
        assert_eq!(carry.sync_back(), Ok(0));
        assert_eq!(
            read(&main.join(AUTH_FILE)),
            json!({ "linear": entry("a9", "r9") })
        );
        fs::remove_dir_all(root).expect("cleanup");
    }

    #[test]
    fn an_entry_rotated_in_the_worktree_still_returns_after_main_dropped_it() {
        let root = scratch("sync-deleted-rotated");
        let main = root.join("main");
        let wt = root.join("wt");
        write(
            &main.join(AUTH_FILE),
            &json!({ "figma": entry("a1", "r1") }),
        );
        let carry = Carry::new(main.clone(), wt.clone());
        seed_of(&carry).expect("seed");
        write(&wt.join(AUTH_FILE), &json!({ "figma": entry("a2", "r2") }));
        write(&main.join(AUTH_FILE), &json!({}));
        assert_eq!(carry.sync_back(), Ok(1));
        fs::remove_dir_all(root).expect("cleanup");
    }

    #[test]
    fn with_no_baseline_a_newer_main_replaces_a_stale_worktree_token() {
        let root = scratch("seed-unknown-stale");
        let main = root.join("main");
        let wt = root.join("wt");
        write(&wt.join(AUTH_FILE), &json!({ "figma": entry("a1", "r1") }));
        age(&wt.join(AUTH_FILE), 3600);
        write(
            &main.join(AUTH_FILE),
            &json!({ "figma": entry("a2", "r2") }),
        );
        let carry = Carry::new(main.clone(), wt.clone());
        assert_eq!(seed_of(&carry), Ok(1));
        assert_eq!(
            read(&wt.join(AUTH_FILE)),
            json!({ "figma": entry("a2", "r2") })
        );
        assert_eq!(carry.sync_back(), Ok(0));
        assert_eq!(
            read(&main.join(AUTH_FILE)),
            json!({ "figma": entry("a2", "r2") })
        );
        fs::remove_dir_all(root).expect("cleanup");
    }

    #[test]
    fn with_no_baseline_a_newer_worktree_token_is_kept_and_unknown_until_it_syncs() {
        let root = scratch("seed-unknown-fresh");
        let main = root.join("main");
        let wt = root.join("wt");
        write(
            &main.join(AUTH_FILE),
            &json!({ "figma": entry("a1", "r1") }),
        );
        age(&main.join(AUTH_FILE), 3600);
        write(&wt.join(AUTH_FILE), &json!({ "figma": entry("a2", "r2") }));
        let carry = Carry::new(main.clone(), wt.clone());
        assert_eq!(seed_of(&carry), Ok(0));
        assert!(!wt.join(SEED_FILE).exists());
        assert_eq!(carry.sync_back(), Ok(1));
        assert_eq!(
            read(&main.join(AUTH_FILE)),
            json!({ "figma": entry("a2", "r2") })
        );
        fs::remove_dir_all(root).expect("cleanup");
    }

    #[test]
    fn an_unenforced_run_withdraws_the_seeded_entries_after_a_seeded_run() {
        let root = scratch("withdraw-seeded");
        let main = root.join("main");
        let wt = root.join("wt");
        write(
            &main.join(AUTH_FILE),
            &json!({ "figma": entry("a1", "r1") }),
        );
        let carry = Carry::new(main.clone(), wt.clone());
        drop(carry.begin(true).expect("seeded run"));
        assert_eq!(
            read(&wt.join(AUTH_FILE)),
            json!({ "figma": entry("a1", "r1") })
        );

        let run = carry.begin(false).expect("unenforced run");
        assert_eq!(read(&wt.join(AUTH_FILE)), json!({}));
        assert!(read(&wt.join(SEED_FILE)).get("figma").is_none());
        assert_eq!(
            read(&main.join(AUTH_FILE)),
            json!({ "figma": entry("a1", "r1") })
        );
        drop(run);
        fs::remove_dir_all(root).expect("cleanup");
    }

    #[test]
    fn a_rotated_token_reaches_main_before_the_entry_is_withdrawn() {
        let root = scratch("withdraw-rotated");
        let main = root.join("main");
        let wt = root.join("wt");
        write(
            &main.join(AUTH_FILE),
            &json!({ "figma": entry("a1", "r1") }),
        );
        let carry = Carry::new(main.clone(), wt.clone());
        drop(carry.begin(true).expect("seeded run"));
        write(&wt.join(AUTH_FILE), &json!({ "figma": entry("a2", "r2") }));

        let run = carry.begin(false).expect("unenforced run");
        assert_eq!(
            read(&main.join(AUTH_FILE)),
            json!({ "figma": entry("a2", "r2") })
        );
        assert_eq!(read(&wt.join(AUTH_FILE)), json!({}));
        drop(run);
        fs::remove_dir_all(root).expect("cleanup");
    }

    #[test]
    fn a_failed_sync_back_keeps_the_only_copy_and_stops_the_run() {
        let root = scratch("withdraw-failed");
        let main = root.join("main");
        let wt = root.join("wt");
        write(
            &main.join(AUTH_FILE),
            &json!({ "figma": entry("a1", "r1") }),
        );
        let carry = Carry::new(main.clone(), wt.clone());
        drop(carry.begin(true).expect("seeded run"));
        write(&wt.join(AUTH_FILE), &json!({ "figma": entry("a2", "r2") }));
        fs::remove_file(main.join(AUTH_FILE)).expect("remove");
        fs::create_dir(main.join(AUTH_FILE)).expect("block");

        assert!(carry.begin(false).is_err());
        assert_eq!(
            read(&wt.join(AUTH_FILE)),
            json!({ "figma": entry("a2", "r2") })
        );
        fs::remove_dir_all(root).expect("cleanup");
    }

    #[test]
    fn an_entry_the_user_made_in_the_worktree_stays() {
        let root = scratch("withdraw-user");
        let main = root.join("main");
        let wt = root.join("wt");
        write(
            &main.join(AUTH_FILE),
            &json!({ "figma": entry("a1", "r1") }),
        );
        let carry = Carry::new(main.clone(), wt.clone());
        drop(carry.begin(true).expect("seeded run"));
        let mut file = read(&wt.join(AUTH_FILE));
        file["linear"] = entry("a7", "r7");
        write(&wt.join(AUTH_FILE), &file);
        let _ = fs::remove_file(main.join(AUTH_FILE));
        write(
            &main.join(AUTH_FILE),
            &json!({ "figma": entry("a1", "r1") }),
        );

        drop(carry.begin(false).expect("unenforced run"));
        let left = read(&wt.join(AUTH_FILE));
        assert!(left.get("figma").is_none());
        assert_eq!(left["linear"], entry("a7", "r7"));
        fs::remove_dir_all(root).expect("cleanup");
    }

    #[test]
    fn a_run_in_progress_is_never_stripped_and_an_unenforced_run_blocks_seeding() {
        let root = scratch("withdraw-live");
        let main = root.join("main");
        let wt = root.join("wt");
        write(
            &main.join(AUTH_FILE),
            &json!({ "figma": entry("a1", "r1") }),
        );
        let carry = Carry::new(main.clone(), wt.clone());
        let seeded = carry.begin(true).expect("seeded run");
        assert_eq!(carry.begin(false).err(), Some(CarryReason::SignInInUse));
        assert_eq!(
            read(&wt.join(AUTH_FILE)),
            json!({ "figma": entry("a1", "r1") })
        );
        drop(seeded);

        let unenforced = carry.begin(false).expect("unenforced run");
        let second = carry.begin(true).expect("second seeded run");
        assert_eq!(read(&wt.join(AUTH_FILE)), json!({}));
        drop(second);
        drop(unenforced);
        drop(carry.begin(true).expect("seeded again"));
        assert_eq!(
            read(&wt.join(AUTH_FILE)),
            json!({ "figma": entry("a1", "r1") })
        );
        fs::remove_dir_all(root).expect("cleanup");
    }

    #[test]
    fn carry_for_ignores_other_binaries_and_plain_checkouts() {
        assert!(carry_for("claude", "/nonexistent").is_none());
        let root = scratch("carry-plain");
        fs::create_dir_all(root.join(".git")).expect("git");
        assert!(carry_for("cursor-agent", &root.to_string_lossy()).is_none());
        fs::remove_dir_all(root).expect("cleanup");
    }
}
