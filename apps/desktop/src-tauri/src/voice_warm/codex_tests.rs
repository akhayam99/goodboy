use super::codex::{declination_of, thread_start_params};
use super::*;
use serde_json::json;

const AGENT_HEAD: &str = r#"n=0
reply() { printf '%s\n' "$1"; }
delta() { reply "{\"method\":\"item/agentMessage/delta\",\"params\":{\"threadId\":\"th1\",\"turnId\":\"tu1\",\"itemId\":\"it1\",\"delta\":\"$1\"}}"; }
finish() { reply "{\"method\":\"turn/completed\",\"params\":{\"threadId\":\"th1\",\"turn\":{\"id\":\"tu1\",\"items\":[],\"status\":\"$1\"$2}}}"; }
accepted() { reply "{\"id\":$1,\"result\":{\"turn\":{\"id\":\"tu1\",\"items\":[],\"status\":\"inProgress\"}}}"; }
while IFS= read -r line; do
  id=$(printf '%s' "$line" | sed -n 's/^{"id":\([0-9]*\),.*/\1/p')
  case "$line" in
    *'"method":"initialize"'*) reply "{\"id\":$id,\"result\":{\"userAgent\":\"codex/test\",\"codexHome\":\"/x\",\"platformFamily\":\"unix\",\"platformOs\":\"macos\"}}" ;;
    *'"method":"initialized"'*) ;;
"#;

const THREAD: &str = r#"    *'"method":"thread/start"'*)
      case "$line" in
        *'"approvalPolicy":"never"'*'"sandbox":"read-only"'*|*'"sandbox":"read-only"'*'"approvalPolicy":"never"'*) ;;
        *) reply "{\"id\":$id,\"error\":{\"code\":-32602,\"message\":\"unsafe thread\"}}"; continue ;;
      esac
      case "$line" in
        *'"ephemeral":true'*PERSONA*|*PERSONA*'"ephemeral":true'*) ;;
        *) reply "{\"id\":$id,\"error\":{\"code\":-32602,\"message\":\"no persona\"}}"; continue ;;
      esac
      reply "{\"id\":$id,\"result\":{\"thread\":{\"id\":\"th1\"}}}" ;;
"#;

const COUNTING_TURN: &str = r#"    *'"method":"turn/start"'*)
      n=$((n+1))
      accepted "$id"
      delta "turn $n"
      delta " done"
      finish completed ;;
"#;

const AGENT_TAIL: &str = "  esac\ndone";

fn agent(thread: &str, turn: &str) -> String {
    format!("{AGENT_HEAD}{thread}{turn}{AGENT_TAIL}")
}

fn started_with(registry: &VoiceWarmRegistry, script: &str) -> Result<String, VoiceWarmError> {
    let mut command = Command::new("sh");
    command.args(["-c", script]);
    start_proc(StartProcParams {
        registry,
        command,
        adapter: Box::new(Codex::new(CodexConfig {
            cwd: "/tmp".to_string(),
            model: "gpt-x".to_string(),
            system_prompt: "PERSONA".to_string(),
            effort: Some("low".to_string()),
        })),
    })
}

fn asked(registry: &VoiceWarmRegistry, process_id: &str, budget_ms: u64) -> VoiceWarmReply {
    ask(AskParams {
        registry,
        process_id,
        user_message: "open the ledger",
        budget: Duration::from_millis(budget_ms),
        run_id: None,
    })
}

#[test]
fn one_thread_answers_two_turns_from_the_deltas() {
    let registry = VoiceWarmRegistry::new();
    let id = started_with(&registry, &agent(THREAD, COUNTING_TURN)).expect("start");

    let first = asked(&registry, &id, 5_000);
    let second = asked(&registry, &id, 5_000);

    assert_eq!(first.outcome, VoiceWarmOutcome::Answered);
    assert_eq!(first.text, "turn 1 done");
    assert_eq!(second.text, "turn 2 done");
    assert!(!first.is_error);
    assert!(first.first_byte_ms <= first.total_ms);
    shutdown(&registry);
}

#[test]
fn the_thread_is_read_only_ephemeral_and_never_asks() {
    let params = thread_start_params(&CodexConfig {
        cwd: "/tmp".to_string(),
        model: String::new(),
        system_prompt: "PERSONA".to_string(),
        effort: None,
    });

    assert_eq!(params["approvalPolicy"], "never");
    assert_eq!(params["sandbox"], "read-only");
    assert_eq!(params["ephemeral"], true);
    assert_eq!(params["developerInstructions"], "PERSONA");
    assert!(params.get("model").is_none());
}

#[test]
fn a_thread_the_agent_refuses_stops_the_warm_start() {
    let registry = VoiceWarmRegistry::new();
    let refusing = r#"    *'"method":"thread/start"'*) reply "{\"id\":$id,\"error\":{\"code\":-32000,\"message\":\"sign in\"}}" ;;
"#;

    let started = started_with(&registry, &agent(refusing, COUNTING_TURN));

    assert!(matches!(started, Err(VoiceWarmError::NotWarmable(reason)) if reason == "sign in"));
    assert!(lock_or_recover(&registry.procs).is_empty());
    shutdown(&registry);
}

#[test]
fn a_silent_agent_stops_the_warm_start() {
    let registry = VoiceWarmRegistry::new();

    let started = started_with(&registry, "sleep 30");

    assert!(started.is_err());
    shutdown(&registry);
}

#[test]
fn every_approval_kind_is_declined_with_the_value_of_its_schema() {
    let declined = [
        (
            "item/commandExecution/requestApproval",
            "decision",
            "decline",
        ),
        ("item/fileChange/requestApproval", "decision", "decline"),
        ("execCommandApproval", "decision", "denied"),
        ("applyPatchApproval", "decision", "denied"),
        ("mcpServer/elicitation/request", "action", "decline"),
    ];
    for (method, field, value) in declined {
        let result = declination_of(method).expect(method);
        assert_eq!(result[field], value, "{method}");
    }
    assert_eq!(
        declination_of("item/permissions/requestApproval").expect("permissions"),
        json!({ "permissions": {} })
    );
    assert_eq!(
        declination_of("item/tool/requestUserInput").expect("input"),
        json!({ "answers": {} })
    );
    assert_eq!(
        declination_of("item/tool/call").expect("tool")["success"],
        false
    );
    assert!(declination_of("account/chatgptAuthTokens/refresh").is_none());
}

#[test]
fn a_command_approval_is_declined_and_the_answer_still_arrives() {
    let registry = VoiceWarmRegistry::new();
    let turn = r#"    *'"method":"turn/start"'*)
      accepted "$id"
      reply '{"id":99,"method":"item/commandExecution/requestApproval","params":{"threadId":"th1","turnId":"tu1","itemId":"c1"}}'
      read -r verdict
      case "$verdict" in
        *'"id":99'*'"decision":"decline"'*) delta "refused" ;;
        *) delta "allowed" ;;
      esac
      finish completed ;;
"#;
    let id = started_with(&registry, &agent(THREAD, turn)).expect("start");

    let reply = asked(&registry, &id, 5_000);

    assert_eq!(reply.outcome, VoiceWarmOutcome::Answered);
    assert_eq!(reply.text, "refused");
    shutdown(&registry);
}

#[test]
fn a_request_the_client_does_not_know_gets_method_not_found() {
    let registry = VoiceWarmRegistry::new();
    let turn = r#"    *'"method":"turn/start"'*)
      accepted "$id"
      reply '{"id":98,"method":"attestation/generate","params":{}}'
      read -r verdict
      case "$verdict" in
        *-32601*) delta "unsupported" ;;
        *) delta "accepted" ;;
      esac
      finish completed ;;
"#;
    let id = started_with(&registry, &agent(THREAD, turn)).expect("start");

    let reply = asked(&registry, &id, 5_000);

    assert_eq!(reply.text, "unsupported");
    shutdown(&registry);
}

#[test]
fn a_command_the_agent_starts_anyway_aborts_the_turn_and_closes_the_process() {
    let registry = VoiceWarmRegistry::new();
    let turn = r#"    *'"method":"turn/start"'*)
      accepted "$id"
      reply '{"method":"item/started","params":{"threadId":"th1","turnId":"tu1","startedAtMs":1,"item":{"type":"commandExecution","id":"c1","command":"ls","commandActions":[],"cwd":"/tmp","status":"inProgress"}}}'
      sleep 30 ;;
"#;
    let id = started_with(&registry, &agent(THREAD, turn)).expect("start");

    let reply = asked(&registry, &id, 5_000);

    assert_eq!(reply.outcome, VoiceWarmOutcome::Closed);
    assert!(reply.text.is_empty());
    assert!(lock_or_recover(&registry.procs).is_empty());
    shutdown(&registry);
}

#[test]
fn a_file_change_the_agent_starts_anyway_aborts_the_turn() {
    let registry = VoiceWarmRegistry::new();
    let turn = r#"    *'"method":"turn/start"'*)
      accepted "$id"
      reply '{"method":"item/started","params":{"threadId":"th1","turnId":"tu1","startedAtMs":1,"item":{"type":"fileChange","id":"f1","changes":[],"status":"inProgress"}}}'
      sleep 30 ;;
"#;
    let id = started_with(&registry, &agent(THREAD, turn)).expect("start");

    let reply = asked(&registry, &id, 5_000);

    assert_eq!(reply.outcome, VoiceWarmOutcome::Closed);
    shutdown(&registry);
}

#[test]
fn a_tool_that_only_shows_up_completed_aborts_the_turn() {
    let registry = VoiceWarmRegistry::new();
    let turn = r#"    *'"method":"turn/start"'*)
      accepted "$id"
      reply '{"method":"item/completed","params":{"threadId":"th1","turnId":"tu1","completedAtMs":1,"item":{"type":"mcpToolCall","id":"m1","server":"s","tool":"t","arguments":{},"status":"completed"}}}'
      sleep 30 ;;
"#;
    let id = started_with(&registry, &agent(THREAD, turn)).expect("start");

    let reply = asked(&registry, &id, 5_000);

    assert_eq!(reply.outcome, VoiceWarmOutcome::Closed);
    shutdown(&registry);
}

#[test]
fn a_message_item_and_reasoning_do_not_abort_and_the_completed_text_wins() {
    let registry = VoiceWarmRegistry::new();
    let turn = r#"    *'"method":"turn/start"'*)
      accepted "$id"
      reply '{"method":"item/started","params":{"threadId":"th1","turnId":"tu1","startedAtMs":1,"item":{"type":"reasoning","id":"r1"}}}'
      delta "par"
      reply '{"method":"item/completed","params":{"threadId":"th1","turnId":"tu1","completedAtMs":2,"item":{"type":"agentMessage","id":"it1","text":"whole answer"}}}'
      finish completed ;;
"#;
    let id = started_with(&registry, &agent(THREAD, turn)).expect("start");

    let reply = asked(&registry, &id, 5_000);

    assert_eq!(reply.outcome, VoiceWarmOutcome::Answered);
    assert_eq!(reply.text, "whole answer");
    shutdown(&registry);
}

#[test]
fn a_failed_turn_answers_with_its_error() {
    let registry = VoiceWarmRegistry::new();
    let turn = r#"    *'"method":"turn/start"'*)
      accepted "$id"
      finish failed ',"error":{"message":"quota"}' ;;
"#;
    let id = started_with(&registry, &agent(THREAD, turn)).expect("start");

    let reply = asked(&registry, &id, 5_000);

    assert_eq!(reply.outcome, VoiceWarmOutcome::Answered);
    assert!(reply.is_error);
    assert_eq!(reply.text, "quota");
    shutdown(&registry);
}

#[test]
fn a_turn_the_agent_refuses_to_start_is_an_error_reply() {
    let registry = VoiceWarmRegistry::new();
    let turn = r#"    *'"method":"turn/start"'*) reply "{\"id\":$id,\"error\":{\"code\":-32000,\"message\":\"sign in needed\"}}" ;;
"#;
    let id = started_with(&registry, &agent(THREAD, turn)).expect("start");

    let reply = asked(&registry, &id, 5_000);

    assert!(reply.is_error);
    assert_eq!(reply.text, "sign in needed");
    shutdown(&registry);
}

#[test]
fn a_late_turn_is_dropped_and_the_process_is_closed() {
    let registry = VoiceWarmRegistry::new();
    let turn = r#"    *'"method":"turn/start"'*) accepted "$id"; sleep 30 ;;
"#;
    let id = started_with(&registry, &agent(THREAD, turn)).expect("start");

    let reply = asked(&registry, &id, 300);

    assert_eq!(reply.outcome, VoiceWarmOutcome::TimedOut);
    assert!(lock_or_recover(&registry.procs).is_empty());
    shutdown(&registry);
}

#[test]
fn a_process_that_ends_mid_turn_reports_closed() {
    let registry = VoiceWarmRegistry::new();
    let turn = r#"    *'"method":"turn/start"'*) accepted "$id"; exit 0 ;;
"#;
    let id = started_with(&registry, &agent(THREAD, turn)).expect("start");

    let reply = asked(&registry, &id, 5_000);

    assert_eq!(reply.outcome, VoiceWarmOutcome::Closed);
    shutdown(&registry);
}

#[test]
fn cancelling_a_run_kills_the_process_through_the_registry() {
    let registry = VoiceWarmRegistry::new();
    let turn = r#"    *'"method":"turn/start"'*) accepted "$id"; sleep 30 ;;
"#;
    let id = started_with(&registry, &agent(THREAD, turn)).expect("start");
    lock_or_recover(&registry.runs).insert("run-1".to_string(), id.clone());

    cancel_run(&registry, "run-1");

    assert!(lock_or_recover(&registry.procs).get(&id).is_none());
    shutdown(&registry);
}
