use std::path::Path;
use std::sync::{Mutex, OnceLock};
use std::time::{Duration, Instant};

use crate::cursor_mcp_auth::McpStatus;
use crate::providers::cli_args::Cli;
use crate::util::lock_or_recover;

const FRESH_FOR: Duration = Duration::from_secs(10 * 60);
const DISABLED: &str = "disabled";
const STDIN_MARK: &str = "-";
const CONFIG_REFUSED: &str = "Error loading config.toml";

#[derive(Debug, Default)]
struct Known {
    names: Option<Vec<String>>,
    asked_at: Option<Instant>,
}

fn known() -> &'static Mutex<Known> {
    static KNOWN: OnceLock<Mutex<Known>> = OnceLock::new();
    KNOWN.get_or_init(|| Mutex::new(Known::default()))
}

fn is_plain(name: &str) -> bool {
    !name.is_empty()
        && name
            .chars()
            .all(|c| c.is_ascii_alphanumeric() || c == '_' || c == '-')
}

fn names_in(status: McpStatus) -> Option<Vec<String>> {
    if status.reason.is_some() {
        return None;
    }
    Some(
        status
            .servers
            .into_iter()
            .filter(|server| server.state != DISABLED && is_plain(&server.name))
            .map(|server| server.name)
            .collect(),
    )
}

fn off_args(names: &[String]) -> Vec<String> {
    let features = ["features.apps=false", "features.plugins=false"]
        .into_iter()
        .map(str::to_string);
    let servers = names
        .iter()
        .map(|name| format!("mcp_servers.{name}.enabled=false"));
    features
        .chain(servers)
        .flat_map(|setting| ["-c".to_string(), setting])
        .collect()
}

fn learn() {
    std::thread::spawn(|| {
        let names = names_in(crate::codex_mcp::status_of());
        lock_or_recover(known()).names = names;
    });
}

fn all_names_in(status: McpStatus) -> Option<Vec<String>> {
    let has_unnameable = status
        .servers
        .iter()
        .any(|server| server.state != DISABLED && !is_plain(&server.name));
    if has_unnameable {
        return None;
    }
    names_in(status)
}

pub(crate) fn all_off_args(binary: &str, dir: &Path) -> Option<Vec<String>> {
    all_names_in(crate::codex_mcp::status_in(binary, Some(dir))).map(|names| off_args(&names))
}

pub(crate) fn args_without_connectors(binary: &str) -> Vec<String> {
    if Cli::of_binary(binary) != Some(Cli::Codex) {
        return Vec::new();
    }
    let mut state = lock_or_recover(known());
    let is_fresh = state.asked_at.is_some_and(|at| at.elapsed() < FRESH_FOR);
    if !is_fresh {
        state.asked_at = Some(Instant::now());
        learn();
    }
    state.names.as_deref().map(off_args).unwrap_or_default()
}

pub(crate) fn forget() {
    *lock_or_recover(known()) = Known {
        names: None,
        asked_at: Some(Instant::now()),
    };
}

pub(crate) fn is_config_refused(exit_code: Option<i32>, stderr: &str) -> bool {
    exit_code != Some(0) && stderr.contains(CONFIG_REFUSED)
}

pub(crate) fn with_connectors_off(mut argv: Vec<String>, off: &[String]) -> Vec<String> {
    let at = argv
        .iter()
        .rposition(|arg| arg == STDIN_MARK)
        .unwrap_or(argv.len());
    argv.splice(at..at, off.iter().cloned());
    argv
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::cursor_mcp_auth::McpServer;

    fn server(name: &str, state: &str) -> McpServer {
        McpServer {
            name: name.to_string(),
            state: state.to_string(),
            is_auth_needed: false,
            can_login: false,
        }
    }

    #[test]
    fn a_read_only_run_needs_every_connector_off_or_none_of_it_holds() {
        let listed = |servers| McpStatus {
            servers,
            reason: None,
        };
        let known = vec![server("harborline", "unsupported")];
        assert_eq!(
            all_names_in(listed(known)),
            Some(vec!["harborline".to_string()])
        );
        let odd = vec![
            server("harborline", "unsupported"),
            server("odd name", "unsupported"),
        ];
        assert_eq!(all_names_in(listed(odd)), None);
        let off = vec![server("odd name", DISABLED)];
        assert_eq!(all_names_in(listed(off)), Some(Vec::new()));
        let failed = McpStatus {
            servers: Vec::new(),
            reason: Some("timed_out"),
        };
        assert_eq!(all_names_in(failed), None);
    }

    #[test]
    fn every_connector_that_would_start_is_turned_off_for_the_run() {
        let names = names_in(McpStatus {
            servers: vec![
                server("harborline", "not_logged_in"),
                server("ledger-core", "unsupported"),
                server("northwind", DISABLED),
                server("odd name", "unsupported"),
            ],
            reason: None,
        })
        .expect("names");

        assert_eq!(
            off_args(&names),
            vec![
                "-c",
                "features.apps=false",
                "-c",
                "features.plugins=false",
                "-c",
                "mcp_servers.harborline.enabled=false",
                "-c",
                "mcp_servers.ledger-core.enabled=false",
            ]
        );
    }

    #[test]
    fn a_list_that_failed_gives_no_names() {
        assert!(names_in(McpStatus {
            servers: Vec::new(),
            reason: Some("timed_out"),
        })
        .is_none());
    }

    #[test]
    fn the_settings_go_before_the_stdin_mark() {
        let argv = ["exec", "--json", "-"].map(str::to_string).to_vec();
        let off = ["-c", "features.apps=false"].map(str::to_string);

        assert_eq!(
            with_connectors_off(argv, &off),
            vec!["exec", "--json", "-c", "features.apps=false", "-"]
        );
    }

    #[test]
    fn another_cli_gets_no_settings() {
        assert!(args_without_connectors("claude").is_empty());
        assert!(args_without_connectors("cursor-agent").is_empty());
    }

    #[test]
    fn a_connector_that_is_gone_reads_as_a_refused_config() {
        let stderr = "Error loading config.toml: invalid transport\nin `mcp_servers.harborline`";

        assert!(is_config_refused(Some(1), stderr));
        assert!(!is_config_refused(Some(0), stderr));
        assert!(!is_config_refused(Some(1), "You've hit your usage limit"));
    }
}
