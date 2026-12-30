mod lines;
pub(crate) mod machine;
pub(crate) mod permission;
pub mod probe;

use std::io::{BufReader, Write};
use std::process::{ChildStdin, ChildStdout};
use std::sync::mpsc::{self, Receiver, RecvTimeoutError};
use std::sync::Arc;
use std::time::{Duration, Instant};

use serde::Deserialize;
use serde_json::Value;

use crate::live_child::LiveChild;
use crate::turn::{read_capped_line, CappedLine, EventSink, TurnEventPayload};
use crate::util::limits::{format_limit, MAX_TURN_LINE_BYTES};

pub(crate) use machine::Turn;
use machine::{End, Machine, Step};

const EXIT_GRACE: Duration = Duration::from_secs(2);
#[cfg(not(test))]
const MODE_WAIT: Duration = Duration::from_secs(20);
#[cfg(test)]
const MODE_WAIT: Duration = Duration::from_secs(3);

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AcpRun {
    pub name: String,
    pub command: String,
    #[serde(default)]
    pub args: Vec<String>,
}

enum Incoming {
    Line(String),
    TooLong,
    Closed,
}

fn spawn_reader(stdout: ChildStdout) -> Receiver<Incoming> {
    let (sender, receiver) = mpsc::channel();
    std::thread::spawn(move || {
        let mut reader = BufReader::new(stdout);
        let mut buf: Vec<u8> = Vec::new();
        loop {
            let incoming = match read_capped_line(&mut reader, &mut buf, MAX_TURN_LINE_BYTES) {
                Ok(CappedLine::Line) => Incoming::Line(String::from_utf8_lossy(&buf).into_owned()),
                Ok(CappedLine::Overflow) => Incoming::TooLong,
                Ok(CappedLine::Eof) | Err(_) => Incoming::Closed,
            };
            let is_last = !matches!(incoming, Incoming::Line(_));
            if sender.send(incoming).is_err() || is_last {
                return;
            }
        }
    });
    receiver
}

pub(crate) struct DriveParams<'a, S: EventSink> {
    pub sink: &'a S,
    pub live: &'a LiveChild,
    pub stdin: ChildStdin,
    pub stdout: ChildStdout,
    pub turn: Turn,
}

struct Applied {
    is_open: bool,
}

fn apply<S: EventSink>(sink: &S, live: &LiveChild, stdin: &mut ChildStdin, step: Step) -> Applied {
    for line in step.emit {
        live.activity.touch();
        sink.send(TurnEventPayload::Line {
            line: Arc::from(line),
        });
    }
    for message in step.send {
        let mut line = message.to_string();
        line.push('\n');
        if stdin
            .write_all(line.as_bytes())
            .and_then(|_| stdin.flush())
            .is_err()
        {
            return Applied { is_open: false };
        }
    }
    Applied { is_open: true }
}

fn wait_for_exit(incoming: &Receiver<Incoming>) {
    let deadline = Instant::now() + EXIT_GRACE;
    loop {
        let remaining = deadline.saturating_duration_since(Instant::now());
        match incoming.recv_timeout(remaining) {
            Ok(Incoming::Line(_)) => continue,
            Ok(_) | Err(RecvTimeoutError::Disconnected) | Err(RecvTimeoutError::Timeout) => return,
        }
    }
}

pub(crate) fn drive<S: EventSink>(
    DriveParams {
        sink,
        live,
        mut stdin,
        stdout,
        turn,
    }: DriveParams<'_, S>,
) {
    let incoming = spawn_reader(stdout);
    let mut machine = Machine::new(turn);
    let first = machine.start();
    let mut is_open = apply(sink, live, &mut stdin, first).is_open;
    let mut end = None;
    let mut mode_deadline = None;
    while is_open && end.is_none() {
        let received = match machine.is_waiting_for_mode() {
            true => {
                let deadline = *mode_deadline.get_or_insert_with(|| Instant::now() + MODE_WAIT);
                incoming.recv_timeout(deadline.saturating_duration_since(Instant::now()))
            }
            false => incoming.recv().map_err(RecvTimeoutError::from),
        };
        let next = match received {
            Ok(next) => next,
            Err(RecvTimeoutError::Disconnected) => break,
            Err(RecvTimeoutError::Timeout) => {
                let step = machine.on_mode_not_taken();
                end = step.end;
                is_open = apply(sink, live, &mut stdin, step).is_open;
                continue;
            }
        };
        match next {
            Incoming::Closed => break,
            Incoming::TooLong => {
                sink.send(TurnEventPayload::Error {
                    message: format!(
                        "agent output line exceeded {}",
                        format_limit(MAX_TURN_LINE_BYTES as u64)
                    ),
                });
                break;
            }
            Incoming::Line(line) => {
                live.activity.touch();
                let Ok(message) = serde_json::from_str::<Value>(&line) else {
                    continue;
                };
                let step = machine.on_message(&message);
                end = step.end;
                is_open = apply(sink, live, &mut stdin, step).is_open;
            }
        }
    }
    drop(stdin);
    if end == Some(End::Finished) {
        wait_for_exit(&incoming);
    }
    crate::process_group::terminate(live.pid);
}
