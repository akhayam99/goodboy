use std::fs;
use std::io;
use std::path::{Path, PathBuf};

use serde_json::{Map, Value};
use sha2::{Digest, Sha256};

use crate::mcp_read_allowlist::claude_server_names;

const KEPT_KEYS: [&str; 4] = ["type", "url", "command", "args"];
const CONFIG_DIR: &str = "goodboy-claude-mcp";

pub(crate) fn user_config_path() -> Option<PathBuf> {
    if let Some(dir) = std::env::var_os("CLAUDE_CONFIG_DIR") {
        return Some(PathBuf::from(dir).join(".claude.json"));
    }
    Some(dirs::home_dir()?.join(".claude.json"))
}

fn entry_of(servers: Option<&Value>, name: &str) -> Option<Value> {
    let entry = servers?.get(name)?.as_object()?;
    let kept: Map<String, Value> = entry
        .iter()
        .filter(|(key, _)| KEPT_KEYS.contains(&key.as_str()))
        .map(|(key, value)| (key.clone(), value.clone()))
        .collect();
    let has_target = kept.contains_key("url") || kept.contains_key("command");
    match has_target {
        true => Some(Value::Object(kept)),
        false => None,
    }
}

fn owner_keys_of(working_dir: &str) -> Vec<String> {
    let Ok(cwd) = fs::canonicalize(working_dir) else {
        return Vec::new();
    };
    let Some(linked) = crate::proc::git_head::linked_repo_of(&cwd) else {
        return Vec::new();
    };
    let mut keys = Vec::new();
    if let Ok(relative) = cwd.strip_prefix(&linked.checkout) {
        keys.push(linked.main.join(relative).to_string_lossy().into_owned());
    }
    keys.push(linked.main.to_string_lossy().into_owned());
    keys
}

pub(crate) fn servers_of(root: &Value, working_dir: &str) -> Map<String, Value> {
    let user = root.get("mcpServers");
    let projects = root.get("projects");
    let project_servers = |key: &str| {
        projects
            .and_then(|projects| projects.get(key))
            .and_then(|project| project.get("mcpServers"))
    };
    let mut lookup_keys = vec![working_dir.to_string()];
    for key in owner_keys_of(working_dir) {
        if !lookup_keys.contains(&key) {
            lookup_keys.push(key);
        }
    }
    let mut found = Map::new();
    for name in claude_server_names() {
        let entry = lookup_keys
            .iter()
            .find_map(|key| entry_of(project_servers(key), name))
            .or_else(|| entry_of(user, name));
        if let Some(entry) = entry {
            found.insert(name.to_string(), entry);
        }
    }
    found
}

fn read_root(source: &Path) -> Option<Value> {
    serde_json::from_slice(&fs::read(source).ok()?).ok()
}

pub(crate) fn has_server(source: &Path, working_dir: &str, name: &str) -> bool {
    read_root(source).is_some_and(|root| servers_of(&root, working_dir).contains_key(name))
}

fn file_name_of(working_dir: &str) -> String {
    let digest = Sha256::digest(working_dir.as_bytes());
    let hex: String = digest
        .iter()
        .take(8)
        .map(|byte| format!("{byte:02x}"))
        .collect();
    format!("{hex}.json")
}

pub(crate) fn write_run_config(
    source: &Path,
    target_dir: &Path,
    working_dir: &str,
) -> io::Result<PathBuf> {
    let servers = read_root(source)
        .map(|root| servers_of(&root, working_dir))
        .unwrap_or_default();
    let body = serde_json::json!({ "mcpServers": Value::Object(servers) });
    fs::create_dir_all(target_dir)?;
    #[cfg(unix)]
    {
        use std::os::unix::fs::PermissionsExt;
        fs::set_permissions(target_dir, fs::Permissions::from_mode(0o700))?;
    }
    let path = target_dir.join(file_name_of(working_dir));
    let bytes = serde_json::to_vec_pretty(&body).map_err(io::Error::other)?;
    crate::util::write_atomic_private(&path, &bytes)?;
    Ok(path)
}

pub(crate) fn run_config_for(working_dir: &str) -> Option<PathBuf> {
    let source = user_config_path()?;
    let target = std::env::temp_dir().join(CONFIG_DIR);
    write_run_config(&source, &target, working_dir).ok()
}

pub(crate) fn has_figma(working_dir: &str) -> bool {
    user_config_path().is_some_and(|source| {
        has_server(
            &source,
            working_dir,
            crate::mcp_read_allowlist::CLAUDE_FIGMA_SERVER,
        )
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;
    use std::sync::atomic::{AtomicU64, Ordering};

    static NEXT: AtomicU64 = AtomicU64::new(0);

    fn scratch() -> PathBuf {
        let dir = std::env::temp_dir().join(format!(
            "goodboy-claude-mcp-test-{}-{}",
            std::process::id(),
            NEXT.fetch_add(1, Ordering::Relaxed)
        ));
        fs::create_dir_all(&dir).expect("scratch");
        dir
    }

    fn source_with(root: &Value) -> PathBuf {
        let dir = scratch();
        let path = dir.join("claude.json");
        fs::write(&path, serde_json::to_vec(root).expect("json")).expect("write");
        path
    }

    #[test]
    fn only_the_allowlisted_server_is_copied_and_only_its_target_keys() {
        let source = source_with(&json!({
            "oauthAccount": { "token": "never-copied" },
            "mcpServers": {
                "figma": {
                    "type": "http",
                    "url": "https://mcp.example.test/mcp",
                    "headers": { "Authorization": "Bearer secret-value" },
                    "env": { "KEY": "secret-value" }
                },
                "github": { "type": "http", "url": "https://github.example.test/mcp" },
                "linear": { "type": "http", "url": "https://linear.example.test/mcp" }
            }
        }));
        let target = scratch();
        let path = write_run_config(&source, &target, "/work/ledger-core").expect("written");
        let text = fs::read_to_string(&path).expect("read");
        let written: Value = serde_json::from_str(&text).expect("json");
        assert_eq!(
            written,
            json!({ "mcpServers": { "figma": {
                "type": "http", "url": "https://mcp.example.test/mcp"
            } } })
        );
        assert!(!text.contains("secret-value"));
        assert!(!text.contains("github"));
    }

    #[test]
    fn a_project_entry_wins_over_the_user_entry() {
        let source = source_with(&json!({
            "mcpServers": { "figma": { "type": "http", "url": "https://user.example.test/mcp" } },
            "projects": { "/work/ledger-core": { "mcpServers": {
                "figma": { "type": "http", "url": "https://project.example.test/mcp" }
            } } }
        }));
        let root = read_root(&source).expect("root");
        assert_eq!(
            servers_of(&root, "/work/ledger-core")["figma"]["url"],
            "https://project.example.test/mcp"
        );
        assert_eq!(
            servers_of(&root, "/work/payments-api")["figma"]["url"],
            "https://user.example.test/mcp"
        );
    }

    #[test]
    fn a_linked_worktree_falls_back_to_the_owning_repo_entry_before_the_user_entry() {
        let base = scratch();
        let main = base.join("ledger-core");
        let admin = main.join(".git/worktrees/fix");
        fs::create_dir_all(&admin).expect("admin");
        fs::write(admin.join("commondir"), "../..\n").expect("commondir");
        let linked = base.join("fix");
        fs::create_dir_all(&linked).expect("linked");
        fs::write(
            linked.join(".git"),
            format!("gitdir: {}\n", admin.to_string_lossy()),
        )
        .expect("pointer");
        let owner = fs::canonicalize(&main).expect("main");
        let own_url =
            |url: &str| json!({ "mcpServers": { "figma": { "type": "http", "url": url } } });
        let source = source_with(&json!({
            "mcpServers": { "figma": { "type": "http", "url": "https://user.example.test/mcp" } },
            "projects": { owner.to_string_lossy(): own_url("https://repo.example.test/mcp") }
        }));
        let root = read_root(&source).expect("root");
        let working = linked.to_string_lossy().into_owned();
        assert_eq!(
            servers_of(&root, &working)["figma"]["url"],
            "https://repo.example.test/mcp"
        );
        let with_override = source_with(&json!({
            "mcpServers": { "figma": { "type": "http", "url": "https://user.example.test/mcp" } },
            "projects": {
                owner.to_string_lossy(): own_url("https://repo.example.test/mcp"),
                working.clone(): own_url("https://worktree.example.test/mcp")
            }
        }));
        let root = read_root(&with_override).expect("root");
        assert_eq!(
            servers_of(&root, &working)["figma"]["url"],
            "https://worktree.example.test/mcp"
        );
        let user_only = source_with(&json!({
            "mcpServers": { "figma": { "type": "http", "url": "https://user.example.test/mcp" } }
        }));
        let root = read_root(&user_only).expect("root");
        assert_eq!(
            servers_of(&root, &working)["figma"]["url"],
            "https://user.example.test/mcp"
        );
    }

    #[test]
    fn no_entry_or_no_file_gives_an_empty_config() {
        let target = scratch();
        let missing = scratch().join("absent.json");
        let path = write_run_config(&missing, &target, "/work/ledger-core").expect("written");
        let written: Value = serde_json::from_slice(&fs::read(path).expect("read")).expect("json");
        assert_eq!(written, json!({ "mcpServers": {} }));
        assert!(!has_server(&missing, "/work/ledger-core", "figma"));
    }

    #[cfg(unix)]
    #[test]
    fn the_file_and_its_folder_are_private() {
        use std::os::unix::fs::PermissionsExt;
        let source = source_with(&json!({ "mcpServers": {} }));
        let target = scratch();
        let path = write_run_config(&source, &target, "/work/ledger-core").expect("written");
        let mode_of = |p: &Path| fs::metadata(p).expect("meta").permissions().mode() & 0o777;
        assert_eq!(mode_of(&path), 0o600);
        assert_eq!(mode_of(&target), 0o700);
    }
}
