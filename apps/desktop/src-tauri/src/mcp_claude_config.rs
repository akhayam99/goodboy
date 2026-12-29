use std::fs;
use std::io;
use std::path::{Path, PathBuf};

use serde_json::{Map, Value};
use sha2::{Digest, Sha256};

use crate::mcp_read_allowlist::{claude_plugins, claude_server_names};
use crate::util::native_path::is_same_text;

const KEPT_KEYS: [&str; 4] = ["type", "url", "command", "args"];
const CONFIG_DIR: &str = "goodboy-claude-mcp";
const PLUGINS_FILE: &str = "installed_plugins.json";

pub(crate) fn user_config_path() -> Option<PathBuf> {
    if let Some(dir) = std::env::var_os("CLAUDE_CONFIG_DIR") {
        return Some(PathBuf::from(dir).join(".claude.json"));
    }
    Some(dirs::home_dir()?.join(".claude.json"))
}

pub(crate) fn plugins_path() -> Option<PathBuf> {
    if let Some(dir) = std::env::var_os("CLAUDE_CONFIG_DIR") {
        return Some(PathBuf::from(dir).join("plugins").join(PLUGINS_FILE));
    }
    Some(
        dirs::home_dir()?
            .join(".claude")
            .join("plugins")
            .join(PLUGINS_FILE),
    )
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
    let Ok(cwd) = crate::util::native_path::canonicalize(working_dir) else {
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
            .and_then(Value::as_object)?
            .iter()
            .find(|(folder, _)| is_same_text(folder, key))
            .and_then(|(_, project)| project.get("mcpServers"))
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

fn enabled_plugins_of(user_settings: Option<PathBuf>, working_dir: &str) -> Map<String, Value> {
    let project = Path::new(working_dir).join(".claude");
    let files = [
        user_settings,
        Some(project.join("settings.json")),
        Some(project.join("settings.local.json")),
    ];
    let mut enabled = Map::new();
    for file in files.into_iter().flatten() {
        let Some(root) = read_root(&file) else {
            continue;
        };
        if let Some(entries) = root.get("enabledPlugins").and_then(Value::as_object) {
            enabled.extend(
                entries
                    .iter()
                    .map(|(key, value)| (key.clone(), value.clone())),
            );
        }
    }
    enabled
}

fn install_rank_of(install: &Value, working_dir: &str) -> Option<u8> {
    let scope = install
        .get("scope")
        .and_then(Value::as_str)
        .unwrap_or("user");
    if scope == "user" {
        return Some(0);
    }
    let project = Path::new(install.get("projectPath")?.as_str()?);
    let mut roots = vec![working_dir.to_string()];
    roots.extend(owner_keys_of(working_dir));
    if !roots
        .iter()
        .any(|root| Path::new(root).starts_with(project))
    {
        return None;
    }
    match scope {
        "project" => Some(1),
        "local" => Some(2),
        _ => None,
    }
}

fn plugin_server_of(
    installed: &Value,
    enabled: &Map<String, Value>,
    working_dir: &str,
    plugin: &str,
    server: &str,
) -> Option<Value> {
    let installs = installed.get("plugins")?.as_object()?;
    let (_, install) = installs
        .iter()
        .filter(|(key, _)| {
            key.split('@').next() == Some(plugin)
                && enabled.get(key.as_str()).and_then(Value::as_bool) == Some(true)
        })
        .flat_map(|(_, list)| list.as_array().into_iter().flatten())
        .filter_map(|install| Some((install_rank_of(install, working_dir)?, install)))
        .max_by_key(|(rank, _)| *rank)?;
    let root = Path::new(install.get("installPath")?.as_str()?);
    let declared = read_root(&root.join(".mcp.json"))?;
    let servers = declared.get("mcpServers").unwrap_or(&declared);
    let entry = entry_of(Some(servers), server)?;
    entry.get("url")?;
    Some(entry)
}

pub(crate) fn plugin_servers_of(
    installed: &Value,
    enabled: &Map<String, Value>,
    working_dir: &str,
) -> Map<String, Value> {
    let mut found = Map::new();
    for plugin in claude_plugins() {
        let mut parts = plugin.config_key.splitn(3, ':').skip(1);
        let (Some(name), Some(server)) = (parts.next(), parts.next()) else {
            continue;
        };
        if let Some(entry) = plugin_server_of(installed, enabled, working_dir, name, server) {
            found.insert(plugin.config_key.clone(), entry);
        }
    }
    found
}

pub(crate) fn run_servers(
    source: &Path,
    plugins: Option<&Path>,
    working_dir: &str,
) -> Map<String, Value> {
    let mut servers = read_root(source)
        .map(|root| servers_of(&root, working_dir))
        .unwrap_or_default();
    if let Some(plugins) = plugins {
        let user_settings = plugins
            .parent()
            .and_then(Path::parent)
            .map(|dir| dir.join("settings.json"));
        let enabled = enabled_plugins_of(user_settings, working_dir);
        if let Some(installed) = read_root(plugins) {
            servers.extend(plugin_servers_of(&installed, &enabled, working_dir));
        }
    }
    servers
}

fn read_root(source: &Path) -> Option<Value> {
    serde_json::from_slice(&fs::read(source).ok()?).ok()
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
    plugins: Option<&Path>,
    target_dir: &Path,
    working_dir: &str,
) -> io::Result<PathBuf> {
    let servers = run_servers(source, plugins, working_dir);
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
    write_run_config(&source, plugins_path().as_deref(), &target, working_dir).ok()
}

pub(crate) fn has_figma(working_dir: &str) -> bool {
    let Some(source) = user_config_path() else {
        return false;
    };
    let plugins = plugins_path();
    let servers = run_servers(&source, plugins.as_deref(), working_dir);
    claude_plugins()
        .iter()
        .map(|plugin| plugin.config_key.as_str())
        .chain([crate::mcp_read_allowlist::CLAUDE_FIGMA_SERVER])
        .any(|key| servers.contains_key(key))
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
    fn a_project_is_found_whatever_way_its_windows_folder_is_written() {
        let root = json!({ "projects": {
            "C:/work/ledger-core-old": { "mcpServers": {
                "figma": { "type": "http", "url": "https://old.example.test/mcp" }
            } },
            "C:/work/ledger-core": { "mcpServers": {
                "figma": { "type": "http", "url": "https://mcp.example.test/mcp" }
            } }
        } });
        for working_dir in [r"C:\work\ledger-core", "c:/Work/ledger-core"] {
            let found = servers_of(&root, working_dir);
            assert_eq!(found["figma"]["url"], "https://mcp.example.test/mcp");
        }
        assert!(servers_of(&root, r"C:\work\notify-relay").is_empty());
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
        let path = write_run_config(&source, None, &target, "/work/ledger-core").expect("written");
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
        let owner = crate::util::native_path::canonicalize(&main).expect("main");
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
        let path = write_run_config(&missing, None, &target, "/work/ledger-core").expect("written");
        let written: Value = serde_json::from_slice(&fs::read(path).expect("read")).expect("json");
        assert_eq!(written, json!({ "mcpServers": {} }));
        assert!(run_servers(&missing, None, "/work/ledger-core").is_empty());
    }

    #[cfg(unix)]
    #[test]
    fn the_file_and_its_folder_are_private() {
        use std::os::unix::fs::PermissionsExt;
        let source = source_with(&json!({ "mcpServers": {} }));
        let target = scratch();
        let path = write_run_config(&source, None, &target, "/work/ledger-core").expect("written");
        let mode_of = |p: &Path| fs::metadata(p).expect("meta").permissions().mode() & 0o777;
        assert_eq!(mode_of(&path), 0o600);
        assert_eq!(mode_of(&target), 0o700);
    }

    struct Install<'a> {
        scope: &'a str,
        project: Option<&'a str>,
        url: &'a str,
    }

    fn plugin_world(name: &str, installs: &[Install<'_>], is_enabled: bool) -> PathBuf {
        let root = scratch();
        let plugins_dir = root.join("plugins");
        fs::create_dir_all(&plugins_dir).expect("plugins dir");
        let mut entries = Vec::new();
        for (index, install) in installs.iter().enumerate() {
            let plugin_dir = root.join(format!("install-{index}"));
            fs::create_dir_all(&plugin_dir).expect("plugin dir");
            let declared =
                json!({ "mcpServers": { name: { "type": "http", "url": install.url } } });
            fs::write(
                plugin_dir.join(".mcp.json"),
                serde_json::to_vec(&declared).expect("json"),
            )
            .expect("mcp");
            let mut entry = json!({
                "scope": install.scope,
                "installPath": plugin_dir.to_string_lossy(),
                "version": "1.0.0"
            });
            if let Some(project) = install.project {
                entry["projectPath"] = json!(project);
            }
            entries.push(entry);
        }
        let key = format!("{name}@acme-marketplace");
        let body = json!({ "version": 2, "plugins": { key.clone(): entries } });
        fs::write(
            plugins_dir.join("installed_plugins.json"),
            serde_json::to_vec(&body).expect("json"),
        )
        .expect("write");
        let settings = json!({ "enabledPlugins": { key: is_enabled } });
        fs::write(
            root.join("settings.json"),
            serde_json::to_vec(&settings).expect("json"),
        )
        .expect("settings");
        plugins_dir.join("installed_plugins.json")
    }

    fn user_install(url: &str) -> Install<'_> {
        Install {
            scope: "user",
            project: None,
            url,
        }
    }

    fn root_of(plugins: &Path) -> &Path {
        plugins.parent().and_then(Path::parent).expect("root")
    }

    #[test]
    fn a_figma_plugin_server_joins_the_config_under_the_key_claude_gives_it() {
        let source = source_with(&json!({ "mcpServers": {} }));
        let plugins = plugin_world(
            "figma",
            &[user_install("https://mcp.example.test/figma")],
            true,
        );
        let target = scratch();
        let path = write_run_config(&source, Some(&plugins), &target, "/work/ledger-core")
            .expect("written");
        let written: Value =
            serde_json::from_str(&fs::read_to_string(&path).expect("read")).expect("json");
        assert_eq!(
            written,
            json!({ "mcpServers": { "plugin:figma:figma": {
                "type": "http", "url": "https://mcp.example.test/figma"
            } } })
        );
    }

    #[test]
    fn a_plugin_that_is_not_on_the_allowlist_adds_nothing() {
        let source = source_with(&json!({ "mcpServers": {} }));
        let other = plugin_world("github", &[user_install("https://x.example.test")], true);
        assert!(run_servers(&source, Some(&other), "/work/ledger-core").is_empty());
    }

    #[test]
    fn a_disabled_or_unlisted_plugin_adds_nothing() {
        let source = source_with(&json!({ "mcpServers": {} }));
        let disabled = plugin_world(
            "figma",
            &[user_install("https://mcp.example.test/f")],
            false,
        );
        assert!(run_servers(&source, Some(&disabled), "/work/ledger-core").is_empty());
        fs::write(root_of(&disabled).join("settings.json"), "{}").expect("settings");
        assert!(run_servers(&source, Some(&disabled), "/work/ledger-core").is_empty());
    }

    #[test]
    fn a_project_settings_file_can_disable_the_plugin_for_that_folder_only() {
        let source = source_with(&json!({ "mcpServers": {} }));
        let plugins = plugin_world("figma", &[user_install("https://mcp.example.test/f")], true);
        let work = scratch();
        fs::create_dir_all(work.join(".claude")).expect("claude dir");
        fs::write(
            work.join(".claude/settings.local.json"),
            r#"{"enabledPlugins":{"figma@acme-marketplace":false}}"#,
        )
        .expect("local");
        let working = work.to_string_lossy().into_owned();
        assert!(run_servers(&source, Some(&plugins), &working).is_empty());
        assert!(!run_servers(&source, Some(&plugins), "/work/payments-api").is_empty());
    }

    #[test]
    fn a_plugin_installed_for_another_project_adds_nothing() {
        let source = source_with(&json!({ "mcpServers": {} }));
        let plugins = plugin_world(
            "figma",
            &[Install {
                scope: "project",
                project: Some("/work/northwind"),
                url: "https://mcp.example.test/f",
            }],
            true,
        );
        assert!(run_servers(&source, Some(&plugins), "/work/ledger-core").is_empty());
        assert!(!run_servers(&source, Some(&plugins), "/work/northwind/app").is_empty());
    }

    #[test]
    fn the_narrowest_scope_that_applies_wins() {
        let source = source_with(&json!({ "mcpServers": {} }));
        let plugins = plugin_world(
            "figma",
            &[
                Install {
                    scope: "local",
                    project: Some("/work/ledger-core"),
                    url: "https://local.example.test/f",
                },
                user_install("https://user.example.test/f"),
                Install {
                    scope: "project",
                    project: Some("/work/ledger-core"),
                    url: "https://project.example.test/f",
                },
                Install {
                    scope: "project",
                    project: Some("/work/northwind"),
                    url: "https://other.example.test/f",
                },
            ],
            true,
        );
        let url_of = |working: &str| {
            run_servers(&source, Some(&plugins), working)["plugin:figma:figma"]["url"]
                .as_str()
                .map(str::to_string)
        };
        assert_eq!(
            url_of("/work/ledger-core").as_deref(),
            Some("https://local.example.test/f")
        );
        assert_eq!(
            url_of("/work/payments-api").as_deref(),
            Some("https://user.example.test/f")
        );
        assert_eq!(
            url_of("/work/northwind").as_deref(),
            Some("https://other.example.test/f")
        );
    }

    #[test]
    fn a_project_install_beats_the_user_install_when_no_local_one_exists() {
        let source = source_with(&json!({ "mcpServers": {} }));
        let plugins = plugin_world(
            "figma",
            &[
                user_install("https://user.example.test/f"),
                Install {
                    scope: "project",
                    project: Some("/work/ledger-core"),
                    url: "https://project.example.test/f",
                },
            ],
            true,
        );
        assert_eq!(
            run_servers(&source, Some(&plugins), "/work/ledger-core")["plugin:figma:figma"]["url"],
            "https://project.example.test/f"
        );
    }

    #[test]
    fn a_plugin_without_a_url_adds_nothing() {
        let source = source_with(&json!({ "mcpServers": {} }));
        let plugins = plugin_world("figma", &[user_install("https://mcp.example.test/f")], true);
        fs::write(
            root_of(&plugins).join("install-0/.mcp.json"),
            r#"{"mcpServers":{"figma":{"command":"node"}}}"#,
        )
        .expect("mcp");
        assert!(run_servers(&source, Some(&plugins), "/work/ledger-core").is_empty());
    }

    #[test]
    fn a_user_entry_and_a_plugin_entry_both_load() {
        let source = source_with(&json!({
            "mcpServers": { "figma": { "type": "http", "url": "https://user.example.test/mcp" } }
        }));
        let plugins = plugin_world("figma", &[user_install("https://mcp.example.test/f")], true);
        let servers = run_servers(&source, Some(&plugins), "/work/ledger-core");
        assert!(servers.contains_key("figma"));
        assert!(servers.contains_key("plugin:figma:figma"));
    }
}
