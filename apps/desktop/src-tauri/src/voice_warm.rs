use std::collections::HashMap;
use std::io::{BufRead, BufReader, Write};
use std::process::{ChildStdin, Command};
use std::sync::mpsc::{channel, Receiver, RecvTimeoutError};
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};

use serde::{Deserialize, Serialize};
use tauri::State;
use thiserror::Error;

use crate::aux_spawn::SpawnKind;
use crate::live_child::{
    anonymous_key, drain_tail_lossy, register, spawn_tagged, wait_and_remove, LiveChild,
    LiveChildRegistry, SpawnTaggedParams, MAX_STDERR_BYTES,
};
use crate::proc::ledger::LedgerOwner;
use crate::providers::cli_args::{warm_voice_args, ArgsError, Job, SideJob};
use crate::util::lock_or_recover;

#[derive(Debug, Error)]
pub enum VoiceWarmError {
    #[error("io error: {0}")]
    Io(#[from] std::io::Error),
    #[error("not warmable: {0}")]
    NotWarmable(String),
}

crate::util::impl_error_serialize!(VoiceWarmError);

impl VoiceWarmError {
    fn kind(&self) -> &'static str {
        match self {
            VoiceWarmError::Io(_) => "io",
            VoiceWarmError::NotWarmable(_) => "not_warmable",
        }
    }
}

impl From<ArgsError> for VoiceWarmError {
    fn from(error: ArgsError) -> Self {
        match error {
            ArgsError::UnknownProvider(provider) => VoiceWarmError::NotWarmable(provider),
            ArgsError::Policy(message) => VoiceWarmError::NotWarmable(message),
        }
    }
}

struct WarmProc {
    live: LiveChild,
    stdin: Mutex<ChildStdin>,
    lines: Mutex<Receiver<String>>,
}

#[derive(Default)]
pub struct VoiceWarmRegistry {
    live: LiveChildRegistry,
    procs: Arc<Mutex<HashMap<String, Arc<WarmProc>>>>,
    runs: Mutex<HashMap<String, String>>,
}

impl VoiceWarmRegistry {
    pub fn new() -> Self {
        Self::default()
    }
}

pub fn shutdown(registry: &VoiceWarmRegistry) {
    lock_or_recover(&registry.procs).clear();
    crate::live_child::shutdown(&registry.live);
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct VoiceWarmStartArgs {
    pub provider_id: String,
    pub model: String,
    pub binary: String,
    pub system_prompt: String,
    #[serde(default)]
    pub effort: Option<String>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct VoiceWarmStarted {
    pub process_id: String,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct VoiceWarmAskArgs {
    pub process_id: String,
    pub user_message: String,
    pub budget_ms: u64,
    #[serde(default)]
    pub run_id: Option<String>,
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
    fn without_answer(outcome: VoiceWarmOutcome, started: Instant) -> Self {
        Self {
            outcome,
            text: String::new(),
            is_error: false,
            first_byte_ms: 0,
            total_ms: millis(started.elapsed()),
        }
    }
}

fn millis(duration: Duration) -> u64 {
    u64::try_from(duration.as_millis()).unwrap_or(u64::MAX)
}

fn user_line(text: &str) -> String {
    let mut line = serde_json::json!({
        "type": "user",
        "message": { "role": "user", "content": text },
    })
    .to_string();
    line.push('\n');
    line
}

struct ResultLine {
    text: String,
    is_error: bool,
}

fn result_of(line: &str) -> Option<ResultLine> {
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

struct StartProcParams<'a> {
    registry: &'a VoiceWarmRegistry,
    command: Command,
}

fn start_proc(
    StartProcParams {
        registry,
        mut command,
    }: StartProcParams<'_>,
) -> Result<String, VoiceWarmError> {
    let tag = crate::aux_spawn::tag_spawn(&mut command, SpawnKind::Summary);
    crate::process_group::isolate(&mut command);
    let crate::live_child::Spawned {
        live,
        stdin,
        stdout,
        stderr,
    } = spawn_tagged(SpawnTaggedParams {
        command: &mut command,
        tag: &tag,
        prompt: None,
        is_stdin_kept: true,
        session_id: None,
        mount_path: None,
        owner: LedgerOwner::default(),
    })?;
    let stdin = stdin.ok_or_else(|| std::io::Error::other("no stdin"))?;
    let process_id = anonymous_key("voice-warm");
    register(&registry.live, &process_id, &live);
    let (sender, receiver) = channel::<String>();
    std::thread::spawn(move || {
        for line in BufReader::new(stdout).lines().map_while(Result::ok) {
            if sender.send(line).is_err() {
                return;
            }
        }
    });
    std::thread::spawn(move || {
        drain_tail_lossy(stderr, MAX_STDERR_BYTES);
    });
    let warm = Arc::new(WarmProc {
        live: live.clone(),
        stdin: Mutex::new(stdin),
        lines: Mutex::new(receiver),
    });
    lock_or_recover(&registry.procs).insert(process_id.clone(), warm);
    let live_registry = Arc::clone(&registry.live);
    let procs = Arc::clone(&registry.procs);
    let key = process_id.clone();
    std::thread::spawn(move || {
        wait_and_remove(&live, &live_registry, &key);
        lock_or_recover(&procs).remove(&key);
    });
    Ok(process_id)
}

fn drop_proc(registry: &VoiceWarmRegistry, process_id: &str) {
    let warm = lock_or_recover(&registry.procs).remove(process_id);
    if let Some(warm) = warm {
        warm.live.kill();
    }
}

struct AskParams<'a> {
    registry: &'a VoiceWarmRegistry,
    process_id: &'a str,
    user_message: &'a str,
    budget: Duration,
    run_id: Option<&'a str>,
}

fn ask(
    AskParams {
        registry,
        process_id,
        user_message,
        budget,
        run_id,
    }: AskParams<'_>,
) -> VoiceWarmReply {
    let started = Instant::now();
    let Some(warm) = lock_or_recover(&registry.procs).get(process_id).cloned() else {
        return VoiceWarmReply::without_answer(VoiceWarmOutcome::Closed, started);
    };
    if let Some(run_id) = run_id {
        lock_or_recover(&registry.runs).insert(run_id.to_string(), process_id.to_string());
    }
    let reply = exchange(&warm, user_message, budget, started);
    if let Some(run_id) = run_id {
        lock_or_recover(&registry.runs).remove(run_id);
    }
    if reply.outcome != VoiceWarmOutcome::Answered {
        drop_proc(registry, process_id);
    }
    reply
}

fn exchange(
    warm: &WarmProc,
    user_message: &str,
    budget: Duration,
    started: Instant,
) -> VoiceWarmReply {
    let lines = lock_or_recover(&warm.lines);
    while lines.try_recv().is_ok() {}
    let written = {
        let mut stdin = lock_or_recover(&warm.stdin);
        stdin
            .write_all(user_line(user_message).as_bytes())
            .and_then(|()| stdin.flush())
    };
    if written.is_err() {
        return VoiceWarmReply::without_answer(VoiceWarmOutcome::Closed, started);
    }
    let sent = Instant::now();
    let deadline = sent + budget;
    let mut first_byte_ms: Option<u64> = None;
    loop {
        let left = deadline.saturating_duration_since(Instant::now());
        match lines.recv_timeout(left) {
            Ok(line) => {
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
            Err(RecvTimeoutError::Timeout) => {
                log::warn!("[voice-warm] no result inside the budget, stopping the process");
                return VoiceWarmReply::without_answer(VoiceWarmOutcome::TimedOut, started);
            }
            Err(RecvTimeoutError::Disconnected) => {
                log::warn!("[voice-warm] the process ended before it answered");
                return VoiceWarmReply::without_answer(VoiceWarmOutcome::Closed, started);
            }
        }
    }
}

fn cancel_run(registry: &VoiceWarmRegistry, run_id: &str) {
    let process_id = lock_or_recover(&registry.runs).get(run_id).cloned();
    if let Some(process_id) = process_id {
        drop_proc(registry, &process_id);
    }
}

fn command_of(args: &VoiceWarmStartArgs) -> Result<Command, VoiceWarmError> {
    let side = SideJob {
        job: Job::Summarizer,
        provider_id: &args.provider_id,
        model: &args.model,
        system_prompt: &args.system_prompt,
        user_message: "",
        working_dir: None,
        read_dirs: &[],
        tools_disabled: true,
        effort: args.effort.as_deref(),
    };
    let cli_args = warm_voice_args(&side)?;
    let mut command = crate::path_env::command(&args.binary);
    crate::aux_spawn::scrub_nested_session_env(&mut command);
    crate::repo_trust::withhold_config_env(&mut command, &args.binary, None);
    command.args(cli_args);
    Ok(command)
}

#[tauri::command]
pub async fn voice_warm_start(
    state: State<'_, Arc<VoiceWarmRegistry>>,
    args: VoiceWarmStartArgs,
) -> Result<VoiceWarmStarted, VoiceWarmError> {
    let registry = Arc::clone(&state);
    tauri::async_runtime::spawn_blocking(move || {
        let command = command_of(&args)?;
        start_proc(StartProcParams {
            registry: &registry,
            command,
        })
        .map(|process_id| VoiceWarmStarted { process_id })
    })
    .await
    .map_err(|e| VoiceWarmError::Io(std::io::Error::other(e.to_string())))?
}

#[tauri::command]
pub async fn voice_warm_ask(
    state: State<'_, Arc<VoiceWarmRegistry>>,
    args: VoiceWarmAskArgs,
) -> Result<VoiceWarmReply, VoiceWarmError> {
    let registry = Arc::clone(&state);
    tauri::async_runtime::spawn_blocking(move || {
        ask(AskParams {
            registry: &registry,
            process_id: &args.process_id,
            user_message: &args.user_message,
            budget: Duration::from_millis(args.budget_ms),
            run_id: args.run_id.as_deref(),
        })
    })
    .await
    .map_err(|e| VoiceWarmError::Io(std::io::Error::other(e.to_string())))
}

#[tauri::command]
pub fn voice_warm_close(
    state: State<'_, Arc<VoiceWarmRegistry>>,
    process_id: String,
) -> Result<(), VoiceWarmError> {
    drop_proc(&state, &process_id);
    Ok(())
}

#[tauri::command]
pub fn voice_warm_cancel(
    state: State<'_, Arc<VoiceWarmRegistry>>,
    run_id: String,
) -> Result<(), VoiceWarmError> {
    cancel_run(&state, &run_id);
    Ok(())
}

#[cfg(all(test, unix))]
mod tests {
    use super::*;

    const COUNTING_SCRIPT: &str = r#"n=0
while IFS= read -r line; do
  n=$((n+1))
  echo '{"type":"system","subtype":"init"}'
  case "$line" in
    *'"type":"user"'*) shape=user ;;
    *) shape=other ;;
  esac
  echo "{\"type\":\"result\",\"subtype\":\"success\",\"is_error\":false,\"result\":\"turn $n $shape\"}"
done"#;

    const SILENT_SCRIPT: &str = "while IFS= read -r line; do sleep 30; done";
    const QUITTING_SCRIPT: &str = "read -r line; exit 0";
    const FAILING_SCRIPT: &str = r#"while IFS= read -r line; do
  echo '{"type":"result","subtype":"error_during_execution","is_error":true}'
done"#;

    fn started(registry: &VoiceWarmRegistry, script: &str) -> String {
        let mut command = Command::new("sh");
        command.args(["-c", script]);
        start_proc(StartProcParams { registry, command }).expect("start")
    }

    fn asked(registry: &VoiceWarmRegistry, process_id: &str, budget_ms: u64) -> VoiceWarmReply {
        ask(AskParams {
            registry,
            process_id,
            user_message: "hello",
            budget: Duration::from_millis(budget_ms),
            run_id: None,
        })
    }

    #[test]
    fn two_asks_reach_the_same_process() {
        let registry = VoiceWarmRegistry::new();
        let id = started(&registry, COUNTING_SCRIPT);

        let first = asked(&registry, &id, 5_000);
        let second = asked(&registry, &id, 5_000);

        assert_eq!(first.outcome, VoiceWarmOutcome::Answered);
        assert_eq!(first.text, "turn 1 user");
        assert_eq!(second.text, "turn 2 user");
        shutdown(&registry);
    }

    #[test]
    fn a_reply_reports_first_byte_before_total() {
        let registry = VoiceWarmRegistry::new();
        let id = started(&registry, COUNTING_SCRIPT);

        let reply = asked(&registry, &id, 5_000);

        assert!(reply.first_byte_ms <= reply.total_ms);
        shutdown(&registry);
    }

    #[test]
    fn an_error_result_is_flagged() {
        let registry = VoiceWarmRegistry::new();
        let id = started(&registry, FAILING_SCRIPT);

        let reply = asked(&registry, &id, 5_000);

        assert_eq!(reply.outcome, VoiceWarmOutcome::Answered);
        assert!(reply.is_error);
        shutdown(&registry);
    }

    #[test]
    fn a_silent_process_times_out_and_is_dropped() {
        let registry = VoiceWarmRegistry::new();
        let id = started(&registry, SILENT_SCRIPT);

        let reply = asked(&registry, &id, 200);

        assert_eq!(reply.outcome, VoiceWarmOutcome::TimedOut);
        assert!(lock_or_recover(&registry.procs).get(&id).is_none());
        shutdown(&registry);
    }

    #[test]
    fn a_process_that_exits_reports_closed() {
        let registry = VoiceWarmRegistry::new();
        let id = started(&registry, QUITTING_SCRIPT);

        let reply = asked(&registry, &id, 5_000);

        assert_eq!(reply.outcome, VoiceWarmOutcome::Closed);
        shutdown(&registry);
    }

    #[test]
    fn asking_an_unknown_process_reports_closed() {
        let registry = VoiceWarmRegistry::new();

        let reply = asked(&registry, "missing", 100);

        assert_eq!(reply.outcome, VoiceWarmOutcome::Closed);
    }

    #[test]
    fn closing_a_process_ends_it() {
        let registry = VoiceWarmRegistry::new();
        let id = started(&registry, COUNTING_SCRIPT);

        drop_proc(&registry, &id);
        let reply = asked(&registry, &id, 1_000);

        assert_eq!(reply.outcome, VoiceWarmOutcome::Closed);
        shutdown(&registry);
    }

    #[test]
    fn cancelling_a_run_ends_the_blocked_ask() {
        let registry = Arc::new(VoiceWarmRegistry::new());
        let id = started(&registry, SILENT_SCRIPT);
        let worker = {
            let registry = Arc::clone(&registry);
            let id = id.clone();
            std::thread::spawn(move || {
                ask(AskParams {
                    registry: &registry,
                    process_id: &id,
                    user_message: "hello",
                    budget: Duration::from_secs(20),
                    run_id: Some("run-1"),
                })
            })
        };
        let deadline = Instant::now() + Duration::from_secs(5);
        while lock_or_recover(&registry.runs).get("run-1").is_none() {
            assert!(Instant::now() < deadline, "the ask never registered");
            std::thread::sleep(Duration::from_millis(10));
        }

        cancel_run(&registry, "run-1");
        let reply = worker.join().expect("ask thread");

        assert_eq!(reply.outcome, VoiceWarmOutcome::Closed);
        assert!(reply.total_ms < 10_000);
        shutdown(&registry);
    }

    #[test]
    fn a_result_line_needs_the_result_type() {
        assert!(result_of(r#"{"type":"assistant","message":{}}"#).is_none());
        assert!(result_of("not json").is_none());
        let parsed = result_of(r#"{"type":"result","is_error":false,"result":"ok"}"#);
        assert_eq!(parsed.map(|line| line.text).as_deref(), Some("ok"));
    }

    #[test]
    fn the_user_line_is_one_stream_json_message() {
        let line = user_line("say \"hi\"\nthere");
        assert!(line.ends_with('\n'));
        assert_eq!(line.matches('\n').count(), 1);
        let value: serde_json::Value = serde_json::from_str(line.trim()).expect("json");
        assert_eq!(value["message"]["content"], "say \"hi\"\nthere");
    }
}
