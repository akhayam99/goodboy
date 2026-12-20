use std::time::Instant;

use super::adapter::{
    millis, next_line, AdapterAsk, Next, VoiceWarmOutcome, VoiceWarmReply, WarmAdapter, WarmIo,
};
use crate::util::lock_or_recover;

pub(crate) struct StreamJson;

pub(crate) fn user_line(text: &str) -> String {
    serde_json::json!({
        "type": "user",
        "message": { "role": "user", "content": text },
    })
    .to_string()
}

pub(crate) struct ResultLine {
    pub text: String,
    pub is_error: bool,
}

pub(crate) fn result_of(line: &str) -> Option<ResultLine> {
    let value: serde_json::Value = serde_json::from_str(line).ok()?;
    if value.get("type").and_then(|kind| kind.as_str()) != Some("result") {
        return None;
    }
    Some(ResultLine {
        text: value
            .get("result")
            .and_then(|text| text.as_str())
            .unwrap_or_default()
            .to_string(),
        is_error: value
            .get("is_error")
            .and_then(|flag| flag.as_bool())
            .unwrap_or(false),
    })
}

impl WarmAdapter for StreamJson {
    fn ask(&self, io: &WarmIo, ask: &AdapterAsk<'_>) -> VoiceWarmReply {
        let lines = lock_or_recover(&io.lines);
        while lines.try_recv().is_ok() {}
        if !io.write_line(&user_line(ask.user_message)) {
            return VoiceWarmReply::without_answer(VoiceWarmOutcome::Closed, ask.started);
        }
        let sent = Instant::now();
        let deadline = sent + ask.budget;
        let mut first_byte_ms: Option<u64> = None;
        loop {
            match next_line(&lines, deadline) {
                Next::Line(line) => {
                    let first = *first_byte_ms.get_or_insert_with(|| millis(sent.elapsed()));
                    if let Some(result) = result_of(&line) {
                        return VoiceWarmReply {
                            outcome: VoiceWarmOutcome::Answered,
                            text: result.text,
                            is_error: result.is_error,
                            first_byte_ms: first,
                            total_ms: millis(sent.elapsed()),
                        };
                    }
                }
                Next::TimedOut => {
                    log::warn!("[voice-warm] no result inside the budget, stopping the process");
                    return VoiceWarmReply::without_answer(VoiceWarmOutcome::TimedOut, ask.started);
                }
                Next::Closed => {
                    log::warn!("[voice-warm] the process ended before it answered");
                    return VoiceWarmReply::without_answer(VoiceWarmOutcome::Closed, ask.started);
                }
            }
        }
    }
}
