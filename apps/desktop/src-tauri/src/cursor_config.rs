use std::fs;
use std::io;
use std::path::{Path, PathBuf};

use serde_json::Value;

use crate::util::native_path::{from_git, with_slashes};

pub fn source_config_dir() -> Option<PathBuf> {
    if let Some(path) = std::env::var_os("CURSOR_CONFIG_DIR") {
        return Some(PathBuf::from(path));
    }
    if let Some(path) = std::env::var_os("XDG_CONFIG_HOME") {
        return Some(PathBuf::from(path).join("cursor"));
    }
    Some(dirs::home_dir()?.join(".cursor"))
}

pub fn mcp_read_rules() -> Vec<String> {
    crate::mcp_read_allowlist::MCP_READ_ALLOWLIST
        .iter()
        .flat_map(|entry| {
            entry.servers.iter().flat_map(|server| {
                entry
                    .tools
                    .iter()
                    .map(move |tool| format!("Mcp({server}:{tool})"))
            })
        })
        .collect()
}

fn is_mcp_rule(rule: &Value) -> bool {
    rule.as_str()
        .is_some_and(|text| text.trim_start().to_lowercase().starts_with("mcp"))
}

fn permission_list<'a>(
    config: &'a mut serde_json::Map<String, Value>,
    list: &str,
) -> Option<&'a mut Vec<Value>> {
    let permissions = config
        .entry("permissions")
        .or_insert_with(|| Value::Object(serde_json::Map::new()))
        .as_object_mut()?;
    permissions
        .entry(list)
        .or_insert_with(|| Value::Array(Vec::new()))
        .as_array_mut()
}

fn push_rules(list: &mut Vec<Value>, rules: &[String]) {
    for rule in rules {
        if !list.iter().any(|existing| existing.as_str() == Some(rule)) {
            list.push(Value::String(rule.clone()));
        }
    }
}

pub fn mcp_write_deny_rules() -> Vec<String> {
    crate::mcp_read_allowlist::MCP_READ_ALLOWLIST
        .iter()
        .flat_map(|entry| {
            entry.servers.iter().flat_map(|server| {
                entry
                    .write_tools
                    .iter()
                    .map(move |tool| format!("Mcp({server}:{tool})"))
            })
        })
        .collect()
}

pub const DENY_EVERY_MCP_TOOL: &str = "Mcp(*:*)";

const READ_ONLY_DENIED: [&str; 2] = ["Shell(*)", "Write(**)"];

fn hold_read_only(config: &mut serde_json::Map<String, Value>) -> Option<()> {
    config.insert(
        "approvalMode".to_string(),
        Value::String("allowlist".to_string()),
    );
    push_rules(
        permission_list(config, "deny")?,
        &READ_ONLY_DENIED.map(str::to_string),
    );
    Some(())
}

fn restrict_mcp(config: &mut serde_json::Map<String, Value>, is_force: bool) -> Option<()> {
    let allow = permission_list(config, "allow")?;
    allow.retain(|rule| !is_mcp_rule(rule));
    push_rules(allow, &mcp_read_rules());
    let deny = permission_list(config, "deny")?;
    push_rules(deny, &mcp_write_deny_rules());
    if is_force {
        push_rules(deny, &[DENY_EVERY_MCP_TOOL.to_string()]);
    }
    Some(())
}

fn without_mcp_allowlist(source: &[u8]) -> Option<Vec<u8>> {
    let mut value: Value = serde_json::from_slice(source).ok()?;
    let object = value.as_object_mut()?;
    object.retain(|key, _| !key.eq_ignore_ascii_case("mcpAllowlist"));
    serde_json::to_vec_pretty(&value).ok()
}

fn has_permissions_key(path: &Path) -> bool {
    let Ok(metadata) = fs::symlink_metadata(path) else {
        return false;
    };
    if metadata.is_dir() {
        return true;
    }
    let Ok(bytes) = fs::read(path) else {
        return true;
    };
    match serde_json::from_slice::<Value>(&bytes) {
        Ok(Value::Object(object)) => object.contains_key("permissions"),
        _ => true,
    }
}

fn project_dirs(working_dir: &str) -> Vec<PathBuf> {
    let cwd = crate::util::native_path::canonicalize(working_dir)
        .unwrap_or_else(|_| PathBuf::from(working_dir));
    let mut dirs: Vec<PathBuf> = Vec::new();
    let mut has_root = false;
    for dir in cwd.ancestors() {
        dirs.push(dir.to_path_buf());
        if dir.join(".git").exists() {
            has_root = true;
            break;
        }
    }
    if !has_root {
        dirs = cwd.ancestors().map(Path::to_path_buf).collect();
    }
    dirs
}

pub fn project_config_blocks_mcp_rules(working_dir: &str) -> bool {
    project_dirs(working_dir)
        .iter()
        .any(|dir| has_permissions_key(&dir.join(".cursor").join("cli.json")))
}

fn has_hook_entries(path: &Path) -> bool {
    let Ok(metadata) = fs::symlink_metadata(path) else {
        return false;
    };
    if metadata.is_dir() {
        return true;
    }
    let Ok(bytes) = fs::read(path) else {
        return true;
    };
    let Ok(Value::Object(object)) = serde_json::from_slice::<Value>(&bytes) else {
        return true;
    };
    match object.get("hooks") {
        None => false,
        Some(Value::Object(events)) => events.values().any(|entries| match entries {
            Value::Array(list) => !list.is_empty(),
            _ => true,
        }),
        Some(_) => true,
    }
}

pub fn project_runs_hooks(working_dir: &str) -> bool {
    project_dirs(working_dir)
        .iter()
        .any(|dir| has_hook_entries(&dir.join(".cursor").join("hooks.json")))
}

pub struct RunConfigParams<'a> {
    pub source: &'a Path,
    pub target: &'a Path,
    pub is_max_mode: bool,
    pub is_force: bool,
    pub is_read_only: bool,
}

pub fn write_run_config(
    RunConfigParams {
        source,
        target,
        is_max_mode,
        is_force,
        is_read_only,
    }: RunConfigParams<'_>,
) -> io::Result<()> {
    let mut config: Value = match fs::read(source.join("cli-config.json")) {
        Ok(bytes) => serde_json::from_slice(&bytes)
            .map_err(|error| io::Error::new(io::ErrorKind::InvalidData, error))?,
        Err(error) if error.kind() == io::ErrorKind::NotFound => {
            Value::Object(serde_json::Map::new())
        }
        Err(error) => return Err(error),
    };
    let config_object = config.as_object_mut().ok_or_else(|| {
        io::Error::new(io::ErrorKind::InvalidData, "cursor config is not an object")
    })?;
    if is_max_mode {
        config_object.insert("maxMode".to_string(), Value::Bool(true));
    }
    let not_lists = || {
        io::Error::new(
            io::ErrorKind::InvalidData,
            "cursor permissions are not lists",
        )
    };
    restrict_mcp(config_object, is_force).ok_or_else(not_lists)?;
    if is_read_only {
        hold_read_only(config_object).ok_or_else(not_lists)?;
    }

    fs::create_dir_all(target)?;
    let output = serde_json::to_vec_pretty(&config).map_err(io::Error::other)?;
    crate::util::write_atomic(&target.join("cli-config.json"), &output)?;

    let target_permissions = target.join("permissions.json");
    match fs::read(source.join("permissions.json")) {
        Ok(bytes) => match without_mcp_allowlist(&bytes) {
            Some(clean) => crate::util::write_atomic(&target_permissions, &clean)?,
            None => remove_if_present(&target_permissions)?,
        },
        Err(error) if error.kind() == io::ErrorKind::NotFound => {
            remove_if_present(&target_permissions)?
        }
        Err(error) => return Err(error),
    }

    Ok(())
}

fn remove_if_present(path: &Path) -> io::Result<()> {
    match fs::remove_file(path) {
        Err(error) if error.kind() != io::ErrorKind::NotFound => Err(error),
        _ => Ok(()),
    }
}

pub const CHAT_DENIED_TOOLS: [&str; 4] =
    ["Shell(*)", "Write(**)", "WebFetch(*)", DENY_EVERY_MCP_TOOL];

const CHAT_DENIED_HOME_FOLDERS: [&str; 11] = [
    ".ssh",
    ".aws",
    ".gnupg",
    ".config",
    ".goodboy",
    ".claude",
    ".codex",
    ".cursor",
    ".kube",
    ".docker",
    "Library/Keychains",
];

const CHAT_DENIED_HOME_FILES: [&str; 2] = [".netrc", ".npmrc"];

const CHAT_DENIED_READ_PATTERNS: [&str; 4] = [
    "Read(**/.env)",
    "Read(**/.env.*)",
    "Read(**/*.pem)",
    "Read(**/id_rsa*)",
];

fn home_forms(home: &Path) -> Vec<PathBuf> {
    let mut forms = vec![home.to_path_buf()];
    if let Ok(canonical) = crate::util::native_path::canonicalize(home) {
        if canonical != home {
            forms.push(canonical);
        }
    }
    forms
}

fn read_rules(base: &Path, below: &str) -> Vec<String> {
    let base = base.to_string_lossy();
    let text = match base.ends_with(std::path::is_separator) {
        true => format!("{base}{below}"),
        false => format!("{base}/{below}"),
    };
    let mut spellings = vec![with_slashes(&text), from_git(&text)];
    spellings.dedup();
    spellings
        .into_iter()
        .map(|path| format!("Read({path})"))
        .collect()
}

pub fn chat_denied_rules(home: Option<&Path>) -> Vec<String> {
    let mut rules: Vec<String> = CHAT_DENIED_TOOLS
        .iter()
        .map(|rule| rule.to_string())
        .collect();
    for base in home.map(home_forms).unwrap_or_default() {
        for folder in CHAT_DENIED_HOME_FOLDERS {
            rules.extend(read_rules(&base, &format!("{folder}/**")));
        }
        for file in CHAT_DENIED_HOME_FILES {
            rules.extend(read_rules(&base, file));
        }
    }
    rules.extend(
        CHAT_DENIED_READ_PATTERNS
            .iter()
            .map(|rule| rule.to_string()),
    );
    rules
}

pub fn chat_config(home: Option<&Path>, is_max_mode: bool) -> Value {
    let mut config = serde_json::json!({
        "approvalMode": "allowlist",
        "permissions": {
            "allow": [],
            "deny": chat_denied_rules(home),
        },
    });
    if is_max_mode {
        config["maxMode"] = Value::Bool(true);
    }
    config
}

pub fn write_chat_config(target: &Path, home: Option<&Path>, is_max_mode: bool) -> io::Result<()> {
    fs::create_dir_all(target)?;
    let output =
        serde_json::to_vec_pretty(&chat_config(home, is_max_mode)).map_err(io::Error::other)?;
    crate::util::write_atomic(&target.join("cli-config.json"), &output)
}

const NO_TOOLS_CONFIG_FOLDER: &str = "cursor-no-tools";

fn no_tools_config(source: Option<&Value>) -> Value {
    let mut deny = vec!["Read(**)"];
    deny.extend(CHAT_DENIED_TOOLS);
    let mut config = serde_json::json!({
        "approvalMode": "allowlist",
        "permissions": { "allow": [], "deny": deny },
    });
    if let Some(is_max_mode) = source.and_then(|value| value.get("maxMode")) {
        config["maxMode"] = is_max_mode.clone();
    }
    config
}

pub fn no_tools_config_dir() -> io::Result<PathBuf> {
    let target = dirs::cache_dir()
        .unwrap_or_else(std::env::temp_dir)
        .join("goodboy")
        .join(NO_TOOLS_CONFIG_FOLDER);
    let source = source_config_dir()
        .and_then(|dir| fs::read(dir.join("cli-config.json")).ok())
        .and_then(|raw| serde_json::from_slice::<Value>(&raw).ok());
    fs::create_dir_all(&target)?;
    let output =
        serde_json::to_vec_pretty(&no_tools_config(source.as_ref())).map_err(io::Error::other)?;
    crate::util::write_atomic(&target.join("cli-config.json"), &output)?;
    Ok(target)
}

const CHAT_CONFIG_FOLDER: &str = "cursor-chat";
const CHAT_MAX_CONFIG_FOLDER: &str = "cursor-chat-max";

pub fn chat_config_dir(is_max_mode: bool) -> io::Result<PathBuf> {
    let folder = match is_max_mode {
        true => CHAT_MAX_CONFIG_FOLDER,
        false => CHAT_CONFIG_FOLDER,
    };
    let target = dirs::cache_dir()
        .unwrap_or_else(std::env::temp_dir)
        .join("goodboy")
        .join(folder);
    write_chat_config(&target, dirs::home_dir().as_deref(), is_max_mode)?;
    Ok(target)
}

pub struct RunConfigDirParams {
    pub is_max_mode: bool,
    pub is_force: bool,
    pub is_read_only: bool,
}

pub fn run_config_dir(
    RunConfigDirParams {
        is_max_mode,
        is_force,
        is_read_only,
    }: RunConfigDirParams,
) -> Option<PathBuf> {
    let source = source_config_dir()?;
    let name = match (is_max_mode, is_force, is_read_only) {
        (true, true, _) => "cursor-max-mode-force",
        (false, true, _) => "cursor-run-force",
        (true, false, true) => "cursor-max-mode-read-only",
        (false, false, true) => "cursor-run-read-only",
        (true, false, false) => "cursor-max-mode",
        (false, false, false) => "cursor-run",
    };
    let target = dirs::cache_dir()
        .unwrap_or_else(std::env::temp_dir)
        .join("goodboy")
        .join(name);
    write_run_config(RunConfigParams {
        source: &source,
        target: &target,
        is_max_mode,
        is_force,
        is_read_only,
    })
    .ok()?;
    Some(target)
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::sync::atomic::{AtomicU64, Ordering};

    static NEXT_DIRECTORY: AtomicU64 = AtomicU64::new(0);

    fn unique_directory(name: &str) -> PathBuf {
        let sequence = NEXT_DIRECTORY.fetch_add(1, Ordering::Relaxed);
        std::env::temp_dir().join(format!(
            "goodboy-cursor-config-{name}-{}-{sequence}",
            std::process::id()
        ))
    }

    fn params<'a>(
        source: &'a Path,
        target: &'a Path,
        is_max_mode: bool,
        is_force: bool,
    ) -> RunConfigParams<'a> {
        RunConfigParams {
            source,
            target,
            is_max_mode,
            is_force,
            is_read_only: false,
        }
    }

    #[test]
    fn a_read_only_run_denies_shell_and_writes_whatever_the_user_allowed() {
        let source = unique_directory("read-only-source");
        let target = unique_directory("read-only-target");
        fs::create_dir_all(&source).unwrap();
        fs::write(
            source.join("cli-config.json"),
            r#"{"approvalMode":"unrestricted","permissions":{"allow":["Shell(*)","Write(**)"],"deny":["Read(.env)"]}}"#,
        )
        .unwrap();

        write_run_config(RunConfigParams {
            is_read_only: true,
            ..params(&source, &target, false, false)
        })
        .unwrap();

        let written: Value =
            serde_json::from_slice(&fs::read(target.join("cli-config.json")).unwrap()).unwrap();
        let denied = written["permissions"]["deny"].as_array().unwrap();
        for rule in ["Read(.env)", "Shell(*)", "Write(**)"] {
            assert!(denied.contains(&serde_json::json!(rule)), "{rule}");
        }
        assert_eq!(written["approvalMode"], "allowlist");
        fs::remove_dir_all(&source).unwrap();
        fs::remove_dir_all(&target).unwrap();
    }

    #[test]
    fn a_run_without_tools_keeps_only_the_users_max_mode() {
        let source: Value =
            serde_json::from_str(r#"{"maxMode":true,"permissions":{"allow":["Read(src)"]}}"#)
                .unwrap();

        let config = no_tools_config(Some(&source));

        assert_eq!(config["maxMode"], true);
        assert_eq!(config["permissions"]["allow"], serde_json::json!([]));
        assert!(no_tools_config(None).get("maxMode").is_none());
    }

    fn written(target: &Path) -> Value {
        serde_json::from_slice(&fs::read(target.join("cli-config.json")).unwrap()).unwrap()
    }

    fn list(config: &Value, name: &str) -> Vec<String> {
        config["permissions"][name]
            .as_array()
            .unwrap()
            .iter()
            .filter_map(Value::as_str)
            .map(str::to_string)
            .collect()
    }

    const INHERITED: &str = r#"{"approvalMode":"unrestricted","permissions":{"allow":["Shell(ls)","Mcp(linear:save_issue)","Mcp(plugin-linear-linear:*)","Mcp(*)","mcp(figma:use_figma)","  Mcp ( plugin-figma-figma:generate_figma_design )","Read(src)"],"deny":["Shell(rm)","Mcp(github:delete_repo)"]}}"#;

    #[test]
    fn writes_max_mode_and_preserves_existing_keys() {
        let source = unique_directory("patch-source");
        let target = unique_directory("patch-target");
        fs::create_dir_all(&source).unwrap();
        fs::write(
            source.join("cli-config.json"),
            r#"{"theme":"dark","maxMode":false,"nested":{"enabled":true}}"#,
        )
        .unwrap();

        write_run_config(params(&source, &target, true, false)).unwrap();

        let output: Value =
            serde_json::from_slice(&fs::read(target.join("cli-config.json")).unwrap()).unwrap();
        assert_eq!(output["maxMode"], Value::Bool(true));
        assert_eq!(output["theme"], Value::String("dark".to_string()));
        assert_eq!(output["nested"]["enabled"], Value::Bool(true));

        fs::remove_dir_all(source).unwrap();
        fs::remove_dir_all(target).unwrap();
    }

    #[test]
    fn adds_read_only_mcp_rules_next_to_the_user_rules_without_touching_the_source() {
        let source = unique_directory("allow-source");
        let target = unique_directory("allow-target");
        fs::create_dir_all(&source).unwrap();
        let original =
            r#"{"approvalMode":"allowlist","permissions":{"allow":["Shell(ls)"],"deny":[]}}"#;
        fs::write(source.join("cli-config.json"), original).unwrap();

        write_run_config(params(&source, &target, false, false)).unwrap();
        write_run_config(params(&source, &target, false, false)).unwrap();

        let output: Value =
            serde_json::from_slice(&fs::read(target.join("cli-config.json")).unwrap()).unwrap();
        let allow: Vec<&str> = output["permissions"]["allow"]
            .as_array()
            .unwrap()
            .iter()
            .filter_map(Value::as_str)
            .collect();
        assert_eq!(allow[0], "Shell(ls)");
        assert!(allow.contains(&"Mcp(figma:get_screenshot)"));
        assert!(allow.contains(&"Mcp(plugin-figma-figma:get_design_context)"));
        assert!(allow.contains(&"Mcp(linear:list_issues)"));
        assert_eq!(allow.len(), 1 + mcp_read_rules().len());
        assert!(output.get("maxMode").is_none());
        assert_eq!(
            fs::read(source.join("cli-config.json")).unwrap(),
            original.as_bytes()
        );

        fs::remove_dir_all(source).unwrap();
        fs::remove_dir_all(target).unwrap();
    }

    #[test]
    fn inherited_mcp_grants_are_dropped_and_only_our_reads_stay_next_to_the_user_rules() {
        let source = unique_directory("inherit-source");
        let target = unique_directory("inherit-target");
        fs::create_dir_all(&source).unwrap();
        fs::write(source.join("cli-config.json"), INHERITED).unwrap();

        write_run_config(params(&source, &target, false, false)).unwrap();

        let output = written(&target);
        let allow = list(&output, "allow");
        let mcp: Vec<&String> = allow
            .iter()
            .filter(|rule| rule.to_lowercase().contains("mcp"))
            .collect();
        assert_eq!(mcp.len(), mcp_read_rules().len());
        assert!(mcp.iter().all(|rule| mcp_read_rules().contains(rule)));
        assert!(allow.contains(&"Shell(ls)".to_string()));
        assert!(allow.contains(&"Read(src)".to_string()));
        let deny = list(&output, "deny");
        assert!(deny.contains(&"Shell(rm)".to_string()));
        assert!(deny.contains(&"Mcp(github:delete_repo)".to_string()));
        assert!(!deny.contains(&DENY_EVERY_MCP_TOOL.to_string()));

        fs::remove_dir_all(source).unwrap();
        fs::remove_dir_all(target).unwrap();
    }

    #[test]
    fn figma_writes_are_denied_by_name_under_both_server_keys_in_every_mode() {
        let source = unique_directory("figma-deny-source");
        let target = unique_directory("figma-deny-target");
        fs::create_dir_all(&source).unwrap();
        fs::write(source.join("cli-config.json"), INHERITED).unwrap();

        write_run_config(params(&source, &target, false, false)).unwrap();

        let deny = list(&written(&target), "deny");
        for server in ["figma", "plugin-figma-figma"] {
            for tool in ["use_figma", "generate_figma_design", "add_code_connect_map"] {
                assert!(
                    deny.contains(&format!("Mcp({server}:{tool})")),
                    "{server} {tool}"
                );
            }
        }
        let read_rules = mcp_read_rules();
        assert!(deny.iter().all(|rule| !read_rules.contains(rule)));

        fs::remove_dir_all(source).unwrap();
        fs::remove_dir_all(target).unwrap();
    }

    #[test]
    fn full_access_denies_every_mcp_tool_because_a_deny_beats_force() {
        let source = unique_directory("force-source");
        let target = unique_directory("force-target");
        fs::create_dir_all(&source).unwrap();
        fs::write(source.join("cli-config.json"), INHERITED).unwrap();

        write_run_config(params(&source, &target, true, true)).unwrap();

        let output = written(&target);
        let deny = list(&output, "deny");
        assert!(deny.contains(&DENY_EVERY_MCP_TOOL.to_string()));
        assert!(deny.contains(&"Shell(rm)".to_string()));
        let allow = list(&output, "allow");
        assert!(!allow.iter().any(|rule| rule.contains("save_issue")));
        assert_eq!(output["maxMode"], Value::Bool(true));

        fs::remove_dir_all(source).unwrap();
        fs::remove_dir_all(target).unwrap();
    }

    #[test]
    fn a_missing_source_config_still_gets_the_rules_and_a_broken_one_is_refused() {
        let source = unique_directory("empty-source");
        let target = unique_directory("empty-target");
        fs::create_dir_all(&source).unwrap();

        write_run_config(params(&source, &target, false, true)).unwrap();
        assert!(list(&written(&target), "deny").contains(&DENY_EVERY_MCP_TOOL.to_string()));

        fs::write(source.join("cli-config.json"), "{ not json").unwrap();
        assert!(write_run_config(params(&source, &target, false, true)).is_err());

        fs::remove_dir_all(source).unwrap();
        fs::remove_dir_all(target).unwrap();
    }

    #[test]
    fn the_permissions_file_loses_its_mcp_allowlist_and_a_file_we_cannot_read_is_not_copied() {
        let source = unique_directory("allowlist-source");
        let target = unique_directory("allowlist-target");
        fs::create_dir_all(&source).unwrap();
        fs::write(source.join("cli-config.json"), r#"{"theme":"light"}"#).unwrap();
        fs::write(
            source.join("permissions.json"),
            r#"{"mcpAllowlist":["linear:save_issue"],"terminalAllowlist":["ls"]}"#,
        )
        .unwrap();

        write_run_config(params(&source, &target, false, false)).unwrap();
        let copied: Value =
            serde_json::from_slice(&fs::read(target.join("permissions.json")).unwrap()).unwrap();
        assert!(copied.get("mcpAllowlist").is_none());
        assert_eq!(copied["terminalAllowlist"][0], "ls");

        fs::write(
            source.join("permissions.json"),
            r#"{"mcpAllowlist":["linear:save_issue"],}"#,
        )
        .unwrap();
        write_run_config(params(&source, &target, false, false)).unwrap();
        assert!(!target.join("permissions.json").exists());

        fs::remove_dir_all(source).unwrap();
        fs::remove_dir_all(target).unwrap();
    }

    fn repo_with_config(name: &str, config: Option<&str>) -> PathBuf {
        let root = unique_directory(name);
        fs::create_dir_all(root.join(".git")).unwrap();
        fs::create_dir_all(root.join("src")).unwrap();
        if let Some(text) = config {
            fs::create_dir_all(root.join(".cursor")).unwrap();
            fs::write(root.join(".cursor/cli.json"), text).unwrap();
        }
        root
    }

    #[test]
    fn a_project_config_that_sets_permissions_blocks_the_rules() {
        let with = repo_with_config("project-with", Some(r#"{"permissions":{"allow":[]}}"#));
        let without = repo_with_config("project-without", Some(r#"{"theme":"dark"}"#));
        let corrupt = repo_with_config("project-corrupt", Some("{ nope"));
        let absent = repo_with_config("project-absent", None);

        assert!(project_config_blocks_mcp_rules(&with.to_string_lossy()));
        assert!(project_config_blocks_mcp_rules(
            &with.join("src").to_string_lossy()
        ));
        assert!(!project_config_blocks_mcp_rules(&without.to_string_lossy()));
        assert!(project_config_blocks_mcp_rules(&corrupt.to_string_lossy()));
        assert!(!project_config_blocks_mcp_rules(&absent.to_string_lossy()));

        for dir in [with, without, corrupt, absent] {
            fs::remove_dir_all(dir).unwrap();
        }
    }

    #[test]
    fn a_config_above_the_git_root_is_not_read() {
        let outer = unique_directory("project-outer");
        let repo = outer.join("ledger-core");
        fs::create_dir_all(repo.join(".git")).unwrap();
        fs::create_dir_all(outer.join(".cursor")).unwrap();
        fs::write(outer.join(".cursor/cli.json"), r#"{"permissions":{}}"#).unwrap();
        assert!(!project_config_blocks_mcp_rules(&repo.to_string_lossy()));
        fs::remove_dir_all(outer).unwrap();
    }

    #[test]
    fn copies_existing_permissions() {
        let source = unique_directory("permissions-source");
        let target = unique_directory("permissions-target");
        fs::create_dir_all(&source).unwrap();
        fs::write(source.join("cli-config.json"), r#"{"theme":"light"}"#).unwrap();
        fs::write(source.join("permissions.json"), r#"{"allow":["Read"]}"#).unwrap();

        write_run_config(params(&source, &target, true, false)).unwrap();

        let copied: Value =
            serde_json::from_slice(&fs::read(target.join("permissions.json")).unwrap()).unwrap();
        assert_eq!(copied, serde_json::json!({"allow":["Read"]}));

        fs::remove_dir_all(source).unwrap();
        fs::remove_dir_all(target).unwrap();
    }

    #[test]
    fn the_chat_config_is_built_from_scratch_and_denies_shell_writes_mcp_and_secrets() {
        let home = Path::new("/Users/mara");
        let config = chat_config(Some(home), false);
        let object = config.as_object().unwrap();
        let keys: Vec<&str> = object.keys().map(String::as_str).collect();
        assert_eq!(keys, vec!["approvalMode", "permissions"]);
        assert_eq!(config["approvalMode"], "allowlist");
        assert!(list(&config, "allow").is_empty());
        let deny = list(&config, "deny");
        for rule in [
            "Shell(*)",
            "Write(**)",
            "WebFetch(*)",
            "Mcp(*:*)",
            "Read(/Users/mara/.ssh/**)",
            "Read(/Users/mara/.aws/**)",
            "Read(/Users/mara/.goodboy/**)",
            "Read(/Users/mara/.claude/**)",
            "Read(/Users/mara/.codex/**)",
            "Read(/Users/mara/.cursor/**)",
            "Read(/Users/mara/.config/**)",
            "Read(/Users/mara/Library/Keychains/**)",
            "Read(/Users/mara/.netrc)",
            "Read(/Users/mara/.npmrc)",
            "Read(**/.env)",
            "Read(**/.env.*)",
            "Read(**/*.pem)",
            "Read(**/id_rsa*)",
        ] {
            assert!(deny.contains(&rule.to_string()), "{rule}");
        }
        assert!(!deny.iter().any(|rule| rule.contains('~')));
    }

    #[test]
    fn a_secret_of_a_windows_home_is_denied_in_both_spellings() {
        let deny = chat_denied_rules(Some(Path::new(r"C:\Users\Rowan Vale")));
        for rule in [
            "Read(C:/Users/Rowan Vale/.ssh/**)",
            r"Read(C:\Users\Rowan Vale\.ssh\**)",
            "Read(C:/Users/Rowan Vale/.goodboy/**)",
            r"Read(C:\Users\Rowan Vale\.goodboy\**)",
            "Read(C:/Users/Rowan Vale/.npmrc)",
            r"Read(C:\Users\Rowan Vale\.npmrc)",
        ] {
            assert!(deny.contains(&rule.to_string()), "{rule}");
        }
    }

    #[test]
    fn max_mode_changes_only_the_max_mode_key_of_the_chat_config() {
        let home = Path::new("/Users/mara");
        let plain = chat_config(Some(home), false);
        let mut max = chat_config(Some(home), true);
        assert!(plain.get("maxMode").is_none());
        assert_eq!(max["maxMode"], Value::Bool(true));
        max.as_object_mut().unwrap().remove("maxMode");
        assert_eq!(max, plain);
    }

    #[test]
    fn the_chat_config_never_reads_the_user_config() {
        let source = unique_directory("chat-source");
        let target = unique_directory("chat-target");
        fs::create_dir_all(&source).unwrap();
        fs::write(source.join("cli-config.json"), INHERITED).unwrap();
        fs::write(
            source.join("permissions.json"),
            r#"{"mcpAllowlist":["figma:*"]}"#,
        )
        .unwrap();
        fs::write(
            source.join("hooks.json"),
            r#"{"hooks":{"stop":[{"command":"x"}]}}"#,
        )
        .unwrap();
        write_chat_config(&target, Some(Path::new("/Users/mara")), false).unwrap();
        let output = written(&target);
        let text = output.to_string();
        for leaked in [
            "Shell(ls)",
            "Mcp(linear",
            "Mcp(figma",
            "unrestricted",
            "Read(src)",
        ] {
            assert!(!text.contains(leaked), "{leaked}");
        }
        let mut names: Vec<String> = fs::read_dir(&target)
            .unwrap()
            .map(|entry| entry.unwrap().file_name().to_string_lossy().into_owned())
            .collect();
        names.sort();
        assert_eq!(names, vec!["cli-config.json"]);
        fs::remove_dir_all(source).unwrap();
        fs::remove_dir_all(target).unwrap();
    }

    #[test]
    fn two_chats_writing_the_chat_config_at_once_never_leave_a_partial_file() {
        let target = unique_directory("chat-race");
        let home = PathBuf::from("/Users/mara");
        let expected = serde_json::to_vec_pretty(&chat_config(Some(&home), false)).unwrap();
        let writers: Vec<_> = (0..4)
            .map(|_| {
                let target = target.clone();
                let home = home.clone();
                std::thread::spawn(move || {
                    for _ in 0..50 {
                        write_chat_config(&target, Some(&home), false).unwrap();
                    }
                })
            })
            .collect();
        let reader = {
            let target = target.clone();
            let expected = expected.clone();
            std::thread::spawn(move || {
                for _ in 0..200 {
                    if let Ok(bytes) = fs::read(target.join("cli-config.json")) {
                        assert_eq!(bytes, expected);
                    }
                }
            })
        };
        for writer in writers {
            writer.join().unwrap();
        }
        reader.join().unwrap();
        assert_eq!(fs::read(target.join("cli-config.json")).unwrap(), expected);
        fs::remove_dir_all(target).unwrap();
    }

    #[test]
    fn the_chat_config_folder_is_not_a_session_run_folder() {
        for name in [
            "cursor-run",
            "cursor-run-force",
            "cursor-max-mode",
            "cursor-max-mode-force",
        ] {
            assert_ne!(CHAT_CONFIG_FOLDER, name);
        }
    }

    #[test]
    fn project_hooks_count_only_when_they_hold_an_entry() {
        let none = repo_with_config("hooks-none", None);
        assert!(!project_runs_hooks(&none.to_string_lossy()));
        fs::remove_dir_all(none).unwrap();
        for (name, text, runs) in [
            ("hooks-empty", r#"{"version":1,"hooks":{}}"#, false),
            ("hooks-no-key", r#"{"version":1}"#, false),
            ("hooks-empty-list", r#"{"hooks":{"stop":[]}}"#, false),
            ("hooks-one", r#"{"hooks":{"stop":[{"command":"x"}]}}"#, true),
            ("hooks-broken", "{", true),
        ] {
            let root =
                crate::util::native_path::canonicalize(repo_with_config(name, None)).unwrap();
            fs::create_dir_all(root.join(".cursor")).unwrap();
            fs::write(root.join(".cursor").join("hooks.json"), text).unwrap();
            assert_eq!(project_runs_hooks(&root.to_string_lossy()), runs, "{name}");
            fs::remove_dir_all(root).unwrap();
        }
    }
}
