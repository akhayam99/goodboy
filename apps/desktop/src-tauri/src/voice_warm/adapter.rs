use std::io::Write;
use std::process::ChildStdin;
use std::sync::mpsc::{Receiver, RecvTimeoutError};
use std::sync::Mutex;
use std::time::{Duration, Instant};

use serde::Serialize;

use crate::util::lock_or_recover;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(crate) enum WarmTransport {
    StreamJson,
    Acp,
    CodexAppServer,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum VoiceWarmOutcome {
    Answered,
    TimedOut,
    Closed,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct VoiceWarmReply {
    pub outcome: VoiceWarmOutcome,
    pub text: String,
    pub is_error: bool,
    pub first_byte_ms: u64,
    pub total_ms: u64,
}

impl VoiceWarmReply {
    pub(crate) fn without_answer(outcome: VoiceWarmOutcome, started: Instant) -> Self {
        Self {
            outcome,
            text: String::new(),
            is_error: false,
            first_byte_ms: 0,
            total_ms: millis(started.elapsed()),
        }
    }
}

pub(crate) fn millis(duration: Duration) -> u64 {
    u64::try_from(duration.as_millis()).unwrap_or(u64::MAX)
}

pub(crate) struct WarmIo {
    pub stdin: Mutex<ChildStdin>,
    pub lines: Mutex<Receiver<String>>,
}

impl WarmIo {
    pub(crate) fn write_line(&self, line: &str) -> bool {
        let mut stdin = lock_or_recover(&self.stdin);
        stdin
            .write_all(line.as_bytes())
            .and_then(|()| stdin.write_all(b"\n"))
            .and_then(|()| stdin.flush())
            .is_ok()
    }
}

pub(crate) enum Next {
    Line(String),
    TimedOut,
    Closed,
}

pub(crate) fn next_line(lines: &Receiver<String>, deadline: Instant) -> Next {
    let left = deadline.saturating_duration_since(Instant::now());
    match lines.recv_timeout(left) {
        Ok(line) => Next::Line(line),
        Err(RecvTimeoutError::Timeout) => Next::TimedOut,
        Err(RecvTimeoutError::Disconnected) => Next::Closed,
    }
}

pub(crate) struct AdapterAsk<'a> {
    pub user_message: &'a str,
    pub budget: Duration,
    pub started: Instant,
}

pub(crate) trait WarmAdapter: Send + Sync {
    fn open(&self, _io: &WarmIo) -> Result<(), String> {
        Ok(())
    }

    fn ask(&self, io: &WarmIo, ask: &AdapterAsk<'_>) -> VoiceWarmReply;
}
