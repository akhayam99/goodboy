use std::fs;
use std::io;
use std::path::{Path, PathBuf};

use serde_json::Value;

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

pub fn project_config_blocks_mcp_rules(working_dir: &str) -> bool {
    let cwd = fs::canonicalize(working_dir).unwrap_or_else(|_| PathBuf::from(working_dir));
    let mut dirs: Vec<&Path> = Vec::new();
    let mut has_root = false;
    for dir in cwd.ancestors() {
        dirs.push(dir);
        if dir.join(".git").exists() {
            has_root = true;
            break;
        }
    }
    if !has_root {
        dirs = cwd.ancestors().collect();
    }
    dirs.iter()
        .any(|dir| has_permissions_key(&dir.join(".cursor").join("cli.json")))
}

pub struct RunConfigParams<'a> {
    pub source: &'a Path,
    pub target: &'a Path,
    pub is_max_mode: bool,
    pub is_force: bool,
}

pub fn write_run_config(
    RunConfigParams {
        source,
        target,
        is_max_mode,
        is_force,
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
    restrict_mcp(config_object, is_force).ok_or_else(|| {
        io::Error::new(
            io::ErrorKind::InvalidData,
            "cursor permissions are not lists",
        )
    })?;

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

pub struct RunConfigDirParams {
    pub is_max_mode: bool,
    pub is_force: bool,
}

pub fn run_config_dir(
    RunConfigDirParams {
        is_max_mode,
        is_force,
    }: RunConfigDirParams,
) -> Option<PathBuf> {
    let source = source_config_dir()?;
    let name = match (is_max_mode, is_force) {
        (true, true) => "cursor-max-mode-force",
        (true, false) => "cursor-max-mode",
        (false, true) => "cursor-run-force",
        (false, false) => "cursor-run",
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
        }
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
}
