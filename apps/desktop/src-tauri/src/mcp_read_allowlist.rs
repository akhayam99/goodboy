pub struct McpReadServer {
    pub servers: &'static [&'static str],
    pub tools: &'static [&'static str],
    pub write_tools: &'static [&'static str],
    pub is_claude_ready: bool,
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
        write_tools: &[
            "add_code_connect_map",
            "create_branch",
            "create_generative_plugin",
            "create_new_file",
            "create_shader",
            "generate_diagram",
            "generate_figma_design",
            "generate_image",
            "generate_vector_illustration",
            "html_to_figma",
            "send_code_to_figma",
            "send_code_connect_mappings",
            "update_generative_plugin",
            "update_shader",
            "upload_assets",
            "use_figma",
            "weave_upload_asset",
            "weave_run_tool",
            "weave_cancel_tool_run",
            "weave_run_model",
        ],
        is_claude_ready: true,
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
        write_tools: &[],
        is_claude_ready: false,
    },
];

pub const CLAUDE_FIGMA_SERVER: &str = "figma";

fn claude_servers() -> impl Iterator<Item = (&'static str, &'static McpReadServer)> {
    MCP_READ_ALLOWLIST
        .iter()
        .filter(|entry| entry.is_claude_ready)
        .flat_map(|entry| {
            entry
                .servers
                .iter()
                .filter(|name| !name.starts_with("plugin-"))
                .map(move |name| (*name, entry))
        })
}

pub struct ClaudePlugin {
    pub config_key: String,
    pub tool_prefix: String,
    pub entry: &'static McpReadServer,
}

pub fn claude_plugins() -> Vec<ClaudePlugin> {
    MCP_READ_ALLOWLIST
        .iter()
        .filter(|entry| entry.is_claude_ready)
        .flat_map(|entry| {
            entry.servers.iter().filter_map(move |name| {
                let (plugin, server) = name.strip_prefix("plugin-")?.split_once('-')?;
                Some(ClaudePlugin {
                    config_key: format!("plugin:{plugin}:{server}"),
                    tool_prefix: format!("plugin_{plugin}_{server}"),
                    entry,
                })
            })
        })
        .collect()
}

pub fn claude_server_names() -> Vec<&'static str> {
    claude_servers().map(|(name, _)| name).collect()
}

fn claude_tool_prefixes() -> Vec<(String, &'static McpReadServer)> {
    let direct = claude_servers().map(|(name, entry)| (name.to_string(), entry));
    let plugged = claude_plugins()
        .into_iter()
        .map(|plugin| (plugin.tool_prefix, plugin.entry));
    direct.chain(plugged).collect()
}

pub fn claude_allow_rules() -> Vec<String> {
    claude_tool_prefixes()
        .into_iter()
        .flat_map(|(name, entry)| {
            entry
                .tools
                .iter()
                .map(move |tool| format!("mcp__{name}__{tool}"))
        })
        .collect()
}

pub fn claude_deny_rules() -> Vec<String> {
    claude_tool_prefixes()
        .into_iter()
        .flat_map(|(name, entry)| {
            entry
                .write_tools
                .iter()
                .map(move |tool| format!("mcp__{name}__{tool}"))
        })
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_allowlist_names_read_tools_only() {
        let write_verbs = [
            "create", "update", "delete", "save", "add", "send", "post", "remove", "write",
        ];
        for tool in MCP_READ_ALLOWLIST
            .iter()
            .flat_map(|entry| entry.tools.iter())
        {
            if *tool == "create_session" {
                continue;
            }
            assert!(
                tool.starts_with("get_") || tool.starts_with("list_") || *tool == "whoami",
                "{tool}"
            );
            assert!(
                !write_verbs.iter().any(|verb| tool.starts_with(verb)),
                "{tool}"
            );
        }
    }

    #[test]
    fn claude_rules_name_one_tool_each_and_never_a_wildcard() {
        let rules = claude_allow_rules();
        assert!(rules.contains(&"mcp__figma__get_metadata".to_string()));
        assert!(rules.iter().all(|rule| !rule.contains('*')));
        assert!(rules.contains(&"mcp__plugin_figma_figma__get_design_context".to_string()));
        assert!(rules.iter().all(|rule| !rule.contains("plugin-")));
        assert!(rules.iter().all(|rule| !rule.starts_with("mcp__linear__")));
    }

    #[test]
    fn the_read_and_write_lists_never_overlap() {
        for entry in MCP_READ_ALLOWLIST {
            for tool in entry.tools {
                assert!(!entry.write_tools.contains(tool), "{tool}");
            }
        }
        let allowed = claude_allow_rules();
        for rule in claude_deny_rules() {
            assert!(!allowed.contains(&rule), "{rule}");
        }
    }

    #[test]
    fn the_figma_writes_are_denied_by_name() {
        let denied = claude_deny_rules();
        for tool in ["use_figma", "generate_figma_design", "add_code_connect_map"] {
            assert!(denied.contains(&format!("mcp__figma__{tool}")), "{tool}");
            assert!(
                denied.contains(&format!("mcp__plugin_figma_figma__{tool}")),
                "{tool}"
            );
        }
    }

    #[test]
    fn the_figma_plugin_key_and_prefix_follow_the_names_claude_gives_a_plugin_server() {
        let plugins = claude_plugins();
        assert_eq!(plugins.len(), 1);
        assert_eq!(plugins[0].config_key, "plugin:figma:figma");
        assert_eq!(plugins[0].tool_prefix, "plugin_figma_figma");
    }
}
