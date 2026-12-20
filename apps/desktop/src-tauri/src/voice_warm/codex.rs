use std::sync::Mutex;
use std::time::{Duration, Instant};

use serde_json::{json, Value};

use super::adapter::{
    millis, next_line, AdapterAsk, Next, VoiceWarmOutcome, VoiceWarmReply, WarmAdapter, WarmIo,
};
use crate::util::lock_or_recover;

const OPEN_BUDGET: Duration = Duration::from_secs(8);
const METHOD_NOT_FOUND: i64 = -32601;
const INITIALIZE_ID: u64 = 1;
const INERT_ITEMS: [&str; 6] = [
    "userMessage",
    "hookPrompt",
    "agentMessage",
    "plan",
    "reasoning",
    "contextCompaction",
];

pub(crate) struct CodexConfig {
    pub cwd: String,
    pub model: String,
    pub system_prompt: String,
    pub effort: Option<String>,
}

struct CodexState {
    thread_id: String,
    next_id: u64,
}

pub(crate) struct Codex {
    config: CodexConfig,
    state: Mutex<Option<CodexState>>,
}

impl Codex {
    pub(crate) fn new(config: CodexConfig) -> Self {
        Self {
            config,
            state: Mutex::new(None),
        }
    }
}

fn string_at<'a>(value: &'a Value, key: &str) -> &'a str {
    value.get(key).and_then(Value::as_str).unwrap_or("")
}

fn request(id: u64, method: &str, params: Value) -> Value {
    json!({ "id": id, "method": method, "params": params })
}

fn error_text(error: &Value) -> String {
    error
        .get("message")
        .and_then(Value::as_str)
        .map(str::to_string)
        .unwrap_or_else(|| error.to_string())
}

pub(crate) fn thread_start_params(config: &CodexConfig) -> Value {
    let mut params = json!({
        "approvalPolicy": "never",
        "sandbox": "read-only",
        "ephemeral": true,
        "cwd": config.cwd,
        "developerInstructions": config.system_prompt,
    });
    if !config.model.is_empty() {
        params["model"] = json!(config.model);
    }
    params
}

pub(crate) fn turn_start_params(
    thread_id: &str,
    user_message: &str,
    effort: Option<&str>,
) -> Value {
    let mut params = json!({
        "threadId": thread_id,
        "input": [{ "type": "text", "text": user_message, "text_elements": [] }],
    });
    if let Some(effort) = effort.filter(|effort| !effort.is_empty()) {
        params["effort"] = json!(effort);
    }
    params
}

pub(crate) fn declination_of(method: &str) -> Option<Value> {
    let result = match method {
        "item/commandExecution/requestApproval" | "item/fileChange/requestApproval" => {
            json!({ "decision": "decline" })
        }
        "execCommandApproval" | "applyPatchApproval" => json!({ "decision": "denied" }),
        "item/permissions/requestApproval" => json!({ "permissions": {} }),
        "mcpServer/elicitation/request" => json!({ "action": "decline" }),
        "item/tool/requestUserInput" => json!({ "answers": {} }),
        "item/tool/call" => json!({
            "contentItems": [{ "type": "inputText", "text": "tools are not available" }],
            "success": false,
        }),
        _ => return None,
    };
    Some(result)
}

fn answer_server_request(io: &WarmIo, id: &Value, method: &str) {
    let message = match declination_of(method) {
        Some(result) => json!({ "id": id, "result": result }),
        None => json!({
            "id": id,
            "error": { "code": METHOD_NOT_FOUND, "message": "method not found" },
        }),
    };
    io.write_line(&message.to_string());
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
                if let (Some(method), Some(request_id)) =
                    (value.get("method").and_then(Value::as_str), value.get("id"))
                {
                    answer_server_request(io, request_id, method);
                    continue;
                }
                if value.get("id").and_then(Value::as_u64) != Some(id) {
                    continue;
                }
                if let Some(error) = value.get("error") {
                    return Err(error_text(error));
                }
                return Ok(value.get("result").cloned().unwrap_or(Value::Null));
            }
        }
    }
}

fn open_thread(io: &WarmIo, config: &CodexConfig) -> Result<CodexState, String> {
    let deadline = Instant::now() + OPEN_BUDGET;
    let initialized = call(
        io,
        INITIALIZE_ID,
        &request(
            INITIALIZE_ID,
            "initialize",
            json!({
                "clientInfo": {
                    "name": "goodboy",
                    "title": "Goodboy",
                    "version": env!("CARGO_PKG_VERSION"),
                },
                "capabilities": null,
            }),
        ),
        deadline,
    )?;
    if initialized.get("userAgent").is_none() {
        return Err("the agent does not speak the codex app-server protocol".to_string());
    }
    if !io.write_line(&json!({ "method": "initialized" }).to_string()) {
        return Err("the process closed".to_string());
    }
    let start_id = INITIALIZE_ID + 1;
    let started = call(
        io,
        start_id,
        &request(start_id, "thread/start", thread_start_params(config)),
        deadline,
    )?;
    let thread_id = started
        .get("thread")
        .map(|thread| string_at(thread, "id"))
        .unwrap_or("")
        .to_string();
    if thread_id.is_empty() {
        return Err("the agent did not start a thread".to_string());
    }
    Ok(CodexState {
        thread_id,
        next_id: start_id + 1,
    })
}

fn is_this_thread(params: &Value, thread_id: &str) -> bool {
    let answered = string_at(params, "threadId");
    answered.is_empty() || answered == thread_id
}

fn is_tool_item(params: &Value) -> bool {
    let item = params.get("item").unwrap_or(&Value::Null);
    !INERT_ITEMS.contains(&string_at(item, "type"))
}

fn interrupt(io: &WarmIo, state: &mut CodexState, turn_id: &str) {
    if turn_id.is_empty() {
        return;
    }
    let id = state.next_id;
    state.next_id += 1;
    let message = request(
        id,
        "turn/interrupt",
        json!({ "threadId": state.thread_id, "turnId": turn_id }),
    );
    io.write_line(&message.to_string());
}

struct Turn {
    turn_id: String,
    text: String,
    last_item: String,
    first_byte_ms: Option<u64>,
    sent: Instant,
}

impl Turn {
    fn push_delta(&mut self, params: &Value) {
        let item_id = string_at(params, "itemId");
        if item_id != self.last_item {
            self.text.clear();
            self.last_item = item_id.to_string();
        }
        self.text.push_str(string_at(params, "delta"));
        self.first_byte_ms
            .get_or_insert_with(|| millis(self.sent.elapsed()));
    }

    fn settle_item(&mut self, params: &Value) {
        let item = params.get("item").unwrap_or(&Value::Null);
        if string_at(item, "type") != "agentMessage" {
            return;
        }
        self.last_item = string_at(item, "id").to_string();
        self.text = string_at(item, "text").to_string();
    }
}

enum Step {
    Continue,
    Finished(VoiceWarmReply),
    Aborted,
}

fn on_message(io: &WarmIo, state: &CodexState, turn: &mut Turn, value: &Value) -> Step {
    let method = value.get("method").and_then(Value::as_str);
    let id = value.get("id");
    let params = value.get("params").unwrap_or(&Value::Null);
    let Some(method) = method else {
        return Step::Continue;
    };
    if let Some(id) = id {
        answer_server_request(io, id, method);
        return Step::Continue;
    }
    if !is_this_thread(params, &state.thread_id) {
        return Step::Continue;
    }
    match method {
        "turn/started" => {
            let started = params.get("turn").map(|t| string_at(t, "id")).unwrap_or("");
            turn.turn_id = started.to_string();
            Step::Continue
        }
        "item/agentMessage/delta" => {
            turn.push_delta(params);
            Step::Continue
        }
        "item/started" if is_tool_item(params) => Step::Aborted,
        "item/completed" => {
            if is_tool_item(params) {
                return Step::Aborted;
            }
            turn.settle_item(params);
            Step::Continue
        }
        "turn/completed" => Step::Finished(finished_reply(params, turn)),
        _ => Step::Continue,
    }
}

fn finished_reply(params: &Value, turn: &mut Turn) -> VoiceWarmReply {
    let finished = params.get("turn").unwrap_or(&Value::Null);
    let status = string_at(finished, "status");
    let failure = finished
        .get("error")
        .filter(|error| !error.is_null())
        .map(error_text);
    let is_error = status != "completed" || failure.is_some();
    let text = match failure {
        Some(message) => message,
        None => std::mem::take(&mut turn.text),
    };
    VoiceWarmReply {
        outcome: VoiceWarmOutcome::Answered,
        text,
        is_error,
        first_byte_ms: turn.first_byte_ms.unwrap_or(0),
        total_ms: millis(turn.sent.elapsed()),
    }
}

impl WarmAdapter for Codex {
    fn open(&self, io: &WarmIo) -> Result<(), String> {
        let opened = open_thread(io, &self.config)?;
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
        let request_id = state.next_id;
        state.next_id += 1;
        let message = request(
            request_id,
            "turn/start",
            turn_start_params(
                &state.thread_id,
                ask.user_message,
                self.config.effort.as_deref(),
            ),
        );
        if !io.write_line(&message.to_string()) {
            return VoiceWarmReply::without_answer(VoiceWarmOutcome::Closed, ask.started);
        }
        let sent = Instant::now();
        let deadline = sent + ask.budget;
        let mut turn = Turn {
            turn_id: String::new(),
            text: String::new(),
            last_item: String::new(),
            first_byte_ms: None,
            sent,
        };
        loop {
            match next_line(&lines, deadline) {
                Next::TimedOut => {
                    interrupt(io, state, &turn.turn_id);
                    log::warn!("[voice-warm] codex: no answer inside the budget");
                    return VoiceWarmReply::without_answer(VoiceWarmOutcome::TimedOut, ask.started);
                }
                Next::Closed => {
                    log::warn!("[voice-warm] codex: the process ended before it answered");
                    return VoiceWarmReply::without_answer(VoiceWarmOutcome::Closed, ask.started);
                }
                Next::Line(line) => {
                    let Ok(value) = serde_json::from_str::<Value>(&line) else {
                        continue;
                    };
                    if value.get("method").is_none() && value.get("id").is_some() {
                        if value.get("id").and_then(Value::as_u64) != Some(request_id) {
                            continue;
                        }
                        if let Some(error) = value.get("error") {
                            return error_reply(error, &turn);
                        }
                        let started = value.get("result").and_then(|result| result.get("turn"));
                        if let Some(started) = started {
                            turn.turn_id = string_at(started, "id").to_string();
                        }
                        continue;
                    }
                    match on_message(io, state, &mut turn, &value) {
                        Step::Continue => {}
                        Step::Finished(reply) => return reply,
                        Step::Aborted => {
                            interrupt(io, state, &turn.turn_id);
                            log::warn!("[voice-warm] codex: the agent started a tool, stopping it");
                            return VoiceWarmReply::without_answer(
                                VoiceWarmOutcome::Closed,
                                ask.started,
                            );
                        }
                    }
                }
            }
        }
    }
}

fn error_reply(error: &Value, turn: &Turn) -> VoiceWarmReply {
    VoiceWarmReply {
        outcome: VoiceWarmOutcome::Answered,
        text: error_text(error),
        is_error: true,
        first_byte_ms: turn.first_byte_ms.unwrap_or(0),
        total_ms: millis(turn.sent.elapsed()),
    }
}
