use std::path::Path;
use std::time::{Duration, Instant};

use serde_json::{json, Value};

use crate::custom_provider::CONFIG_ENV;
use crate::providers::cli_args::Cli;

const PROOF_TIMEOUT: Duration = Duration::from_secs(20);
const READ_ONLY_MODE: &str = "plan";
const COPILOT_ALLOW_ENV: [&str; 2] = ["COPILOT_ALLOW_ALL", "COPILOT_ASSISTED_APPROVAL"];
const AGY_SETTINGS_FLAG: &str = "--settings";
const AGY_DENIED: [&str; 4] = ["command(*)", "write_file(*)", "mcp(*)", "execute_url(*)"];
const OPENCODE_READERS: [&str; 8] = [
    "glob",
    "grep",
    "list",
    "read",
    "skill",
    "todowrite",
    "webfetch",
    "websearch",
];

pub(crate) const OPENCODE_READ_ONLY_AGENT: &str = "goodboy-read-only";

type Env = Vec<(String, String)>;

#[derive(Debug, Default, PartialEq, Eq)]
pub(crate) struct Hold {
    pub env: Env,
    pub env_off: &'static [&'static str],
    pub codex_off: Vec<String>,
}

pub(crate) struct HoldParams<'a> {
    pub binary: &'a str,
    pub permission_mode: &'a str,
    pub working_dir: &'a str,
    pub opencode_config: Option<&'a str>,
}

pub(crate) fn is_read_only(permission_mode: &str) -> bool {
    permission_mode == READ_ONLY_MODE
}

pub(crate) fn agy_settings_args() -> Vec<String> {
    vec![
        AGY_SETTINGS_FLAG.to_string(),
        json!({ "permissions": { "allow": [], "deny": AGY_DENIED } }).to_string(),
    ]
}

fn opencode_agent() -> Value {
    let mut permission = serde_json::Map::new();
    permission.insert("*".to_string(), json!("deny"));
    for reader in OPENCODE_READERS {
        permission.insert(reader.to_string(), json!("allow"));
    }
    permission.insert(
        "read".to_string(),
        json!({ "*": "allow", "*.env": "deny", "*.env.*": "deny", "*.env.example": "allow" }),
    );
    json!({
        "mode": "primary",
        "disable": false,
        "description": "Reads and searches, changes nothing",
        "permission": permission,
    })
}

fn opencode_config(base: Option<&str>) -> String {
    let mut config = base
        .and_then(|raw| serde_json::from_str::<Value>(raw).ok())
        .filter(Value::is_object)
        .unwrap_or_else(|| json!({}));
    let has_agents = config.get("agent").is_some_and(Value::is_object);
    if !has_agents {
        config["agent"] = json!({});
    }
    config["agent"][OPENCODE_READ_ONLY_AGENT] = opencode_agent();
    config.to_string()
}

fn holds_opencode(shown: &str) -> bool {
    let Some(agent) = shown
        .find('{')
        .and_then(|at| serde_json::from_str::<Value>(shown[at..].trim()).ok())
    else {
        return false;
    };
    let is_ours = agent.get("name").and_then(Value::as_str) == Some(OPENCODE_READ_ONLY_AGENT);
    let Some(tools) = agent.get("tools").and_then(Value::as_object) else {
        return false;
    };
    let is_only_reading = tools
        .iter()
        .all(|(name, is_on)| *is_on == json!(false) || OPENCODE_READERS.contains(&name.as_str()));
    is_ours && is_only_reading && tools.get("bash") == Some(&json!(false))
}

fn opencode_hold(params: &HoldParams<'_>) -> Result<Hold, String> {
    let config = opencode_config(params.opencode_config);
    let mut command = crate::path_env::command(params.binary);
    command
        .args(["debug", "agent", OPENCODE_READ_ONLY_AGENT])
        .current_dir(params.working_dir)
        .env(CONFIG_ENV, &config);
    crate::repo_trust::withhold_config_env(&mut command, params.binary, Some(params.working_dir));
    let shown = crate::proc::probe::run(command, Instant::now() + PROOF_TIMEOUT)
        .ok()
        .filter(|output| !output.timed_out && output.code == Some(0))
        .map(|output| output.stdout)
        .unwrap_or_default();
    if !holds_opencode(&shown) {
        return Err("OpenCode did not confirm Read only, so nothing started. Update OpenCode or pick another provider.".to_string());
    }
    Ok(Hold {
        env: vec![(CONFIG_ENV.to_string(), config)],
        ..Hold::default()
    })
}

fn agy_hold(binary: &str) -> Result<Hold, String> {
    if crate::providers::cli_probe::lists_flag(binary, AGY_SETTINGS_FLAG) {
        return Ok(Hold::default());
    }
    Err("This Antigravity version can't hold Read only, so nothing started. Update it or pick another provider.".to_string())
}

fn cursor_hold(working_dir: &str) -> Result<Hold, String> {
    if !crate::cursor_config::project_config_blocks_mcp_rules(working_dir) {
        return Ok(Hold::default());
    }
    Err("This repository's .cursor/cli.json replaces the Read only rules, so nothing started. Pick another provider.".to_string())
}

fn codex_hold(params: &HoldParams<'_>) -> Result<Hold, String> {
    crate::codex_connectors::all_off_args(params.binary, Path::new(params.working_dir))
        .map(|codex_off| Hold {
            codex_off,
            ..Hold::default()
        })
        .ok_or_else(|| "Codex did not list its connectors, so Read only can't hold and nothing started. Pick another provider.".to_string())
}

pub(crate) fn read_only_hold(params: HoldParams<'_>) -> Result<Hold, String> {
    if !is_read_only(params.permission_mode) {
        return Ok(Hold::default());
    }
    match Cli::of_binary(params.binary) {
        Some(Cli::Opencode) => opencode_hold(&params),
        Some(Cli::Agy) => agy_hold(params.binary),
        Some(Cli::Cursor) => cursor_hold(params.working_dir),
        Some(Cli::Codex) => codex_hold(&params),
        Some(Cli::Copilot) => Ok(Hold {
            env_off: &COPILOT_ALLOW_ENV,
            ..Hold::default()
        }),
        Some(Cli::Claude | Cli::Acp) | None => Ok(Hold::default()),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn shown(tools: Value) -> String {
        json!({ "name": OPENCODE_READ_ONLY_AGENT, "tools": tools }).to_string()
    }

    #[test]
    fn opencode_denies_everything_but_reading_on_an_agent_of_its_own() {
        let config: Value = serde_json::from_str(&opencode_config(None)).expect("json");
        let permission = &config["agent"][OPENCODE_READ_ONLY_AGENT]["permission"];
        assert_eq!(permission["*"], "deny");
        for name in ["bash", "edit", "task"] {
            assert!(permission.get(name).is_none(), "{name}");
        }
        assert_eq!(permission["read"]["*.env"], "deny");
        let first = permission.as_object().and_then(|rules| rules.keys().next());
        assert_eq!(first.map(String::as_str), Some("*"));
    }

    #[test]
    fn a_custom_endpoint_stays_next_to_the_read_only_agent() {
        let base = json!({ "provider": { "custom-harborline": { "name": "Harborline" } } });
        let config: Value =
            serde_json::from_str(&opencode_config(Some(&base.to_string()))).expect("json");
        assert_eq!(config["provider"], base["provider"]);
        assert_eq!(config["agent"][OPENCODE_READ_ONLY_AGENT]["mode"], "primary");
    }

    #[test]
    fn opencode_is_trusted_only_when_it_shows_that_nothing_can_write() {
        let reading = json!({ "bash": false, "edit": false, "read": true, "grep": true });
        assert!(holds_opencode(&shown(reading)));
        assert!(!holds_opencode(&shown(
            json!({ "bash": true, "read": true })
        )));
        assert!(!holds_opencode(&shown(
            json!({ "bash": false, "read": true, "notify-relay": true })
        )));
        assert!(!holds_opencode(&shown(json!({ "read": true }))));
        assert!(!holds_opencode("Agent goodboy-read-only not found"));
        assert!(!holds_opencode(""));
    }

    #[test]
    fn a_looser_mode_changes_nothing() {
        for binary in ["opencode", "agy", "codex", "cursor-agent", "copilot"] {
            for permission_mode in ["default", "acceptEdits", "bypassPermissions"] {
                let hold = read_only_hold(HoldParams {
                    binary,
                    permission_mode,
                    working_dir: "/work/ledger-core",
                    opencode_config: None,
                });
                assert_eq!(hold, Ok(Hold::default()), "{binary} {permission_mode}");
            }
        }
    }

    #[test]
    fn a_cli_that_cannot_prove_the_hold_does_not_start() {
        for binary in [
            "/nonexistent/opencode",
            "/nonexistent/agy",
            "/nonexistent/codex",
        ] {
            let hold = read_only_hold(HoldParams {
                binary,
                permission_mode: "plan",
                working_dir: "/",
                opencode_config: None,
            });
            assert!(hold.expect_err("refused").contains("nothing started"));
        }
    }
}
