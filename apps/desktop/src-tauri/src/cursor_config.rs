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

pub struct McpReadServer {
    pub servers: &'static [&'static str],
    pub tools: &'static [&'static str],
}

pub const MCP_READ_ALLOWLIST: &[McpReadServer] = &[
    McpReadServer {
        servers: &["figma", "plugin-figma-figma"],
        tools: &[
            "create_session",
            "get_screenshot",
            "get_metadata",
            "get_design_context",
            "get_variable_defs",
            "whoami",
        ],
    },
    McpReadServer {
        servers: &["linear", "plugin-linear-linear"],
        tools: &[
            "get_issue",
            "list_issues",
            "list_comments",
            "get_project",
            "list_projects",
            "get_team",
            "list_teams",
            "get_user",
            "list_users",
            "list_issue_statuses",
            "list_issue_labels",
            "list_cycles",
            "get_document",
            "list_documents",
        ],
    },
];

pub fn mcp_read_rules() -> Vec<String> {
    MCP_READ_ALLOWLIST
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

fn add_allow_rules(config: &mut serde_json::Map<String, Value>, rules: &[String]) {
    let permissions = config
        .entry("permissions")
        .or_insert_with(|| Value::Object(serde_json::Map::new()));
    let Some(permissions) = permissions.as_object_mut() else {
        return;
    };
    let allow = permissions
        .entry("allow")
        .or_insert_with(|| Value::Array(Vec::new()));
    let Some(allow) = allow.as_array_mut() else {
        return;
    };
    for rule in rules {
        if !allow.iter().any(|existing| existing.as_str() == Some(rule)) {
            allow.push(Value::String(rule.clone()));
        }
    }
}

pub fn write_run_config(source: &Path, target: &Path, is_max_mode: bool) -> io::Result<()> {
    let source_config = fs::read(source.join("cli-config.json"))?;
    let mut config: Value = serde_json::from_slice(&source_config)
        .map_err(|error| io::Error::new(io::ErrorKind::InvalidData, error))?;
    let config_object = config.as_object_mut().ok_or_else(|| {
        io::Error::new(io::ErrorKind::InvalidData, "cursor config is not an object")
    })?;
    if is_max_mode {
        config_object.insert("maxMode".to_string(), Value::Bool(true));
    }
    add_allow_rules(config_object, &mcp_read_rules());

    fs::create_dir_all(target)?;
    let output = serde_json::to_vec_pretty(&config).map_err(io::Error::other)?;
    crate::util::write_atomic(&target.join("cli-config.json"), &output)?;

    let source_permissions = source.join("permissions.json");
    if source_permissions.exists() {
        crate::util::write_atomic(
            &target.join("permissions.json"),
            &fs::read(source_permissions)?,
        )?;
    }

    Ok(())
}

pub fn run_config_dir(is_max_mode: bool) -> Option<PathBuf> {
    let source = source_config_dir()?;
    let name = match is_max_mode {
        true => "cursor-max-mode",
        false => "cursor-run",
    };
    let target = dirs::cache_dir()
        .unwrap_or_else(std::env::temp_dir)
        .join("goodboy")
        .join(name);
    write_run_config(&source, &target, is_max_mode).ok()?;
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

        write_run_config(&source, &target, true).unwrap();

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

        write_run_config(&source, &target, false).unwrap();
        write_run_config(&source, &target, false).unwrap();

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
    fn the_allowlist_names_read_tools_only() {
        let write_verbs = [
            "create", "update", "delete", "save", "add", "send", "post", "remove", "write",
        ];
        for rule in mcp_read_rules() {
            let tool = rule.trim_end_matches(')').rsplit(':').next().unwrap();
            if tool == "create_session" {
                continue;
            }
            assert!(
                tool.starts_with("get_") || tool.starts_with("list_") || tool == "whoami",
                "{rule}"
            );
            assert!(
                !write_verbs.iter().any(|verb| tool.starts_with(verb)),
                "{rule}"
            );
        }
    }

    #[test]
    fn copies_existing_permissions() {
        let source = unique_directory("permissions-source");
        let target = unique_directory("permissions-target");
        fs::create_dir_all(&source).unwrap();
        fs::write(source.join("cli-config.json"), r#"{"theme":"light"}"#).unwrap();
        fs::write(source.join("permissions.json"), r#"{"allow":["Read"]}"#).unwrap();

        write_run_config(&source, &target, true).unwrap();

        assert_eq!(
            fs::read(target.join("permissions.json")).unwrap(),
            br#"{"allow":["Read"]}"#
        );

        fs::remove_dir_all(source).unwrap();
        fs::remove_dir_all(target).unwrap();
    }

    #[test]
    fn missing_source_config_returns_an_error() {
        let source = unique_directory("missing-source");
        let target = unique_directory("missing-target");
        fs::create_dir_all(&source).unwrap();

        assert!(write_run_config(&source, &target, true).is_err());
        assert!(!target.exists());

        fs::remove_dir_all(source).unwrap();
    }
}
