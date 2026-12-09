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

pub(crate) fn servers_of(root: &Value, working_dir: &str) -> Map<String, Value> {
    let user = root.get("mcpServers");
    let project = root
        .get("projects")
        .and_then(|projects| projects.get(working_dir))
        .and_then(|project| project.get("mcpServers"));
    let mut found = Map::new();
    for name in claude_server_names() {
        if let Some(entry) = entry_of(project, name).or_else(|| entry_of(user, name)) {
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
