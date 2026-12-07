use std::ffi::OsString;
use std::io::Read;
use std::path::Path;
use std::sync::mpsc::{channel, Receiver};
use std::sync::{Arc, Mutex};
use std::thread;
use std::time::{Duration, Instant};

use portable_pty::{native_pty_system, CommandBuilder, PtySize};
use rusqlite::Connection;

use crate::proc::pty::{attach, stop, CursorReply, PtyChild};
use crate::util::lock_or_recover;

pub(crate) const FLAG: &str = "--launch-smoke";
pub(crate) const AGENT: &str = "goodboy-smoke-agent";
pub(crate) const MARKER: &str = "goodboy-smoke-turn-ok";
const PROMPT: &[u8] = b"ledger-core\r\n";
const TURN_BUDGET: Duration = Duration::from_secs(60);
const DRAIN_BUDGET: Duration = Duration::from_secs(10);
const POLL: Duration = Duration::from_millis(50);
const SPAWN_ID: &str = "launch-smoke";
const KILL_LABEL: &str = "launch smoke kill";

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(crate) enum Failure {
    DatabaseOpen,
    DatabaseJournal,
    PtyOpen,
    AgentSpawn,
    AgentInput,
    TurnTimeout,
    TurnExit,
    TurnOutput,
}

impl Failure {
    pub(crate) fn code(self) -> &'static str {
        match self {
            Failure::DatabaseOpen => "database_open",
            Failure::DatabaseJournal => "database_journal",
            Failure::PtyOpen => "pty_open",
            Failure::AgentSpawn => "agent_spawn",
            Failure::AgentInput => "agent_input",
            Failure::TurnTimeout => "turn_timeout",
            Failure::TurnExit => "turn_exit",
            Failure::TurnOutput => "turn_output",
        }
    }
}

pub(crate) fn dispatch() -> Option<i32> {
    let first = std::env::args_os().nth(1)?;
    if first != FLAG {
        return None;
    }
    let outcome = run();
    if let Err(failure) = outcome {
        eprintln!("launch_smoke_failed {}", failure.code());
        return Some(1);
    }
    println!("launch_smoke_ok");
    Some(0)
}

fn run() -> Result<(), Failure> {
    let database = crate::db::open().map_err(|_| Failure::DatabaseOpen)?;
    database_opens(&lock_or_recover(&database.0))?;
    drop(database);
    let path = std::env::var_os("PATH").unwrap_or_default();
    one_turn(&path, &std::env::temp_dir())
}

pub(crate) fn database_opens(conn: &Connection) -> Result<(), Failure> {
    let mode: String = conn
        .query_row("PRAGMA journal_mode", [], |row| row.get(0))
        .map_err(|_| Failure::DatabaseOpen)?;
    if !mode.eq_ignore_ascii_case("wal") {
        return Err(Failure::DatabaseJournal);
    }
    Ok(())
}

pub(crate) fn one_turn(path: &OsString, cwd: &Path) -> Result<(), Failure> {
    let pair = native_pty_system()
        .openpty(PtySize {
            rows: 24,
            cols: 80,
            pixel_width: 0,
            pixel_height: 0,
        })
        .map_err(|_| Failure::PtyOpen)?;
    let mut command = CommandBuilder::new(AGENT);
    command.cwd(cwd);
    command.env("PATH", path);
    let mut child = crate::path_env::spawn_pty(pair.slave.as_ref(), command)
        .map_err(|_| Failure::AgentSpawn)?;
    drop(pair.slave);
    let mut attached =
        attach(pair.master, &child, CursorReply::FromApp).map_err(|_| Failure::AgentSpawn)?;
    let reader = std::mem::replace(&mut attached.reader, Box::new(std::io::empty()));
    let (output, drained) = drain(reader);
    if attached.input.send(PROMPT.to_vec()).is_err() {
        stop(&mut child, SPAWN_ID, KILL_LABEL);
        return Err(Failure::AgentInput);
    }
    let status = wait_bounded(&mut child, TURN_BUDGET);
    let Some(status) = status else {
        stop(&mut child, SPAWN_ID, KILL_LABEL);
        return Err(Failure::TurnTimeout);
    };
    drop(attached);
    let _ = drained.recv_timeout(DRAIN_BUDGET);
    if !status.success() {
        return Err(Failure::TurnExit);
    }
    let text = String::from_utf8_lossy(&lock_or_recover(&output)).into_owned();
    if !text.contains(MARKER) {
        return Err(Failure::TurnOutput);
    }
    Ok(())
}

fn drain(mut reader: Box<dyn Read + Send>) -> (Arc<Mutex<Vec<u8>>>, Receiver<()>) {
    let output = Arc::new(Mutex::new(Vec::new()));
    let sink = Arc::clone(&output);
    let (done, drained) = channel();
    thread::spawn(move || {
        let mut buffer = [0u8; 4096];
        while let Ok(count) = reader.read(&mut buffer) {
            if count == 0 {
                break;
            }
            lock_or_recover(&sink).extend_from_slice(&buffer[..count]);
        }
        let _ = done.send(());
    });
    (output, drained)
}

fn wait_bounded(child: &mut PtyChild, budget: Duration) -> Option<portable_pty::ExitStatus> {
    let deadline = Instant::now() + budget;
    while Instant::now() < deadline {
        match child.try_wait() {
            Ok(Some(status)) => return Some(status),
            Ok(None) => thread::sleep(POLL),
            Err(_) => return None,
        }
    }
    None
}

#[cfg(test)]
mod tests;
