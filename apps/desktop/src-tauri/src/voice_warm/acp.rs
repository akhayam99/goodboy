use std::collections::HashSet;
use std::sync::Mutex;
use std::time::{Duration, Instant};

use serde_json::{json, Value};

use super::adapter::{
    millis, next_line, AdapterAsk, Next, VoiceWarmOutcome, VoiceWarmReply, WarmAdapter, WarmIo,
};
use crate::acp::machine::{initialize_request, request, AUTH_REQUIRED, INITIALIZE_REQUEST_ID};
use crate::acp::permission::{is_mutating_kind, mode_wanted, pick_option, Decision};
use crate::util::lock_or_recover;

const OPEN_BUDGET: Duration = Duration::from_secs(6);
const METHOD_NOT_FOUND: i64 = -32601;
const FAILED_STOPS: [&str; 4] = ["max_tokens", "max_turn_requests", "refusal", "cancelled"];

pub(crate) struct AcpConfig {
    pub cwd: String,
    pub model: String,
    pub system_prompt: String,
    pub effort: Option<String>,
}

struct AcpState {
    session_id: String,
    next_id: u64,
    is_primed: bool,
}

pub(crate) struct Acp {
    config: AcpConfig,
    state: Mutex<Option<AcpState>>,
}

impl Acp {
    pub(crate) fn new(config: AcpConfig) -> Self {
        Self {
            config,
            state: Mutex::new(None),
        }
    }
}

fn string_at<'a>(value: &'a Value, key: &str) -> &'a str {
    value.get(key).and_then(Value::as_str).unwrap_or("")
}

fn rejection_of(id: &Value, params: &Value) -> Value {
    let outcome = match pick_option(
        params.get("options").unwrap_or(&Value::Null),
        Decision::Reject,
    ) {
        Some(option_id) => json!({ "outcome": "selected", "optionId": option_id }),
        None => json!({ "outcome": "cancelled" }),
    };
    json!({ "jsonrpc": "2.0", "id": id, "result": { "outcome": outcome } })
}

fn unsupported_of(id: &Value) -> Value {
    json!({
        "jsonrpc": "2.0",
        "id": id,
        "error": { "code": METHOD_NOT_FOUND, "message": "method not found" },
    })
}

enum Wire {
    Answer { id: u64, message: Value },
    Handled,
    Skipped,
}

fn on_wire(io: &WarmIo, message: &Value) -> Wire {
    let method = message.get("method").and_then(Value::as_str);
    let id = message.get("id");
    match (method, id) {
        (Some("session/request_permission"), Some(id)) => {
            let params = message.get("params").unwrap_or(&Value::Null);
            io.write_line(&rejection_of(id, params).to_string());
            Wire::Handled
        }
        (Some(_), Some(id)) => {
            io.write_line(&unsupported_of(id).to_string());
            Wire::Handled
        }
        (None, Some(id)) => match id.as_u64() {
            Some(id) => Wire::Answer {
                id,
                message: message.clone(),
            },
            None => Wire::Skipped,
        },
        _ => Wire::Skipped,
    }
}

fn error_text(error: &Value) -> String {
    let message = error
        .get("message")
        .and_then(Value::as_str)
        .map(str::to_string)
        .unwrap_or_else(|| error.to_string());
    if error.get("code").and_then(Value::as_i64) == Some(AUTH_REQUIRED) {
        return format!("sign in needed: {message}");
    }
    message
}

fn call(io: &WarmIo, id: u64, message: &Value, deadline: Instant) -> Result<Value, String> {
    if !io.write_line(&message.to_string()) {
        return Err("the process closed".to_string());
    }
    let lines = lock_or_recover(&io.lines);
    loop {
        match next_line(&lines, deadline) {
            Next::TimedOut => return Err("no answer in time".to_string()),
            Next::Closed => return Err("the process closed".to_string()),
            Next::Line(line) => {
                let Ok(value) = serde_json::from_str::<Value>(&line) else {
                    continue;
                };
                let Wire::Answer {
                    id: answered,
                    message,
                } = on_wire(io, &value)
                else {
                    continue;
                };
                if answered != id {
                    continue;
                }
                if let Some(error) = message.get("error") {
                    return Err(error_text(error));
                }
                return Ok(message.get("result").cloned().unwrap_or(Value::Null));
            }
        }
    }
}

pub(crate) struct Wanted<'a> {
    pub model: &'a str,
    pub effort: Option<&'a str>,
}

#[derive(Debug, PartialEq)]
pub(crate) struct SetupCall {
    pub method: &'static str,
    pub params: Value,
}

fn select_of<'a>(created: &'a Value, category: &str) -> Option<&'a Value> {
    created
        .get("configOptions")?
        .as_array()?
        .iter()
        .find(|option| string_at(option, "category") == category)
}

fn flat_options(select: &Value) -> Vec<(String, String)> {
    let mut found = Vec::new();
    let Some(items) = select.get("options").and_then(Value::as_array) else {
        return found;
    };
    for item in items {
        if let Some(group) = item.get("options").and_then(Value::as_array) {
            for inner in group {
                found.push((
                    string_at(inner, "value").to_string(),
                    string_at(inner, "name").to_string(),
                ));
            }
            continue;
        }
        found.push((
            string_at(item, "value").to_string(),
            string_at(item, "name").to_string(),
        ));
    }
    found
}

fn is_model_match(value: &str, name: &str, wanted: &str) -> bool {
    value == wanted || name.eq_ignore_ascii_case(wanted) || value.ends_with(&format!("/{wanted}"))
}

fn config_call(session_id: &str, select: &Value, value: &str) -> SetupCall {
    SetupCall {
        method: "session/set_config_option",
        params: json!({
            "sessionId": session_id,
            "configId": string_at(select, "id"),
            "value": value,
        }),
    }
}

fn legacy_modes_of(select: &Value) -> Value {
    let available: Vec<Value> = flat_options(select)
        .into_iter()
        .map(|(value, _)| json!({ "id": value }))
        .collect();
    json!({
        "currentModeId": string_at(select, "currentValue"),
        "availableModes": available,
    })
}

fn mode_call(created: &Value, session_id: &str) -> Option<SetupCall> {
    if let Some(select) = select_of(created, "mode") {
        let wanted = mode_wanted("plan", &legacy_modes_of(select))?;
        return Some(config_call(session_id, select, &wanted));
    }
    let wanted = mode_wanted("plan", created.get("modes").unwrap_or(&Value::Null))?;
    Some(SetupCall {
        method: "session/set_mode",
        params: json!({ "sessionId": session_id, "modeId": wanted }),
    })
}

fn model_call(
    created: &Value,
    session_id: &str,
    wanted: &str,
) -> Result<Option<SetupCall>, String> {
    if wanted.is_empty() {
        return Ok(None);
    }
    let unavailable = || format!("the agent does not offer the model {wanted}");
    if let Some(select) = select_of(created, "model") {
        let (value, _) = flat_options(select)
            .into_iter()
            .find(|(value, name)| is_model_match(value, name, wanted))
            .ok_or_else(unavailable)?;
        if string_at(select, "currentValue") == value {
            return Ok(None);
        }
        return Ok(Some(config_call(session_id, select, &value)));
    }
    let models = created.get("models").unwrap_or(&Value::Null);
    let available = models
        .get("availableModels")
        .and_then(Value::as_array)
        .ok_or_else(unavailable)?;
    let model_id = available
        .iter()
        .find(|entry| {
            is_model_match(
                string_at(entry, "modelId"),
                string_at(entry, "name"),
                wanted,
            )
        })
        .map(|entry| string_at(entry, "modelId").to_string())
        .ok_or_else(unavailable)?;
    if string_at(models, "currentModelId") == model_id {
        return Ok(None);
    }
    Ok(Some(SetupCall {
        method: "session/set_model",
        params: json!({ "sessionId": session_id, "modelId": model_id }),
    }))
}

fn effort_call(created: &Value, session_id: &str, wanted: Option<&str>) -> Option<SetupCall> {
    let wanted = wanted.filter(|effort| !effort.is_empty())?;
    let select = select_of(created, "thought_level")?;
    let (value, _) = flat_options(select)
        .into_iter()
        .find(|(value, name)| value == wanted || name.eq_ignore_ascii_case(wanted))?;
    (string_at(select, "currentValue") != value).then(|| config_call(session_id, select, &value))
}

pub(crate) fn setup_calls(
    created: &Value,
    session_id: &str,
    wanted: &Wanted<'_>,
) -> Result<Vec<SetupCall>, String> {
    let mut calls = Vec::new();
    calls.extend(mode_call(created, session_id));
    calls.extend(model_call(created, session_id, wanted.model)?);
    calls.extend(effort_call(created, session_id, wanted.effort));
    Ok(calls)
}

fn open_session(io: &WarmIo, config: &AcpConfig) -> Result<AcpState, String> {
    let deadline = Instant::now() + OPEN_BUDGET;
    let initialized = call(io, INITIALIZE_REQUEST_ID, &initialize_request(), deadline)?;
    if initialized.get("protocolVersion").is_none() {
        return Err("the agent does not speak the Agent Client Protocol".to_string());
    }
    let mut next_id = INITIALIZE_REQUEST_ID + 1;
    let created = call(
        io,
        next_id,
        &request(
            next_id,
            "session/new",
            json!({ "cwd": config.cwd, "mcpServers": [] }),
        ),
        deadline,
    )?;
    next_id += 1;
    let session_id = string_at(&created, "sessionId").to_string();
    if session_id.is_empty() {
        return Err("the agent did not start a session".to_string());
    }
    let wanted = Wanted {
        model: &config.model,
        effort: config.effort.as_deref(),
    };
    for setup in setup_calls(&created, &session_id, &wanted)? {
        let message = request(next_id, setup.method, setup.params);
        call(io, next_id, &message, deadline)?;
        next_id += 1;
    }
    Ok(AcpState {
        session_id,
        next_id,
        is_primed: false,
    })
}

fn prompt_text(config: &AcpConfig, state: &AcpState, user_message: &str) -> String {
    if state.is_primed {
        return user_message.to_string();
    }
    format!("{}\n\n{}", config.system_prompt, user_message)
}

impl WarmAdapter for Acp {
    fn open(&self, io: &WarmIo) -> Result<(), String> {
        let opened = open_session(io, &self.config)?;
        *lock_or_recover(&self.state) = Some(opened);
        Ok(())
    }

    fn ask(&self, io: &WarmIo, ask: &AdapterAsk<'_>) -> VoiceWarmReply {
        let mut guard = lock_or_recover(&self.state);
        let Some(state) = guard.as_mut() else {
            return VoiceWarmReply::without_answer(VoiceWarmOutcome::Closed, ask.started);
        };
        let lines = lock_or_recover(&io.lines);
        while lines.try_recv().is_ok() {}
        let prompt_id = state.next_id;
        state.next_id += 1;
        let message = request(
            prompt_id,
            "session/prompt",
            json!({
                "sessionId": state.session_id,
                "prompt": [{
                    "type": "text",
                    "text": prompt_text(&self.config, state, ask.user_message),
                }],
            }),
        );
        if !io.write_line(&message.to_string()) {
            return VoiceWarmReply::without_answer(VoiceWarmOutcome::Closed, ask.started);
        }
        state.is_primed = true;
        let sent = Instant::now();
        let deadline = sent + ask.budget;
        let mut first_byte_ms: Option<u64> = None;
        let mut text = String::new();
        let mut asked: HashSet<String> = HashSet::new();
        loop {
            match next_line(&lines, deadline) {
                Next::TimedOut => {
                    let cancel = json!({
                        "jsonrpc": "2.0",
                        "method": "session/cancel",
                        "params": { "sessionId": state.session_id },
                    });
                    io.write_line(&cancel.to_string());
                    log::warn!("[voice-warm] acp: no answer inside the budget");
                    return VoiceWarmReply::without_answer(VoiceWarmOutcome::TimedOut, ask.started);
                }
                Next::Closed => {
                    log::warn!("[voice-warm] acp: the process ended before it answered");
                    return VoiceWarmReply::without_answer(VoiceWarmOutcome::Closed, ask.started);
                }
                Next::Line(line) => {
                    let Ok(value) = serde_json::from_str::<Value>(&line) else {
                        continue;
                    };
                    first_byte_ms.get_or_insert_with(|| millis(sent.elapsed()));
                    note_asked(&value, &mut asked);
                    if is_unasked_write(&value, &asked) {
                        log::warn!("[voice-warm] acp: the agent ran a change tool, stopping it");
                        return VoiceWarmReply::without_answer(
                            VoiceWarmOutcome::Closed,
                            ask.started,
                        );
                    }
                    if let Some(chunk) = chunk_of(&value) {
                        text.push_str(chunk);
                        continue;
                    }
                    let Wire::Answer { id, message } = on_wire(io, &value) else {
                        continue;
                    };
                    if id != prompt_id {
                        continue;
                    }
                    return reply_of(&message, text, first_byte_ms, sent);
                }
            }
        }
    }
}

fn update_of(value: &Value) -> Option<&Value> {
    if string_at(value, "method") != "session/update" {
        return None;
    }
    value.get("params")?.get("update")
}

fn chunk_of(value: &Value) -> Option<&str> {
    let update = update_of(value)?;
    if string_at(update, "sessionUpdate") != "agent_message_chunk" {
        return None;
    }
    let content = update.get("content")?;
    (string_at(content, "type") == "text").then(|| string_at(content, "text"))
}

fn note_asked(value: &Value, asked: &mut HashSet<String>) {
    if string_at(value, "method") != "session/request_permission" {
        return;
    }
    let call = value
        .get("params")
        .and_then(|params| params.get("toolCall"))
        .unwrap_or(&Value::Null);
    asked.insert(string_at(call, "toolCallId").to_string());
}

fn is_unasked_write(value: &Value, asked: &HashSet<String>) -> bool {
    let Some(update) = update_of(value) else {
        return false;
    };
    if !matches!(
        string_at(update, "sessionUpdate"),
        "tool_call" | "tool_call_update"
    ) {
        return false;
    }
    let is_running = matches!(string_at(update, "status"), "in_progress" | "completed");
    is_running
        && is_mutating_kind(string_at(update, "kind"))
        && !asked.contains(string_at(update, "toolCallId"))
}

fn reply_of(
    message: &Value,
    text: String,
    first_byte_ms: Option<u64>,
    sent: Instant,
) -> VoiceWarmReply {
    let stop = message
        .get("result")
        .map(|result| string_at(result, "stopReason"))
        .unwrap_or("");
    let is_error = message.get("error").is_some() || FAILED_STOPS.contains(&stop);
    let text = match message.get("error") {
        Some(error) => error_text(error),
        None => text,
    };
    VoiceWarmReply {
        outcome: VoiceWarmOutcome::Answered,
        text,
        is_error,
        first_byte_ms: first_byte_ms.unwrap_or(0),
        total_ms: millis(sent.elapsed()),
    }
}
