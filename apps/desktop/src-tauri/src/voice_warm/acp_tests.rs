use super::*;

const AGENT_HEAD: &str = r#"n=0
reply() { printf '%s\n' "$1"; }
chunk() { reply "{\"jsonrpc\":\"2.0\",\"method\":\"session/update\",\"params\":{\"sessionId\":\"s1\",\"update\":{\"sessionUpdate\":\"agent_message_chunk\",\"content\":{\"type\":\"text\",\"text\":\"$1\"}}}}"; }
done_with() { reply "{\"jsonrpc\":\"2.0\",\"id\":$1,\"result\":{\"stopReason\":\"$2\"}}"; }
while IFS= read -r line; do
  id=$(printf '%s' "$line" | sed -n 's/.*"id":\([0-9]*\).*/\1/p')
  case "$line" in
    *'"method":"initialize"'*) reply "{\"jsonrpc\":\"2.0\",\"id\":$id,\"result\":{\"protocolVersion\":1}}" ;;
    *'"method":"session/set_mode"'*) echo "mode:$line" >&2; reply "{\"jsonrpc\":\"2.0\",\"id\":$id,\"result\":{}}" ;;
    *'"method":"session/set_model"'*) reply "{\"jsonrpc\":\"2.0\",\"id\":$id,\"result\":{}}" ;;
"#;

const NEW_SESSION: &str = r#"    *'"method":"session/new"'*) reply "{\"jsonrpc\":\"2.0\",\"id\":$id,\"result\":{\"sessionId\":\"s1\",\"modes\":{\"currentModeId\":\"build\",\"availableModes\":[{\"id\":\"build\"},{\"id\":\"plan\"}]},\"models\":{\"currentModelId\":\"opus\",\"availableModels\":[{\"modelId\":\"opus\",\"name\":\"Opus\"},{\"modelId\":\"haiku\",\"name\":\"Haiku\"}]}}}" ;;
"#;

const COUNTING_PROMPT: &str = r#"    *'"method":"session/prompt"'*)
      n=$((n+1))
      case "$line" in
        *PERSONA*) persona=with ;;
        *) persona=without ;;
      esac
      chunk "turn $n $persona"
      done_with "$id" end_turn ;;
"#;

const AGENT_TAIL: &str = "  esac\ndone";

fn agent(session: &str, prompt: &str) -> String {
    format!("{AGENT_HEAD}{session}{prompt}{AGENT_TAIL}")
}

fn started_with(
    registry: &VoiceWarmRegistry,
    script: &str,
    model: &str,
) -> Result<String, VoiceWarmError> {
    let mut command = Command::new("sh");
    command.args(["-c", script]);
    start_proc(StartProcParams {
        registry,
        command,
        adapter: Box::new(Acp::new(AcpConfig {
            cwd: "/tmp".to_string(),
            model: model.to_string(),
            system_prompt: "PERSONA".to_string(),
            effort: None,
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
fn the_persona_rides_only_the_first_prompt_of_one_session() {
    let registry = VoiceWarmRegistry::new();
    let id = started_with(&registry, &agent(NEW_SESSION, COUNTING_PROMPT), "").expect("start");

    let first = asked(&registry, &id, 5_000);
    let second = asked(&registry, &id, 5_000);

    assert_eq!(first.outcome, VoiceWarmOutcome::Answered);
    assert_eq!(first.text, "turn 1 with");
    assert_eq!(second.text, "turn 2 without");
    assert!(first.first_byte_ms <= first.total_ms);
    shutdown(&registry);
}

#[test]
fn a_model_the_agent_offers_is_selected_and_the_agent_stays_warm() {
    let registry = VoiceWarmRegistry::new();

    let started = started_with(&registry, &agent(NEW_SESSION, COUNTING_PROMPT), "Haiku");

    assert!(started.is_ok());
    shutdown(&registry);
}

#[test]
fn a_model_the_agent_does_not_offer_refuses_the_warm_start() {
    let registry = VoiceWarmRegistry::new();

    let started = started_with(&registry, &agent(NEW_SESSION, COUNTING_PROMPT), "gpt-x");

    assert!(matches!(started, Err(VoiceWarmError::NotWarmable(_))));
    assert!(lock_or_recover(&registry.procs).is_empty());
    shutdown(&registry);
}

#[test]
fn a_sign_in_error_refuses_the_warm_start() {
    let registry = VoiceWarmRegistry::new();
    let session = r#"    *'"method":"session/new"'*) reply "{\"jsonrpc\":\"2.0\",\"id\":$id,\"error\":{\"code\":-32000,\"message\":\"login\"}}" ;;
"#;

    let started = started_with(&registry, &agent(session, COUNTING_PROMPT), "");

    assert!(
        matches!(started, Err(VoiceWarmError::NotWarmable(reason)) if reason.contains("sign in"))
    );
    shutdown(&registry);
}

#[test]
fn a_permission_request_is_rejected_and_the_answer_still_arrives() {
    let registry = VoiceWarmRegistry::new();
    let prompt = r#"    *'"method":"session/prompt"'*)
      reply "{\"jsonrpc\":\"2.0\",\"id\":99,\"method\":\"session/request_permission\",\"params\":{\"sessionId\":\"s1\",\"toolCall\":{\"toolCallId\":\"t1\",\"kind\":\"execute\"},\"options\":[{\"optionId\":\"yes\",\"name\":\"Yes\",\"kind\":\"allow_once\"},{\"optionId\":\"no\",\"name\":\"No\",\"kind\":\"reject_once\"}]}}"
      read -r verdict
      case "$verdict" in
        *'"optionId":"no"'*) chunk "refused" ;;
        *) chunk "allowed" ;;
      esac
      done_with "$id" end_turn ;;
"#;
    let id = started_with(&registry, &agent(NEW_SESSION, prompt), "").expect("start");

    let reply = asked(&registry, &id, 5_000);

    assert_eq!(reply.outcome, VoiceWarmOutcome::Answered);
    assert_eq!(reply.text, "refused");
    shutdown(&registry);
}

#[test]
fn any_tool_the_agent_starts_stops_the_process() {
    for (update, kind, status) in [
        ("tool_call", "edit", "in_progress"),
        ("tool_call", "read", "pending"),
        ("tool_call", "search", "in_progress"),
        ("tool_call_update", "fetch", "completed"),
        ("tool_call", "think", "completed"),
        ("tool_call", "other", "completed"),
    ] {
        let registry = VoiceWarmRegistry::new();
        let call = format!(
            r#"      reply "{{\"jsonrpc\":\"2.0\",\"method\":\"session/update\",\"params\":{{\"sessionId\":\"s1\",\"update\":{{\"sessionUpdate\":\"{update}\",\"toolCallId\":\"t9\",\"kind\":\"{kind}\",\"status\":\"{status}\"}}}}}}""#
        );
        let prompt = format!(
            "    *'\"method\":\"session/prompt\"'*)\n{call}\n      chunk \"done\"\n      done_with \"$id\" end_turn ;;\n"
        );
        let id = started_with(&registry, &agent(NEW_SESSION, &prompt), "").expect("start");

        let reply = asked(&registry, &id, 5_000);

        assert_eq!(reply.outcome, VoiceWarmOutcome::Closed, "{update} {kind}");
        assert_eq!(reply.text, "");
        assert!(lock_or_recover(&registry.procs).get(&id).is_none());
        shutdown(&registry);
    }
}

#[test]
fn a_refusal_stop_reason_is_flagged_as_an_error() {
    let registry = VoiceWarmRegistry::new();
    let prompt = r#"    *'"method":"session/prompt"'*) done_with "$id" refusal ;;
"#;
    let id = started_with(&registry, &agent(NEW_SESSION, prompt), "").expect("start");

    let reply = asked(&registry, &id, 5_000);

    assert_eq!(reply.outcome, VoiceWarmOutcome::Answered);
    assert!(reply.is_error);
    shutdown(&registry);
}

#[test]
fn a_silent_agent_times_out_and_is_dropped() {
    let registry = VoiceWarmRegistry::new();
    let prompt = r#"    *'"method":"session/prompt"'*) sleep 30 ;;
"#;
    let id = started_with(&registry, &agent(NEW_SESSION, prompt), "").expect("start");

    let reply = asked(&registry, &id, 200);

    assert_eq!(reply.outcome, VoiceWarmOutcome::TimedOut);
    assert!(lock_or_recover(&registry.procs).get(&id).is_none());
    shutdown(&registry);
}

#[test]
fn an_agent_that_exits_mid_prompt_reports_closed() {
    let registry = VoiceWarmRegistry::new();
    let prompt = r#"    *'"method":"session/prompt"'*) exit 0 ;;
"#;
    let id = started_with(&registry, &agent(NEW_SESSION, prompt), "").expect("start");

    let reply = asked(&registry, &id, 5_000);

    assert_eq!(reply.outcome, VoiceWarmOutcome::Closed);
    shutdown(&registry);
}

#[test]
fn closing_an_acp_process_ends_it() {
    let registry = VoiceWarmRegistry::new();
    let id = started_with(&registry, &agent(NEW_SESSION, COUNTING_PROMPT), "").expect("start");

    drop_proc(&registry, &id);
    let reply = asked(&registry, &id, 1_000);

    assert_eq!(reply.outcome, VoiceWarmOutcome::Closed);
    shutdown(&registry);
}

fn legacy_created() -> serde_json::Value {
    serde_json::json!({
        "modes": {
            "currentModeId": "build",
            "availableModes": [{ "id": "build" }, { "id": "plan" }],
        },
        "models": {
            "currentModelId": "opus",
            "availableModels": [
                { "modelId": "opus", "name": "Opus" },
                { "modelId": "haiku", "name": "Haiku" },
            ],
        },
    })
}

fn options_created() -> serde_json::Value {
    serde_json::json!({
        "configOptions": [
            {
                "id": "model",
                "category": "model",
                "currentValue": "northwind/big",
                "options": [
                    { "value": "northwind/big", "name": "Northwind Big" },
                    { "group": "fast", "options": [{ "value": "northwind/small", "name": "Northwind Small" }] },
                ],
            },
            {
                "id": "mode",
                "category": "mode",
                "currentValue": "build",
                "options": [{ "value": "build", "name": "build" }, { "value": "plan", "name": "plan" }],
            },
            {
                "id": "effort",
                "category": "thought_level",
                "currentValue": "medium",
                "options": [{ "value": "low", "name": "Low" }, { "value": "medium", "name": "Medium" }],
            },
        ],
    })
}

fn calls_of(created: &serde_json::Value, model: &str, effort: Option<&str>) -> Vec<acp::SetupCall> {
    acp::setup_calls(created, "s1", &acp::Wanted { model, effort }).expect("calls")
}

fn methods_of(calls: &[acp::SetupCall]) -> Vec<&'static str> {
    calls.iter().map(|call| call.method).collect()
}

#[test]
fn the_legacy_shape_sets_plan_mode_and_the_model_it_offers() {
    let calls = calls_of(&legacy_created(), "haiku", None);

    assert_eq!(
        methods_of(&calls),
        ["session/set_mode", "session/set_model"]
    );
    assert_eq!(calls[0].params["modeId"], "plan");
    assert_eq!(calls[1].params["modelId"], "haiku");
}

#[test]
fn the_legacy_shape_keeps_the_model_it_already_runs() {
    let calls = calls_of(&legacy_created(), "Opus", None);

    assert_eq!(methods_of(&calls), ["session/set_mode"]);
}

#[test]
fn config_options_set_mode_model_and_effort_by_their_ids() {
    let calls = calls_of(&options_created(), "small", Some("low"));

    assert_eq!(methods_of(&calls), ["session/set_config_option"; 3]);
    assert_eq!(calls[0].params["configId"], "mode");
    assert_eq!(calls[0].params["value"], "plan");
    assert_eq!(calls[1].params["configId"], "model");
    assert_eq!(calls[1].params["value"], "northwind/small");
    assert_eq!(calls[2].params["configId"], "effort");
    assert_eq!(calls[2].params["value"], "low");
}

#[test]
fn config_options_keep_what_already_matches() {
    let calls = calls_of(&options_created(), "northwind/big", Some("medium"));

    assert_eq!(methods_of(&calls), ["session/set_config_option"]);
    assert_eq!(calls[0].params["configId"], "mode");
}

#[test]
fn an_effort_the_agent_does_not_expose_is_left_alone() {
    let calls = calls_of(&legacy_created(), "", Some("high"));

    assert_eq!(methods_of(&calls), ["session/set_mode"]);
}

#[test]
fn a_model_the_agent_does_not_offer_is_refused() {
    for created in [legacy_created(), options_created(), serde_json::Value::Null] {
        let refused = acp::setup_calls(
            &created,
            "s1",
            &acp::Wanted {
                model: "gpt-x",
                effort: None,
            },
        );
        assert!(refused.is_err());
    }
}

#[test]
fn no_model_wanted_changes_nothing_about_the_model() {
    let calls = calls_of(&serde_json::Value::Null, "", None);

    assert!(calls.is_empty());
}

#[test]
fn the_transport_follows_the_provider_cli() {
    assert_eq!(transport_of("anthropic"), Some(WarmTransport::StreamJson));
    for provider in ["opencode", "openrouter", "moonshot", "custom", "copilot"] {
        assert_eq!(
            transport_of(provider),
            Some(WarmTransport::Acp),
            "{provider}"
        );
    }
    for provider in ["cursor", "codex", "gemini", "acp", "nonexistent"] {
        assert_eq!(transport_of(provider), None, "{provider}");
    }
}

fn prepared_for(provider: &str) -> Prepared {
    prepare(&VoiceWarmStartArgs {
        provider_id: provider.to_string(),
        model: "a-model".to_string(),
        effort: None,
        binary: provider.to_string(),
        system_prompt: "PERSONA".to_string(),
    })
    .expect("prepare")
}

#[test]
fn a_warm_copilot_starts_with_no_tool_in_its_list() {
    let args: Vec<String> = prepared_for("copilot")
        .command
        .get_args()
        .map(|arg| arg.to_string_lossy().into_owned())
        .collect();

    assert!(args.contains(&"--acp".to_string()));
    assert!(args.contains(&"--available-tools=".to_string()));
    assert!(args.contains(&"--disable-builtin-mcps".to_string()));
}

#[test]
fn a_warm_opencode_starts_with_every_call_denied() {
    let prepared = prepared_for("opencode");

    let config = prepared
        .command
        .get_envs()
        .find(|(name, _)| *name == "OPENCODE_CONFIG_CONTENT")
        .and_then(|(_, value)| value)
        .expect("config")
        .to_string_lossy()
        .into_owned();
    let config: serde_json::Value = serde_json::from_str(&config).expect("json");
    assert_eq!(config["agent"]["plan"]["permission"]["*"]["**"], "deny");
}
