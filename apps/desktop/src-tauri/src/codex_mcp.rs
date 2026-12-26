use std::path::Path;
use std::time::{Duration, Instant};

use serde_json::Value;

use crate::cursor_mcp_auth::{McpServer, McpStatus};

const LIST_TIMEOUT: Duration = Duration::from_secs(20);

pub(crate) fn parse_codex_list(text: &str) -> Option<Vec<McpServer>> {
    let entries: Vec<Value> = serde_json::from_str(text).ok()?;
    Some(
        entries
            .iter()
            .filter_map(|entry| {
                let name = entry.get("name")?.as_str()?.to_string();
                let is_enabled = entry.get("enabled").and_then(Value::as_bool) == Some(true);
                let auth = entry
                    .get("auth_status")
                    .and_then(Value::as_str)
                    .unwrap_or("unsupported");
                let is_remote = entry
                    .pointer("/transport/type")
                    .and_then(Value::as_str)
                    .is_some_and(|kind| kind != "stdio");
                let is_auth_needed = is_enabled && auth == "not_logged_in";
                let state = match is_enabled {
                    true => auth.to_string(),
                    false => "disabled".to_string(),
                };
                Some(McpServer {
                    name,
                    state,
                    is_auth_needed,
                    can_login: is_auth_needed && is_remote,
                })
            })
            .collect(),
    )
}

pub(crate) fn status_of() -> McpStatus {
    status_in("codex", None)
}

pub(crate) fn status_in(binary: &str, dir: Option<&Path>) -> McpStatus {
    let reason_only = |reason| McpStatus {
        servers: Vec::new(),
        reason: Some(reason),
    };
    if crate::path_env::which(binary).is_none() {
        return reason_only("not_installed");
    }
    let mut command = crate::path_env::command(binary);
    command.args(["mcp", "list", "--json"]);
    if let Some(dir) = dir {
        command.current_dir(dir);
    }
    let Ok(output) = crate::proc::probe::run(command, Instant::now() + LIST_TIMEOUT) else {
        return reason_only("spawn_failed");
    };
    if output.timed_out {
        return reason_only("timed_out");
    }
    if output.code != Some(0) {
        return reason_only("exited");
    }
    match parse_codex_list(&output.stdout) {
        Some(servers) => McpStatus {
            servers,
            reason: None,
        },
        None => reason_only("exited"),
    }
}

#[tauri::command]
pub async fn codex_mcp_status() -> McpStatus {
    tauri::async_runtime::spawn_blocking(status_of)
        .await
        .unwrap_or_else(|_| McpStatus {
            servers: Vec::new(),
            reason: Some("spawn_failed"),
        })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_remote_server_without_a_login_needs_sign_in_and_a_stdio_one_does_not() {
        let text = r#"[
          {"name":"figma","enabled":true,"transport":{"type":"streamable_http","url":"https://mcp.example.test/mcp"},"auth_status":"not_logged_in"},
          {"name":"ledger-core","enabled":true,"transport":{"type":"stdio","command":"echo"},"auth_status":"unsupported"},
          {"name":"linear","enabled":true,"transport":{"type":"streamable_http","url":"https://mcp.example.test/linear"},"auth_status":"o_auth"},
          {"name":"payments-api","enabled":false,"transport":{"type":"streamable_http","url":"https://mcp.example.test/pay"},"auth_status":"not_logged_in"}
        ]"#;
        let servers = parse_codex_list(text).expect("parsed");
        let flags: Vec<(&str, bool, bool)> = servers
            .iter()
            .map(|server| {
                (
                    server.name.as_str(),
                    server.is_auth_needed,
                    server.can_login,
                )
            })
            .collect();
        assert_eq!(
            flags,
            vec![
                ("figma", true, true),
                ("ledger-core", false, false),
                ("linear", false, false),
                ("payments-api", false, false),
            ]
        );
        assert_eq!(servers[3].state, "disabled");
    }

    #[test]
    fn text_that_is_not_a_json_list_is_refused() {
        assert!(parse_codex_list("figma  Not logged in").is_none());
        assert_eq!(parse_codex_list("[]").expect("empty").len(), 0);
    }
}
