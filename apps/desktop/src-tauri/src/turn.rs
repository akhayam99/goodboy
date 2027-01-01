use std::io::{BufRead, BufReader};
use std::process::{ChildStderr, ChildStdout, Command};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Arc;
use std::thread;

use rusqlite::{Connection, OptionalExtension};
use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Emitter, Manager, State};
use thiserror::Error;

use crate::live_child::{
    drain_tail_active, register, run_to_exit, spawn_tagged_with, Activity, LiveChild,
    LiveChildRegistry, SpawnTaggedParams, Spawned, MAX_STDERR_BYTES,
};
use crate::path_env::TooLong;
use crate::proc::spawn::{spawn_command, StdinMode};
use crate::providers::cli_args::{turn_args, turn_stdin};
use crate::providers::handover::{hand_over, HandOverParams, Handover};
use crate::providers::once_allows::UsedFolder;
use crate::turn_backlog::{AttachSnapshot, TurnBacklog};
use crate::turn_delivery::{DeliveryClaim, DeliveryRegistry, DeliveryRun};
use crate::turn_live::{LiveTurns, SpawningGuard, SpawningRuns};
use crate::turn_quiet::{LiveTurn, QuietTracker, TurnQuiet};
use crate::util::lock_or_recover;

use crate::util::limits::{format_limit, MAX_TURN_LINE_BYTES};

#[derive(Debug, Error)]
pub enum TurnError {
    #[error("io error: {0}")]
    Io(#[source] std::io::Error),
    #[error("worktree writer lease is not owned by this turn")]
    WriterLeaseNotOwned,
    #[error("turn not found: {0}")]
    NotFound(String),
    #[error("role confinement is not proven for this CLI: {0}")]
    ConfinementUnproven(String),
    #[error("this delivery already started run {0}")]
    DeliveryDuplicate(String),
    #[error("the claim for run {0} is gone, so the turn did not start")]
    AdmissionLost(String),
    #[error("{0}")]
    ConfigWithheld(String),
    #[error("read_only_unheld:{0}")]
    ReadOnlyUnheld(&'static str),
    #[error("your commit still runs in this folder. Start the agent again when it ends")]
    FolderBusy,
    #[error("stopped before it started")]
    Stopped,
    #[error("the working folder is missing: {0}")]
    WorkingDirMissing(String),
    #[error("{0}")]
    ShellMissing(&'static str),
    #[error("This is more text than Windows lets this agent take: {} characters, and {} fit. Make it shorter, or use another provider.", .0.length, .0.longest)]
    TextTooLong(TooLong),
}

impl From<std::io::Error> for TurnError {
    fn from(error: std::io::Error) -> Self {
        match TooLong::behind(&error) {
            Some(found) => TurnError::TextTooLong(found),
            None => TurnError::Io(error),
        }
    }
}

crate::util::impl_error_serialize!(TurnError);

impl TurnError {
    fn kind(&self) -> &'static str {
        match self {
            TurnError::Io(_) => "io",
            TurnError::WriterLeaseNotOwned => "writer_lease_not_owned",
            TurnError::NotFound(_) => "not_found",
            TurnError::ConfinementUnproven(_) => "confinement_unproven",
            TurnError::DeliveryDuplicate(_) => "delivery_duplicate",
            TurnError::AdmissionLost(_) => "admission_lost",
            TurnError::ConfigWithheld(_) => "config_withheld",
            TurnError::ReadOnlyUnheld(_) => "read_only_unheld",
            TurnError::FolderBusy => "folder_busy",
            TurnError::Stopped => "stopped",
            TurnError::WorkingDirMissing(_) => "working_dir_missing",
            TurnError::ShellMissing(_) => "shell_missing",
            TurnError::TextTooLong(_) => "text_too_long",
        }
    }
}

type ChildRegistry = LiveChildRegistry;

#[derive(Default)]
pub struct TurnRegistry(
    pub ChildRegistry,
    pub TurnBacklog,
    pub DeliveryRegistry,
    pub QuietTracker,
    pub SpawningRuns,
    pub crate::folder_runs::FolderRuns,
);

impl TurnRegistry {
    pub fn new() -> Self {
        Self::default()
    }

    pub fn live_turns(&self) -> LiveTurns {
        LiveTurns {
            live: Arc::clone(&self.0),
            spawning: self.4.clone(),
        }
    }
}

const PERSON_WRITE_WAIT: std::time::Duration = std::time::Duration::from_secs(120);

pub fn folder_writer(app: &AppHandle, folder: &str) -> Option<String> {
    let state = app.try_state::<TurnRegistry>()?;
    let turns = state.live_turns();
    state.5.writer_in(folder, |run_id| turns.is_live(run_id))
}

pub fn is_folder_held(
    app: &AppHandle,
    leases: &crate::worktree_writer::WriterLeaseRegistry,
    folder: &std::path::Path,
) -> bool {
    let path = folder.to_string_lossy();
    crate::worktree_writer::is_lease_live(leases, &path) || folder_writer(app, &path).is_some()
}

fn enter_folder(
    state: &TurnRegistry,
    leases: &crate::worktree_writer::WriterLeaseRegistry,
    args: &SpawnArgs,
) -> Result<(), TurnError> {
    if !args.is_folder_writer {
        return Ok(());
    }
    let mut folders = vec![args.working_dir.as_str()];
    if args.mount_id.is_none() {
        folders.extend(args.writable_roots.iter().map(String::as_str));
    }
    state
        .5
        .hold(&args.run_id, args.agent_id.as_deref(), &folders);
    let is_stopped = || state.4.is_stopped(&args.run_id);
    match crate::folder_runs::wait_for_person(leases, &folders, PERSON_WRITE_WAIT, is_stopped) {
        crate::folder_runs::Waited::Free => Ok(()),
        crate::folder_runs::Waited::Stopped => Err(TurnError::Stopped),
        crate::folder_runs::Waited::TooLong => Err(TurnError::FolderBusy),
    }
}

static IS_EXITING: AtomicBool = AtomicBool::new(false);

fn is_exiting() -> bool {
    IS_EXITING.load(Ordering::SeqCst)
}

pub fn shutdown(registry: &TurnRegistry) {
    crate::live_child::shutdown(&registry.0);
}

pub fn live_run_ids(registry: &TurnRegistry) -> Vec<String> {
    let mut ids: Vec<String> = lock_or_recover(&registry.0).keys().cloned().collect();
    ids.sort();
    ids
}

pub fn mark_exiting() {
    IS_EXITING.store(true, Ordering::SeqCst);
}

pub fn clear_exiting() {
    IS_EXITING.store(false, Ordering::SeqCst);
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SpawnArgs {
    pub run_id: String,
    pub model: String,
    pub working_dir: String,
    #[serde(default)]
    pub writable_roots: Vec<String>,
    #[serde(default)]
    pub read_roots: Vec<String>,
    pub prompt: String,
    #[serde(default)]
    pub binary: Option<String>,
    #[serde(default)]
    pub allowed_tools: Vec<String>,
    #[serde(default)]
    pub once_allows: Vec<String>,
    #[serde(default)]
    pub disallowed_tools: Vec<String>,
    #[serde(default)]
    pub permission_mode: Option<String>,
    #[serde(default)]
    pub resume_session_id: Option<String>,
    #[serde(default)]
    pub system_prompt: Option<String>,
    #[serde(default)]
    pub effort: Option<String>,
    #[serde(default)]
    pub workspace_id: Option<String>,
    #[serde(default)]
    pub session_id: Option<String>,
    #[serde(default)]
    pub mount_id: Option<String>,
    #[serde(default)]
    pub agent_id: Option<String>,
    #[serde(default)]
    pub workflow_run_id: Option<String>,
    #[serde(default)]
    pub api_key_env: Option<String>,
    #[serde(default)]
    pub credential_id: Option<String>,
    #[serde(default)]
    pub custom_run: Option<crate::custom_provider::CustomRun>,
    #[serde(default)]
    pub acp_run: Option<crate::acp::AcpRun>,
    #[serde(default)]
    pub cursor_max_mode: bool,
    #[serde(default)]
    pub writer_lease: Option<WriterLeaseBinding>,
    #[serde(default)]
    pub write_set_lease: Option<crate::worktree_writer::WriteSetBinding>,
    #[serde(default)]
    pub confined_role: Option<String>,
    #[serde(default)]
    pub blocks_push: bool,
    #[serde(default)]
    pub is_auto_child: bool,
    #[serde(default)]
    pub can_reach_pull_request: bool,
    #[serde(default)]
    pub excludes_tmp: bool,
    #[serde(default)]
    pub is_attachment_read_needed: bool,
    #[serde(default)]
    pub launch_guard: Option<crate::providers::launch_guard::LaunchGuardArgs>,
    #[serde(default)]
    pub role_tools: Option<crate::providers::role_tools::RoleToolsArgs>,
    #[serde(default)]
    pub delivery_id: Option<String>,
    #[serde(default)]
    pub has_admission: bool,
    #[serde(default)]
    pub is_folder_writer: bool,
}

#[derive(Debug, Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct WriterLeaseBinding {
    pub path: String,
    pub holder: String,
    pub token: String,
}

#[derive(Debug, Serialize, Clone, PartialEq)]
#[serde(tag = "type", rename_all = "snake_case")]
pub enum TurnEventPayload {
    Line {
        line: Arc<str>,
    },
    End {
        exit_code: Option<i32>,
        stderr: String,
    },
    Error {
        message: String,
    },
    Reaped {
        stopped: Vec<crate::proc::reap::StoppedProcess>,
    },
}

#[derive(Debug, Serialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct TurnEventEnvelope {
    pub run_id: String,
    pub seq: u64,
    #[serde(flatten)]
    pub event: TurnEventPayload,
}

pub const EVENT_NAME: &str = "turn_event";

pub(crate) trait TurnEmitter: Clone + Send + 'static {
    fn emit_turn<S: Serialize + Clone>(&self, event: &str, payload: S);
}

impl TurnEmitter for AppHandle {
    fn emit_turn<S: Serialize + Clone>(&self, event: &str, payload: S) {
        let _ = self.emit(event, payload);
    }
}

pub(crate) struct SpawnOneArgs<'a> {
    pub run_id: &'a str,
    pub binary: &'a str,
    pub model: &'a str,
    pub working_dir: &'a str,
    pub writable_roots: &'a [String],
    pub read_roots: &'a [String],
    pub query_socket_directory: Option<&'a str>,
    pub prompt: &'a str,
    pub permission_mode: &'a str,
    pub allowed_tools: &'a [String],
    pub once_allows: &'a [String],
    pub disallowed_tools: &'a [String],
    pub resume_session_id: Option<&'a str>,
    pub system_prompt: Option<&'a str>,
    pub effort: Option<&'a str>,
    pub api_key_env: Option<&'a str>,
    pub credential_id: Option<&'a str>,
    pub custom_run: Option<&'a crate::custom_provider::CustomRun>,
    pub acp_run: Option<&'a crate::acp::AcpRun>,
    pub workspace_id: Option<&'a str>,
    pub session_id: Option<&'a str>,
    pub mount_id: Option<&'a str>,
    pub agent_id: Option<&'a str>,
    pub workflow_run_id: Option<&'a str>,
    pub cursor_max_mode: bool,
    pub writer_lease: Option<&'a WriterLeaseBinding>,
    pub write_set_lease: Option<&'a crate::worktree_writer::WriteSetBinding>,
    pub confined_role: Option<&'a str>,
    pub blocks_push: bool,
    pub is_auto_child: bool,
    pub can_reach_pull_request: bool,
    pub excludes_tmp: bool,
    pub is_attachment_read_needed: bool,
    pub launch_guard: Option<&'a crate::providers::launch_guard::LaunchGuardArgs>,
    pub role_tools: Option<&'a crate::providers::role_tools::RoleToolsArgs>,
    pub claude_mcp_config: Option<&'a str>,
}

pub(crate) const PUSH_BLOCK_URL: &str = "goodboy-blocked://history-rewriter";
pub(crate) const AUTO_CHILD_PUSH_BLOCK_URL: &str = "goodboy-blocked://auto-child";

pub(crate) const HOST_TOKEN_ENV: &[&str] = &[
    "GH_TOKEN",
    "GITHUB_TOKEN",
    "GH_ENTERPRISE_TOKEN",
    "GITHUB_ENTERPRISE_TOKEN",
    "GITLAB_TOKEN",
    "GITLAB_ACCESS_TOKEN",
];

const PUSH_REWRITTEN_PREFIXES: &[&str] = &["https://", "http://", "ssh://", "git://", "git@"];

pub(crate) fn apply_push_block_config(command: &mut Command, url: &str) {
    let mut entries = vec![
        ("remote.origin.pushurl".to_string(), url.to_string()),
        (
            "remote.pushDefault".to_string(),
            "goodboy-blocked".to_string(),
        ),
    ];
    let rewrite = format!("url.{url}/.pushInsteadOf");
    for prefix in PUSH_REWRITTEN_PREFIXES {
        entries.push((rewrite.clone(), prefix.to_string()));
    }
    crate::proc::git_env::append_git_config(command, &entries);
}

fn remove_host_tokens(command: &mut Command) {
    for name in HOST_TOKEN_ENV {
        command.env_remove(name);
    }
}

pub(crate) fn apply_push_block(command: &mut Command) {
    apply_push_block_config(command, PUSH_BLOCK_URL);
    remove_host_tokens(command);
}

const TOKEN_REASON_GOAL_REACHES_PULL_REQUEST: &str = "the goal reaches a pull request";

#[derive(Debug, PartialEq)]
pub(crate) struct HostTokenUse {
    pub run_id: String,
    pub workspace_id: Option<String>,
    pub reason: &'static str,
}

fn apply_git_host_access(command: &mut Command, args: &SpawnOneArgs<'_>) {
    let token_use = apply_git_host_access_with(command, args, crate::github::token_for_workspace);
    if let Some(used) = token_use {
        log::info!(
            "[goodboy] github token set for run {} in workspace {}: {}",
            used.run_id,
            used.workspace_id.as_deref().unwrap_or("none"),
            used.reason
        );
    }
}

fn apply_git_host_access_with<F>(
    command: &mut Command,
    args: &SpawnOneArgs<'_>,
    token_for: F,
) -> Option<HostTokenUse>
where
    F: FnOnce(Option<&str>) -> Option<String>,
{
    if args.blocks_push {
        apply_push_block(command);
        return None;
    }
    if args.is_auto_child {
        apply_push_block_config(command, AUTO_CHILD_PUSH_BLOCK_URL);
        remove_host_tokens(command);
        return None;
    }
    if !args.can_reach_pull_request {
        remove_host_tokens(command);
        return None;
    }
    let token = token_for(args.workspace_id)?;
    command.env("GH_TOKEN", &token);
    command.env("GITHUB_TOKEN", &token);
    Some(HostTokenUse {
        run_id: args.run_id.to_string(),
        workspace_id: args.workspace_id.map(str::to_string),
        reason: TOKEN_REASON_GOAL_REACHES_PULL_REQUEST,
    })
}

const CURSOR_RUN_CONFIG_UNAVAILABLE: &str = "cursor_run_config_unavailable";

fn is_cursor_agent(binary: &str) -> bool {
    std::path::Path::new(binary)
        .file_name()
        .and_then(|value| value.to_str())
        == Some("cursor-agent")
}

struct RunConfigDirForParams<'a> {
    binary: &'a str,
    cursor_max_mode: bool,
    is_force: bool,
    is_read_only: bool,
}

fn run_config_dir_for(
    RunConfigDirForParams {
        binary,
        cursor_max_mode,
        is_force,
        is_read_only,
    }: RunConfigDirForParams<'_>,
) -> Option<std::path::PathBuf> {
    if !is_cursor_agent(binary) {
        return None;
    }
    crate::cursor_config::run_config_dir(crate::cursor_config::RunConfigDirParams {
        is_max_mode: cursor_max_mode,
        is_force,
        is_read_only,
    })
}

type SpawnedTurn = (
    crate::proc::tree::Started,
    Vec<crate::worktree_writer::RunLeaseGuard>,
    crate::query_bridge::TurnProcess,
);

struct LeasedRun<'a> {
    run_id: &'a str,
    kind: crate::query_bridge::TurnKind,
    scope: crate::query_bridge::TurnScope,
    role: Option<String>,
}

fn spawn_leased_child(
    command: &mut Command,
    stdin: StdinMode,
    leases: &crate::worktree_writer::WriterLeaseRegistry,
    binding: Option<&WriterLeaseBinding>,
    write_set: Option<&crate::worktree_writer::WriteSetBinding>,
    LeasedRun {
        run_id,
        kind,
        scope,
        role,
    }: LeasedRun<'_>,
    on_exit: impl Fn(&str) + Send + Clone + 'static,
) -> Result<SpawnedTurn, TurnError> {
    let mut guards = Vec::new();
    if let Some(binding) = binding {
        guards.push(
            crate::worktree_writer::RunLeaseGuard::bind(
                leases,
                &binding.path,
                &binding.holder,
                &binding.token,
                run_id,
                on_exit.clone(),
            )
            .ok_or(TurnError::WriterLeaseNotOwned)?,
        );
    }
    if let Some(set) = write_set {
        guards.push(
            crate::worktree_writer::RunLeaseGuard::bind_set(
                leases,
                &set.holder,
                &set.entries,
                run_id,
                on_exit,
            )
            .ok_or(TurnError::WriterLeaseNotOwned)?,
        );
    }
    let (child, turn) = crate::query_bridge::spawn_turn(crate::query_bridge::SpawnTurnParams {
        kind,
        scope,
        role,
        spawn: || spawn_command(command, stdin),
    })?;
    Ok((child, guards, turn))
}

fn ensure_working_dir(dir: &str) -> Result<(), TurnError> {
    if std::path::Path::new(dir).is_dir() {
        return Ok(());
    }
    Err(TurnError::WorkingDirMissing(dir.to_string()))
}

fn read_only_hold_of(
    args: &SpawnOneArgs<'_>,
    custom_env: &[(String, String)],
) -> Result<crate::providers::read_only_hold::Hold, TurnError> {
    let own_config = custom_env
        .iter()
        .find(|(name, _)| name == crate::custom_provider::CONFIG_ENV)
        .map(|(_, value)| value.clone())
        .or_else(|| std::env::var(crate::custom_provider::CONFIG_ENV).ok());
    crate::providers::read_only_hold::read_only_hold(crate::providers::read_only_hold::HoldParams {
        binary: args.binary,
        permission_mode: args.permission_mode,
        working_dir: args.working_dir,
        opencode_config: own_config.as_deref(),
    })
    .map_err(TurnError::ReadOnlyUnheld)
}

fn spawn_one<E: TurnEmitter>(
    app: &E,
    registry: &ChildRegistry,
    backlog: &TurnBacklog,
    leases: &crate::worktree_writer::WriterLeaseRegistry,
    args: SpawnOneArgs<'_>,
) -> Result<String, TurnError> {
    ensure_working_dir(args.working_dir)?;
    if let Some(reason) = crate::providers::one_shell::start_refusal(args.binary) {
        return Err(TurnError::ShellMissing(reason));
    }
    let used_folder = match args.once_allows.is_empty() {
        true => None,
        false => UsedFolder::for_run(&std::env::temp_dir(), args.run_id),
    };
    let args = SpawnOneArgs {
        once_allows: used_folder.as_ref().map_or(&[], |_| args.once_allows),
        ..args
    };
    let program = args.acp_run.map_or(args.binary, |run| run.command.as_str());
    let mut command = crate::path_env::command(program);
    command.current_dir(args.working_dir);
    if let Some(run) = args.acp_run {
        command.args(&run.args);
    }
    crate::aux_spawn::scrub_nested_session_env(&mut command);
    crate::repo_trust::withhold_config_env(&mut command, program, Some(args.working_dir));
    let tag = crate::aux_spawn::tag_spawn(&mut command, crate::aux_spawn::SpawnKind::Turn);
    crate::process_group::isolate(&mut command);

    if let (Some(env_name), Some(cred_id)) = (args.api_key_env, args.credential_id) {
        if let Ok(Some(secret)) = crate::secrets::read(&format!("provider_credential.{cred_id}")) {
            command.env(env_name, secret);
        }
    }

    let custom_env = args
        .custom_run
        .map(crate::custom_provider::env_for)
        .unwrap_or_default();
    if let Some(problem) =
        crate::repo_trust::unheld_config_problem(program, std::path::Path::new(args.working_dir))
    {
        return Err(TurnError::ConfigWithheld(problem));
    }
    let hold = match args.acp_run {
        Some(_) => Default::default(),
        None => read_only_hold_of(&args, &custom_env)?,
    };
    command.envs(custom_env);
    command.envs(hold.env);
    for name in hold.env_off {
        command.env_remove(name);
    }

    crate::providers::launch_guard::apply_launch_guard_env(&mut command, args.launch_guard);
    apply_git_host_access(&mut command, &args);
    if crate::aux_spawn::is_copilot_binary(args.binary) {
        crate::aux_spawn::strip_tokens_copilot_refuses(&mut command);
    }

    crate::query_bridge::apply_turn_env(
        &mut command,
        crate::query_bridge::TurnBinding {
            workspace_id: args.workspace_id,
            session_id: args.session_id,
            mount_id: args.mount_id,
            run_id: Some(args.run_id),
        },
    );

    let prompt = turn_stdin(args.binary, &args);
    let mut cli_args = crate::codex_connectors::with_connectors_off(
        turn_args(args.binary, &args),
        &hold.codex_off,
    );
    let is_force = cli_args.iter().any(|arg| arg == "--force");
    let mcp_carry = crate::cursor_mcp_auth::carry_for(args.binary, args.working_dir);
    let can_enforce_mcp =
        !is_force && !crate::cursor_config::project_config_blocks_mcp_rules(args.working_dir);
    let mcp_run = match &mcp_carry {
        Some(carry) => Some(
            carry
                .begin(can_enforce_mcp)
                .map_err(|reason| TurnError::ConfigWithheld(reason.code().to_string()))?,
        ),
        None => None,
    };
    if is_cursor_agent(args.binary) {
        let directory = run_config_dir_for(RunConfigDirForParams {
            binary: args.binary,
            cursor_max_mode: args.cursor_max_mode,
            is_force,
            is_read_only: crate::providers::read_only_hold::is_read_only(args.permission_mode),
        })
        .ok_or_else(|| TurnError::ConfigWithheld(CURSOR_RUN_CONFIG_UNAVAILABLE.to_string()))?;
        command.env("CURSOR_CONFIG_DIR", directory);
    }
    crate::providers::cli_probe::ensure_config_withheld(program, &cli_args, Some(args.working_dir))
        .map_err(TurnError::ConfigWithheld)?;
    cli_args.extend(crate::providers::cli_probe::partial_output_args(
        args.binary,
    ));
    let trust = crate::providers::cli_probe::workspace_trust_args(
        args.binary,
        &cli_args,
        Some(args.working_dir),
    );
    cli_args.extend(trust);
    let Handover {
        args: cli_args,
        prompt,
        text_file,
    } = hand_over(HandOverParams {
        binary: args.binary,
        args: cli_args,
        prompt,
    })?;
    command.args(&cli_args);

    let event_app = app.clone();
    let event_holder = args
        .writer_lease
        .map(|binding| binding.holder.clone())
        .or_else(|| args.write_set_lease.map(|set| set.holder.clone()));
    let kind = match args.is_auto_child {
        true => crate::query_bridge::TurnKind::AutoChild,
        false => crate::query_bridge::TurnKind::HandStarted,
    };
    let (
        Spawned {
            live,
            stdin,
            stdout,
            stderr,
        },
        (lease_guards, turn_process),
    ) = spawn_tagged_with(
        SpawnTaggedParams {
            command: &mut command,
            tag: &tag,
            prompt,
            is_stdin_kept: args.acp_run.is_some(),
            session_id: args.session_id.map(str::to_string),
            mount_path: args.writer_lease.map(|binding| binding.path.clone()),
            owner: crate::proc::ledger::LedgerOwner {
                agent_id: args.agent_id.map(str::to_string),
                run_id: args.workflow_run_id.map(str::to_string),
                mount_id: args.mount_id.map(str::to_string),
            },
        },
        |command, stdin| {
            let (child, guards, turn) = spawn_leased_child(
                command,
                stdin,
                leases,
                args.writer_lease,
                args.write_set_lease,
                LeasedRun {
                    run_id: args.run_id,
                    kind,
                    scope: crate::query_bridge::TurnScope {
                        workspace_id: args.workspace_id.map(str::to_string),
                        session_id: args.session_id.map(str::to_string),
                        working_dir: crate::util::native_path::canonicalize(args.working_dir).ok(),
                    },
                    role: args.confined_role.map(str::to_string),
                },
                move |path: &str| {
                    if let Some(holder) = &event_holder {
                        event_app.emit_turn(
                            crate::worktree_writer::EVENT_NAME,
                            crate::worktree_writer::WriterLeaseEvent {
                                path: path.to_string(),
                                holder: holder.clone(),
                                reason: "exited",
                            },
                        );
                    }
                },
            )?;
            Ok::<_, TurnError>((child, (guards, turn)))
        },
    )?;
    backlog.open(args.run_id);
    register(registry, args.run_id, &live);
    let scope = args
        .session_id
        .map(|session_id| crate::live_work::WorkScope {
            session_id: session_id.to_string(),
            mount_id: args.mount_id.map(str::to_string),
        });
    crate::live_work::begin_run(args.run_id, args.binary);
    crate::live_work::mark(scope.as_ref());

    let helper_root = crate::proc::provider_helpers::install_root(args.binary);
    let app_clone = app.clone();
    let registry_clone = Arc::clone(registry);
    let backlog_clone = backlog.clone();
    let run_id_owned = args.run_id.to_string();

    let acp_turn = args.acp_run.map(|run| crate::acp::Turn {
        prompt: args.prompt.to_string(),
        cwd: args.working_dir.to_string(),
        permission_mode: args.permission_mode.to_string(),
        allowed_tools: args.allowed_tools.to_vec(),
        agent_name: run.name.clone(),
    });
    let stderr_activity = live.activity.clone();
    let stderr_handle = thread::spawn(move || capture_stderr(stderr, &stderr_activity));

    thread::spawn(move || {
        let sink = TurnSink {
            app: &app_clone,
            backlog: &backlog_clone,
            run_id: &run_id_owned,
            scope: scope.as_ref(),
        };
        let ((), exited) = run_to_exit(&live, &registry_clone, &run_id_owned, None, || {
            match (acp_turn, stdin) {
                (Some(turn), Some(stdin)) => crate::acp::drive(crate::acp::DriveParams {
                    sink: &sink,
                    live: &live,
                    stdin,
                    stdout,
                    turn,
                }),
                _ => forward_lines(&sink, &live, stdout, "agent"),
            }
        });
        let stderr_buf = stderr_handle.join().unwrap_or_default();
        if let Some(carry) = &mcp_carry {
            let _ = carry.sync_back();
        }
        drop(mcp_run);
        if !is_exiting() {
            let stopped = crate::proc::provider_helpers::without_provider_helpers(
                exited.stopped,
                helper_root.as_deref(),
            );
            if !stopped.is_empty() {
                sink.send(TurnEventPayload::Reaped { stopped });
            }
            sink.send(TurnEventPayload::End {
                exit_code: exited.code,
                stderr: stderr_buf,
            });
            backlog_clone.finish(&run_id_owned);
        }
        crate::live_work::end_run(&run_id_owned);
        drop(used_folder);
        drop(text_file);
        drop(lease_guards);
        drop(turn_process);
    });

    Ok(args.run_id.to_string())
}

fn claim_delivery(state: &TurnRegistry, args: &SpawnArgs) -> Result<(), TurnError> {
    let Some(delivery_id) = args.delivery_id.as_deref() else {
        return Ok(());
    };
    let live = lock_or_recover(&state.0);
    match state.2.claim(delivery_id, &args.run_id, |run_id| {
        live.contains_key(run_id)
    }) {
        DeliveryClaim::Claimed => Ok(()),
        DeliveryClaim::Duplicate(run_id) => Err(TurnError::DeliveryDuplicate(run_id)),
    }
}

fn check_admission(conn: &Connection, args: &SpawnArgs) -> Result<(), TurnError> {
    let lost = || TurnError::AdmissionLost(args.run_id.clone());
    let agent_id = args.agent_id.as_deref().ok_or_else(lost)?;
    let held: Option<String> = conn
        .query_row(
            "SELECT run_id FROM turn_admissions WHERE agent_id = ?1",
            [agent_id],
            |row| row.get(0),
        )
        .optional()
        .map_err(|error| TurnError::Io(std::io::Error::other(error.to_string())))?;
    if held.as_deref() != Some(args.run_id.as_str()) {
        return Err(lost());
    }
    Ok(())
}

fn admit_checked(
    conn: &Connection,
    spawning: &SpawningRuns,
    args: &SpawnArgs,
) -> Result<SpawningGuard, TurnError> {
    check_admission(conn, args)?;
    Ok(spawning.hold(&args.run_id))
}

fn admit_spawn(
    app: &AppHandle,
    state: &TurnRegistry,
    args: &SpawnArgs,
) -> Result<SpawningGuard, TurnError> {
    if !args.has_admission {
        return Ok(state.4.hold(&args.run_id));
    }
    let Some(database) = app.try_state::<crate::db::Db>() else {
        return Err(TurnError::AdmissionLost(args.run_id.clone()));
    };
    let conn = lock_or_recover(&database.0);
    admit_checked(&conn, &state.4, args)
}

#[tauri::command]
pub fn turn_launch_id() -> String {
    crate::boot_breadcrumb::launch_id().to_string()
}

fn release_delivery(state: &TurnRegistry, args: &SpawnArgs) {
    if let Some(delivery_id) = args.delivery_id.as_deref() {
        state.2.release(delivery_id, &args.run_id);
    }
}

#[tauri::command]
pub async fn turn_delivery_lookup(
    state: State<'_, TurnRegistry>,
    delivery_id: String,
) -> Result<Option<DeliveryRun>, TurnError> {
    let live = lock_or_recover(&state.0);
    Ok(state
        .2
        .lookup(&delivery_id, |run_id| live.contains_key(run_id)))
}

#[tauri::command]
pub async fn turn_spawn(app: AppHandle, args: SpawnArgs) -> Result<String, TurnError> {
    tauri::async_runtime::spawn_blocking(move || spawn_turn(&app, args))
        .await
        .map_err(|error| TurnError::Io(std::io::Error::other(error.to_string())))?
}

fn spawn_turn(app: &AppHandle, args: SpawnArgs) -> Result<String, TurnError> {
    crate::live_work::start_pulse(app);
    let state = app.state::<TurnRegistry>();
    let leases = app.state::<crate::worktree_writer::WriterLeases>();
    let binary = args.binary.as_deref().unwrap_or("claude");
    if args.is_auto_child {
        crate::providers::cli_probe::ensure_auto_child(binary, args.confined_role.as_deref())
            .map_err(TurnError::ConfinementUnproven)?;
    }
    if let Some(role) = args.confined_role.as_deref() {
        crate::providers::cli_probe::ensure_confinement(binary, role)
            .map_err(TurnError::ConfinementUnproven)?;
    }
    if let Some(guard) = args.launch_guard.as_ref() {
        crate::providers::launch_guard::ensure_launch_guard(guard)
            .map_err(TurnError::ConfinementUnproven)?;
    }
    let permission_mode = args
        .permission_mode
        .as_deref()
        .unwrap_or("default")
        .to_string();

    let claude_mcp_config = match crate::providers::cli_args::Cli::of_binary(binary) {
        Some(crate::providers::cli_args::Cli::Claude)
            if args.custom_run.is_none() && args.acp_run.is_none() =>
        {
            crate::mcp_claude_config::run_config_for(&args.working_dir)
        }
        _ => None,
    };
    let _spawning = admit_spawn(app, &state, &args)?;
    enter_folder(&state, &leases.0, &args)?;
    if state.4.is_stopped(&args.run_id) {
        return Err(TurnError::Stopped);
    }
    claim_delivery(&state, &args)?;
    let spawned = spawn_one(
        app,
        &state.0,
        &state.1,
        &leases.0,
        SpawnOneArgs {
            run_id: &args.run_id,
            binary,
            model: &args.model,
            working_dir: &args.working_dir,
            writable_roots: &args.writable_roots,
            read_roots: &args.read_roots,
            query_socket_directory: match crate::query_bridge::is_serving() {
                true => crate::query_bridge::socket_directory().and_then(|path| path.to_str()),
                false => None,
            },
            prompt: &args.prompt,
            permission_mode: &permission_mode,
            allowed_tools: &args.allowed_tools,
            once_allows: &args.once_allows,
            disallowed_tools: &args.disallowed_tools,
            resume_session_id: args.resume_session_id.as_deref(),
            system_prompt: args.system_prompt.as_deref(),
            effort: args.effort.as_deref(),
            api_key_env: args.api_key_env.as_deref(),
            credential_id: args.credential_id.as_deref(),
            custom_run: args.custom_run.as_ref(),
            acp_run: args.acp_run.as_ref(),
            workspace_id: args.workspace_id.as_deref(),
            session_id: args.session_id.as_deref(),
            mount_id: args.mount_id.as_deref(),
            agent_id: args.agent_id.as_deref(),
            workflow_run_id: args.workflow_run_id.as_deref(),
            cursor_max_mode: args.cursor_max_mode,
            writer_lease: args.writer_lease.as_ref(),
            write_set_lease: args.write_set_lease.as_ref(),
            confined_role: args.confined_role.as_deref(),
            blocks_push: args.blocks_push,
            is_auto_child: args.is_auto_child,
            can_reach_pull_request: args.can_reach_pull_request,
            excludes_tmp: args.excludes_tmp,
            is_attachment_read_needed: args.is_attachment_read_needed,
            launch_guard: args.launch_guard.as_ref(),
            role_tools: args.role_tools.as_ref(),
            claude_mcp_config: claude_mcp_config.as_deref().and_then(|path| path.to_str()),
        },
    );
    if spawned.is_err() {
        release_delivery(&state, &args);
        return spawned;
    }
    if state.4.is_stopped(&args.run_id) {
        crate::logging::note_failure(
            "late stop",
            cancel_run(&state.0, &args.run_id).map_err(|error| error.to_string()),
        );
    }
    spawned
}

#[tauri::command]
pub async fn turn_list_live(state: State<'_, TurnRegistry>) -> Result<Vec<String>, TurnError> {
    Ok(lock_or_recover(&state.0).keys().cloned().collect())
}

pub(crate) fn running_turns(registry: &TurnRegistry) -> Vec<LiveTurn> {
    lock_or_recover(&registry.0)
        .iter()
        .map(|(run_id, live)| LiveTurn {
            run_id: run_id.clone(),
            pid: live.pid,
            output_idle: live.activity.idle_for(),
        })
        .collect()
}

pub(crate) async fn measure_quiet(
    registry: &TurnRegistry,
    turns: &[LiveTurn],
) -> Result<Vec<TurnQuiet>, TurnError> {
    if turns.is_empty() {
        return Ok(Vec::new());
    }
    let trees: Vec<crate::proc::tree::Tree> = lock_or_recover(&registry.0)
        .values()
        .map(|live| live.tree().clone())
        .collect();
    let cpus =
        tauri::async_runtime::spawn_blocking(move || crate::proc::tree::processor_time_of(&trees))
            .await
            .map_err(|error| TurnError::Io(std::io::Error::other(error)))?;
    Ok(registry.3.measure(turns, &cpus, std::time::Instant::now()))
}

#[tauri::command]
pub async fn turn_quiet(state: State<'_, TurnRegistry>) -> Result<Vec<TurnQuiet>, TurnError> {
    let turns = running_turns(&state);
    measure_quiet(&state, &turns).await
}

#[tauri::command]
pub async fn turn_attach(
    state: State<'_, TurnRegistry>,
    run_id: String,
    after_seq: u64,
) -> Result<Option<AttachSnapshot>, TurnError> {
    Ok(state.1.snapshot(&run_id, after_seq))
}

#[tauri::command]
pub async fn turn_release(state: State<'_, TurnRegistry>, run_id: String) -> Result<(), TurnError> {
    state.1.release(&run_id);
    Ok(())
}

#[tauri::command]
pub async fn turn_cancel(state: State<'_, TurnRegistry>, run_id: String) -> Result<(), TurnError> {
    stop_turn(&state, &run_id)
}

fn stop_turn(state: &TurnRegistry, run_id: &str) -> Result<(), TurnError> {
    let was_waiting = state.4.stop(run_id);
    match cancel_run(&state.0, run_id) {
        Err(TurnError::NotFound(_)) if was_waiting => Ok(()),
        done => done,
    }
}

fn cancel_run(registry: &ChildRegistry, run_id: &str) -> Result<(), TurnError> {
    let live = lock_or_recover(registry)
        .get(run_id)
        .cloned()
        .ok_or_else(|| TurnError::NotFound(run_id.to_string()))?;

    live.kill();
    Ok(())
}

#[derive(Debug, PartialEq, Eq)]
pub(crate) enum CappedLine {
    Line,
    Eof,
    Overflow,
}

pub(crate) fn read_capped_line<R: BufRead>(
    reader: &mut R,
    buf: &mut Vec<u8>,
    cap: usize,
) -> std::io::Result<CappedLine> {
    buf.clear();
    loop {
        let available = match reader.fill_buf() {
            Ok(available) => available,
            Err(err) if err.kind() == std::io::ErrorKind::Interrupted => continue,
            Err(err) => return Err(err),
        };
        if available.is_empty() {
            if buf.is_empty() {
                return Ok(CappedLine::Eof);
            }
            strip_line_ending(buf);
            return Ok(CappedLine::Line);
        }
        let newline = available.iter().position(|byte| *byte == b'\n');
        let content = newline.unwrap_or(available.len());
        if buf.len() + content > cap {
            return Ok(CappedLine::Overflow);
        }
        let consumed = newline.map_or(available.len(), |index| index + 1);
        buf.extend_from_slice(&available[..consumed]);
        reader.consume(consumed);
        if newline.is_some() {
            strip_line_ending(buf);
            return Ok(CappedLine::Line);
        }
    }
}

fn strip_line_ending(buf: &mut Vec<u8>) {
    while matches!(buf.last(), Some(b'\n') | Some(b'\r')) {
        buf.pop();
    }
}

pub(crate) trait EventSink {
    fn send(&self, event: TurnEventPayload);
}

struct TurnSink<'a, E: TurnEmitter> {
    app: &'a E,
    backlog: &'a TurnBacklog,
    run_id: &'a str,
    scope: Option<&'a crate::live_work::WorkScope>,
}

impl<E: TurnEmitter> EventSink for TurnSink<'_, E> {
    fn send(&self, event: TurnEventPayload) {
        if is_exiting() && !matches!(event, TurnEventPayload::Line { .. }) {
            return;
        }
        let is_work_change = match &event {
            TurnEventPayload::Line { line } => crate::live_work::track_line(self.run_id, line),
            _ => true,
        };
        let seq = self.backlog.record(self.run_id, event.clone());
        if is_work_change {
            crate::live_work::mark(self.scope);
        }
        self.app.emit_turn(
            EVENT_NAME,
            TurnEventEnvelope {
                run_id: self.run_id.to_string(),
                seq,
                event,
            },
        );
    }
}

pub(crate) fn forward_lines<S: EventSink>(
    sink: &S,
    live: &LiveChild,
    stdout: ChildStdout,
    subject: &str,
) {
    let mut reader = BufReader::new(stdout);
    let mut buf: Vec<u8> = Vec::new();
    loop {
        match read_capped_line(&mut reader, &mut buf, MAX_TURN_LINE_BYTES) {
            Ok(CappedLine::Eof) => break,
            Ok(CappedLine::Line) => {
                live.activity.touch();
                let line: Arc<str> = Arc::from(String::from_utf8_lossy(&buf));
                sink.send(TurnEventPayload::Line { line });
            }
            Ok(CappedLine::Overflow) => {
                sink.send(TurnEventPayload::Error {
                    message: format!(
                        "{subject} output line exceeded {}",
                        format_limit(MAX_TURN_LINE_BYTES as u64)
                    ),
                });
                live.tree().terminate();
                break;
            }
            Err(err) => {
                sink.send(TurnEventPayload::Error {
                    message: err.to_string(),
                });
                break;
            }
        }
    }
}

fn capture_stderr(stderr: ChildStderr, activity: &Activity) -> String {
    drain_tail_active(stderr, MAX_STDERR_BYTES, activity)
}

#[cfg(all(test, unix))]
mod fake_cli_tests;

#[cfg(all(test, unix))]
mod argv_fixture_tests;

#[cfg(all(test, unix))]
mod acp_agent_tests;

#[cfg(test)]
mod wire_shape;

#[cfg(test)]
mod tests {
    use super::*;

    fn spawn_args(run_id: &str, delivery_id: Option<&str>) -> SpawnArgs {
        serde_json::from_value(serde_json::json!({
            "runId": run_id,
            "model": "sonnet",
            "workingDir": "/repo/one",
            "prompt": "go",
            "deliveryId": delivery_id,
        }))
        .expect("spawn args")
    }

    #[cfg(unix)]
    struct CountingSink(std::cell::Cell<usize>);

    #[cfg(unix)]
    impl EventSink for CountingSink {
        fn send(&self, _event: TurnEventPayload) {
            self.0.set(self.0.get() + 1);
        }
    }

    #[cfg(unix)]
    #[test]
    fn every_line_of_output_counts_as_a_sign_of_life() {
        let mut child = std::process::Command::new("sh")
            .args(["-c", "printf 'one\\ntwo\\n'"])
            .stdout(std::process::Stdio::piped())
            .spawn()
            .expect("spawn sh");
        let stdout = child.stdout.take().expect("stdout pipe");
        let live = LiveChild::new(child);
        std::thread::sleep(std::time::Duration::from_millis(200));
        assert!(live.activity.idle_for() >= std::time::Duration::from_millis(150));
        let sink = CountingSink(std::cell::Cell::new(0));

        forward_lines(&sink, &live, stdout, "agent");

        assert_eq!(sink.0.get(), 2);
        assert!(live.activity.idle_for() < std::time::Duration::from_millis(150));
    }

    #[test]
    fn a_second_run_of_the_same_delivery_is_refused_with_the_first_run_id() {
        let registry = TurnRegistry::new();
        claim_delivery(&registry, &spawn_args("run-1", Some("delivery-1"))).expect("first claim");
        let second = claim_delivery(&registry, &spawn_args("run-2", Some("delivery-1")));
        match second {
            Err(TurnError::DeliveryDuplicate(run_id)) => assert_eq!(run_id, "run-1"),
            other => panic!("expected a duplicate, got {other:?}"),
        }
        let found = registry.2.lookup("delivery-1", |_| false);
        assert_eq!(found.map(|run| run.run_id), Some("run-1".to_string()));
    }

    #[test]
    fn a_stop_while_an_agent_waits_for_a_commit_keeps_it_from_starting() {
        let folder = std::env::temp_dir().join(format!(
            "goodboy-stop-waiting-{}-{}",
            std::process::id(),
            crate::util::now_nanos()
        ));
        std::fs::create_dir_all(folder.join(".git")).unwrap();
        let folder = folder.to_string_lossy().into_owned();
        let leases = crate::worktree_writer::WriterLeases::new().0;
        let lease = crate::worktree_writer::acquire_lease(&leases, &folder, "person-commit", None);
        let registry = TurnRegistry::new();
        let args: SpawnArgs = serde_json::from_value(serde_json::json!({
            "runId": "run-1",
            "model": "sonnet",
            "workingDir": folder,
            "prompt": "go",
            "agentId": "agent-1",
            "isFolderWriter": true,
        }))
        .unwrap();
        let _spawning = registry.4.hold(&args.run_id);

        std::thread::scope(|scope| {
            let waiting = scope.spawn(|| enter_folder(&registry, &leases, &args));
            std::thread::sleep(std::time::Duration::from_millis(200));
            let stopped = stop_turn(&registry, "run-1");
            crate::worktree_writer::release_lease(
                &leases,
                &folder,
                "person-commit",
                lease.token.as_deref(),
            );
            let entered = waiting.join().unwrap();
            assert!(stopped.is_ok(), "{stopped:?}");
            assert!(matches!(entered, Err(TurnError::Stopped)), "{entered:?}");
        });
    }

    fn admitted_args(run_id: &str) -> SpawnArgs {
        serde_json::from_value(serde_json::json!({
            "runId": run_id,
            "model": "sonnet",
            "workingDir": "/repo/one",
            "prompt": "go",
            "agentId": "agent-1",
            "hasAdmission": true,
        }))
        .expect("spawn args")
    }

    fn admission_db() -> Connection {
        let conn = crate::test_support::migrated_connection();
        conn.execute_batch(
            "INSERT INTO workspaces (id, slug, name, created_at, updated_at)
               VALUES ('w1', '/tmp/harborline', 'Harborline', 1, 1);
             INSERT INTO sessions (id, workspace_id, goal, state_kind, created_at, updated_at)
               VALUES ('s1', 'w1', 'Northwind', 'idle', 1, 1);
             INSERT INTO agents (id, session_id, ordinal, name, status, provider_run_id)
               VALUES ('agent-1', 's1', 0, 'implementer', 'running', 'run-1');",
        )
        .expect("seed agent");
        conn
    }

    fn claim(conn: &Connection, run_id: &str) {
        conn.execute(
            "INSERT INTO turn_admissions
               (id, agent_id, run_id, owner_launch, claimed_at, created_at, updated_at)
             VALUES ('agent-1', 'agent-1', ?1, 'launch-1', 1, 1, 1)",
            [run_id],
        )
        .expect("claim");
    }

    #[test]
    fn a_spawn_with_its_admission_starts() {
        let conn = admission_db();
        claim(&conn, "run-1");
        check_admission(&conn, &admitted_args("run-1")).expect("admitted");
    }

    #[test]
    fn a_spawn_whose_admission_was_cleared_or_taken_is_refused() {
        let conn = admission_db();
        let cleared = check_admission(&conn, &admitted_args("run-1"));
        assert!(matches!(cleared, Err(TurnError::AdmissionLost(run)) if run == "run-1"));
        claim(&conn, "run-2");
        let taken = check_admission(&conn, &admitted_args("run-1"));
        assert!(matches!(taken, Err(TurnError::AdmissionLost(_))));
    }

    #[cfg(unix)]
    fn stop_unless_live(conn: &Connection) -> usize {
        conn.execute(
            "UPDATE agents SET status = 'stopped'
             WHERE id = 'agent-1' AND status = 'running' AND NOT turn_is_live(provider_run_id)",
            [],
        )
        .expect("cleanup")
    }

    #[cfg(unix)]
    #[test]
    fn a_cleanup_between_the_admission_check_and_the_exit_never_stops_the_run() {
        let conn = admission_db();
        claim(&conn, "run-1");
        let registry = TurnRegistry::new();
        let turns = registry.live_turns();
        crate::turn_live::define_with(&conn, move |run_id| turns.is_live(run_id)).expect("define");

        let spawning =
            admit_checked(&conn, &registry.4, &admitted_args("run-1")).expect("admitted");
        conn.execute("DELETE FROM turn_admissions WHERE agent_id = 'agent-1'", [])
            .expect("expired cleanup");
        assert_eq!(stop_unless_live(&conn), 0);

        let child = std::process::Command::new("sh")
            .args(["-c", "exit 0"])
            .spawn()
            .expect("spawn sh");
        register(&registry.0, "run-1", &LiveChild::new(child));
        drop(spawning);
        assert_eq!(stop_unless_live(&conn), 0);

        lock_or_recover(&registry.0).remove("run-1");
        assert_eq!(stop_unless_live(&conn), 1);
    }

    #[test]
    fn a_spawn_without_a_delivery_id_is_never_refused() {
        let registry = TurnRegistry::new();
        claim_delivery(&registry, &spawn_args("run-1", None)).expect("no delivery");
        claim_delivery(&registry, &spawn_args("run-2", None)).expect("no delivery");
    }

    #[test]
    fn a_spawn_that_failed_gives_its_delivery_back() {
        let registry = TurnRegistry::new();
        let first = spawn_args("run-1", Some("delivery-1"));
        claim_delivery(&registry, &first).expect("first claim");
        release_delivery(&registry, &first);
        claim_delivery(&registry, &spawn_args("run-2", Some("delivery-1"))).expect("claim again");
    }

    #[test]
    fn spawn_refuses_a_writer_without_an_owned_lease() {
        let leases = crate::worktree_writer::WriterLeases::new();
        let binding = WriterLeaseBinding {
            path: "/repo/one".to_string(),
            holder: "agent-1".to_string(),
            token: "stale-token".to_string(),
        };
        let mut command = Command::new("/bin/echo");
        let result = spawn_leased_child(
            &mut command,
            StdinMode::Null,
            &leases.0,
            Some(&binding),
            None,
            LeasedRun {
                run_id: "run-1",
                kind: crate::query_bridge::TurnKind::HandStarted,
                scope: crate::query_bridge::TurnScope {
                    workspace_id: Some("ws-acme".to_string()),
                    session_id: Some("session-acme".to_string()),
                    working_dir: None,
                },
                role: None,
            },
            |_| {},
        );
        assert!(matches!(result, Err(TurnError::WriterLeaseNotOwned)));
    }

    #[cfg(unix)]
    fn git_at(dir: &std::path::Path, args: &[&str], is_blocked: bool) -> std::process::Output {
        let mut command = Command::new("git");
        command
            .current_dir(dir)
            .args(args)
            .env("GIT_CONFIG_NOSYSTEM", "1")
            .env("GIT_CONFIG_GLOBAL", "/dev/null")
            .env("GIT_TERMINAL_PROMPT", "0")
            .env_remove("GIT_CONFIG_COUNT");
        if is_blocked {
            apply_push_block_config(&mut command, AUTO_CHILD_PUSH_BLOCK_URL);
        }
        command.output().expect("run git")
    }

    #[test]
    #[cfg(unix)]
    fn the_auto_child_push_block_fails_a_real_push_to_every_remote_and_url() {
        let root = std::env::temp_dir().join(format!(
            "goodboy-push-block-{}-{}",
            std::process::id(),
            std::time::SystemTime::now()
                .duration_since(std::time::UNIX_EPOCH)
                .map(|elapsed| elapsed.as_nanos())
                .unwrap_or_default()
        ));
        let repo = root.join("ledger-core");
        let bare = root.join("ledger-core.git");
        std::fs::create_dir_all(&repo).unwrap();
        let bare_path = bare.to_str().unwrap();
        assert!(git_at(&root, &["init", "-q", "--bare", bare_path], false)
            .status
            .success());
        for args in [
            vec!["init", "-q", "-b", "main"],
            vec!["config", "user.email", "test@example.com"],
            vec!["config", "user.name", "Northwind"],
            vec!["commit", "-q", "--allow-empty", "-m", "one"],
            vec![
                "remote",
                "add",
                "origin",
                "https://example.invalid/acme/ledger-core.git",
            ],
            vec![
                "remote",
                "add",
                "upstream",
                "git@example.invalid:acme/ledger-core.git",
            ],
        ] {
            assert!(git_at(&repo, &args, false).status.success(), "{args:?}");
        }

        for args in [
            vec!["push", "origin", "HEAD:refs/heads/main"],
            vec!["push", "upstream", "HEAD:refs/heads/main"],
            vec![
                "push",
                "https://example.invalid/acme/notify-relay.git",
                "HEAD:refs/heads/main",
            ],
            vec![
                "push",
                "ssh://git@example.invalid/acme/notify-relay.git",
                "HEAD:refs/heads/main",
            ],
            vec![
                "push",
                "git://example.invalid/acme/notify-relay.git",
                "HEAD:refs/heads/main",
            ],
        ] {
            let pushed = git_at(&repo, &args, true);
            let stderr = String::from_utf8_lossy(&pushed.stderr);
            assert!(!pushed.status.success(), "{args:?}");
            assert!(stderr.contains("goodboy-blocked"), "{args:?}: {stderr}");
        }
        assert!(!git_at(&repo, &["push"], true).status.success());
        assert!(
            git_at(
                &repo,
                &["push", "-q", bare_path, "HEAD:refs/heads/main"],
                false
            )
            .status
            .success(),
            "the same push without the block goes through"
        );
        let _ = std::fs::remove_dir_all(&root);
    }

    #[test]
    #[cfg(unix)]
    fn shutdown_kills_live_turns() {
        use crate::live_child::test_support::{
            assert_waiter_returns, register_sleeping, spawn_waiter,
        };
        let registry = TurnRegistry::new();
        let live = register_sleeping(&registry.0, "run-1");
        let waiter = spawn_waiter(&registry.0, "run-1", &live);

        shutdown(&registry);

        assert_waiter_returns(
            waiter,
            std::time::Duration::from_secs(2),
            "shutdown left the turn running",
        );
        assert!(registry.0.lock().unwrap().is_empty());
    }

    #[test]
    fn capped_line_reads_lines_and_strips_crlf() {
        let mut reader: &[u8] = b"first\r\nsecond\nlast";
        let mut buf = Vec::new();
        assert_eq!(
            read_capped_line(&mut reader, &mut buf, 64).unwrap(),
            CappedLine::Line
        );
        assert_eq!(buf, b"first");
        assert_eq!(
            read_capped_line(&mut reader, &mut buf, 64).unwrap(),
            CappedLine::Line
        );
        assert_eq!(buf, b"second");
        assert_eq!(
            read_capped_line(&mut reader, &mut buf, 64).unwrap(),
            CappedLine::Line
        );
        assert_eq!(buf, b"last");
        assert_eq!(
            read_capped_line(&mut reader, &mut buf, 64).unwrap(),
            CappedLine::Eof
        );
    }

    #[test]
    fn capped_line_keeps_non_utf8_bytes() {
        let mut reader: &[u8] = b"a\xffb\n";
        let mut buf = Vec::new();
        assert_eq!(
            read_capped_line(&mut reader, &mut buf, 64).unwrap(),
            CappedLine::Line
        );
        assert_eq!(String::from_utf8_lossy(&buf), "a\u{fffd}b");
    }

    #[test]
    fn capped_line_accepts_exactly_the_cap_and_refuses_one_more() {
        let mut exact: &[u8] = b"abcd\n";
        let mut buf = Vec::new();
        assert_eq!(
            read_capped_line(&mut exact, &mut buf, 4).unwrap(),
            CappedLine::Line
        );
        let mut over: &[u8] = b"abcde\n";
        assert_eq!(
            read_capped_line(&mut over, &mut buf, 4).unwrap(),
            CappedLine::Overflow
        );
    }

    #[test]
    fn capped_line_counts_across_buffer_refills() {
        let source: &[u8] = b"abcdefgh\n";
        let mut reader = BufReader::with_capacity(2, source);
        let mut buf = Vec::new();
        assert_eq!(
            read_capped_line(&mut reader, &mut buf, 7).unwrap(),
            CappedLine::Overflow
        );
        let mut reader = BufReader::with_capacity(2, source);
        assert_eq!(
            read_capped_line(&mut reader, &mut buf, 8).unwrap(),
            CappedLine::Line
        );
        assert_eq!(buf, b"abcdefgh");
    }

    #[test]
    fn a_missing_working_folder_is_a_typed_error() {
        let dir = std::env::temp_dir().join("goodboy-ledger-core-gone");
        let _ = std::fs::remove_dir_all(&dir);
        let error = ensure_working_dir(dir.to_str().unwrap()).unwrap_err();
        assert_eq!(error.kind(), "working_dir_missing");
        assert!(error.to_string().contains("goodboy-ledger-core-gone"));
        std::fs::create_dir_all(&dir).unwrap();
        assert!(ensure_working_dir(dir.to_str().unwrap()).is_ok());
        std::fs::remove_dir_all(&dir).unwrap();
    }

    #[test]
    fn turn_registry_default_is_empty() {
        let registry = TurnRegistry::new();
        let map = registry.0.lock().unwrap();
        assert!(map.is_empty());
    }

    #[test]
    fn spawn_one_args_fields_accessible() {
        let allowed: Vec<String> = vec!["Bash".to_string()];
        let disallowed: Vec<String> = vec![];
        let args = SpawnOneArgs {
            run_id: "run-1",
            binary: "echo",
            model: "claude-3",
            working_dir: "/tmp",
            writable_roots: &[],
            read_roots: &[],
            query_socket_directory: Some("/tmp/goodboy-query"),
            prompt: "hello",
            permission_mode: "default",
            allowed_tools: &allowed,
            once_allows: &[],
            disallowed_tools: &disallowed,
            resume_session_id: None,
            system_prompt: None,
            effort: None,
            api_key_env: None,
            credential_id: None,
            custom_run: None,
            acp_run: None,
            workspace_id: None,
            session_id: None,
            mount_id: None,
            agent_id: None,
            workflow_run_id: None,
            cursor_max_mode: false,
            writer_lease: None,
            write_set_lease: None,
            confined_role: None,
            blocks_push: false,
            is_auto_child: false,
            can_reach_pull_request: false,
            excludes_tmp: false,
            is_attachment_read_needed: false,
            launch_guard: None,
            role_tools: None,
            claude_mcp_config: None,
        };
        assert_eq!(args.run_id, "run-1");
        assert_eq!(args.binary, "echo");
        assert_eq!(args.allowed_tools, &["Bash".to_string()]);
    }

    fn make_args<'a>(
        resume: Option<&'a str>,
        system_prompt: Option<&'a str>,
        empty: &'a [String],
    ) -> SpawnOneArgs<'a> {
        SpawnOneArgs {
            run_id: "run-1",
            binary: "claude",
            model: "claude-3",
            working_dir: "/mock/payments-api",
            writable_roots: empty,
            read_roots: empty,
            query_socket_directory: Some("/tmp/goodboy-query"),
            prompt: "hi",
            permission_mode: "bypassPermissions",
            allowed_tools: empty,
            once_allows: empty,
            disallowed_tools: empty,
            resume_session_id: resume,
            system_prompt,
            effort: None,
            api_key_env: None,
            credential_id: None,
            custom_run: None,
            acp_run: None,
            workspace_id: None,
            session_id: None,
            mount_id: None,
            agent_id: None,
            workflow_run_id: None,
            cursor_max_mode: false,
            writer_lease: None,
            write_set_lease: None,
            confined_role: None,
            blocks_push: false,
            is_auto_child: false,
            can_reach_pull_request: false,
            excludes_tmp: false,
            is_attachment_read_needed: false,
            launch_guard: None,
            role_tools: None,
            claude_mcp_config: None,
        }
    }

    fn git_host_run<F>(
        args: &SpawnOneArgs<'_>,
        token_for: F,
    ) -> (
        std::collections::BTreeMap<String, Option<String>>,
        Option<HostTokenUse>,
    )
    where
        F: FnOnce(Option<&str>) -> Option<String>,
    {
        let mut command = Command::new("claude");
        let token_use = apply_git_host_access_with(&mut command, args, token_for);
        let env = command
            .get_envs()
            .map(|(key, value)| {
                (
                    key.to_string_lossy().into_owned(),
                    value.map(|value| value.to_string_lossy().into_owned()),
                )
            })
            .collect();
        (env, token_use)
    }

    fn git_host_env<F>(
        args: &SpawnOneArgs<'_>,
        token_for: F,
    ) -> std::collections::BTreeMap<String, Option<String>>
    where
        F: FnOnce(Option<&str>) -> Option<String>,
    {
        git_host_run(args, token_for).0
    }

    fn no_token_lookup(_: Option<&str>) -> Option<String> {
        panic!("a turn that strips the host tokens never reads one");
    }

    fn assert_push_blocked_without_host_tokens(
        env: &std::collections::BTreeMap<String, Option<String>>,
        url: &str,
    ) {
        assert_eq!(env["GIT_CONFIG_COUNT"].as_deref(), Some("7"));
        assert_eq!(
            env["GIT_CONFIG_KEY_0"].as_deref(),
            Some("remote.origin.pushurl")
        );
        assert_eq!(env["GIT_CONFIG_VALUE_0"].as_deref(), Some(url));
        assert_eq!(
            env["GIT_CONFIG_KEY_1"].as_deref(),
            Some("remote.pushDefault")
        );
        assert_eq!(
            env["GIT_CONFIG_VALUE_1"].as_deref(),
            Some("goodboy-blocked")
        );
        for name in HOST_TOKEN_ENV {
            assert_eq!(env.get(*name), Some(&None), "{name} stays in the env");
        }
    }

    #[test]
    fn a_turn_whose_goal_reaches_a_pull_request_gets_the_workspace_token_and_logs_the_use() {
        let empty: Vec<String> = vec![];
        let mut args = make_args(None, None, &empty);
        args.workspace_id = Some("ws-harborline");
        args.can_reach_pull_request = true;
        let mut asked = None;
        let (env, token_use) = git_host_run(&args, |workspace_id| {
            asked = workspace_id.map(str::to_string);
            Some("harborline-token".to_string())
        });

        assert_eq!(asked.as_deref(), Some("ws-harborline"));
        assert_eq!(env["GH_TOKEN"].as_deref(), Some("harborline-token"));
        assert_eq!(env["GITHUB_TOKEN"].as_deref(), Some("harborline-token"));
        assert_eq!(env.len(), 2);
        let used = token_use.expect("a use record");
        assert_eq!(used.run_id, "run-1");
        assert_eq!(used.workspace_id.as_deref(), Some("ws-harborline"));
        assert_eq!(used.reason, TOKEN_REASON_GOAL_REACHES_PULL_REQUEST);
        assert!(!format!("{used:?}").contains("harborline-token"));
    }

    #[test]
    fn a_turn_that_cannot_reach_a_pull_request_strips_every_host_token_and_reads_none() {
        let empty: Vec<String> = vec![];
        let mut args = make_args(None, None, &empty);
        args.workspace_id = Some("ws-harborline");
        let (env, token_use) = git_host_run(&args, no_token_lookup);

        assert!(token_use.is_none());
        assert_eq!(env.len(), HOST_TOKEN_ENV.len());
        for name in HOST_TOKEN_ENV {
            assert_eq!(env.get(*name), Some(&None), "{name} is removed");
        }
    }

    #[test]
    fn a_turn_that_reaches_a_pull_request_without_a_workspace_token_leaves_the_env_as_is() {
        let empty: Vec<String> = vec![];
        let mut args = make_args(None, None, &empty);
        args.can_reach_pull_request = true;
        let (env, token_use) = git_host_run(&args, |_| None);

        assert!(env.is_empty());
        assert!(token_use.is_none());
    }

    #[test]
    fn an_auto_child_turn_blocks_push_and_strips_every_host_token() {
        let empty: Vec<String> = vec![];
        let mut args = make_args(None, None, &empty);
        args.workspace_id = Some("ws-harborline");
        args.is_auto_child = true;
        args.can_reach_pull_request = true;
        let env = git_host_env(&args, no_token_lookup);

        assert_push_blocked_without_host_tokens(&env, AUTO_CHILD_PUSH_BLOCK_URL);
    }

    #[test]
    fn a_chat_turn_blocks_push_and_strips_every_host_token() {
        let empty: Vec<String> = vec![];
        let mut args = make_args(None, None, &empty);
        args.blocks_push = true;
        args.can_reach_pull_request = true;
        let env = git_host_env(&args, no_token_lookup);

        assert_push_blocked_without_host_tokens(&env, PUSH_BLOCK_URL);
    }

    #[test]
    fn a_turn_that_blocks_push_wins_over_the_auto_child_block() {
        let empty: Vec<String> = vec![];
        let mut args = make_args(None, None, &empty);
        args.blocks_push = true;
        args.is_auto_child = true;
        let env = git_host_env(&args, no_token_lookup);

        assert_push_blocked_without_host_tokens(&env, PUSH_BLOCK_URL);
    }

    #[test]
    fn claude_args_omit_resume_and_system_prompt_when_none() {
        let empty: Vec<String> = vec![];
        let args = make_args(None, None, &empty);
        let cli = turn_args("claude", &args);
        assert!(!cli.contains(&"--resume".to_string()));
        assert!(!cli.contains(&"--append-system-prompt".to_string()));
    }

    #[test]
    fn claude_args_include_resume_before_prompt() {
        let empty: Vec<String> = vec![];
        let args = make_args(Some("sess-abc"), None, &empty);
        let cli = turn_args("claude", &args);
        let resume_idx = cli.iter().position(|a| a == "--resume").expect("--resume");
        let p_idx = cli.iter().position(|a| a == "-p").expect("-p");
        assert!(resume_idx < p_idx, "--resume must precede -p");
        assert_eq!(cli[resume_idx + 1], "sess-abc");
    }

    #[test]
    fn claude_args_include_system_prompt() {
        let empty: Vec<String> = vec![];
        let args = make_args(None, Some("you are a planner"), &empty);
        let cli = turn_args("claude", &args);
        let idx = cli
            .iter()
            .position(|a| a == "--append-system-prompt")
            .expect("--append-system-prompt");
        assert_eq!(cli[idx + 1], "you are a planner");
    }

    #[test]
    fn claude_args_include_effort_when_set() {
        let empty: Vec<String> = vec![];
        let mut args = make_args(None, None, &empty);
        args.effort = Some("xhigh");
        let cli = turn_args("claude", &args);
        let idx = cli.iter().position(|a| a == "--effort").expect("--effort");
        assert_eq!(cli[idx + 1], "xhigh");
    }

    #[test]
    fn claude_args_omit_effort_when_none() {
        let empty: Vec<String> = vec![];
        let args = make_args(None, None, &empty);
        let cli = turn_args("claude", &args);
        assert!(!cli.contains(&"--effort".to_string()));
    }

    #[test]
    fn claude_args_isolate_user_settings() {
        let empty: Vec<String> = vec![];
        let args = make_args(None, None, &empty);
        let cli = turn_args("claude", &args);
        let idx = cli
            .iter()
            .position(|a| a == "--setting-sources")
            .expect("--setting-sources");
        assert_eq!(cli[idx + 1], "project,local");
    }

    #[test]
    fn claude_args_never_use_bare() {
        let empty: Vec<String> = vec![];
        let args = make_args(None, Some("sp"), &empty);
        let cli = turn_args("claude", &args);
        assert!(!cli.iter().any(|a| a == "--bare"));
    }

    fn denied(list: &str) -> String {
        match cfg!(windows) {
            true => format!("{list},PowerShell"),
            false => list.to_string(),
        }
    }

    #[test]
    fn claude_args_always_deny_mcp_tools() {
        let empty: Vec<String> = vec![];
        let args = make_args(None, None, &empty);
        let cli = turn_args("claude", &args);
        let idx = cli
            .iter()
            .position(|arg| arg == "--disallowedTools")
            .expect("--disallowedTools");
        assert_eq!(cli[idx + 1], denied("mcp__*"));
    }

    #[test]
    fn claude_args_append_mcp_tools_to_existing_denies() {
        let empty: Vec<String> = vec![];
        let disallowed = vec!["Bash".to_string(), "WebFetch".to_string()];
        let mut args = make_args(None, None, &empty);
        args.disallowed_tools = &disallowed;
        let cli = turn_args("claude", &args);
        let idx = cli
            .iter()
            .position(|arg| arg == "--disallowedTools")
            .expect("--disallowedTools");
        assert_eq!(cli[idx + 1], denied("Bash,WebFetch,mcp__*"));
    }

    #[test]
    fn claude_args_do_not_duplicate_mcp_tools_deny() {
        let empty: Vec<String> = vec![];
        let disallowed = vec!["mcp__*".to_string(), "Bash".to_string()];
        let mut args = make_args(None, None, &empty);
        args.disallowed_tools = &disallowed;
        let cli = turn_args("claude", &args);
        let idx = cli
            .iter()
            .position(|arg| arg == "--disallowedTools")
            .expect("--disallowedTools");
        assert_eq!(cli[idx + 1], denied("Bash,mcp__*"));
    }

    #[test]
    fn cursor_and_codex_args_do_not_deny_mcp_tools() {
        let empty: Vec<String> = vec![];
        let args = make_args(None, None, &empty);
        for binary in ["cursor-agent", "codex"] {
            let cli = turn_args(binary, &args);
            assert!(!cli
                .windows(2)
                .any(|pair| pair[0] == "--disallowedTools" && pair[1].contains("mcp__*")));
        }
    }

    #[test]
    fn claude_args_add_writable_directories() {
        let empty: Vec<String> = vec![];
        let roots = vec!["/repo/one/.git".to_string(), "/repo/two/.git".to_string()];
        let mut args = make_args(None, None, &empty);
        args.writable_roots = &roots;
        let cli = turn_args("claude", &args);
        let added_directories: Vec<&str> = cli
            .windows(2)
            .filter(|pair| pair[0] == "--add-dir")
            .map(|pair| pair[1].as_str())
            .collect();
        assert_eq!(
            added_directories,
            vec!["/repo/one/.git", "/repo/two/.git", "/tmp/goodboy-query"]
        );
    }

    #[test]
    fn no_provider_add_dir_contains_the_goodboy_data() {
        let empty: Vec<String> = vec![];
        let socket_directory = crate::query_bridge::socket_directory().map(|path| {
            path.to_str()
                .expect("a folder that reads as text")
                .to_string()
        });
        assert_eq!(socket_directory.is_some(), cfg!(unix));
        let data = crate::app_paths::data_dir().expect("a data dir");
        let protected = [
            dirs::home_dir().expect("a home directory").join(".goodboy"),
            data.clone(),
            crate::db::resolve_db_path().expect("a database path"),
            crate::history::reservations_dir().expect("a reservations folder"),
        ];
        let mut args = make_args(None, None, &empty);
        args.query_socket_directory = socket_directory.as_deref();
        for binary in ["claude", "codex", "cursor-agent", "agy", "opencode"] {
            for mode in ["acceptEdits", "bypassPermissions", "default"] {
                args.permission_mode = mode;
                let cli = turn_args(binary, &args);
                for pair in cli.windows(2).filter(|pair| pair[0] == "--add-dir") {
                    let root = std::path::Path::new(&pair[1]);
                    for path in &protected {
                        assert!(
                            !path.starts_with(root),
                            "{binary} {mode} can write {}",
                            path.display()
                        );
                    }
                }
            }
        }
    }

    #[test]
    fn codex_rewriter_turns_cannot_write_the_temp_folders() {
        let empty: Vec<String> = vec![];
        let mut args = make_args(None, None, &empty);
        let settings = |cli: &[String]| -> Vec<String> {
            cli.windows(2)
                .filter(|pair| pair[0] == "-c")
                .map(|pair| pair[1].clone())
                .collect()
        };
        let plain = settings(&turn_args("codex", &args));
        assert!(!plain.iter().any(|setting| setting.contains("exclude_")));
        args.excludes_tmp = true;
        let isolated = settings(&turn_args("codex", &args));
        assert!(
            isolated.contains(&"sandbox_workspace_write.exclude_tmpdir_env_var=true".to_string())
        );
        assert!(isolated.contains(&"sandbox_workspace_write.exclude_slash_tmp=true".to_string()));
    }

    #[test]
    fn codex_args_use_cd_not_cwd() {
        let empty: Vec<String> = vec![];
        let args = make_args(None, None, &empty);
        let cli = turn_args("codex", &args);
        assert!(cli.iter().any(|a| a == "--cd"));
        assert!(!cli.iter().any(|a| a == "--cwd"));
        let idx = cli.iter().position(|a| a == "--cd").expect("--cd");
        assert_eq!(cli[idx + 1], "/mock/payments-api");
    }

    #[test]
    fn codex_args_always_skip_git_repo_check() {
        let empty: Vec<String> = vec![];
        let args = make_args(None, None, &empty);
        let cli = turn_args("codex", &args);
        assert!(cli.iter().any(|a| a == "--skip-git-repo-check"));
    }

    #[test]
    fn codex_args_default_to_workspace_write_sandbox() {
        let empty: Vec<String> = vec![];
        let roots = vec!["/repo/one/.git".to_string(), "/repo/two/.git".to_string()];
        let mut args = make_args(None, None, &empty);
        args.writable_roots = &roots;
        let cli = turn_args("codex", &args);
        let idx = cli.iter().position(|a| a == "-s").expect("-s");
        assert_eq!(cli[idx + 1], "workspace-write");
        assert!(cli.windows(2).any(|pair| {
            pair[0] == "-c" && pair[1] == "sandbox_workspace_write.network_access=true"
        }));
        let added_directories: Vec<&str> = cli
            .windows(2)
            .filter(|pair| pair[0] == "--add-dir")
            .map(|pair| pair[1].as_str())
            .collect();
        assert_eq!(
            added_directories,
            vec!["/repo/one/.git", "/repo/two/.git", "/tmp/goodboy-query"]
        );
        assert!(!cli
            .iter()
            .any(|a| a == "--dangerously-bypass-approvals-and-sandbox"));
    }

    #[test]
    fn codex_args_add_sibling_worktrees_without_their_parent_directory() {
        let empty: Vec<String> = vec![];
        let roots = vec![
            "/repo/one/.goodboy/worktrees/second".to_string(),
            "/repo/one/.git".to_string(),
        ];
        let mut args = make_args(None, None, &empty);
        args.working_dir = "/repo/one/.goodboy/worktrees/first";
        args.writable_roots = &roots;
        let cli = turn_args("codex", &args);
        let added_directories: Vec<&str> = cli
            .windows(2)
            .filter(|pair| pair[0] == "--add-dir")
            .map(|pair| pair[1].as_str())
            .collect();

        assert_eq!(
            added_directories,
            vec![
                "/repo/one/.goodboy/worktrees/second",
                "/repo/one/.git",
                "/tmp/goodboy-query"
            ]
        );
        assert!(!added_directories.contains(&"/repo/one"));
        assert!(!added_directories.contains(&"/repo/one/.goodboy/worktrees"));
    }

    #[test]
    fn codex_args_include_reasoning_effort_when_set() {
        let empty: Vec<String> = vec![];
        let mut args = make_args(None, None, &empty);
        args.effort = Some("high");
        let cli = turn_args("codex", &args);
        assert!(cli
            .windows(2)
            .any(|pair| pair[0] == "-c" && pair[1] == "model_reasoning_effort=\"high\""));
    }

    #[test]
    fn codex_args_omit_reasoning_effort_when_none() {
        let empty: Vec<String> = vec![];
        let args = make_args(None, None, &empty);
        let cli = turn_args("codex", &args);
        assert!(!cli.iter().any(|a| a.starts_with("model_reasoning_effort")));
    }

    #[test]
    fn opencode_args_include_variant_and_session() {
        let empty: Vec<String> = vec![];
        let mut args = make_args(Some("ses_123"), None, &empty);
        args.model = "opencode/big-pickle";
        args.effort = Some("high");
        let cli = turn_args("opencode", &args);
        assert_eq!(
            cli,
            vec![
                "run",
                "--format",
                "json",
                "-m",
                "opencode/big-pickle",
                "--dir",
                "/mock/payments-api",
                "--dangerously-skip-permissions",
                "--variant",
                "high",
                "--session",
                "ses_123",
                "--",
                "hi",
            ]
        );
    }

    #[test]
    fn openrouter_args_keep_the_pre_slugged_model() {
        let empty: Vec<String> = vec![];
        let mut args = make_args(None, None, &empty);
        args.model = "openrouter/openai/gpt-5.4";
        let cli = turn_args("opencode", &args);
        assert_eq!(
            cli,
            vec![
                "run",
                "--format",
                "json",
                "-m",
                "openrouter/openai/gpt-5.4",
                "--dir",
                "/mock/payments-api",
                "--dangerously-skip-permissions",
                "--",
                "hi",
            ]
        );
    }

    fn args_for_mode<'a>(mode: &'a str, empty: &'a [String]) -> SpawnOneArgs<'a> {
        let mut args = make_args(None, None, empty);
        args.permission_mode = mode;
        args
    }

    fn flag_value(cli: &[String], flag: &str) -> Option<String> {
        cli.windows(2)
            .find(|pair| pair[0] == flag)
            .map(|pair| pair[1].clone())
    }

    #[test]
    fn codex_args_full_access_keeps_the_workspace_sandbox() {
        let empty: Vec<String> = vec![];
        let args = args_for_mode("bypassPermissions", &empty);
        let cli = turn_args("codex", &args);
        assert_eq!(flag_value(&cli, "-s").as_deref(), Some("workspace-write"));
        assert!(!cli
            .iter()
            .any(|a| a == "--dangerously-bypass-approvals-and-sandbox"));
        assert!(cli.iter().any(|a| a == "--skip-git-repo-check"));
    }

    #[test]
    fn codex_args_edits_allowed_use_the_workspace_sandbox() {
        let empty: Vec<String> = vec![];
        let args = args_for_mode("acceptEdits", &empty);
        let cli = turn_args("codex", &args);
        assert_eq!(flag_value(&cli, "-s").as_deref(), Some("workspace-write"));
    }

    #[test]
    fn codex_args_read_only_modes_use_the_read_only_sandbox() {
        let empty: Vec<String> = vec![];
        let roots = vec!["/repo/one/.git".to_string()];
        for mode in ["plan", "default", "dontAsk", "unknown"] {
            let mut args = args_for_mode(mode, &empty);
            args.writable_roots = &roots;
            let cli = turn_args("codex", &args);
            assert_eq!(
                flag_value(&cli, "-s").as_deref(),
                Some("read-only"),
                "{mode}"
            );
            assert!(!cli.iter().any(|a| a == "--add-dir"), "{mode}");
            assert!(
                !cli.iter().any(|a| a.starts_with("sandbox_workspace_write")),
                "{mode}"
            );
        }
    }

    #[test]
    fn agy_args_full_access_skip_permissions() {
        let empty: Vec<String> = vec![];
        let args = args_for_mode("bypassPermissions", &empty);
        let cli = turn_args("agy", &args);
        assert!(cli.iter().any(|a| a == "--dangerously-skip-permissions"));
        assert!(!cli.iter().any(|a| a == "--sandbox" || a == "--mode"));
    }

    #[test]
    fn agy_args_edits_allowed_use_accept_edits_mode() {
        let empty: Vec<String> = vec![];
        let args = args_for_mode("acceptEdits", &empty);
        let cli = turn_args("agy", &args);
        assert_eq!(flag_value(&cli, "--mode").as_deref(), Some("accept-edits"));
        assert!(cli.iter().any(|a| a == "--sandbox"));
        assert!(!cli.iter().any(|a| a == "--dangerously-skip-permissions"));
    }

    #[test]
    fn agy_args_stricter_modes_use_plan_mode() {
        let empty: Vec<String> = vec![];
        for mode in ["plan", "default", "dontAsk", "unknown"] {
            let args = args_for_mode(mode, &empty);
            let cli = turn_args("agy", &args);
            assert_eq!(
                flag_value(&cli, "--mode").as_deref(),
                Some("plan"),
                "{mode}"
            );
            assert!(
                !cli.iter().any(|a| a == "--dangerously-skip-permissions"),
                "{mode}"
            );
        }
    }

    #[test]
    fn cursor_args_force_only_on_full_access() {
        let empty: Vec<String> = vec![];
        let args = args_for_mode("bypassPermissions", &empty);
        let cli = turn_args("cursor-agent", &args);
        assert!(cli.iter().any(|a| a == "--force"));
        assert!(!cli.iter().any(|a| a == "--mode"));
    }

    #[test]
    fn cursor_args_other_modes_plan_without_force() {
        let empty: Vec<String> = vec![];
        for mode in ["plan", "default", "dontAsk", "acceptEdits", "unknown"] {
            let args = args_for_mode(mode, &empty);
            let cli = turn_args("cursor-agent", &args);
            assert_eq!(
                flag_value(&cli, "--mode").as_deref(),
                Some("plan"),
                "{mode}"
            );
            assert!(!cli.iter().any(|a| a == "--force"), "{mode}");
        }
    }

    #[test]
    fn opencode_args_other_modes_run_an_agent_that_does_not_build() {
        let empty: Vec<String> = vec![];
        for binary in ["opencode", "/usr/local/bin/opencode"] {
            for mode in ["plan", "default", "dontAsk", "acceptEdits", "unknown"] {
                let args = args_for_mode(mode, &empty);
                let cli = turn_args(binary, &args);
                let agent = match mode {
                    "plan" => "goodboy-read-only",
                    _ => "plan",
                };
                assert_eq!(
                    flag_value(&cli, "--agent").as_deref(),
                    Some(agent),
                    "{binary} {mode}"
                );
            }
            let args = args_for_mode("bypassPermissions", &empty);
            let cli = turn_args(binary, &args);
            assert!(!cli.iter().any(|a| a == "--agent"), "{binary}");
        }
    }

    #[test]
    fn claude_args_pass_every_mode_through_unchanged() {
        let empty: Vec<String> = vec![];
        for mode in [
            "plan",
            "default",
            "dontAsk",
            "acceptEdits",
            "bypassPermissions",
        ] {
            let args = args_for_mode(mode, &empty);
            let cli = turn_args("claude", &args);
            assert_eq!(
                flag_value(&cli, "--permission-mode").as_deref(),
                Some(mode),
                "{mode}"
            );
        }
    }

    #[test]
    fn cursor_and_codex_ignore_resume_and_system_prompt() {
        let empty: Vec<String> = vec![];
        let args = make_args(Some("sid"), Some("sp"), &empty);
        let cli_cursor = turn_args("cursor-agent", &args);
        let cli_codex = turn_args("codex", &args);
        assert!(!cli_cursor
            .iter()
            .any(|a| a == "--resume" || a == "--append-system-prompt"));
        assert!(!cli_codex
            .iter()
            .any(|a| a == "--resume" || a == "--append-system-prompt"));
    }

    #[test]
    fn run_config_dir_is_cursor_only() {
        for binary in ["claude", "codex"] {
            assert!(run_config_dir_for(RunConfigDirForParams {
                binary,
                cursor_max_mode: true,
                is_force: true,
                is_read_only: false,
            })
            .is_none());
        }
    }

    #[test]
    fn gemini_args_use_long_model_flag() {
        let empty: Vec<String> = vec![];
        let args = make_args(None, None, &empty);
        let cli = turn_args("agy", &args);
        let index = cli
            .iter()
            .position(|arg| arg == "--model")
            .expect("--model");
        assert_eq!(cli[index + 1], "claude-3");
        assert!(!cli.iter().any(|arg| arg == "-m"));
    }

    #[test]
    fn gemini_args_include_effort_when_set() {
        let empty: Vec<String> = vec![];
        let mut args = make_args(None, None, &empty);
        args.effort = Some("high");
        let cli = turn_args("agy", &args);
        let idx = cli.iter().position(|a| a == "--effort").expect("--effort");
        assert_eq!(cli[idx + 1], "high");
    }

    #[test]
    fn gemini_args_omit_effort_when_none() {
        let empty: Vec<String> = vec![];
        let args = make_args(None, None, &empty);
        let cli = turn_args("agy", &args);
        assert!(!cli.contains(&"--effort".to_string()));
    }
}
