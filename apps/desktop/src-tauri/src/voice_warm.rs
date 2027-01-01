use std::collections::HashMap;
use std::io::{BufRead, BufReader};
use std::process::Command;
use std::sync::mpsc::channel;
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};

mod acp;
mod adapter;
mod stream_json;

use serde::{Deserialize, Serialize};
use tauri::State;
use thiserror::Error;

use crate::aux_spawn::SpawnKind;
use crate::live_child::{
    anonymous_key, drain_tail_lossy, kill_one, register, spawn_tagged, wait_and_remove,
    LiveChildRegistry, SpawnTaggedParams, MAX_STDERR_BYTES,
};
use crate::proc::ledger::LedgerOwner;
use crate::providers::cli_args::{warm_voice_args, ArgsError, Cli, Job, SideJob, COPILOT_NO_TOOLS};
use crate::scratch_dir::prepare_probe_dir;
use crate::util::lock_or_recover;

use acp::{Acp, AcpConfig};
use adapter::{AdapterAsk, WarmAdapter, WarmIo, WarmTransport};
pub use adapter::{VoiceWarmOutcome, VoiceWarmReply};
use stream_json::StreamJson;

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
    io: WarmIo,
    adapter: Box<dyn WarmAdapter>,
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

struct StartProcParams<'a> {
    registry: &'a VoiceWarmRegistry,
    command: Command,
    adapter: Box<dyn WarmAdapter>,
}

fn start_proc(
    StartProcParams {
        registry,
        mut command,
        adapter,
    }: StartProcParams<'_>,
) -> Result<String, VoiceWarmError> {
    let tag = crate::aux_spawn::tag_spawn(&mut command, SpawnKind::Summary);
    crate::process_group::isolate(&mut command);
    command.current_dir(std::path::MAIN_SEPARATOR_STR);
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
        io: WarmIo {
            stdin: Mutex::new(stdin),
            lines: Mutex::new(receiver),
        },
        adapter,
    });
    lock_or_recover(&registry.procs).insert(process_id.clone(), Arc::clone(&warm));
    let live_registry = Arc::clone(&registry.live);
    let procs = Arc::clone(&registry.procs);
    let key = process_id.clone();
    std::thread::spawn(move || {
        wait_and_remove(&live, &live_registry, &key);
        lock_or_recover(&procs).remove(&key);
    });
    if let Err(reason) = warm.adapter.open(&warm.io) {
        drop_proc(registry, &process_id);
        return Err(VoiceWarmError::NotWarmable(reason));
    }
    Ok(process_id)
}

fn drop_proc(registry: &VoiceWarmRegistry, process_id: &str) {
    lock_or_recover(&registry.procs).remove(process_id);
    kill_one(&registry.live, process_id);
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
    let reply = warm.adapter.ask(
        &warm.io,
        &AdapterAsk {
            user_message,
            budget,
            started,
        },
    );
    if let Some(run_id) = run_id {
        lock_or_recover(&registry.runs).remove(run_id);
    }
    if reply.outcome != VoiceWarmOutcome::Answered {
        drop_proc(registry, process_id);
    }
    reply
}

fn cancel_run(registry: &VoiceWarmRegistry, run_id: &str) {
    let process_id = lock_or_recover(&registry.runs).get(run_id).cloned();
    if let Some(process_id) = process_id {
        drop_proc(registry, &process_id);
    }
}

fn transport_of(provider_id: &str) -> Option<WarmTransport> {
    match Cli::of_provider(provider_id)? {
        Cli::Claude => Some(WarmTransport::StreamJson),
        Cli::Copilot | Cli::Opencode => Some(WarmTransport::Acp),
        Cli::Cursor | Cli::Codex | Cli::Agy | Cli::Acp => None,
    }
}

struct Prepared {
    command: Command,
    adapter: Box<dyn WarmAdapter>,
}

fn prepare(args: &VoiceWarmStartArgs) -> Result<Prepared, VoiceWarmError> {
    let transport = transport_of(&args.provider_id)
        .ok_or_else(|| VoiceWarmError::NotWarmable(args.provider_id.clone()))?;
    match transport {
        WarmTransport::StreamJson => Ok(Prepared {
            command: stream_json_command(args)?,
            adapter: Box::new(StreamJson),
        }),
        WarmTransport::Acp => Ok(Prepared {
            command: acp_command(args)?,
            adapter: Box::new(Acp::new(AcpConfig {
                cwd: scratch_dir()?,
                model: args.model.clone(),
                system_prompt: args.system_prompt.clone(),
                effort: args.effort.clone(),
            })),
        }),
    }
}

fn scratch_dir() -> Result<String, VoiceWarmError> {
    let folder = prepare_probe_dir("voice-warm").map_err(std::io::Error::other)?;
    Ok(folder)
}

fn acp_args_of(cli: Cli) -> &'static [&'static str] {
    match cli {
        Cli::Copilot => &[
            "--acp",
            COPILOT_NO_TOOLS,
            "--disable-client-telemetry",
            "--no-auto-update",
            "--disable-builtin-mcps",
        ],
        _ => &["acp"],
    }
}

fn acp_command(args: &VoiceWarmStartArgs) -> Result<Command, VoiceWarmError> {
    let cli = Cli::of_provider(&args.provider_id)
        .ok_or_else(|| VoiceWarmError::NotWarmable(args.provider_id.clone()))?;
    let mut command = crate::path_env::command(&args.binary);
    crate::aux_spawn::scrub_nested_session_env(&mut command);
    if crate::aux_spawn::is_copilot_binary(&args.binary) {
        crate::aux_spawn::strip_tokens_copilot_refuses(&mut command);
    }
    crate::repo_trust::withhold_config_env(&mut command, &args.binary, None);
    command.args(acp_args_of(cli));
    command.envs(crate::tools_off::tools_off_env(&args.binary, Vec::new())?);
    Ok(command)
}

fn stream_json_command(args: &VoiceWarmStartArgs) -> Result<Command, VoiceWarmError> {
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
        let Prepared { command, adapter } = prepare(&args)?;
        start_proc(StartProcParams {
            registry: &registry,
            command,
            adapter,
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
mod acp_tests;

#[cfg(all(test, unix))]
mod live_probe_tests;

#[cfg(all(test, unix))]
mod tests {
    use std::path::Path;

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

    #[test]
    fn codex_stays_one_shot() {
        let prepared = prepare(&VoiceWarmStartArgs {
            provider_id: "codex".to_string(),
            model: "gpt-5".to_string(),
            effort: None,
            binary: "codex".to_string(),
            system_prompt: "PERSONA".to_string(),
        });

        assert!(matches!(prepared, Err(VoiceWarmError::NotWarmable(_))));
        assert!(transport_of("codex").is_none());
        assert!(transport_of("anthropic").is_some());
    }

    #[test]
    fn a_warm_helper_reads_no_project_and_works_in_the_folder_of_the_app() {
        let prepared = prepare(&VoiceWarmStartArgs {
            provider_id: "opencode".to_string(),
            model: "fake-model".to_string(),
            effort: None,
            binary: "opencode".to_string(),
            system_prompt: "PERSONA".to_string(),
        })
        .expect("a helper");

        let is_project_left_out = prepared.command.get_envs().any(|(name, value)| {
            name == "OPENCODE_DISABLE_PROJECT_CONFIG" && value.is_some_and(|is_on| is_on == "1")
        });
        assert!(is_project_left_out);
        let folder = scratch_dir().expect("a folder");
        let own = crate::app_paths::data_dir().expect("the folder of the app");
        assert!(Path::new(&folder).starts_with(own), "{folder}");
    }

    const SILENT_SCRIPT: &str = "while IFS= read -r line; do sleep 30; done";
    const QUITTING_SCRIPT: &str = "read -r line; exit 0";
    const FAILING_SCRIPT: &str = r#"while IFS= read -r line; do
  echo '{"type":"result","subtype":"error_during_execution","is_error":true}'
done"#;

    fn started(registry: &VoiceWarmRegistry, script: &str) -> String {
        let mut command = Command::new("sh");
        command.args(["-c", script]);
        start_proc(StartProcParams {
            registry,
            command,
            adapter: Box::new(StreamJson),
        })
        .expect("start")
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
        assert!(stream_json::result_of(r#"{"type":"assistant","message":{}}"#).is_none());
        assert!(stream_json::result_of("not json").is_none());
        let parsed = stream_json::result_of(r#"{"type":"result","is_error":false,"result":"ok"}"#);
        assert_eq!(parsed.map(|line| line.text).as_deref(), Some("ok"));
    }

    #[test]
    fn the_user_line_is_one_stream_json_message() {
        let line = stream_json::user_line("say \"hi\"\nthere");
        assert!(!line.contains('\n'));
        let value: serde_json::Value = serde_json::from_str(&line).expect("json");
        assert_eq!(value["message"]["content"], "say \"hi\"\nthere");
    }
}
