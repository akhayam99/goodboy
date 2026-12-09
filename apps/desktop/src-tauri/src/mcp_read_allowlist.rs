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

pub fn claude_allow_rules() -> Vec<String> {
    MCP_READ_ALLOWLIST
        .iter()
        .flat_map(|entry| {
            entry.servers.iter().flat_map(|server| {
                let name = server.replace('-', "_");
                entry
                    .tools
                    .iter()
                    .map(move |tool| format!("mcp__{name}__{tool}"))
            })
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
        assert!(rules.contains(&"mcp__plugin_figma_figma__get_screenshot".to_string()));
        assert!(rules.contains(&"mcp__linear__list_issues".to_string()));
        assert!(rules.iter().all(|rule| !rule.contains('*')));
    }
}
