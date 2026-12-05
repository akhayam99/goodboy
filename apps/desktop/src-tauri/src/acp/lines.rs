use serde_json::{json, Map, Value};

pub(crate) fn message_start_line() -> String {
    json!({ "type": "stream_event", "event": { "type": "message_start" } }).to_string()
}

pub(crate) fn text_delta_line(text: &str) -> String {
    json!({
        "type": "stream_event",
        "event": { "type": "content_block_delta", "delta": { "type": "text_delta", "text": text } }
    })
    .to_string()
}

pub(crate) fn init_line(session_id: &str, agent: &str) -> String {
    json!({ "type": "system", "subtype": "init", "session_id": session_id, "model": agent })
        .to_string()
}

pub(crate) fn text_line(message_id: &str, text: &str) -> String {
    json!({
        "type": "assistant",
        "message": { "id": message_id, "content": [{ "type": "text", "text": text }] }
    })
    .to_string()
}

pub(crate) struct ToolUse<'a> {
    pub id: &'a str,
    pub kind: &'a str,
    pub title: &'a str,
    pub raw_input: &'a Value,
    pub locations: &'a Value,
}

pub(crate) fn tool_name_of(kind: &str) -> &'static str {
    match kind {
        "read" => "Read",
        "edit" => "Edit",
        "delete" => "Delete",
        "move" => "Move",
        "search" => "Grep",
        "execute" => "Bash",
        "fetch" => "WebFetch",
        "switch_mode" => "SwitchMode",
        _ => "Tool",
    }
}

fn first_path(locations: &Value) -> Option<String> {
    locations
        .as_array()?
        .iter()
        .find_map(|location| location.get("path").and_then(Value::as_str))
        .map(str::to_string)
}

fn input_of(tool: &ToolUse<'_>) -> Value {
    let mut input: Map<String, Value> = tool.raw_input.as_object().cloned().unwrap_or_default();
    if let Some(path) = first_path(tool.locations) {
        input.entry("file_path").or_insert(Value::String(path));
    }
    if tool.kind == "execute" {
        input
            .entry("command")
            .or_insert(Value::String(tool.title.to_string()));
    }
    input
        .entry("description")
        .or_insert(Value::String(tool.title.to_string()));
    Value::Object(input)
}

pub(crate) fn tool_use_line(tool: &ToolUse<'_>) -> String {
    json!({
        "type": "assistant",
        "message": {
            "id": format!("acp-tool-{}", tool.id),
            "content": [{
                "type": "tool_use",
                "id": tool.id,
                "name": tool_name_of(tool.kind),
                "input": input_of(tool),
            }]
        }
    })
    .to_string()
}

pub(crate) fn tool_result_line(id: &str, text: &str, is_error: bool) -> String {
    json!({
        "type": "user",
        "message": { "content": [{
            "type": "tool_result",
            "tool_use_id": id,
            "content": text,
            "is_error": is_error,
        }] }
    })
    .to_string()
}

pub(crate) fn content_text(content: &Value) -> String {
    let Some(items) = content.as_array() else {
        return String::new();
    };
    items
        .iter()
        .filter_map(|item| {
            let inner = item.get("content")?;
            match inner.get("type").and_then(Value::as_str) {
                Some("text") => inner.get("text").and_then(Value::as_str),
                _ => None,
            }
        })
        .collect::<Vec<&str>>()
        .join("\n")
}

pub(crate) struct Denial {
    pub tool_name: String,
    pub tool_use_id: String,
    pub tool_input: Value,
}

pub(crate) fn result_line(
    session_id: Option<&str>,
    text: &str,
    denials: &[Denial],
    error: Option<&str>,
) -> String {
    let denials: Vec<Value> = denials
        .iter()
        .map(|denial| {
            json!({
                "tool_name": denial.tool_name,
                "tool_use_id": denial.tool_use_id,
                "tool_input": denial.tool_input,
            })
        })
        .collect();
    match error {
        Some(message) => json!({
            "type": "result",
            "subtype": "error",
            "is_error": true,
            "result": message,
            "session_id": session_id,
            "permission_denials": denials,
        }),
        None => json!({
            "type": "result",
            "subtype": "success",
            "is_error": false,
            "result": text,
            "session_id": session_id,
            "permission_denials": denials,
        }),
    }
    .to_string()
}
