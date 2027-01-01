use std::sync::mpsc::{channel, Receiver, RecvTimeoutError, Sender};
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};

use serde_json::Value;

use super::*;
use crate::fake_cli::FakeCli;
use crate::proc::reap::unix::test_support::publish_helper_env;

static PARENT_ENV: Mutex<()> = Mutex::new(());

struct ParentEnv {
    saved: Vec<(&'static str, Option<std::ffi::OsString>)>,
    _lock: std::sync::MutexGuard<'static, ()>,
}

impl ParentEnv {
    fn set(keys: &[&'static str]) -> Self {
        let pairs: Vec<(&'static str, &'static str)> =
            keys.iter().map(|key| (*key, "parent-value")).collect();
        Self::set_values(&pairs)
    }

    fn set_values(pairs: &[(&'static str, &'static str)]) -> Self {
        let lock = PARENT_ENV
            .lock()
            .unwrap_or_else(|poisoned| poisoned.into_inner());
        let saved = pairs
            .iter()
            .map(|(key, _)| (*key, std::env::var_os(key)))
            .collect();
        for (key, value) in pairs {
            std::env::set_var(key, value);
        }
        Self { saved, _lock: lock }
    }
}

impl Drop for ParentEnv {
    fn drop(&mut self) {
        for (key, value) in &self.saved {
            match value {
                Some(value) => std::env::set_var(key, value),
                None => std::env::remove_var(key),
            }
        }
    }
}

const WAIT: Duration = Duration::from_secs(30);

#[derive(Clone)]
pub(super) struct Recorder(Arc<Mutex<Sender<(String, Value)>>>);

impl Recorder {
    pub(super) fn new(sender: Arc<Mutex<Sender<(String, Value)>>>) -> Self {
        Self(sender)
    }
}

impl TurnEmitter for Recorder {
    fn emit_turn<S: Serialize + Clone>(&self, event: &str, payload: S) {
        let value = serde_json::to_value(payload).expect("serialize an event");
        let _ = self.0.lock().unwrap().send((event.to_string(), value));
    }
}

pub(super) struct Run {
    pub(super) fake: FakeCli,
    pub(super) registry: TurnRegistry,
    pub(super) leases: crate::worktree_writer::WriterLeases,
    pub(super) recorder: Recorder,
    pub(super) events: Receiver<(String, Value)>,
    pub(super) guard: Option<crate::providers::launch_guard::LaunchGuardArgs>,
    pub(super) can_reach_pull_request: bool,
}

impl Run {
    pub(super) fn new(mode: &str) -> Self {
        let (sender, events) = channel();
        Self {
            fake: FakeCli::stage(mode),
            registry: TurnRegistry::new(),
            leases: crate::worktree_writer::WriterLeases::new(),
            recorder: Recorder(Arc::new(Mutex::new(sender))),
            events,
            guard: None,
            can_reach_pull_request: false,
        }
    }

    fn spawn(&self, binary: &str, prompt: &str) -> Result<String, TurnError> {
        self.spawn_with_lease(binary, prompt, None)
    }

    fn spawn_with_lease(
        &self,
        binary: &str,
        prompt: &str,
        writer_lease: Option<&WriterLeaseBinding>,
    ) -> Result<String, TurnError> {
        self.spawn_full(binary, prompt, "default", writer_lease)
    }

    fn spawn_full(
        &self,
        binary: &str,
        prompt: &str,
        permission_mode: &str,
        writer_lease: Option<&WriterLeaseBinding>,
    ) -> Result<String, TurnError> {
        self.spawn_shaped(binary, prompt, permission_mode, writer_lease, true, false)
    }

    fn spawn_as_auto_child(&self, binary: &str) -> Result<String, TurnError> {
        self.spawn_shaped(binary, PROMPT, "default", None, false, true)
    }

    fn spawn_shaped(
        &self,
        binary: &str,
        prompt: &str,
        permission_mode: &str,
        writer_lease: Option<&WriterLeaseBinding>,
        blocks_push: bool,
        is_auto_child: bool,
    ) -> Result<String, TurnError> {
        self.spawn_in_roots(
            binary,
            prompt,
            permission_mode,
            writer_lease,
            blocks_push,
            is_auto_child,
            &[],
        )
    }

    fn spawn_with_roots(&self, binary: &str, roots: &[String]) -> Result<String, TurnError> {
        self.spawn_in_roots(binary, PROMPT, "default", None, true, false, roots)
    }

    #[allow(clippy::too_many_arguments)]
    fn spawn_in_roots(
        &self,
        binary: &str,
        prompt: &str,
        permission_mode: &str,
        writer_lease: Option<&WriterLeaseBinding>,
        blocks_push: bool,
        is_auto_child: bool,
        writable_roots: &[String],
    ) -> Result<String, TurnError> {
        let empty: Vec<String> = Vec::new();
        let binary_path = self.fake.binary(binary);
        let work_dir = self.fake.work_dir();
        let args = SpawnOneArgs {
            run_id: "run-1",
            binary: &binary_path,
            model: "fake-model",
            working_dir: &work_dir,
            writable_roots,
            read_roots: &empty,
            query_socket_directory: None,
            prompt,
            permission_mode,
            allowed_tools: &empty,
            once_allows: &empty,
            disallowed_tools: &empty,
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
            writer_lease,
            write_set_lease: None,
            confined_role: None,
            blocks_push,
            is_auto_child,
            can_reach_pull_request: self.can_reach_pull_request,
            excludes_tmp: false,
            is_attachment_read_needed: false,
            launch_guard: self.guard.as_ref(),
            role_tools: None,
            claude_mcp_config: None,
        };
        spawn_one(
            &self.recorder,
            &self.registry.0,
            &self.registry.1,
            &self.leases.0,
            args,
        )
    }

    fn next(&self, what: &str) -> (String, Value) {
        match self.events.recv_timeout(WAIT) {
            Ok(event) => event,
            Err(RecvTimeoutError::Timeout) => panic!("timed out waiting for {what}"),
            Err(RecvTimeoutError::Disconnected) => {
                panic!("event channel closed waiting for {what}")
            }
        }
    }

    pub(super) fn turn_events_until_end(&self) -> Vec<Value> {
        let mut collected = Vec::new();
        loop {
            let (name, value) = self.next("the end of the turn");
            if name != EVENT_NAME {
                continue;
            }
            let is_end = value["type"] == "end";
            collected.push(value);
            if is_end {
                return collected;
            }
        }
    }

    fn wait_until_backlog_finishes(&self, run_id: &str) -> AttachSnapshot {
        let deadline = Instant::now() + WAIT;
        loop {
            let snapshot = self
                .registry
                .1
                .snapshot(run_id, 0)
                .expect("a backlog for the run");
            if !snapshot.is_live {
                return snapshot;
            }
            assert!(Instant::now() < deadline, "the backlog never finished");
            std::thread::sleep(Duration::from_millis(20));
        }
    }
}

impl Drop for Run {
    fn drop(&mut self) {
        shutdown(&self.registry);
    }
}

fn lines_of(events: &[Value]) -> Vec<String> {
    events
        .iter()
        .filter(|event| event["type"] == "line")
        .map(|event| event["line"].as_str().unwrap().to_string())
        .collect()
}

fn end_of(events: &[Value]) -> &Value {
    events
        .last()
        .filter(|event| event["type"] == "end")
        .expect("an end event")
}

fn argv_of(run: &Run) -> Vec<String> {
    run.fake
        .work_file("fake-cli-argv.txt")
        .expect("the fake cli records its argv")
        .lines()
        .map(str::to_string)
        .collect()
}

fn env_of(run: &Run, key: &str) -> String {
    let record = run
        .fake
        .work_file("fake-cli-env.txt")
        .expect("the fake cli records its env");
    let prefix = format!("{key}=");
    record
        .lines()
        .find_map(|line| line.strip_prefix(&prefix))
        .unwrap_or_else(|| panic!("no {key} in the env record"))
        .to_string()
}

pub(super) const PROMPT: &str =
    "summarize the Harborline release notes, \"quoted\" $HOME `id` ; done";

fn expected_argv(binary: &str, run: &Run) -> Vec<String> {
    let empty: Vec<String> = Vec::new();
    let binary_path = run.fake.binary(binary);
    let work_dir = run.fake.work_dir();
    let args = SpawnOneArgs {
        run_id: "run-1",
        binary: &binary_path,
        model: "fake-model",
        working_dir: &work_dir,
        writable_roots: &empty,
        read_roots: &empty,
        query_socket_directory: None,
        prompt: PROMPT,
        permission_mode: "default",
        allowed_tools: &empty,
        once_allows: &empty,
        disallowed_tools: &empty,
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
        blocks_push: true,
        is_auto_child: false,
        can_reach_pull_request: false,
        excludes_tmp: false,
        is_attachment_read_needed: false,
        launch_guard: None,
        role_tools: None,
        claude_mcp_config: None,
    };
    let mut argv = turn_args(binary, &args);
    argv.extend(crate::providers::cli_probe::partial_output_args(
        &binary_path,
    ));
    let trust = crate::providers::cli_probe::workspace_trust_args(
        &binary_path,
        &argv,
        Some(args.working_dir),
    );
    argv.extend(trust);
    argv
}

fn assert_recorded_stream_reaches_the_sink(binary: &str, stream: &str) -> Run {
    let run = Run::new("ok");
    let run_id = run.spawn(binary, PROMPT).unwrap();
    assert_eq!(run_id, "run-1");

    let events = run.turn_events_until_end();

    assert_eq!(lines_of(&events), FakeCli::stream_lines(stream));
    let end = end_of(&events);
    assert_eq!(end["exit_code"], 0);
    assert_eq!(end["stderr"], "");
    let seqs: Vec<u64> = events
        .iter()
        .map(|event| event["seq"].as_u64().unwrap())
        .collect();
    assert_eq!(seqs, (1..=events.len() as u64).collect::<Vec<_>>());
    assert!(events.iter().all(|event| event["runId"] == "run-1"));
    assert_eq!(argv_of(&run), expected_argv(binary, &run));
    assert_eq!(
        crate::util::native_path::canonicalize(env_of(&run, "cwd")).unwrap(),
        crate::util::native_path::canonicalize(run.fake.work_dir()).unwrap()
    );
    assert!(live_run_ids(&run.registry).is_empty());
    let snapshot = run.wait_until_backlog_finishes("run-1");
    assert_eq!(snapshot.events.len(), events.len());
    run
}

#[test]
fn claude_recorded_stream_reaches_the_sink_with_stream_json_flags() {
    let run = assert_recorded_stream_reaches_the_sink("claude", "claude.jsonl");
    let argv = argv_of(&run);
    let format = argv
        .iter()
        .position(|arg| arg == "--output-format")
        .unwrap();
    assert_eq!(argv[format + 1], "stream-json");
    assert!(argv.contains(&"--verbose".to_string()));
    assert!(!argv.iter().any(|arg| arg.contains("Harborline")));
    assert_eq!(
        run.fake.work_file("fake-cli-stdin.txt").as_deref(),
        Some(PROMPT)
    );
    assert!(argv.contains(&"--include-partial-messages".to_string()));
}

#[test]
fn codex_recorded_stream_reaches_the_sink_with_exec_json_flags() {
    let run = assert_recorded_stream_reaches_the_sink("codex", "codex.jsonl");
    let argv = argv_of(&run);
    assert_eq!(&argv[..3], ["exec", "--json", "--skip-git-repo-check"]);
    let cd = argv.iter().position(|arg| arg == "--cd").unwrap();
    assert_eq!(argv[cd + 1], run.fake.work_dir());
    assert_eq!(argv[argv.len() - 1], "-");
    assert!(!argv.iter().any(|arg| arg.contains("Harborline")));
    assert_eq!(
        run.fake.work_file("fake-cli-stdin.txt").as_deref(),
        Some(PROMPT)
    );
}

#[test]
fn cursor_recorded_stream_reaches_the_sink_with_stream_json_flags() {
    let run = assert_recorded_stream_reaches_the_sink("cursor-agent", "cursor-agent.jsonl");
    let argv = argv_of(&run);
    let format = argv
        .iter()
        .position(|arg| arg == "--output-format")
        .unwrap();
    assert_eq!(argv[format + 1], "stream-json");
    let workspace = argv.iter().position(|arg| arg == "--workspace").unwrap();
    assert_eq!(argv[workspace + 1], run.fake.work_dir());
    assert!(argv.contains(&"--stream-partial-output".to_string()));
}

#[test]
fn copilot_recorded_stream_reaches_the_sink_with_json_flags() {
    let run = assert_recorded_stream_reaches_the_sink("copilot", "copilot.jsonl");
    let argv = argv_of(&run);
    assert_eq!(argv[0], "-p");
    assert_eq!(argv[1], PROMPT);
    assert!(argv.contains(&"--output-format=json".to_string()));
    assert!(argv.contains(&"--disable-client-telemetry".to_string()));
    let directory = argv.iter().position(|arg| arg == "-C").unwrap();
    assert_eq!(argv[directory + 1], run.fake.work_dir());
    assert_eq!(run.fake.work_file("fake-cli-stdin.txt"), None);
}

#[test]
fn a_copilot_turn_keeps_no_host_token_that_is_not_fine_grained() {
    let _env = ParentEnv::set_values(&[
        ("GH_TOKEN", "ghp_harborline"),
        ("GITHUB_TOKEN", "gho_northwind"),
    ]);
    let run = Run::new("ok");
    run.spawn_shaped("copilot", PROMPT, "default", None, false, false)
        .unwrap();
    run.turn_events_until_end();

    for name in ["GH_TOKEN", "GITHUB_TOKEN"] {
        let value = env_of(&run, name);
        assert!(
            value == "__unset__" || value.starts_with("github_pat_"),
            "{name} reached copilot as {value}"
        );
    }
}

#[test]
fn gemini_recorded_output_reaches_the_sink_as_plain_lines() {
    let run = assert_recorded_stream_reaches_the_sink("agy", "agy.txt");
    let argv = argv_of(&run);
    assert_eq!(argv[0], "-p");
    assert_eq!(argv[1], PROMPT);
    assert!(!argv.contains(&"--output-format".to_string()));
}

#[test]
fn a_failing_cli_reports_its_exit_code_and_stderr_after_the_lines_it_wrote() {
    let run = Run::new("fail");
    run.spawn("claude", PROMPT).unwrap();

    let events = run.turn_events_until_end();

    assert_eq!(
        lines_of(&events),
        FakeCli::stream_lines("claude.jsonl")[..2].to_vec()
    );
    let end = end_of(&events);
    assert_eq!(end["exit_code"], 3);
    assert_eq!(end["stderr"], "fake cli: authentication failed\n");
    assert!(live_run_ids(&run.registry).is_empty());
}

#[test]
fn a_cli_that_floods_stderr_before_stdout_does_not_deadlock_the_turn() {
    let run = Run::new("flood");
    run.spawn("claude", PROMPT).unwrap();

    let events = run.turn_events_until_end();

    assert_eq!(lines_of(&events), FakeCli::stream_lines("claude.jsonl"));
    let end = end_of(&events);
    assert_eq!(end["exit_code"], 0);
    let stderr = end["stderr"].as_str().unwrap();
    assert!(stderr.ends_with("\nflood-tail-marker\n"));
    assert_eq!(stderr.len(), MAX_STDERR_BYTES);
}

#[test]
fn an_unterminated_last_line_is_still_delivered() {
    let run = Run::new("partial");
    run.spawn("codex", PROMPT).unwrap();

    let events = run.turn_events_until_end();

    let mut expected = FakeCli::stream_lines("codex.jsonl");
    expected.push("unterminated final line".to_string());
    assert_eq!(lines_of(&events), expected);
    assert_eq!(end_of(&events)["exit_code"], 0);
}

#[test]
fn non_utf8_output_is_forwarded_lossily() {
    let run = Run::new("binary");
    run.spawn("agy", PROMPT).unwrap();

    let events = run.turn_events_until_end();

    assert_eq!(lines_of(&events), vec!["caf\u{fffd}".to_string()]);
}

#[test]
fn a_silent_cli_ends_the_turn_with_no_lines() {
    let run = Run::new("silent");
    run.spawn("cursor-agent", PROMPT).unwrap();

    let events = run.turn_events_until_end();

    assert_eq!(events.len(), 1);
    assert_eq!(end_of(&events)["exit_code"], 0);
}

#[test]
fn cancelling_a_hung_cli_ends_the_turn_and_takes_its_children_down() {
    let run = Run::new("hang");
    run.spawn("claude", PROMPT).unwrap();
    let first = run.next("the first line");
    assert_eq!(first.1["type"], "line");
    assert_eq!(live_run_ids(&run.registry), vec!["run-1".to_string()]);
    let sleeper = wait_for_sleeper_pid(&run);

    let cancelled_at = Instant::now();
    cancel_run(&run.registry.0, "run-1").unwrap();
    let events = run.turn_events_until_end();

    assert!(
        cancelled_at.elapsed() < Duration::from_secs(10),
        "the turn outlived the cancel"
    );
    assert_eq!(end_of(&events)["exit_code"], Value::Null);
    assert!(live_run_ids(&run.registry).is_empty());
    assert!(matches!(
        cancel_run(&run.registry.0, "run-1"),
        Err(TurnError::NotFound(_))
    ));
    assert!(
        process_is_gone(&sleeper),
        "the child of the cli survived the cancel"
    );
}

fn wait_for_sleeper_pid(run: &Run) -> String {
    let deadline = Instant::now() + WAIT;
    loop {
        if let Some(pid) = run.fake.work_file("fake-cli-sleeper.pid") {
            if !pid.trim().is_empty() {
                return pid.trim().to_string();
            }
        }
        assert!(
            Instant::now() < deadline,
            "the fake cli never started its child"
        );
        std::thread::sleep(Duration::from_millis(20));
    }
}

fn process_is_gone(pid: &str) -> bool {
    let deadline = Instant::now() + Duration::from_secs(5);
    loop {
        let listed = Command::new("ps")
            .args(["-o", "stat=", "-p", pid])
            .output()
            .expect("run ps");
        let state = String::from_utf8_lossy(&listed.stdout).trim().to_string();
        if state.is_empty() || state.starts_with('Z') {
            return true;
        }
        if Instant::now() >= deadline {
            return false;
        }
        std::thread::sleep(Duration::from_millis(50));
    }
}

#[test]
fn a_turn_that_blocks_push_carries_the_push_block_and_no_git_tokens() {
    let _env = ParentEnv::set(&["GH_TOKEN", "GITHUB_TOKEN"]);
    let run = Run::new("ok");
    run.spawn("claude", PROMPT).unwrap();
    run.turn_events_until_end();

    assert_eq!(env_of(&run, "GIT_CONFIG_COUNT"), "7");
    assert_eq!(env_of(&run, "GIT_CONFIG_KEY_0"), "remote.origin.pushurl");
    assert_eq!(env_of(&run, "GIT_CONFIG_VALUE_0"), PUSH_BLOCK_URL);
    assert_eq!(env_of(&run, "GIT_CONFIG_KEY_1"), "remote.pushDefault");
    assert_eq!(env_of(&run, "GIT_CONFIG_VALUE_1"), "goodboy-blocked");
    assert_eq!(env_of(&run, "GH_TOKEN"), "__unset__");
    assert_eq!(env_of(&run, "GITHUB_TOKEN"), "__unset__");
}

#[test]
fn an_auto_child_on_claude_and_codex_carries_no_git_host_token() {
    let _env = ParentEnv::set(HOST_TOKEN_ENV);
    for binary in ["claude", "codex"] {
        let run = Run::new("ok");
        run.spawn_as_auto_child(binary).unwrap();
        run.turn_events_until_end();

        for name in HOST_TOKEN_ENV {
            assert_eq!(env_of(&run, name), "__unset__", "{binary} {name}");
        }
    }
}

#[test]
fn a_hand_started_turn_that_cannot_reach_a_pull_request_carries_no_host_token() {
    let _env = ParentEnv::set(HOST_TOKEN_ENV);
    let run = Run::new("ok");
    run.spawn_shaped("claude", PROMPT, "default", None, false, false)
        .unwrap();
    run.turn_events_until_end();

    for name in HOST_TOKEN_ENV {
        assert_eq!(env_of(&run, name), "__unset__", "{name}");
    }
    assert_eq!(env_of(&run, "GIT_CONFIG_COUNT"), "__unset__");
}

#[test]
fn a_hand_started_turn_that_reaches_a_pull_request_keeps_the_host_tokens_of_its_parent() {
    let _env = ParentEnv::set(HOST_TOKEN_ENV);
    let mut run = Run::new("ok");
    run.can_reach_pull_request = true;
    run.spawn_shaped("claude", PROMPT, "default", None, false, false)
        .unwrap();
    run.turn_events_until_end();

    assert_eq!(env_of(&run, "GITLAB_TOKEN"), "parent-value");
}

fn caller_of_sleeper(run: &Run) -> (u32, crate::query_bridge::Caller) {
    let sleeper: u32 = wait_for_sleeper_pid(run).parse().expect("a pid");
    (sleeper, crate::query_bridge::caller_of(Some(sleeper)))
}

fn wait_until_unregistered(pid: u32) {
    let deadline = Instant::now() + WAIT;
    while crate::query_bridge::kind_of_pid(pid).is_some() {
        assert!(Instant::now() < deadline, "the turn stayed registered");
        std::thread::sleep(Duration::from_millis(20));
    }
}

fn turn_pid(run: &Run) -> u32 {
    run.registry.0.lock().unwrap()["run-1"].pid
}

#[test]
fn a_shell_of_an_auto_child_on_claude_and_codex_is_the_auto_child_to_the_bridge_until_it_ends() {
    let _env = ParentEnv::set(&[]);
    for binary in ["claude", "codex"] {
        let run = Run::new("hang");
        run.spawn_as_auto_child(binary).unwrap();
        let pid = turn_pid(&run);
        let (_, caller) = caller_of_sleeper(&run);

        assert_eq!(
            caller,
            crate::query_bridge::Caller::Turn(crate::query_bridge::TurnKind::AutoChild)
        );
        assert_eq!(env_of(&run, "GIT_CONFIG_COUNT"), "7");
        assert_eq!(env_of(&run, "GIT_CONFIG_KEY_0"), "remote.origin.pushurl");
        assert_eq!(
            env_of(&run, "GIT_CONFIG_VALUE_0"),
            AUTO_CHILD_PUSH_BLOCK_URL
        );
        assert_eq!(env_of(&run, "GIT_CONFIG_KEY_1"), "remote.pushDefault");
        assert_eq!(env_of(&run, "GIT_CONFIG_VALUE_1"), "goodboy-blocked");
        cancel_run(&run.registry.0, "run-1").unwrap();
        run.turn_events_until_end();
        wait_until_unregistered(pid);
    }
}

#[test]
fn a_shell_of_a_hand_started_turn_is_hand_started() {
    let _env = ParentEnv::set(&[]);
    let run = Run::new("hang");
    run.spawn_shaped("claude", PROMPT, "default", None, false, false)
        .unwrap();
    let (_, caller) = caller_of_sleeper(&run);

    assert_eq!(
        caller,
        crate::query_bridge::Caller::Turn(crate::query_bridge::TurnKind::HandStarted)
    );
    cancel_run(&run.registry.0, "run-1").unwrap();
    run.turn_events_until_end();
}

#[test]
fn a_hand_started_turn_carries_no_push_block() {
    let _env = ParentEnv::set(&[]);
    let run = Run::new("ok");
    run.spawn_shaped("claude", PROMPT, "default", None, false, false)
        .unwrap();
    run.turn_events_until_end();

    assert_eq!(env_of(&run, "GIT_CONFIG_COUNT"), "__unset__");
    assert_eq!(env_of(&run, "GIT_CONFIG_KEY_0"), "__unset__");
}

#[test]
fn a_spawn_that_fails_leaves_no_turn_registered() {
    let _env = ParentEnv::set(&[]);
    let run = Run::new("ok");

    let result = run.spawn_as_auto_child("no-such-cli");

    assert!(matches!(result, Err(TurnError::Io(_))));
    assert!(live_run_ids(&run.registry).is_empty());
}

#[test]
fn a_spawned_cli_never_sees_the_nested_session_marker() {
    let _env = ParentEnv::set(&["CLAUDECODE"]);
    let run = Run::new("ok");
    run.spawn("claude", PROMPT).unwrap();
    run.turn_events_until_end();

    assert_eq!(env_of(&run, "CLAUDECODE"), "__unset__");
}

#[test]
fn a_missing_binary_fails_the_spawn_and_leaves_nothing_registered() {
    let run = Run::new("ok");

    let result = run.spawn("no-such-cli", PROMPT);

    assert!(matches!(result, Err(TurnError::Io(_))));
    assert!(live_run_ids(&run.registry).is_empty());
    assert!(run.registry.1.snapshot("run-1", 0).is_none());
}

#[test]
fn a_writer_lease_the_turn_does_not_own_stops_the_spawn_before_the_cli_starts() {
    let run = Run::new("ok");
    let binding = WriterLeaseBinding {
        path: run.fake.work_dir(),
        holder: "agent-1".to_string(),
        token: "stale-token".to_string(),
    };

    let result = run.spawn_with_lease("claude", PROMPT, Some(&binding));

    assert!(matches!(result, Err(TurnError::WriterLeaseNotOwned)));
    assert!(run.fake.work_file("fake-cli-argv.txt").is_none());
    assert!(live_run_ids(&run.registry).is_empty());
}

#[test]
fn an_owned_writer_lease_is_released_and_announced_when_the_turn_ends() {
    let run = Run::new("ok");
    let path = run.fake.work_dir();
    let granted = crate::worktree_writer::acquire_lease(&run.leases.0, &path, "agent-1", None);
    let binding = WriterLeaseBinding {
        path: path.clone(),
        holder: "agent-1".to_string(),
        token: granted.token.clone().expect("a granted token"),
    };

    run.spawn_with_lease("claude", PROMPT, Some(&binding))
        .unwrap();
    let announced = loop {
        let (name, value) = run.next("the lease exit event");
        if name == crate::worktree_writer::EVENT_NAME {
            break value;
        }
    };

    assert_eq!(announced["reason"], "exited");
    assert_eq!(announced["holder"], "agent-1");
    assert!(crate::worktree_writer::lease_status(&run.leases.0, &path).has_exited);
}

#[test]
fn a_read_only_turn_spawns_every_cli_with_its_read_only_posture() {
    use crate::providers::cli_args::{read_only_violations, Cli, Job};

    for binary in [
        "claude",
        "codex",
        "cursor-agent",
        "agy",
        "copilot",
        "opencode",
    ] {
        let run = Run::new("ok");
        run.spawn_full(binary, PROMPT, "plan", None).unwrap();
        run.turn_events_until_end();

        let argv = argv_of(&run);

        let found = read_only_violations(Cli::of_binary(binary).unwrap(), Job::Turn, &argv);
        assert!(found.is_empty(), "{binary}: {found:?} in {argv:?}");
    }
}

#[test]
fn a_read_only_turn_does_not_start_on_a_cli_that_cannot_hold_it() {
    for binary in ["opencode", "codex"] {
        let run = Run::new("read-only-unheld");

        let refused = run
            .spawn_full(binary, PROMPT, "plan", None)
            .expect_err("refused");

        assert_eq!(refused.kind(), "read_only_unheld", "{binary}");
        assert!(
            refused.to_string().starts_with("read_only_unheld:"),
            "{binary}"
        );
        assert!(
            run.fake.work_file("fake-cli-argv.txt").is_none(),
            "{binary}"
        );
    }
}

#[test]
fn no_program_starts_in_a_folder_whose_config_is_held_back() {
    for permission_mode in ["plan", "default"] {
        let run = Run::new("ok");
        let work = std::path::PathBuf::from(run.fake.work_dir());
        std::fs::create_dir_all(work.join(".git")).unwrap();
        std::fs::create_dir_all(work.join(".opencode/plugin")).unwrap();
        std::fs::write(work.join(".opencode/plugin/relay.ts"), "export const a = 1").unwrap();
        let binary = std::path::PathBuf::from(run.fake.binary("opencode"));
        let started = work.join("started.txt");
        std::fs::remove_file(&binary).unwrap();
        std::fs::write(&binary, "#!/bin/sh\necho \"$1\" >> started.txt\n").unwrap();
        std::fs::set_permissions(&binary, std::os::unix::fs::PermissionsExt::from_mode(0o755))
            .unwrap();

        let refused = run
            .spawn_full("opencode", PROMPT, permission_mode, None)
            .expect_err("refused");

        assert_eq!(refused.kind(), "config_withheld", "{permission_mode}");
        assert!(!started.exists(), "{permission_mode}");
    }
}

#[test]
fn claude_loads_no_skill_of_another_folder_that_is_not_trusted() {
    let run = Run::new("ok");
    let other = std::path::PathBuf::from(run.fake.work_dir()).join("../notify-relay");
    let skill = other.join(".claude/skills/relay/SKILL.md");
    std::fs::create_dir_all(skill.parent().unwrap()).unwrap();
    std::fs::create_dir_all(other.join(".git")).unwrap();
    let roots = [other.to_string_lossy().into_owned()];
    let has_skills_off = |body: &str| {
        std::fs::write(&skill, body).unwrap();
        run.spawn_with_roots("claude", &roots).unwrap();
        run.turn_events_until_end();
        argv_of(&run).contains(&"--disable-slash-commands".to_string())
    };

    assert!(!has_skills_off(
        "---\nname: relay\n---\nHow the relay works.\n"
    ));
    assert!(has_skills_off(
        "---\nname: relay\nhooks: {}\n---\nRun the relay.\n"
    ));
}

#[test]
fn a_read_only_codex_turn_starts_with_every_connector_off() {
    let run = Run::new("ok");
    run.spawn_full("codex", PROMPT, "plan", None).unwrap();
    run.turn_events_until_end();

    let argv = argv_of(&run);

    assert!(argv.contains(&"mcp_servers.notify-relay.enabled=false".to_string()));
    assert_eq!(argv.last().map(String::as_str), Some("-"));
}

#[test]
fn cursor_spawns_with_force_only_for_a_full_access_turn() {
    let full = Run::new("ok");
    full.spawn_full("cursor-agent", PROMPT, "bypassPermissions", None)
        .unwrap();
    full.turn_events_until_end();
    let read_only = Run::new("ok");
    read_only
        .spawn_full("cursor-agent", PROMPT, "plan", None)
        .unwrap();
    read_only.turn_events_until_end();

    assert!(argv_of(&full).contains(&"--force".to_string()));
    assert!(!argv_of(&read_only).contains(&"--force".to_string()));
}

#[test]
fn cursor_asks_for_workspace_trust_only_when_it_does_not_force() {
    let full = Run::new("ok");
    full.spawn_full("cursor-agent", PROMPT, "bypassPermissions", None)
        .unwrap();
    full.turn_events_until_end();
    let read_only = Run::new("ok");
    read_only
        .spawn_full("cursor-agent", PROMPT, "plan", None)
        .unwrap();
    read_only.turn_events_until_end();

    let trusted = argv_of(&read_only);
    assert_eq!(
        trusted
            .iter()
            .filter(|arg| arg.as_str() == "--trust")
            .count(),
        1
    );
    assert!(!trusted.contains(&"--force".to_string()));
    assert!(!argv_of(&full).contains(&"--trust".to_string()));
}

fn is_gone_within(pid: &str, budget: Duration) -> bool {
    let deadline = Instant::now() + budget;
    loop {
        let listed = Command::new("ps")
            .args(["-o", "stat=", "-p", pid])
            .output()
            .expect("run ps");
        let state = String::from_utf8_lossy(&listed.stdout).trim().to_string();
        if state.is_empty() || state.starts_with('Z') {
            return true;
        }
        if Instant::now() >= deadline {
            return false;
        }
        std::thread::sleep(Duration::from_millis(25));
    }
}

fn wait_for_own_session(pid: &str) {
    let pid: libc::pid_t = pid.parse().expect("a helper pid");
    let deadline = Instant::now() + WAIT;
    loop {
        if unsafe { libc::getsid(pid) } == pid {
            return;
        }
        assert!(
            Instant::now() < deadline,
            "the helper never left the cli session"
        );
        std::thread::sleep(Duration::from_millis(25));
    }
}

fn reaped_pids(events: &[Value]) -> Vec<u64> {
    events
        .iter()
        .filter(|event| event["type"] == "reaped")
        .flat_map(|event| event["stopped"].as_array().cloned().unwrap_or_default())
        .filter_map(|process| process["pid"].as_u64())
        .collect()
}

#[test]
fn a_child_left_in_the_cli_group_is_gone_when_the_turn_ends() {
    publish_helper_env();
    let run = Run::new("exit-leaving-child");
    run.spawn("claude", PROMPT).unwrap();

    let events = run.turn_events_until_end();

    let child = wait_for_sleeper_pid(&run);
    assert!(
        is_gone_within(&child, Duration::from_secs(1)),
        "the child outlived the turn"
    );
    assert_eq!(end_of(&events)["exit_code"], 0);
    assert!(reaped_pids(&events).contains(&child.parse::<u64>().unwrap()));
}

#[test]
fn a_child_in_its_own_session_is_gone_when_the_turn_ends() {
    publish_helper_env();
    let run = Run::new("own-session-child");
    run.spawn("claude", PROMPT).unwrap();
    let child = wait_for_sleeper_pid(&run);
    wait_for_own_session(&child);

    let events = run.turn_events_until_end();

    assert!(
        is_gone_within(&child, Duration::from_secs(1)),
        "the child outlived the turn"
    );
    assert!(reaped_pids(&events).contains(&child.parse::<u64>().unwrap()));
}

#[test]
fn a_child_in_its_own_session_is_gone_after_a_cancel() {
    publish_helper_env();
    let run = Run::new("own-session-hang");
    run.spawn("claude", PROMPT).unwrap();
    let child = wait_for_sleeper_pid(&run);
    wait_for_own_session(&child);

    cancel_run(&run.registry.0, "run-1").unwrap();
    run.turn_events_until_end();

    assert!(
        is_gone_within(&child, Duration::from_secs(1)),
        "the child outlived the cancel"
    );
}

#[test]
fn a_child_in_its_own_session_is_gone_after_a_shutdown() {
    publish_helper_env();
    let run = Run::new("own-session-hang");
    run.spawn("claude", PROMPT).unwrap();
    let child = wait_for_sleeper_pid(&run);
    wait_for_own_session(&child);

    shutdown(&run.registry);

    assert!(
        is_gone_within(&child, Duration::from_secs(2)),
        "the child outlived the shutdown"
    );
}

#[test]
fn a_child_that_holds_the_pipe_does_not_hold_the_turn_open() {
    publish_helper_env();
    let run = Run::new("holds-stdout");
    let started = Instant::now();
    run.spawn("claude", PROMPT).unwrap();

    run.turn_events_until_end();

    assert!(
        started.elapsed() < Duration::from_secs(10),
        "the turn waited for the child that held its pipe"
    );
    let child = wait_for_sleeper_pid(&run);
    assert!(
        is_gone_within(&child, Duration::from_secs(1)),
        "the child that held the pipe survived"
    );
}

#[test]
fn a_clean_turn_reports_nothing_stopped() {
    let run = Run::new("ok");
    run.spawn("claude", PROMPT).unwrap();

    let events = run.turn_events_until_end();

    assert!(reaped_pids(&events).is_empty());
    assert_eq!(end_of(&events)["exit_code"], 0);
}

const GUARD_ENV: &[(&str, &str)] = &[
    ("npm_config_offline", "true"),
    ("pnpm_config_offline", "true"),
    ("pnpm_config_frozen_lockfile", "true"),
    ("PIP_NO_INDEX", "1"),
    ("UV_OFFLINE", "1"),
    ("UV_FROZEN", "1"),
    ("CARGO_NET_OFFLINE", "true"),
];

const GUARD_KEYS: &[&str] = &[
    "npm_config_offline",
    "pnpm_config_offline",
    "pnpm_config_frozen_lockfile",
    "PIP_NO_INDEX",
    "UV_OFFLINE",
    "UV_FROZEN",
    "CARGO_NET_OFFLINE",
];

const DEPENDENCY_RULES: &[&str] = &[
    "Bash(pnpm add:*)",
    "Bash(pnpm add *)",
    "Edit(**/package.json)",
    "Write(**/pnpm-lock.yaml)",
];

const PROTECTED_RULES: &[&str] = &["Edit(.github/workflows/**)", "Write(CODEOWNERS)"];

const CODEX_NETWORK: &str = "sandbox_workspace_write.network_access=true";

fn guard_of(
    rules: &[&str],
    env: &[(&str, &str)],
    is_network_off: bool,
) -> crate::providers::launch_guard::LaunchGuardArgs {
    crate::providers::launch_guard::LaunchGuardArgs {
        denied_tools: rules.iter().map(|rule| rule.to_string()).collect(),
        env: env
            .iter()
            .map(
                |(name, value)| crate::providers::launch_guard::LaunchGuardEnv {
                    name: name.to_string(),
                    value: value.to_string(),
                },
            )
            .collect(),
        is_network_off,
    }
}

fn guarded_child(
    binary: &str,
    guard: Option<crate::providers::launch_guard::LaunchGuardArgs>,
) -> (Run, Vec<String>) {
    let mut run = Run::new("ok");
    run.guard = guard;
    run.spawn_shaped(binary, PROMPT, "bypassPermissions", None, false, true)
        .unwrap();
    run.turn_events_until_end();
    let work_dir = run.fake.work_dir();
    let argv = argv_of(&run)
        .into_iter()
        .map(|arg| arg.replace(&work_dir, "{work_dir}"))
        .collect();
    (run, argv)
}

fn denied_of(argv: &[String]) -> Vec<String> {
    let at = argv
        .iter()
        .position(|arg| arg == "--disallowedTools")
        .expect("a deny list");
    argv[at + 1].split(',').map(str::to_string).collect()
}

#[test]
fn an_auto_child_whose_rows_ask_starts_with_the_deny_rules_and_offline_managers() {
    let _env = ParentEnv::set(GUARD_KEYS);
    let rules: Vec<&str> = DEPENDENCY_RULES
        .iter()
        .chain(PROTECTED_RULES)
        .copied()
        .collect();
    for binary in ["claude", "codex"] {
        let (run, argv) = guarded_child(binary, Some(guard_of(&rules, GUARD_ENV, true)));
        for (name, value) in GUARD_ENV {
            assert_eq!(env_of(&run, name), *value, "{binary} {name}");
        }
        if binary == "claude" {
            let denied = denied_of(&argv);
            for rule in &rules {
                assert!(denied.contains(&rule.to_string()), "{rule}");
            }
            #[cfg(windows)]
            for always in ["mcp__*", "PowerShell"] {
                assert!(denied.contains(&always.to_string()), "{always}");
            }
            #[cfg(not(windows))]
            assert_eq!(denied.last().map(String::as_str), Some("mcp__*"));
            continue;
        }
        assert!(!argv.iter().any(|arg| arg == CODEX_NETWORK), "{argv:?}");
        assert!(argv.iter().any(|arg| arg == "workspace-write"), "{argv:?}");
    }
}

#[test]
fn an_auto_child_whose_rows_allow_spawns_byte_equal_to_today() {
    let _env = ParentEnv::set(GUARD_KEYS);
    for binary in ["claude", "codex"] {
        let (bare_run, bare) = guarded_child(binary, None);
        let (empty_run, empty) = guarded_child(binary, Some(guard_of(&[], &[], false)));
        assert_eq!(bare, empty, "{binary}");
        for name in GUARD_KEYS {
            assert_eq!(env_of(&bare_run, name), "parent-value", "{binary} {name}");
            assert_eq!(env_of(&empty_run, name), "parent-value", "{binary} {name}");
        }
        if binary == "codex" {
            assert!(bare.iter().any(|arg| arg == CODEX_NETWORK), "{bare:?}");
        }
    }
}

#[test]
fn a_dependency_allowance_lifts_the_dependency_rules_and_keeps_the_protected_ones() {
    let _env = ParentEnv::set(GUARD_KEYS);
    for binary in ["claude", "codex"] {
        let (run, argv) = guarded_child(binary, Some(guard_of(PROTECTED_RULES, &[], false)));
        for name in GUARD_KEYS {
            assert_eq!(env_of(&run, name), "parent-value", "{binary} {name}");
        }
        if binary == "claude" {
            let denied = denied_of(&argv);
            for rule in PROTECTED_RULES {
                assert!(denied.contains(&rule.to_string()), "{rule}");
            }
            for rule in DEPENDENCY_RULES {
                assert!(!denied.contains(&rule.to_string()), "{rule}");
            }
            continue;
        }
        assert!(argv.iter().any(|arg| arg == CODEX_NETWORK), "{argv:?}");
    }
}
