use std::collections::{HashMap, HashSet};

use serde_json::{json, Value};

use super::lines::{self, Denial, ToolUse};
use super::permission::{self, DecideParams, Decision};
use crate::providers::read_only_hold::{is_read_only, ACP_NO_MODE};
use crate::turn::TurnError;

const INITIALIZE_ID: u64 = 1;
const NEW_SESSION_ID: u64 = 2;
const SET_MODE_ID: u64 = 3;
const PROMPT_ID: u64 = 4;
const PROTOCOL_VERSION: u64 = 1;
const AUTH_REQUIRED_CODE: i64 = -32000;
const METHOD_NOT_FOUND: i64 = -32601;

pub(crate) struct Turn {
    pub prompt: String,
    pub cwd: String,
    pub permission_mode: String,
    pub allowed_tools: Vec<String>,
    pub agent_name: String,
}

#[derive(Debug, Default, PartialEq)]
pub(crate) struct Step {
    pub send: Vec<Value>,
    pub emit: Vec<String>,
    pub end: Option<End>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(crate) enum End {
    Finished,
    Stopped,
}

#[derive(Default)]
struct ToolState {
    kind: String,
    title: String,
    is_announced: bool,
    is_answered: bool,
}

pub(crate) struct Machine {
    turn: Turn,
    session_id: Option<String>,
    text: String,
    last_text: String,
    is_message_open: bool,
    message_count: u64,
    tools: HashMap<String, ToolState>,
    asked: HashSet<String>,
    denials: Vec<Denial>,
    agent_mode: Option<String>,
    mode_asked_for: Option<String>,
    mode_overdue: Option<String>,
}

pub(crate) fn request(id: u64, method: &str, params: Value) -> Value {
    json!({ "jsonrpc": "2.0", "id": id, "method": method, "params": params })
}

pub(crate) fn initialize_request() -> Value {
    request(
        INITIALIZE_ID,
        "initialize",
        json!({
            "protocolVersion": PROTOCOL_VERSION,
            "clientCapabilities": {
                "fs": { "readTextFile": false, "writeTextFile": false },
                "terminal": false,
            },
            "clientInfo": {
                "name": "goodboy",
                "title": "Goodboy",
                "version": env!("CARGO_PKG_VERSION"),
            },
        }),
    )
}

pub(crate) const INITIALIZE_REQUEST_ID: u64 = INITIALIZE_ID;
pub(crate) const AUTH_REQUIRED: i64 = AUTH_REQUIRED_CODE;

pub(crate) fn rpc_message(error: &Value) -> String {
    let Some(message) = error.get("message").and_then(Value::as_str) else {
        return error.to_string();
    };
    let reason = string_at(error, "data").trim();
    if reason.is_empty() || message.contains(reason) {
        return message.to_string();
    }
    format!("{}: {reason}", message.trim_end_matches(['.', ' ']))
}

fn string_at<'a>(value: &'a Value, key: &str) -> &'a str {
    value.get(key).and_then(Value::as_str).unwrap_or("")
}

impl Machine {
    pub(crate) fn new(turn: Turn) -> Self {
        Machine {
            turn,
            session_id: None,
            text: String::new(),
            last_text: String::new(),
            is_message_open: false,
            message_count: 0,
            tools: HashMap::new(),
            asked: HashSet::new(),
            denials: Vec::new(),
            agent_mode: None,
            mode_asked_for: None,
            mode_overdue: None,
        }
    }

    pub(crate) fn start(&mut self) -> Step {
        Step {
            send: vec![initialize_request()],
            ..Step::default()
        }
    }

    pub(crate) fn on_message(&mut self, message: &Value) -> Step {
        let method = message.get("method").and_then(Value::as_str);
        let id = message.get("id");
        match (method, id) {
            (Some(method), Some(id)) => self.on_request(method, id, message),
            (Some(method), None) => self.on_notification(method, message),
            (None, Some(id)) => self.on_response(id, message),
            (None, None) => Step::default(),
        }
    }

    fn on_request(&mut self, method: &str, id: &Value, message: &Value) -> Step {
        let params = message.get("params").unwrap_or(&Value::Null);
        if method == "session/request_permission" {
            return self.on_permission(id, params);
        }
        Step {
            send: vec![json!({
                "jsonrpc": "2.0",
                "id": id,
                "error": { "code": METHOD_NOT_FOUND, "message": "method not found" },
            })],
            ..Step::default()
        }
    }

    fn on_notification(&mut self, method: &str, message: &Value) -> Step {
        if method != "session/update" {
            return Step::default();
        }
        let update = message
            .get("params")
            .and_then(|params| params.get("update"))
            .unwrap_or(&Value::Null);
        match string_at(update, "sessionUpdate") {
            "agent_message_chunk" => self.on_text(update),
            "tool_call" | "tool_call_update" => self.on_tool(update),
            _ => Step::default(),
        }
    }

    fn on_response(&mut self, id: &Value, message: &Value) -> Step {
        let Some(id) = id.as_u64() else {
            return Step::default();
        };
        if let Some(error) = message.get("error") {
            return match id {
                SET_MODE_ID => self.on_mode_refused(),
                NEW_SESSION_ID => self.fail(&self.session_error(error)),
                _ => self.fail(&rpc_message(error)),
            };
        }
        let result = message.get("result").unwrap_or(&Value::Null);
        match id {
            INITIALIZE_ID => self.on_initialized(result),
            NEW_SESSION_ID => self.on_session(result),
            SET_MODE_ID => self.on_mode_taken(),
            PROMPT_ID => self.on_prompt_done(result),
            _ => Step::default(),
        }
    }

    fn is_read_only(&self) -> bool {
        is_read_only(&self.turn.permission_mode)
    }

    pub(crate) fn is_waiting_for_mode(&self) -> bool {
        self.mode_asked_for.is_some()
    }

    fn is_level_held(&self) -> bool {
        permission::is_level_held_by(&self.turn.permission_mode, self.agent_mode.as_deref())
    }

    fn on_mode_taken(&mut self) -> Step {
        if let Some(late) = self.mode_overdue.take() {
            self.agent_mode = Some(late);
            return Step::default();
        }
        let Some(mode) = self.mode_asked_for.take() else {
            return Step::default();
        };
        self.agent_mode = Some(mode);
        self.prompt_step()
    }

    fn on_mode_refused(&mut self) -> Step {
        let step = self.on_mode_not_taken();
        self.mode_overdue = None;
        step
    }

    pub(crate) fn on_mode_not_taken(&mut self) -> Step {
        let Some(mode) = self.mode_asked_for.take() else {
            return Step::default();
        };
        if self.is_read_only() || !self.is_level_held() {
            return self.fail(&self.unheld_error());
        }
        self.mode_overdue = Some(mode);
        self.prompt_step()
    }

    fn unheld_error(&self) -> String {
        if self.is_read_only() {
            return TurnError::ReadOnlyUnheld(ACP_NO_MODE).to_string();
        }
        format!(
            "{} did not switch to a mode that asks first, so the turn did not start. Try again, or pick Full access to run it without asking.",
            self.turn.agent_name
        )
    }

    fn prompt_step(&self) -> Step {
        Step {
            send: vec![self.prompt_request()],
            ..Step::default()
        }
    }

    fn prompt_request(&self) -> Value {
        request(
            PROMPT_ID,
            "session/prompt",
            json!({
                "sessionId": self.session_id,
                "prompt": [{ "type": "text", "text": self.turn.prompt }],
            }),
        )
    }

    fn session_error(&self, error: &Value) -> String {
        let message = rpc_message(error);
        if error.get("code").and_then(Value::as_i64) == Some(AUTH_REQUIRED_CODE) {
            return format!(
                "{} needs you to sign in first. Sign in with its own command, then try again. ({message})",
                self.turn.agent_name
            );
        }
        message
    }

    fn on_initialized(&mut self, result: &Value) -> Step {
        if result.get("protocolVersion").is_none() {
            return self.fail(&format!(
                "{} answered, but not with the Agent Client Protocol.",
                self.turn.agent_name
            ));
        }
        Step {
            send: vec![request(
                NEW_SESSION_ID,
                "session/new",
                json!({ "cwd": self.turn.cwd, "mcpServers": [] }),
            )],
            ..Step::default()
        }
    }

    fn on_session(&mut self, result: &Value) -> Step {
        let Some(session_id) = result.get("sessionId").and_then(Value::as_str) else {
            return self.fail(&format!(
                "{} did not start a session.",
                self.turn.agent_name
            ));
        };
        self.session_id = Some(session_id.to_string());
        let modes = result.get("modes").unwrap_or(&Value::Null);
        if self.is_read_only() && !permission::can_hold_read_only(modes) {
            return self.fail(&self.unheld_error());
        }
        self.agent_mode = permission::current_mode_of(modes);
        self.mode_asked_for = permission::mode_wanted(&self.turn.permission_mode, modes);
        let has_modes = permission::offers_asking_mode(modes).is_some();
        if has_modes && !self.is_waiting_for_mode() && !self.is_level_held() {
            return self.fail(&self.unheld_error());
        }
        let next = match &self.mode_asked_for {
            Some(mode_id) => request(
                SET_MODE_ID,
                "session/set_mode",
                json!({ "sessionId": session_id, "modeId": mode_id }),
            ),
            None => self.prompt_request(),
        };
        Step {
            send: vec![next],
            emit: vec![lines::init_line(session_id, &self.turn.agent_name)],
            end: None,
        }
    }

    fn on_prompt_done(&mut self, result: &Value) -> Step {
        let mut step = self.flush_text();
        let reason = string_at(result, "stopReason");
        let error = match reason {
            "max_tokens" => Some("The agent stopped because it ran out of room to answer."),
            "max_turn_requests" => Some("The agent stopped because it hit its limit of requests."),
            "refusal" => Some("The agent refused the request."),
            "cancelled" => Some("The agent was cancelled."),
            _ => None,
        };
        step.emit.push(lines::result_line(
            self.session_id.as_deref(),
            &self.last_text,
            &self.denials,
            error,
        ));
        step.end = Some(End::Finished);
        step
    }

    fn fail(&mut self, message: &str) -> Step {
        let mut step = self.flush_text();
        step.emit.push(lines::result_line(
            self.session_id.as_deref(),
            "",
            &self.denials,
            Some(message),
        ));
        step.end = Some(End::Stopped);
        step
    }

    fn on_text(&mut self, update: &Value) -> Step {
        let Some(chunk) = update
            .get("content")
            .filter(|content| string_at(content, "type") == "text")
            .map(|content| string_at(content, "text"))
        else {
            return Step::default();
        };
        if chunk.is_empty() {
            return Step::default();
        }
        let mut step = Step::default();
        if !self.is_message_open {
            self.is_message_open = true;
            step.emit.push(lines::message_start_line());
        }
        self.text.push_str(chunk);
        step.emit.push(lines::text_delta_line(chunk));
        step
    }

    fn flush_text(&mut self) -> Step {
        let mut step = Step::default();
        if self.text.is_empty() {
            self.is_message_open = false;
            return step;
        }
        self.message_count += 1;
        let id = format!("acp-msg-{}", self.message_count);
        step.emit.push(lines::text_line(&id, &self.text));
        self.last_text = std::mem::take(&mut self.text);
        self.is_message_open = false;
        step
    }

    fn on_tool(&mut self, update: &Value) -> Step {
        let id = string_at(update, "toolCallId").to_string();
        if id.is_empty() {
            return Step::default();
        }
        let mut step = self.flush_text();
        let state = self.tools.entry(id.clone()).or_default();
        if let Some(kind) = update.get("kind").and_then(Value::as_str) {
            state.kind = kind.to_string();
        }
        if let Some(title) = update.get("title").and_then(Value::as_str) {
            state.title = title.to_string();
        }
        let status = string_at(update, "status").to_string();
        let kind = state.kind.clone();
        let title = state.title.clone();
        if kind == "think" {
            return step;
        }
        let was_asked = self.asked.contains(&id);
        let is_running = matches!(status.as_str(), "in_progress" | "completed" | "failed");
        let level = &self.turn.permission_mode;
        let is_changing = permission::is_asking_required(level, &kind);
        let is_unknown = permission::is_unknown_kind_held(level, &kind, self.agent_mode.as_deref());
        if is_running && !was_asked && (is_changing || is_unknown) {
            let deed = match is_changing {
                true => "changed something",
                false => "ran a tool",
            };
            let mut stopped = self.fail(&format!(
                "{} {deed} without asking, so the turn was stopped. An agent that never asks can run only with full access.",
                self.turn.agent_name
            ));
            step.emit.append(&mut stopped.emit);
            step.end = stopped.end;
            return step;
        }
        let Some(state) = self.tools.get_mut(&id) else {
            return step;
        };
        if !state.is_announced {
            state.is_announced = true;
            step.emit.push(lines::tool_use_line(&ToolUse {
                id: &id,
                kind: &kind,
                title: &title,
                raw_input: update.get("rawInput").unwrap_or(&Value::Null),
                locations: update.get("locations").unwrap_or(&Value::Null),
            }));
        }
        let is_final = matches!(status.as_str(), "completed" | "failed");
        if is_final && !state.is_answered {
            state.is_answered = true;
            step.emit.push(lines::tool_result_line(
                &id,
                &lines::content_text(update.get("content").unwrap_or(&Value::Null)),
                status == "failed",
            ));
        }
        step
    }

    fn on_permission(&mut self, id: &Value, params: &Value) -> Step {
        let call = params.get("toolCall").unwrap_or(&Value::Null);
        let tool_id = string_at(call, "toolCallId").to_string();
        let known = self.tools.get(&tool_id);
        let kind = match string_at(call, "kind") {
            "" => known.map(|state| state.kind.clone()).unwrap_or_default(),
            kind => kind.to_string(),
        };
        let title = match string_at(call, "title") {
            "" => known
                .map(|state| state.title.clone())
                .filter(|title| !title.is_empty())
                .unwrap_or_else(|| kind.clone()),
            title => title.to_string(),
        };
        let decision = permission::decide(DecideParams {
            mode: &self.turn.permission_mode,
            kind: &kind,
            tool_name: &title,
            allowed_tools: &self.turn.allowed_tools,
        });
        self.asked.insert(tool_id.clone());
        if decision == Decision::Reject && permission::surfaces_denials(&self.turn.permission_mode)
        {
            self.denials.push(Denial {
                tool_name: title,
                tool_use_id: tool_id,
                tool_input: call.get("rawInput").cloned().unwrap_or(Value::Null),
            });
        }
        let outcome = match permission::pick_option(
            params.get("options").unwrap_or(&Value::Null),
            decision,
        ) {
            Some(option_id) => json!({ "outcome": "selected", "optionId": option_id }),
            None => json!({ "outcome": "cancelled" }),
        };
        Step {
            send: vec![json!({ "jsonrpc": "2.0", "id": id, "result": { "outcome": outcome } })],
            ..Step::default()
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn machine(mode: &str, allowed: &[&str]) -> Machine {
        Machine::new(Turn {
            prompt: "fix the ledger".to_string(),
            cwd: "/work/ledger-core".to_string(),
            permission_mode: mode.to_string(),
            allowed_tools: allowed.iter().map(|tool| tool.to_string()).collect(),
            agent_name: "Northwind agent".to_string(),
        })
    }

    fn response(id: u64, result: Value) -> Value {
        json!({ "jsonrpc": "2.0", "id": id, "result": result })
    }

    fn update(update: Value) -> Value {
        json!({ "jsonrpc": "2.0", "method": "session/update", "params": { "sessionId": "s1", "update": update } })
    }

    fn started(mode: &str, allowed: &[&str], modes: Value) -> (Machine, Step) {
        let mut machine = machine(mode, allowed);
        machine.start();
        machine.on_message(&response(1, json!({ "protocolVersion": 1 })));
        let step = machine.on_message(&response(2, json!({ "sessionId": "s1", "modes": modes })));
        (machine, step)
    }

    fn asking_modes() -> Value {
        json!({ "currentModeId": "default", "availableModes": [{ "id": "default" }] })
    }

    fn ask(tool_id: &str, title: &str, kind: &str) -> Value {
        json!({
            "jsonrpc": "2.0",
            "id": 77,
            "method": "session/request_permission",
            "params": {
                "sessionId": "s1",
                "toolCall": { "toolCallId": tool_id, "title": title, "kind": kind, "rawInput": { "command": title } },
                "options": [
                    { "optionId": "yes", "name": "Yes", "kind": "allow_once" },
                    { "optionId": "no", "name": "No", "kind": "reject_once" }
                ]
            }
        })
    }

    fn call(tool_id: &str, title: &str, kind: &str, status: &str) -> Value {
        update(json!({
            "sessionUpdate": "tool_call",
            "toolCallId": tool_id,
            "title": title,
            "kind": kind,
            "status": status,
            "locations": [{ "path": "/work/ledger-core/src/lib.rs" }]
        }))
    }

    fn chosen(step: &Step) -> String {
        step.send[0]["result"]["outcome"]["optionId"]
            .as_str()
            .unwrap_or("cancelled")
            .to_string()
    }

    fn last_result(step: &Step) -> Value {
        let line = step.emit.last().expect("a result line");
        serde_json::from_str(line).expect("json line")
    }

    #[test]
    fn the_handshake_opens_a_session_then_asks_the_agent_the_prompt() {
        let mut machine = machine("default", &[]);
        let first = machine.start();
        assert_eq!(first.send[0]["method"], "initialize");
        assert_eq!(
            first.send[0]["params"]["clientCapabilities"]["terminal"],
            false
        );

        let second = machine.on_message(&response(1, json!({ "protocolVersion": 1 })));
        assert_eq!(second.send[0]["method"], "session/new");
        assert_eq!(second.send[0]["params"]["cwd"], "/work/ledger-core");

        let third = machine.on_message(&response(2, json!({ "sessionId": "s1" })));
        assert_eq!(third.send.len(), 1);
        assert_eq!(third.send[0]["method"], "session/prompt");
        assert_eq!(
            third.send[0]["params"]["prompt"][0]["text"],
            "fix the ledger"
        );
        assert!(third.emit[0].contains("\"subtype\":\"init\""));
    }

    #[test]
    fn the_level_sets_the_safest_mode_before_the_prompt() {
        let modes = json!({
            "currentModeId": "yolo",
            "availableModes": [{ "id": "yolo" }, { "id": "default" }, { "id": "plan" }]
        });
        let (_, step) = started("default", &[], modes.clone());
        assert_eq!(step.send[0]["method"], "session/set_mode");
        assert_eq!(step.send[0]["params"]["modeId"], "default");
        assert_eq!(step.send.len(), 1);

        let (_, plan) = started("plan", &[], modes.clone());
        assert_eq!(plan.send[0]["params"]["modeId"], "plan");

        let (_, bypass) = started("bypassPermissions", &[], modes);
        assert_eq!(bypass.send.len(), 1);
        assert_eq!(bypass.send[0]["method"], "session/prompt");
    }

    #[test]
    fn a_read_only_turn_waits_until_the_agent_took_the_mode() {
        let modes = json!({
            "currentModeId": "yolo",
            "availableModes": [{ "id": "yolo" }, { "id": "plan" }]
        });
        let (mut machine, step) = started("plan", &[], modes.clone());
        assert_eq!(step.send.len(), 1);
        assert_eq!(step.send[0]["method"], "session/set_mode");
        let taken = machine.on_message(&response(3, Value::Null));
        assert_eq!(taken.send[0]["method"], "session/prompt");
        assert_eq!(taken.send[0]["params"]["sessionId"], "s1");

        let (mut refusing, _) = started("plan", &[], modes);
        let refused = refusing.on_message(&json!({
            "jsonrpc": "2.0", "id": 3, "error": { "code": -32602, "message": "unknown mode" }
        }));
        assert_eq!(refused.end, Some(End::Stopped));
        assert!(refused.send.is_empty());
    }

    #[test]
    fn a_read_only_turn_does_not_start_on_an_agent_with_no_mode_that_holds_it() {
        let never = json!({ "currentModeId": "yolo", "availableModes": [{ "id": "yolo" }] });
        for modes in [Value::Null, never] {
            let (_, step) = started("plan", &[], modes);
            assert_eq!(step.end, Some(End::Stopped));
            assert!(step.send.is_empty());
            assert_eq!(last_result(&step)["result"], "read_only_unheld:acp_no_mode");
        }
    }

    fn starts_on_auto() -> Value {
        json!({
            "currentModeId": "auto",
            "availableModes": [{ "id": "auto" }, { "id": "approve" }, { "id": "smart_approve" }]
        })
    }

    fn mode_refused() -> Value {
        json!({ "jsonrpc": "2.0", "id": 3, "error": { "code": -32603, "message": "Internal error" } })
    }

    const HELD_LEVELS: [&str; 4] = ["plan", "default", "dontAsk", "acceptEdits"];

    #[test]
    fn below_full_access_the_prompt_waits_until_the_agent_took_the_mode() {
        for level in HELD_LEVELS {
            let (mut machine, step) = started(level, &[], starts_on_auto());
            assert_eq!(step.send.len(), 1, "{level}");
            assert_eq!(step.send[0]["params"]["modeId"], "approve", "{level}");
            assert!(machine.is_waiting_for_mode(), "{level}");
            let taken = machine.on_message(&response(3, Value::Null));
            assert_eq!(taken.send[0]["method"], "session/prompt", "{level}");
            assert!(!machine.is_waiting_for_mode(), "{level}");
            let again = machine.on_message(&response(3, Value::Null));
            assert_eq!(again, Step::default(), "{level}");
        }
        let (machine, full) = started("bypassPermissions", &[], starts_on_auto());
        assert_eq!(full.send[0]["method"], "session/prompt");
        assert!(!machine.is_waiting_for_mode());
    }

    #[test]
    fn a_mode_refused_or_never_answered_starts_no_turn_on_one_that_may_not_ask() {
        for level in HELD_LEVELS {
            let (mut refusing, _) = started(level, &[], starts_on_auto());
            let (mut silent, _) = started(level, &[], starts_on_auto());
            let refused = refusing.on_message(&mode_refused());
            let unanswered = silent.on_mode_not_taken();
            for step in [&refused, &unanswered] {
                assert_eq!(step.end, Some(End::Stopped), "{level}");
                assert!(step.send.is_empty(), "{level}");
                assert_eq!(last_result(step)["is_error"], true, "{level}");
            }
        }
    }

    #[test]
    fn a_refused_mode_goes_on_when_the_agent_already_asks() {
        let modes = json!({
            "currentModeId": "default",
            "availableModes": [{ "id": "default" }, { "id": "acceptEdits" }]
        });
        let (mut machine, step) = started("acceptEdits", &[], modes);
        assert_eq!(step.send[0]["params"]["modeId"], "acceptEdits");
        let refused = machine.on_message(&mode_refused());
        assert_eq!(refused.end, None);
        assert_eq!(refused.send[0]["method"], "session/prompt");
    }

    #[test]
    fn an_agent_with_only_modes_we_do_not_know_starts_no_turn_below_full_access() {
        let modes = json!({ "currentModeId": "auto", "availableModes": [{ "id": "auto" }] });
        for level in HELD_LEVELS {
            let (_, step) = started(level, &[], modes.clone());
            assert_eq!(step.end, Some(End::Stopped), "{level}");
            assert!(step.send.is_empty(), "{level}");
        }
        let (_, full) = started("bypassPermissions", &[], modes);
        assert_eq!(full.send[0]["method"], "session/prompt");
    }

    fn working(level: &str, allowed: &[&str], modes: Value) -> Machine {
        let (mut machine, _) = started(level, allowed, modes);
        machine.on_message(&response(3, Value::Null));
        machine
    }

    fn plan_and_act() -> Value {
        json!({
            "currentModeId": "act",
            "availableModes": [{ "id": "plan" }, { "id": "act" }]
        })
    }

    #[test]
    fn in_a_mode_that_asks_for_every_tool_one_of_no_known_kind_never_runs_unasked() {
        for modes in [starts_on_auto(), plan_and_act()] {
            for level in ["default", "dontAsk", "acceptEdits"] {
                for (kind, status) in [
                    ("other", "in_progress"),
                    ("other", "completed"),
                    ("other", "failed"),
                    ("", "in_progress"),
                    ("northwind", "completed"),
                ] {
                    let mut machine = working(level, &[], modes.clone());
                    let step = machine.on_message(&call("t1", "shell", kind, status));
                    assert_eq!(step.end, Some(End::Stopped), "{level} {kind} {status}");
                    let told = last_result(&step)["result"].to_string();
                    assert!(told.contains("ran a tool without asking"), "{told}");
                }
                let mut unnamed = working(level, &[], modes.clone());
                let step = unnamed.on_message(&update(json!({
                    "sessionUpdate": "tool_call", "toolCallId": "t1", "status": "in_progress"
                })));
                assert_eq!(step.end, Some(End::Stopped), "{level}");
            }
        }
        let mut reading = working("plan", &[], starts_on_auto());
        let step = reading.on_message(&call("t1", "shell", "other", "in_progress"));
        assert_eq!(step.end, Some(End::Stopped));
    }

    fn on_plan_with_act() -> Value {
        json!({
            "currentModeId": "plan",
            "availableModes": [{ "id": "plan" }, { "id": "act" }]
        })
    }

    #[test]
    fn a_mode_taken_late_holds_the_rest_of_the_turn_and_sends_no_second_prompt() {
        for level in ["default", "dontAsk", "acceptEdits"] {
            let (mut machine, _) = started(level, &[], on_plan_with_act());
            let gone_on = machine.on_mode_not_taken();
            assert_eq!(gone_on.send[0]["method"], "session/prompt", "{level}");
            let late = machine.on_message(&response(3, Value::Null));
            assert_eq!(late, Step::default(), "{level}");
            let step = machine.on_message(&call("t1", "shell", "other", "in_progress"));
            assert_eq!(step.end, Some(End::Stopped), "{level}");
        }
    }

    #[test]
    fn a_mode_refused_late_leaves_the_agent_on_the_one_it_had() {
        let (mut machine, _) = started("default", &[], on_plan_with_act());
        machine.on_mode_not_taken();
        assert_eq!(machine.on_message(&mode_refused()), Step::default());
        assert_eq!(
            machine.on_message(&response(3, Value::Null)),
            Step::default()
        );
        let step = machine.on_message(&call("t1", "shell", "other", "in_progress"));
        assert_eq!(step.end, None);
    }

    #[test]
    fn a_tool_of_no_known_kind_waits_for_a_yes_and_runs_only_with_it() {
        for level in HELD_LEVELS {
            let mut machine = working(level, &[], starts_on_auto());
            machine.on_message(&call("t1", "shell", "other", "pending"));
            let answer = machine.on_message(&ask("t1", "shell", "other"));
            assert_eq!(chosen(&answer), "no", "{level}");
        }
        let mut allowed = working("default", &["shell"], starts_on_auto());
        allowed.on_message(&call("t1", "shell", "other", "pending"));
        let answer = allowed.on_message(&ask("t1", "shell", "other"));
        assert_eq!(chosen(&answer), "yes");
        let done = allowed.on_message(&call("t1", "shell", "other", "completed"));
        assert_eq!(done.end, None);
    }

    #[test]
    fn a_read_and_a_tool_in_a_mode_that_need_not_ask_for_it_run_as_before() {
        let mut reading = working("default", &[], starts_on_auto());
        let read = reading.on_message(&call("t1", "Read lib.rs", "read", "completed"));
        assert_eq!(read.end, None);
        let mut asking = working("default", &[], asking_modes());
        let other = asking.on_message(&call("t1", "Write the list", "other", "completed"));
        assert_eq!(other.end, None);
        let mut full = working("bypassPermissions", &[], starts_on_auto());
        let run = full.on_message(&call("t1", "shell", "other", "completed"));
        assert_eq!(run.end, None);
    }

    #[test]
    fn an_answer_that_is_not_the_protocol_ends_the_run_with_a_message() {
        let mut machine = machine("default", &[]);
        machine.start();
        let step = machine.on_message(&response(1, json!({ "hello": "world" })));
        assert_eq!(step.end, Some(End::Stopped));
        let result = last_result(&step);
        assert_eq!(result["is_error"], true);
        assert!(result["result"]
            .as_str()
            .unwrap_or_default()
            .contains("not with the Agent Client Protocol"));
    }

    #[test]
    fn an_agent_that_needs_a_sign_in_says_so() {
        let mut machine = machine("default", &[]);
        machine.start();
        machine.on_message(&response(1, json!({ "protocolVersion": 1 })));
        let step = machine.on_message(&json!({
            "jsonrpc": "2.0",
            "id": 2,
            "error": { "code": -32000, "message": "Authentication required" }
        }));
        assert_eq!(step.end, Some(End::Stopped));
        let text = last_result(&step)["result"]
            .as_str()
            .unwrap_or_default()
            .to_string();
        assert!(text.contains("needs you to sign in first"));
    }

    #[test]
    fn text_streams_as_deltas_and_lands_once_as_the_result() {
        let (mut machine, _) = started("default", &[], Value::Null);
        let chunk = |text: &str| {
            update(json!({
                "sessionUpdate": "agent_message_chunk",
                "content": { "type": "text", "text": text }
            }))
        };
        let first = machine.on_message(&chunk("Checking "));
        assert!(first.emit[0].contains("message_start"));
        assert!(first.emit[1].contains("\"text\":\"Checking \""));
        let second = machine.on_message(&chunk("the ledger."));
        assert_eq!(second.emit.len(), 1);

        let done = machine.on_message(&response(4, json!({ "stopReason": "end_turn" })));
        assert_eq!(done.end, Some(End::Finished));
        assert!(done.emit[0].contains("Checking the ledger."));
        assert!(done.emit[0].contains("\"type\":\"assistant\""));
        let result = last_result(&done);
        assert_eq!(result["is_error"], false);
        assert_eq!(result["result"], "Checking the ledger.");
        assert_eq!(result["session_id"], "s1");
    }

    #[test]
    fn a_tool_call_reads_as_a_known_tool_with_its_file_and_its_result() {
        let (mut machine, _) = started("default", &[], Value::Null);
        let read = machine.on_message(&call("t1", "Read lib.rs", "read", "pending"));
        let line: Value = serde_json::from_str(&read.emit[0]).expect("json");
        let block = &line["message"]["content"][0];
        assert_eq!(block["type"], "tool_use");
        assert_eq!(block["name"], "Read");
        assert_eq!(block["input"]["file_path"], "/work/ledger-core/src/lib.rs");

        let finished = machine.on_message(&update(json!({
            "sessionUpdate": "tool_call_update",
            "toolCallId": "t1",
            "status": "completed",
            "content": [{ "type": "content", "content": { "type": "text", "text": "fn main() {}" } }]
        })));
        let result: Value = serde_json::from_str(&finished.emit[0]).expect("json");
        assert_eq!(result["message"]["content"][0]["tool_use_id"], "t1");
        assert_eq!(result["message"]["content"][0]["content"], "fn main() {}");
        assert_eq!(result["message"]["content"][0]["is_error"], false);

        let again = machine.on_message(&update(json!({
            "sessionUpdate": "tool_call_update", "toolCallId": "t1", "status": "completed"
        })));
        assert!(again.emit.is_empty());
    }

    #[test]
    fn each_level_answers_an_ask_and_default_shows_the_denial() {
        let (mut bypass, _) = started("bypassPermissions", &[], Value::Null);
        assert_eq!(
            chosen(&bypass.on_message(&ask("t1", "Run git push", "execute"))),
            "yes"
        );

        let (mut plan, _) = started("plan", &[], asking_modes());
        assert_eq!(
            chosen(&plan.on_message(&ask("t1", "Edit lib.rs", "edit"))),
            "no"
        );

        let (mut edits, _) = started("acceptEdits", &[], Value::Null);
        assert_eq!(
            chosen(&edits.on_message(&ask("t1", "Edit lib.rs", "edit"))),
            "yes"
        );
        assert_eq!(
            chosen(&edits.on_message(&ask("t2", "Run git push", "execute"))),
            "no"
        );

        let (mut asking, _) = started("default", &[], Value::Null);
        assert_eq!(
            chosen(&asking.on_message(&ask("t1", "Run git push", "execute"))),
            "no"
        );
        let done = asking.on_message(&response(4, json!({ "stopReason": "end_turn" })));
        let denials = &last_result(&done)["permission_denials"];
        assert_eq!(denials[0]["tool_name"], "Run git push");
        assert_eq!(denials[0]["tool_use_id"], "t1");

        let (mut quiet, _) = started("dontAsk", &[], Value::Null);
        assert_eq!(
            chosen(&quiet.on_message(&ask("t1", "Run git push", "execute"))),
            "no"
        );
        let done = quiet.on_message(&response(4, json!({ "stopReason": "end_turn" })));
        assert_eq!(last_result(&done)["permission_denials"], json!([]));
    }

    #[test]
    fn a_tool_the_user_allowed_once_runs_on_the_next_turn() {
        let (mut machine, _) = started("default", &["Run git push"], Value::Null);
        assert_eq!(
            chosen(&machine.on_message(&ask("t1", "Run git push", "execute"))),
            "yes"
        );
    }

    #[test]
    fn an_agent_that_changes_something_without_asking_is_stopped() {
        let (mut machine, _) = started("default", &[], Value::Null);
        let step = machine.on_message(&call("t1", "Run rm -rf target", "execute", "in_progress"));
        assert_eq!(step.end, Some(End::Stopped));
        let text = last_result(&step)["result"]
            .as_str()
            .unwrap_or_default()
            .to_string();
        assert!(text.contains("without asking"));

        let (mut asked, _) = started("default", &["Run ls"], Value::Null);
        asked.on_message(&call("t2", "Run ls", "execute", "pending"));
        asked.on_message(&ask("t2", "Run ls", "execute"));
        let running = asked.on_message(&call("t2", "Run ls", "execute", "in_progress"));
        assert_eq!(running.end, None);

        let (mut reading, _) = started("plan", &[], asking_modes());
        let read = reading.on_message(&call("t3", "Read lib.rs", "read", "completed"));
        assert_eq!(read.end, None);

        let (mut full, _) = started("bypassPermissions", &[], Value::Null);
        let run = full.on_message(&call("t4", "Run ls", "execute", "in_progress"));
        assert_eq!(run.end, None);
    }

    #[test]
    fn a_stop_reason_that_is_not_an_answer_ends_as_an_error() {
        for reason in ["max_tokens", "max_turn_requests", "refusal", "cancelled"] {
            let (mut machine, _) = started("default", &[], Value::Null);
            let done = machine.on_message(&response(4, json!({ "stopReason": reason })));
            assert_eq!(last_result(&done)["is_error"], true, "{reason}");
        }
    }

    #[test]
    fn a_request_the_client_does_not_offer_gets_method_not_found() {
        let (mut machine, _) = started("default", &[], Value::Null);
        let step = machine.on_message(&json!({
            "jsonrpc": "2.0", "id": 9, "method": "fs/read_text_file", "params": {}
        }));
        assert_eq!(step.send[0]["id"], 9);
        assert_eq!(step.send[0]["error"]["code"], -32601);
    }
}
