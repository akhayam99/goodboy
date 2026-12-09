#[tauri::command]
pub async fn figma_reach(provider: String, working_dir: String) -> bool {
    tauri::async_runtime::spawn_blocking(move || reach_of(&provider, &working_dir))
        .await
        .unwrap_or(false)
}

pub(crate) fn reach_of(provider: &str, working_dir: &str) -> bool {
    match provider {
        "anthropic" => crate::mcp_claude_config::has_figma(working_dir),
        "cursor" => true,
        "codex" => crate::codex_mcp::status_of()
            .servers
            .iter()
            .any(|server| server.name == "figma" && server.state != "disabled"),
        _ => false,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_provider_with_no_mcp_gate_reaches_nothing() {
        for provider in ["gemini", "copilot", "opencode", "custom"] {
            assert!(!reach_of(provider, "/work/ledger-core"));
        }
    }

    #[test]
    fn cursor_reaches_figma_through_its_allowlist() {
        assert!(reach_of("cursor", "/work/ledger-core"));
    }
}
