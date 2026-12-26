#[tauri::command]
pub async fn figma_reach(provider: String, working_dir: String, permission_mode: String) -> bool {
    tauri::async_runtime::spawn_blocking(move || {
        reach_of(ReachParams {
            provider: &provider,
            working_dir: &working_dir,
            permission_mode: &permission_mode,
        })
    })
    .await
    .unwrap_or(false)
}

pub(crate) struct ReachParams<'a> {
    pub(crate) provider: &'a str,
    pub(crate) working_dir: &'a str,
    pub(crate) permission_mode: &'a str,
}

pub(crate) fn reach_of(
    ReachParams {
        provider,
        working_dir,
        permission_mode,
    }: ReachParams<'_>,
) -> bool {
    match provider {
        "anthropic" => crate::mcp_claude_config::has_figma(working_dir),
        "cursor" => {
            permission_mode != "bypassPermissions"
                && !crate::cursor_config::project_config_blocks_mcp_rules(working_dir)
                && has_cursor_figma(working_dir)
        }
        "codex" => {
            !crate::providers::read_only_hold::is_read_only(permission_mode)
                && crate::codex_mcp::status_of()
                    .servers
                    .iter()
                    .any(|server| server.name == "figma" && server.state != "disabled")
        }
        _ => false,
    }
}

fn figma_server_names() -> &'static [&'static str] {
    crate::mcp_read_allowlist::MCP_READ_ALLOWLIST
        .iter()
        .find(|entry| {
            entry
                .servers
                .contains(&crate::mcp_read_allowlist::CLAUDE_FIGMA_SERVER)
        })
        .map_or(&[], |entry| entry.servers)
}

fn is_figma_listed(servers: &[crate::cursor_mcp_auth::McpServer]) -> bool {
    servers.iter().any(|server| {
        figma_server_names().contains(&server.name.as_str())
            && !server.state.to_lowercase().contains("disabled")
    })
}

fn has_cursor_figma(working_dir: &str) -> bool {
    let status = crate::cursor_mcp_auth::status_of(working_dir);
    status.reason.is_none() && is_figma_listed(&status.servers)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::cursor_mcp_auth::parse_mcp_list;

    fn reach<'a>(
        provider: &'a str,
        working_dir: &'a str,
        permission_mode: &'a str,
    ) -> ReachParams<'a> {
        ReachParams {
            provider,
            working_dir,
            permission_mode,
        }
    }

    #[test]
    fn a_provider_with_no_mcp_gate_reaches_nothing() {
        for provider in ["gemini", "copilot", "opencode", "custom"] {
            assert!(!reach_of(reach(provider, "/work/ledger-core", "default")));
        }
    }

    #[test]
    fn cursor_reaches_figma_only_through_a_listed_server_that_is_not_disabled() {
        assert!(is_figma_listed(&parse_mcp_list(
            "figma: ready\nlinear: ready\n"
        )));
        assert!(is_figma_listed(&parse_mcp_list(
            "plugin-figma-figma: needs authentication\n"
        )));
        assert!(!is_figma_listed(&parse_mcp_list("linear: ready\n")));
        assert!(!is_figma_listed(&parse_mcp_list("figma: disabled\n")));
        assert!(!is_figma_listed(&parse_mcp_list("")));
    }

    #[test]
    fn a_read_only_codex_turn_has_no_connector_to_reach() {
        assert!(!reach_of(reach("codex", "/work/ledger-core", "plan")));
    }

    #[test]
    fn cursor_with_no_folder_reaches_nothing() {
        assert!(!reach_of(reach(
            "cursor",
            "/work/absent-ledger-core",
            "default"
        )));
    }
}
