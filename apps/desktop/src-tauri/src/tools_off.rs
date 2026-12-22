use std::io;

use serde_json::{json, Value};

use crate::custom_provider::CONFIG_ENV;
use crate::providers::cli_args::Cli;

const CURSOR_CONFIG_ENV: &str = "CURSOR_CONFIG_DIR";
const OPENCODE_AGENTS: [&str; 2] = ["plan", "build"];

type Env = Vec<(String, String)>;

fn object_at<'a>(value: &'a mut Value, key: &str) -> Option<&'a mut Value> {
    let entry = value
        .as_object_mut()?
        .entry(key)
        .or_insert_with(|| json!({}));
    Some(entry)
}

fn opencode_config(base: Option<&str>) -> String {
    let mut config = base
        .and_then(|raw| serde_json::from_str::<Value>(raw).ok())
        .filter(Value::is_object)
        .unwrap_or_else(|| json!({}));
    for agent in OPENCODE_AGENTS {
        let slot = object_at(&mut config, "agent").and_then(|agents| object_at(agents, agent));
        if let Some(slot) = slot {
            slot["permission"] = json!({ "*": { "**": "deny" } });
        }
    }
    config.to_string()
}

fn opencode_env(env: Env) -> Env {
    let base = env
        .iter()
        .find(|(name, _)| name == CONFIG_ENV)
        .map(|(_, value)| value.clone());
    let mut kept: Env = env
        .into_iter()
        .filter(|(name, _)| name != CONFIG_ENV)
        .collect();
    kept.push((CONFIG_ENV.to_string(), opencode_config(base.as_deref())));
    kept
}

pub(crate) fn tools_off_env(binary: &str, env: Env) -> io::Result<Env> {
    match Cli::of_binary(binary) {
        Some(Cli::Opencode) => Ok(opencode_env(env)),
        Some(Cli::Cursor) => {
            let dir = crate::cursor_config::no_tools_config_dir()?;
            let mut env = env;
            env.push((
                CURSOR_CONFIG_ENV.to_string(),
                dir.to_string_lossy().into_owned(),
            ));
            Ok(env)
        }
        _ => Ok(env),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn value_of(env: &Env, name: &str) -> Value {
        let raw = env
            .iter()
            .filter(|(key, _)| key == name)
            .map(|(_, value)| value.clone())
            .collect::<Vec<_>>();
        assert_eq!(raw.len(), 1, "{name} is set once");
        serde_json::from_str(&raw[0]).expect("json")
    }

    #[test]
    fn opencode_denies_every_call_on_the_agent_itself() {
        let env = tools_off_env("opencode", Vec::new()).expect("env");

        let config = value_of(&env, CONFIG_ENV);
        for agent in OPENCODE_AGENTS {
            assert_eq!(
                config["agent"][agent]["permission"],
                json!({ "*": { "**": "deny" } }),
                "{agent}"
            );
        }
    }

    #[test]
    fn a_custom_provider_keeps_its_own_config_next_to_the_deny() {
        let base = json!({ "provider": { "custom-harborline": { "name": "Harborline" } } });
        let env = tools_off_env(
            "opencode",
            vec![
                (CONFIG_ENV.to_string(), base.to_string()),
                ("KEY".to_string(), "kept".to_string()),
            ],
        )
        .expect("env");

        let config = value_of(&env, CONFIG_ENV);
        assert_eq!(config["provider"], base["provider"]);
        assert_eq!(config["agent"]["plan"]["permission"]["*"]["**"], "deny");
        assert!(env.contains(&("KEY".to_string(), "kept".to_string())));
    }

    #[test]
    fn cursor_runs_on_a_config_that_denies_reads_commands_and_the_web() {
        let env = tools_off_env("cursor-agent", Vec::new()).expect("env");

        let (_, dir) = env
            .iter()
            .find(|(name, _)| name == CURSOR_CONFIG_ENV)
            .expect("config dir");
        let raw = std::fs::read(std::path::Path::new(dir).join("cli-config.json")).expect("read");
        let config: Value = serde_json::from_slice(&raw).expect("json");
        assert_eq!(config["permissions"]["allow"], json!([]));
        for rule in [
            "Read(**)",
            "Shell(*)",
            "Write(**)",
            "WebFetch(*)",
            "Mcp(*:*)",
        ] {
            let deny = config["permissions"]["deny"].as_array().expect("deny");
            assert!(deny.contains(&json!(rule)), "{rule}");
        }
    }

    #[test]
    fn a_cli_that_takes_flags_keeps_its_environment() {
        for binary in ["claude", "copilot", "codex", "agy"] {
            assert!(tools_off_env(binary, Vec::new()).expect("env").is_empty());
        }
    }
}
