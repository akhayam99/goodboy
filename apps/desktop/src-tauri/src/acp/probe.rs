use std::io::{BufRead, BufReader, Write};
use std::process::{Child, ChildStdin};
use std::sync::mpsc::{self, Receiver, RecvTimeoutError};
use std::time::{Duration, Instant};

use serde::Serialize;
use serde_json::{json, Value};

use super::machine::rpc_message;
use super::permission::offers_asking_mode;
use crate::path_env;
use crate::scratch_dir::prepare_probe_dir;
use crate::util::MessageError;

const PROBE_TIMEOUT: Duration = Duration::from_secs(20);
const INITIALIZE_ID: u64 = 1;
const NEW_SESSION_ID: u64 = 2;
const AUTH_REQUIRED_CODE: i64 = -32000;

#[derive(Debug, Serialize, PartialEq)]
#[serde(rename_all = "camelCase", tag = "kind")]
pub enum ProbeResult {
    Ok { agent_name: Option<String> },
    NotFound,
    NotAcp,
    NoAnswer,
    NeverAsks,
    AuthRequired { message: String },
    Failed { message: String },
}

fn write_message(stdin: &mut ChildStdin, message: &Value) -> bool {
    let mut line = message.to_string();
    line.push('\n');
    stdin
        .write_all(line.as_bytes())
        .and_then(|_| stdin.flush())
        .is_ok()
}

fn spawn_line_reader(child: &mut Child) -> Option<Receiver<String>> {
    let stdout = child.stdout.take()?;
    let (sender, receiver) = mpsc::channel();
    std::thread::spawn(move || {
        for line in BufReader::new(stdout).lines() {
            let Ok(line) = line else {
                return;
            };
            if sender.send(line).is_err() {
                return;
            }
        }
    });
    Some(receiver)
}

fn initialize_message() -> Value {
    json!({
        "jsonrpc": "2.0",
        "id": INITIALIZE_ID,
        "method": "initialize",
        "params": {
            "protocolVersion": 1,
            "clientCapabilities": {
                "fs": { "readTextFile": false, "writeTextFile": false },
                "terminal": false,
            },
            "clientInfo": {
                "name": "goodboy",
                "title": "Goodboy",
                "version": env!("CARGO_PKG_VERSION"),
            },
        },
    })
}

fn agent_name_of(result: &Value) -> Option<String> {
    let info = result.get("agentInfo")?;
    ["title", "name"]
        .iter()
        .find_map(|key| info.get(*key).and_then(Value::as_str))
        .map(str::to_string)
}

fn converse(
    stdin: &mut ChildStdin,
    lines: &Receiver<String>,
    cwd: &str,
    deadline: Instant,
) -> ProbeResult {
    if !write_message(stdin, &initialize_message()) {
        return ProbeResult::NotAcp;
    }
    let mut agent_name = None;
    loop {
        let remaining = deadline.saturating_duration_since(Instant::now());
        let line = match lines.recv_timeout(remaining) {
            Ok(line) => line,
            Err(RecvTimeoutError::Timeout) => return ProbeResult::NoAnswer,
            Err(RecvTimeoutError::Disconnected) => return ProbeResult::NotAcp,
        };
        let Ok(message) = serde_json::from_str::<Value>(&line) else {
            continue;
        };
        if message.get("method").is_some() {
            continue;
        }
        let Some(id) = message.get("id").and_then(Value::as_u64) else {
            continue;
        };
        if let Some(error) = message.get("error") {
            let is_auth = error.get("code").and_then(Value::as_i64) == Some(AUTH_REQUIRED_CODE);
            return match (id, is_auth) {
                (_, true) => ProbeResult::AuthRequired {
                    message: rpc_message(error),
                },
                (INITIALIZE_ID, _) => ProbeResult::NotAcp,
                _ => ProbeResult::Failed {
                    message: rpc_message(error),
                },
            };
        }
        let result = message.get("result").unwrap_or(&Value::Null);
        if id == INITIALIZE_ID {
            if result.get("protocolVersion").is_none() {
                return ProbeResult::NotAcp;
            }
            agent_name = agent_name_of(result);
            let request = json!({
                "jsonrpc": "2.0",
                "id": NEW_SESSION_ID,
                "method": "session/new",
                "params": { "cwd": cwd, "mcpServers": [] },
            });
            if !write_message(stdin, &request) {
                return ProbeResult::NotAcp;
            }
            continue;
        }
        if id == NEW_SESSION_ID {
            if offers_asking_mode(result.get("modes").unwrap_or(&Value::Null)) == Some(false) {
                return ProbeResult::NeverAsks;
            }
            return ProbeResult::Ok { agent_name };
        }
    }
}

pub(super) fn probe_with(
    command: &str,
    args: &[String],
    cwd: &str,
    timeout: Duration,
) -> ProbeResult {
    let mut process = path_env::command(command);
    process.args(args).current_dir(cwd);
    let Ok(mut child) = crate::proc::probe::spawn_with_stdin(&mut process) else {
        return ProbeResult::NotFound;
    };
    let result = match (spawn_line_reader(&mut child), child.stdin.take()) {
        (Some(lines), Some(mut stdin)) => {
            converse(&mut stdin, &lines, cwd, Instant::now() + timeout)
        }
        _ => ProbeResult::NotAcp,
    };
    crate::process_group::kill(child.id());
    let _ = child.wait();
    result
}

#[tauri::command]
pub async fn acp_agent_probe(
    command: String,
    args: Vec<String>,
) -> Result<ProbeResult, MessageError> {
    tauri::async_runtime::spawn_blocking(move || {
        let cwd = prepare_probe_dir("acp-agent").map_err(|error| error.to_string())?;
        Ok(probe_with(&command, &args, &cwd, PROBE_TIMEOUT))
    })
    .await
    .map_err(|error| MessageError::from(error.to_string()))?
}

#[cfg(all(test, unix))]
mod tests {
    use super::*;

    fn probe_script(script: &str) -> ProbeResult {
        let cwd = std::env::temp_dir().to_string_lossy().into_owned();
        probe_with(
            "sh",
            &["-c".to_string(), script.to_string()],
            &cwd,
            Duration::from_secs(5),
        )
    }

    const HELLO: &str = r#"read init
echo '{"jsonrpc":"2.0","id":1,"result":{"protocolVersion":1,"agentInfo":{"name":"northwind","title":"Northwind Agent"}}}'
read new
"#;

    #[test]
    fn an_agent_that_opens_a_session_is_added_with_its_own_name() {
        let script = format!(
            "{HELLO}echo '{{\"jsonrpc\":\"2.0\",\"id\":2,\"result\":{{\"sessionId\":\"s1\",\"modes\":{{\"availableModes\":[{{\"id\":\"default\"}}]}}}}}}'\nsleep 5"
        );
        assert_eq!(
            probe_script(&script),
            ProbeResult::Ok {
                agent_name: Some("Northwind Agent".to_string())
            }
        );
    }

    #[test]
    fn an_agent_with_no_mode_that_asks_is_refused() {
        let script = format!(
            "{HELLO}echo '{{\"jsonrpc\":\"2.0\",\"id\":2,\"result\":{{\"sessionId\":\"s1\",\"modes\":{{\"availableModes\":[{{\"id\":\"yolo\"}}]}}}}}}'\nsleep 5"
        );
        assert_eq!(probe_script(&script), ProbeResult::NeverAsks);
    }

    #[test]
    fn an_agent_that_needs_a_sign_in_is_told_apart_from_a_broken_one() {
        let auth = format!(
            "{HELLO}echo '{{\"jsonrpc\":\"2.0\",\"id\":2,\"error\":{{\"code\":-32000,\"message\":\"Authentication required\"}}}}'\nsleep 5"
        );
        assert_eq!(
            probe_script(&auth),
            ProbeResult::AuthRequired {
                message: "Authentication required".to_string()
            }
        );
        let broken = format!(
            "{HELLO}echo '{{\"jsonrpc\":\"2.0\",\"id\":2,\"error\":{{\"code\":-1,\"message\":\"boom\"}}}}'\nsleep 5"
        );
        assert_eq!(
            probe_script(&broken),
            ProbeResult::Failed {
                message: "boom".to_string()
            }
        );
    }

    #[test]
    fn a_sign_in_asked_for_at_the_first_message_is_a_sign_in() {
        let script = r#"read init
echo '{"jsonrpc":"2.0","id":1,"error":{"code":-32000,"message":"Authentication required"}}'
sleep 5"#;
        assert_eq!(
            probe_script(script),
            ProbeResult::AuthRequired {
                message: "Authentication required".to_string()
            }
        );
    }

    #[test]
    fn a_failed_session_tells_the_reason_the_agent_gives_beside_the_message() {
        let script = format!(
            "{HELLO}echo '{{\"jsonrpc\":\"2.0\",\"id\":2,\"error\":{{\"code\":-32603,\"message\":\"Internal error\",\"data\":\"No model configured\"}}}}'\nsleep 5"
        );
        assert_eq!(
            probe_script(&script),
            ProbeResult::Failed {
                message: "Internal error: No model configured".to_string()
            }
        );
    }

    #[test]
    fn a_program_that_does_not_speak_the_protocol_is_not_an_agent() {
        assert_eq!(probe_script("echo hello; exit 0"), ProbeResult::NotAcp);
        assert_eq!(
            probe_script("read init; echo '{\"id\":1,\"result\":{}}'; sleep 5"),
            ProbeResult::NotAcp
        );
    }

    #[test]
    fn a_command_that_does_not_exist_is_not_found() {
        let cwd = std::env::temp_dir().to_string_lossy().into_owned();
        let result = probe_with(
            "goodboy-nonexistent-agent-xyz",
            &[],
            &cwd,
            Duration::from_millis(500),
        );
        assert_eq!(result, ProbeResult::NotFound);
    }

    #[test]
    fn a_silent_agent_is_told_apart_from_a_program_that_is_not_one() {
        let cwd = std::env::temp_dir().to_string_lossy().into_owned();
        let result = probe_with(
            "sh",
            &["-c".to_string(), "sleep 5".to_string()],
            &cwd,
            Duration::from_millis(300),
        );
        assert_eq!(result, ProbeResult::NoAnswer);
    }
}
