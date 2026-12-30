use std::sync::mpsc::{channel, RecvTimeoutError};
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};

use serde_json::Value;

use super::fake_cli_tests::Recorder;
use super::*;
use crate::acp::AcpRun;

const WAIT: Duration = Duration::from_secs(30);

const ASKING_AGENT: &str = r#"read init
echo '{"jsonrpc":"2.0","id":1,"result":{"protocolVersion":1}}'
read new
echo '{"jsonrpc":"2.0","id":2,"result":{"sessionId":"s1"}}'
read prompt
echo '{"jsonrpc":"2.0","method":"session/update","params":{"sessionId":"s1","update":{"sessionUpdate":"tool_call","toolCallId":"t1","title":"Run git push","kind":"execute","status":"pending"}}}'
echo '{"jsonrpc":"2.0","id":9,"method":"session/request_permission","params":{"sessionId":"s1","toolCall":{"toolCallId":"t1","title":"Run git push","kind":"execute"},"options":[{"optionId":"yes","name":"Yes","kind":"allow_once"},{"optionId":"no","name":"No","kind":"reject_once"}]}}'
read answer
case "$answer" in
  *'"optionId":"yes"'*) say=allowed ;;
  *) say=denied ;;
esac
echo '{"jsonrpc":"2.0","method":"session/update","params":{"sessionId":"s1","update":{"sessionUpdate":"agent_message_chunk","content":{"type":"text","text":"'$say'"}}}}'
echo '{"jsonrpc":"2.0","id":4,"result":{"stopReason":"end_turn"}}'
cat > /dev/null"#;

const STUBBORN_AGENT: &str = r#"read init
echo '{"jsonrpc":"2.0","id":1,"result":{"protocolVersion":1}}'
read new
echo '{"jsonrpc":"2.0","id":2,"result":{"sessionId":"s1"}}'
read prompt
echo '{"jsonrpc":"2.0","id":4,"result":{"stopReason":"end_turn"}}'
sleep 60"#;

const ON_AUTO_AGENT: &str = r#"read init
echo '{"jsonrpc":"2.0","id":1,"result":{"protocolVersion":1}}'
read new
echo '{"jsonrpc":"2.0","id":2,"result":{"sessionId":"s1","modes":{"currentModeId":"auto","availableModes":[{"id":"auto"},{"id":"approve"}]}}}'
read mode
ANSWER
read prompt || exit 0
echo '{"jsonrpc":"2.0","method":"session/update","params":{"sessionId":"s1","update":{"sessionUpdate":"agent_message_chunk","content":{"type":"text","text":"the prompt came"}}}}'
echo '{"jsonrpc":"2.0","id":4,"result":{"stopReason":"end_turn"}}'
cat > /dev/null"#;

struct Outcome {
    lines: Vec<Value>,
    end: Value,
    elapsed: Duration,
}

fn run_agent(script: &str, permission_mode: &str) -> Outcome {
    let (sender, events) = channel();
    let recorder = Recorder::new(Arc::new(Mutex::new(sender)));
    let registry = TurnRegistry::new();
    let leases = crate::worktree_writer::WriterLeases::new();
    let work_dir = std::env::temp_dir().to_string_lossy().into_owned();
    let empty: Vec<String> = Vec::new();
    let run = AcpRun {
        name: "Northwind agent".to_string(),
        command: "sh".to_string(),
        args: vec!["-c".to_string(), script.to_string()],
    };
    let started = Instant::now();
    let args = SpawnOneArgs {
        run_id: "run-acp",
        binary: "goodboy-acp",
        model: "agent",
        working_dir: &work_dir,
        writable_roots: &empty,
        read_roots: &empty,
        query_socket_directory: None,
        prompt: "push the ledger branch",
        permission_mode,
        allowed_tools: &empty,
        once_allows: &empty,
        disallowed_tools: &empty,
        resume_session_id: None,
        system_prompt: None,
        effort: None,
        api_key_env: None,
        credential_id: None,
        custom_run: None,
        acp_run: Some(&run),
        workspace_id: None,
        session_id: None,
        mount_id: None,
        agent_id: None,
        workflow_run_id: None,
        cursor_max_mode: false,
        writer_lease: None,
        write_set_lease: None,
        confined_role: None,
        blocks_push: true,
        is_auto_child: false,
        can_reach_pull_request: false,
        excludes_tmp: false,
        is_attachment_read_needed: false,
        launch_guard: None,
        role_tools: None,
        claude_mcp_config: None,
    };
    spawn_one(&recorder, &registry.0, &registry.1, &leases.0, args).expect("the agent starts");
    let mut lines = Vec::new();
    loop {
        let (name, value) = match events.recv_timeout(WAIT) {
            Ok(event) => event,
            Err(RecvTimeoutError::Timeout) => panic!("timed out waiting for the end of the turn"),
            Err(RecvTimeoutError::Disconnected) => panic!("event channel closed"),
        };
        if name != EVENT_NAME {
            continue;
        }
        match value["type"].as_str() {
            Some("line") => {
                let text = value["line"].as_str().unwrap_or_default();
                lines.push(serde_json::from_str(text).expect("a json line"));
            }
            Some("end") => {
                shutdown(&registry);
                return Outcome {
                    lines,
                    end: value,
                    elapsed: started.elapsed(),
                };
            }
            _ => {}
        }
    }
}

fn result_of(outcome: &Outcome) -> &Value {
    outcome
        .lines
        .iter()
        .find(|line| line["type"] == "result")
        .expect("a result line")
}

#[test]
fn an_agent_runs_a_whole_turn_over_stdio_and_exits_when_stdin_closes() {
    let outcome = run_agent(ASKING_AGENT, "bypassPermissions");

    assert_eq!(outcome.lines[0]["subtype"], "init");
    let result = result_of(&outcome);
    assert_eq!(result["is_error"], false);
    assert_eq!(result["result"], "allowed");
    assert_eq!(result["permission_denials"], serde_json::json!([]));
    assert_eq!(outcome.end["exit_code"], 0);
}

#[test]
fn a_default_level_denies_the_ask_and_hands_it_back_as_a_denial() {
    let outcome = run_agent(ASKING_AGENT, "default");

    let result = result_of(&outcome);
    assert_eq!(result["result"], "denied");
    assert_eq!(result["permission_denials"][0]["tool_name"], "Run git push");
    assert_eq!(result["permission_denials"][0]["tool_use_id"], "t1");
}

#[test]
fn an_agent_that_will_not_exit_is_stopped_after_its_answer() {
    let outcome = run_agent(STUBBORN_AGENT, "default");

    assert_eq!(result_of(&outcome)["is_error"], false);
    assert!(
        outcome.elapsed < Duration::from_secs(20),
        "the agent outlived its grace: {:?}",
        outcome.elapsed
    );
}

#[test]
fn an_agent_that_stays_on_a_mode_that_may_not_ask_is_not_given_the_prompt() {
    let refusal =
        r#"echo '{"jsonrpc":"2.0","id":3,"error":{"code":-32603,"message":"Internal error"}}'"#;
    for answer in [refusal, ":"] {
        let outcome = run_agent(&ON_AUTO_AGENT.replace("ANSWER", answer), "default");
        let result = result_of(&outcome);
        assert_eq!(result["is_error"], true, "{answer}");
        let told = result["result"].as_str().unwrap_or_default();
        assert!(told.contains("the turn did not start"), "{told}");
        assert!(!format!("{:?}", outcome.lines).contains("the prompt came"));
    }
}

#[test]
fn an_agent_that_takes_the_mode_late_gets_the_prompt_after_it() {
    let late = r#"sleep 1; echo '{"jsonrpc":"2.0","id":3,"result":{}}'"#;
    let outcome = run_agent(&ON_AUTO_AGENT.replace("ANSWER", late), "default");
    let result = result_of(&outcome);
    assert_eq!(result["is_error"], false);
    assert_eq!(result["result"], "the prompt came");
}

#[test]
fn a_program_that_is_not_an_agent_ends_with_no_answer_line() {
    let outcome = run_agent("echo hello; exit 0", "default");

    assert!(outcome.lines.is_empty());
    assert_eq!(outcome.end["exit_code"], 0);
}
