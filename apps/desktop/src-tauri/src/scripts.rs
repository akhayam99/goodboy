use std::collections::HashMap;
use std::io::Read;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};
use std::thread;

use base64::engine::general_purpose::STANDARD;
use base64::Engine;
use portable_pty::{native_pty_system, CommandBuilder, PtySize};
use serde::Serialize;
use tauri::{AppHandle, Emitter, Runtime, State};

use crate::db::{Db, DbError};
use crate::proc::pty::{Attached, CursorReply, PtyChild, PtyInput, PtyMaster};
use crate::pty_ring::{
    empty_snapshot, new_shared_ring, push_shared, snapshot_of, ExitedStore, OutputSnapshot,
    SharedRing,
};
use crate::util::lock_or_recover;

struct PtyRun {
    spawn_id: String,
    _input: PtyInput,
    _master: PtyMaster,
    child: PtyChild,
}

#[derive(Serialize, Clone)]
#[serde(rename_all = "camelCase")]
struct ScriptOutputPayload {
    run_id: String,
    data: String,
    offset: u64,
}

#[derive(Serialize, Clone)]
#[serde(rename_all = "camelCase")]
struct ScriptExitPayload {
    run_id: String,
    exit_code: i32,
}

type PtySlot = Arc<Mutex<Option<PtyRun>>>;

struct ScriptSlot {
    run: PtySlot,
    metadata: LiveScriptRun,
    ring: SharedRing,
    was_stopped: Arc<AtomicBool>,
}

#[derive(Serialize, Clone, Debug, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct LiveScriptRun {
    run_id: String,
    script_id: String,
    name: String,
    session_id: String,
    cwd: String,
    pid: Option<u32>,
    started_at: u64,
}

#[derive(Default)]
pub struct ScriptRegistry(Arc<Mutex<HashMap<String, ScriptSlot>>>, Arc<ExitedStore>);

impl ScriptRegistry {
    pub fn new() -> Self {
        Self::default()
    }

    fn list_live(&self) -> Result<Vec<LiveScriptRun>, ScriptError> {
        let map = self.0.lock().map_err(|_| ScriptError::Poisoned)?;
        Ok(map.values().map(|slot| slot.metadata.clone()).collect())
    }

    pub(crate) fn ended_scripts(&self) -> Vec<crate::ended_work::EndedScript> {
        let Ok(live) = self.list_live() else {
            return Vec::new();
        };
        live.into_iter()
            .map(|run| crate::ended_work::EndedScript {
                script_id: run.script_id,
                session_id: run.session_id,
                name: run.name,
                cwd: run.cwd,
            })
            .collect()
    }
}

pub fn shutdown(registry: &ScriptRegistry) {
    let slots: Vec<PtySlot> = match registry.0.lock() {
        Ok(mut map) => map.drain().map(|(_, slot)| slot.run).collect(),
        Err(_) => return,
    };
    for slot in slots {
        let Ok(mut guard) = slot.lock() else {
            continue;
        };
        let Some(mut run) = guard.take() else {
            continue;
        };
        crate::proc::pty::stop(&mut run.child, &run.spawn_id, "script kill");
    }
}

#[derive(Debug, thiserror::Error)]
pub enum ScriptError {
    #[error("db error: {0}")]
    Db(#[from] rusqlite::Error),
    #[error("db mutex poisoned")]
    Poisoned,
    #[error("script not found: {0}")]
    NotFound(String),
    #[error(
        "script {0} came from an imported backup and is disabled; open it and save it to enable"
    )]
    Disabled(String),
    #[error("io error: {0}")]
    Io(String),
    #[error("a script run is already live under {0}")]
    Duplicate(String),
}

crate::util::impl_error_serialize!(ScriptError);

impl ScriptError {
    fn kind(&self) -> &'static str {
        match self {
            ScriptError::Db(_) => "db",
            ScriptError::Poisoned => "poisoned",
            ScriptError::NotFound(_) => "not_found",
            ScriptError::Disabled(_) => "disabled",
            ScriptError::Io(_) => "io",
            ScriptError::Duplicate(_) => "duplicate",
        }
    }
}

impl From<DbError> for ScriptError {
    fn from(e: DbError) -> Self {
        match e {
            DbError::Sqlite(inner) => ScriptError::Db(inner),
            DbError::Poisoned => ScriptError::Poisoned,
            _ => ScriptError::Io(e.to_string()),
        }
    }
}

#[cfg(unix)]
fn exit_code_of(status: &portable_pty::ExitStatus) -> i32 {
    let signalled = status
        .signal()
        .and_then(crate::proc::signal::number_of_name);
    if let Some(signal) = signalled {
        return 128 + signal;
    }
    i32::try_from(status.exit_code()).unwrap_or(1)
}

#[cfg(not(unix))]
fn exit_code_of(status: &portable_pty::ExitStatus) -> i32 {
    i32::try_from(status.exit_code()).unwrap_or(1)
}

#[cfg_attr(windows, allow(dead_code))]
fn bash_command(body: &str) -> CommandBuilder {
    let mut cmd = CommandBuilder::new("bash");
    cmd.arg("-c");
    cmd.arg(body);
    cmd
}

#[cfg(not(windows))]
fn shell_launch(body: &str) -> Result<crate::windows_shell::ScriptLaunch, String> {
    Ok(crate::windows_shell::ScriptLaunch {
        command: bash_command(body),
        note: None,
        file: None,
    })
}

#[cfg(windows)]
fn shell_launch(body: &str) -> Result<crate::windows_shell::ScriptLaunch, String> {
    crate::windows_shell::script_launch(body)
}

fn script_env(
    mut cmd: CommandBuilder,
    cwd: &str,
    login_env: &[(String, String)],
) -> CommandBuilder {
    cmd.cwd(cwd);
    for (key, value) in login_env {
        cmd.env(key, value);
    }
    cmd.env("PATH", crate::path_env::resolved_path());
    cmd.env("TERM", "xterm-256color");
    cmd
}

fn mount_env(mut cmd: CommandBuilder, port: Option<u16>) -> CommandBuilder {
    for (key, value) in crate::mount_port::port_env(port) {
        cmd.env(key, value);
    }
    cmd
}

#[cfg(test)]
fn build_script_command(body: &str, cwd: &str, login_env: &[(String, String)]) -> CommandBuilder {
    script_env(bash_command(body), cwd, login_env)
}

#[cfg(test)]
fn script_command_in_mount(
    body: &str,
    cwd: &str,
    login_env: &[(String, String)],
    port: Option<u16>,
) -> CommandBuilder {
    mount_env(build_script_command(body, cwd, login_env), port)
}

fn remove_launch_file(file: Option<&std::path::Path>) {
    if let Some(file) = file {
        crate::windows_shell::remove_script_file(&std::env::temp_dir(), file);
    }
}

struct ScriptSpawnRequest<R: Runtime> {
    app: AppHandle<R>,
    registry: Arc<Mutex<HashMap<String, ScriptSlot>>>,
    exited: Arc<ExitedStore>,
    script_id: String,
    name: String,
    body: String,
    run_id: String,
    session_id: String,
    mount_id: Option<String>,
    port: Option<u16>,
    cwd: String,
    cols: u16,
    rows: u16,
}

fn ensure_run_id_is_free(
    registry: &Mutex<HashMap<String, ScriptSlot>>,
    run_id: &str,
) -> Result<(), ScriptError> {
    let map = registry.lock().map_err(|_| ScriptError::Poisoned)?;
    if map.contains_key(run_id) {
        return Err(ScriptError::Duplicate(run_id.to_string()));
    }
    Ok(())
}

fn register_run(
    registry: &Mutex<HashMap<String, ScriptSlot>>,
    run_id: &str,
    slot: ScriptSlot,
) -> bool {
    let Ok(mut map) = registry.lock() else {
        return false;
    };
    if map.contains_key(run_id) {
        return false;
    }
    map.insert(run_id.to_string(), slot);
    true
}

fn owns_run(registry: &Mutex<HashMap<String, ScriptSlot>>, run_id: &str, run: &PtySlot) -> bool {
    let map = lock_or_recover(registry);
    map.get(run_id)
        .map(|entry| Arc::ptr_eq(&entry.run, run))
        .unwrap_or(true)
}

fn release_run(registry: &Mutex<HashMap<String, ScriptSlot>>, run_id: &str, run: &PtySlot) {
    let mut map = lock_or_recover(registry);
    let is_same = map
        .get(run_id)
        .is_some_and(|entry| Arc::ptr_eq(&entry.run, run));
    if is_same {
        map.remove(run_id);
    }
}

fn spawn_script<R: Runtime>(request: ScriptSpawnRequest<R>) -> Result<(), ScriptError> {
    ensure_run_id_is_free(&request.registry, &request.run_id)?;
    let pty_system = native_pty_system();
    let pair = pty_system
        .openpty(PtySize {
            rows: request.rows,
            cols: request.cols,
            pixel_width: 0,
            pixel_height: 0,
        })
        .map_err(|error| ScriptError::Io(error.to_string()))?;

    let launch = shell_launch(&request.body).map_err(ScriptError::Io)?;
    let script_file = launch.file;
    let note = launch.note;
    let mut cmd = mount_env(
        script_env(
            launch.command,
            &request.cwd,
            crate::path_env::resolved_env(),
        ),
        request.port,
    );
    let tag = crate::aux_spawn::tag_pty_spawn(&mut cmd, crate::aux_spawn::SpawnKind::Script);
    let spawned = crate::path_env::spawn_pty(pair.slave.as_ref(), cmd);
    let child = match spawned {
        Ok(child) => child,
        Err(error) => {
            remove_launch_file(script_file.as_deref());
            return Err(ScriptError::Io(error));
        }
    };
    drop(pair.slave);

    let Attached {
        master,
        reader,
        input,
    } = crate::proc::pty::attach(pair.master, &child, CursorReply::FromApp).map_err(|error| {
        remove_launch_file(script_file.as_deref());
        ScriptError::Io(error)
    })?;
    let pid = child.process_id();
    if let Some(pid) = pid {
        crate::proc::ledger::record(
            &tag,
            pid,
            crate::proc::ledger::LedgerContext {
                session_id: Some(request.session_id.clone()),
                cwd: Some(request.cwd.clone()),
                owner: crate::proc::ledger::LedgerOwner {
                    mount_id: request.mount_id.clone(),
                    ..Default::default()
                },
                ..Default::default()
            },
        );
    }
    let spawn_id = tag.id.clone();
    let slot: PtySlot = Arc::new(Mutex::new(Some(PtyRun {
        spawn_id: tag.id,
        _input: input,
        _master: master,
        child,
    })));
    let started_at = crate::util::now_millis_u64();
    let branch = crate::work_ledger::saved_mount_branch(&request.app, request.mount_id.as_deref());
    let ledger_start = crate::work_ledger::script_start(crate::work_ledger::ScriptStart {
        run_id: &request.run_id,
        script_id: &request.script_id,
        name: &request.name,
        session_id: &request.session_id,
        mount_id: request.mount_id.as_deref(),
        branch: branch.as_deref(),
        cwd: &request.cwd,
        started_at: i64::try_from(started_at).unwrap_or(i64::MAX),
    });
    let metadata = LiveScriptRun {
        run_id: request.run_id.clone(),
        script_id: request.script_id,
        name: request.name,
        session_id: request.session_id,
        cwd: request.cwd,
        pid,
        started_at,
    };

    let ring = new_shared_ring();
    if let Some(note) = note {
        let offset = push_shared(&ring, note.as_bytes());
        let _ = request.app.emit(
            "script-output",
            ScriptOutputPayload {
                run_id: request.run_id.clone(),
                data: STANDARD.encode(note.as_bytes()),
                offset,
            },
        );
    }
    let was_stopped = Arc::new(AtomicBool::new(false));
    let registered = register_run(
        &request.registry,
        &request.run_id,
        ScriptSlot {
            run: Arc::clone(&slot),
            metadata,
            ring: Arc::clone(&ring),
            was_stopped: Arc::clone(&was_stopped),
        },
    );
    if !registered {
        if let Some(mut run) = lock_or_recover(&slot).take() {
            crate::proc::pty::stop(&mut run.child, &run.spawn_id, "duplicate script kill");
        }
        remove_launch_file(script_file.as_deref());
        return Err(ScriptError::Duplicate(request.run_id));
    }
    request.exited.forget(&request.run_id);
    crate::work_ledger::save_start(&request.app, &ledger_start);

    let run_id = request.run_id;
    let app = request.app;
    let registry = request.registry;
    let exited = request.exited;
    let reader_slot = Arc::clone(&slot);
    thread::spawn(move || {
        let mut reader = reader;
        let mut buf = [0u8; 4096];
        loop {
            match reader.read(&mut buf) {
                Ok(0) | Err(_) => break,
                Ok(count) => {
                    let offset = push_shared(&ring, &buf[..count]);
                    let encoded = STANDARD.encode(&buf[..count]);
                    let _ = app.emit(
                        "script-output",
                        ScriptOutputPayload {
                            run_id: run_id.clone(),
                            data: encoded,
                            offset,
                        },
                    );
                }
            }
        }

        let exit_code = crate::proc::pty::wait_for_exit(&reader_slot, |run| &mut run.child)
            .map(|status| exit_code_of(&status))
            .unwrap_or(-1);
        remove_launch_file(script_file.as_deref());

        crate::proc::ledger::forget(&spawn_id);
        if !owns_run(&registry, &run_id, &reader_slot) {
            return;
        }
        exited.keep(&run_id, Arc::clone(&ring), exit_code);
        release_run(&registry, &run_id, &reader_slot);
        crate::work_ledger::save_end(
            &app,
            &run_id,
            crate::util::now_ms(),
            crate::work_ledger::ledger_exit_code(exit_code, was_stopped.load(Ordering::SeqCst)),
        );
        let _ = app.emit(
            "script-exit",
            ScriptExitPayload {
                run_id: run_id.clone(),
                exit_code,
            },
        );
    });

    Ok(())
}

async fn spawn_script_blocking(request: ScriptSpawnRequest<tauri::Wry>) -> Result<(), ScriptError> {
    tauri::async_runtime::spawn_blocking(move || spawn_script(request))
        .await
        .map_err(|error| ScriptError::Io(error.to_string()))?
}

fn load_enabled_script(
    conn: &rusqlite::Connection,
    script_id: &str,
) -> Result<(String, String), ScriptError> {
    let (name, body, is_enabled) = conn
        .query_row(
            "SELECT name, body, is_enabled FROM project_scripts WHERE id = ?1 LIMIT 1",
            rusqlite::params![script_id],
            |row| {
                Ok((
                    row.get::<_, String>(0)?,
                    row.get::<_, String>(1)?,
                    row.get::<_, i64>(2)?,
                ))
            },
        )
        .map_err(|error| match error {
            rusqlite::Error::QueryReturnedNoRows => ScriptError::NotFound(script_id.to_string()),
            other => ScriptError::Db(other),
        })?;
    if is_enabled == 0 {
        return Err(ScriptError::Disabled(script_id.to_string()));
    }
    Ok((name, body))
}

#[tauri::command]
#[allow(clippy::too_many_arguments)]
pub async fn workspace_script_run(
    app: AppHandle,
    state: State<'_, Db>,
    registry: State<'_, ScriptRegistry>,
    script_id: String,
    run_id: String,
    session_id: String,
    cwd: String,
    cols: u16,
    rows: u16,
) -> Result<(), ScriptError> {
    let (name, body) = {
        let conn = state.0.lock().map_err(|_| ScriptError::Poisoned)?;
        load_enabled_script(&conn, &script_id)?
    };
    let mount_id = crate::proc::ledger::mount_id_in(&state, &session_id, Some(&cwd));
    let port = crate::mount_port::port_in(&state, mount_id.as_deref());
    spawn_script_blocking(ScriptSpawnRequest {
        app,
        registry: Arc::clone(&registry.0),
        exited: Arc::clone(&registry.1),
        script_id,
        name,
        body,
        run_id,
        session_id,
        mount_id,
        port,
        cwd,
        cols,
        rows,
    })
    .await
}

#[tauri::command]
#[allow(clippy::too_many_arguments)]
pub async fn workspace_script_run_adhoc(
    app: AppHandle,
    state: State<'_, Db>,
    registry: State<'_, ScriptRegistry>,
    script_id: String,
    name: String,
    body: String,
    run_id: Option<String>,
    session_id: String,
    cwd: String,
    cols: u16,
    rows: u16,
) -> Result<String, ScriptError> {
    let run_id = run_id.unwrap_or_else(|| format!("adhoc-{:032x}", rand::random::<u128>()));
    let mount_id = crate::proc::ledger::mount_id_in(&state, &session_id, Some(&cwd));
    let port = crate::mount_port::port_in(&state, mount_id.as_deref());
    spawn_script_blocking(ScriptSpawnRequest {
        app,
        registry: Arc::clone(&registry.0),
        exited: Arc::clone(&registry.1),
        script_id,
        name,
        body,
        run_id: run_id.clone(),
        session_id,
        mount_id,
        port,
        cwd,
        cols,
        rows,
    })
    .await?;
    Ok(run_id)
}

#[tauri::command]
pub async fn workspace_script_snapshot(
    registry: State<'_, ScriptRegistry>,
    run_id: String,
) -> Result<OutputSnapshot, ScriptError> {
    snapshot_run(&registry, &run_id)
}

fn snapshot_run(registry: &ScriptRegistry, run_id: &str) -> Result<OutputSnapshot, ScriptError> {
    let ring = {
        let map = registry.0.lock().map_err(|_| ScriptError::Poisoned)?;
        map.get(run_id).map(|slot| Arc::clone(&slot.ring))
    };
    if let Some(ring) = ring {
        return Ok(snapshot_of(&ring, None));
    }
    Ok(registry.1.snapshot(run_id).unwrap_or_else(empty_snapshot))
}

#[tauri::command]
pub async fn workspace_script_list_live(
    registry: State<'_, ScriptRegistry>,
) -> Result<Vec<LiveScriptRun>, ScriptError> {
    registry.list_live()
}

fn stop_run(mut run: PtyRun) -> usize {
    let signalled = crate::proc::pty::stop(&mut run.child, &run.spawn_id, "script kill");
    let _ = run.child.wait();
    signalled
}

fn take_for_stop(
    registry: &Mutex<HashMap<String, ScriptSlot>>,
    run_id: &str,
) -> Result<Option<PtySlot>, ScriptError> {
    let mut map = registry.lock().map_err(|_| ScriptError::Poisoned)?;
    Ok(map.remove(run_id).map(|slot| {
        slot.was_stopped.store(true, Ordering::SeqCst);
        slot.run
    }))
}

#[tauri::command]
pub async fn workspace_script_cancel(
    registry: State<'_, ScriptRegistry>,
    run_id: String,
) -> Result<(), ScriptError> {
    let slot = take_for_stop(&registry.0, &run_id)?;
    let Some(slot) = slot else {
        return Ok(());
    };
    let stopped_run_id = run_id.clone();
    tauri::async_runtime::spawn_blocking(move || {
        let Ok(mut guard) = slot.lock() else {
            return;
        };
        let Some(run) = guard.take() else {
            return;
        };
        let signalled = stop_run(run);
        log::info!("[script] stop {stopped_run_id}: signalled {signalled} processes");
    })
    .await
    .map_err(|error| ScriptError::Io(error.to_string()))?;
    Ok(())
}

#[cfg(test)]
mod wire_shape;

#[cfg(test)]
mod tests {
    use super::*;

    fn login_env() -> Vec<(String, String)> {
        vec![
            ("GITHUB_PACKAGES_TOKEN".to_string(), "tok".to_string()),
            ("NVM_DIR".to_string(), "/home/u/.nvm".to_string()),
        ]
    }

    fn scripts_conn() -> rusqlite::Connection {
        let conn = rusqlite::Connection::open_in_memory().unwrap();
        conn.execute_batch(
            "CREATE TABLE project_scripts (
                id TEXT PRIMARY KEY, name TEXT NOT NULL, body TEXT NOT NULL,
                is_enabled INTEGER NOT NULL DEFAULT 1
            );
            INSERT INTO project_scripts (id, name, body, is_enabled)
            VALUES ('lint', 'lint', 'echo lint', 1), ('imported', 'deploy', 'echo deploy', 0);",
        )
        .unwrap();
        conn
    }

    #[test]
    fn an_enabled_saved_script_loads_for_a_run() {
        let conn = scripts_conn();
        let (name, body) = load_enabled_script(&conn, "lint").expect("enabled script loads");
        assert_eq!((name.as_str(), body.as_str()), ("lint", "echo lint"));
    }

    #[test]
    fn a_disabled_saved_script_is_refused_for_a_run() {
        let conn = scripts_conn();
        let error = load_enabled_script(&conn, "imported").expect_err("disabled script refused");
        assert!(matches!(error, ScriptError::Disabled(id) if id == "imported"));
    }

    #[test]
    fn a_missing_script_and_a_database_that_cannot_answer_are_told_apart() {
        let conn = scripts_conn();
        let missing = load_enabled_script(&conn, "gone").expect_err("missing script refused");
        assert!(matches!(missing, ScriptError::NotFound(id) if id == "gone"));

        conn.execute_batch("DROP TABLE project_scripts").unwrap();
        let broken = load_enabled_script(&conn, "lint").expect_err("the database is broken");
        assert!(matches!(broken, ScriptError::Db(_)));
    }

    #[test]
    fn script_runs_through_bash_with_the_body_and_cwd() {
        let cmd = build_script_command("yarn install", "/tmp/worktree", &login_env());
        let argv: Vec<String> = cmd
            .get_argv()
            .iter()
            .map(|a| a.to_string_lossy().into_owned())
            .collect();
        assert_eq!(argv, vec!["bash", "-c", "yarn install"]);
        assert_eq!(
            cmd.get_cwd().map(|c| c.to_string_lossy().into_owned()),
            Some("/tmp/worktree".to_string())
        );
    }

    #[test]
    fn script_inherits_the_login_shell_environment() {
        let cmd = build_script_command("yarn install", "/tmp/worktree", &login_env());
        assert_eq!(
            cmd.get_env("GITHUB_PACKAGES_TOKEN")
                .map(|v| v.to_string_lossy().into_owned()),
            Some("tok".to_string())
        );
        assert_eq!(
            cmd.get_env("NVM_DIR")
                .map(|v| v.to_string_lossy().into_owned()),
            Some("/home/u/.nvm".to_string())
        );
    }

    #[test]
    fn script_path_and_term_win_over_the_login_environment() {
        let env = vec![
            ("PATH".to_string(), "/stale".to_string()),
            ("TERM".to_string(), "dumb".to_string()),
        ];
        let cmd = build_script_command("echo hi", "/tmp", &env);
        assert_eq!(
            cmd.get_env("TERM")
                .map(|v| v.to_string_lossy().into_owned()),
            Some("xterm-256color".to_string())
        );
        assert_ne!(
            cmd.get_env("PATH")
                .map(|v| v.to_string_lossy().into_owned()),
            Some("/stale".to_string())
        );
    }

    #[test]
    fn a_script_in_a_mount_gets_the_mount_port_over_the_login_one() {
        let env = vec![("PORT".to_string(), "3000".to_string())];
        let in_mount = script_command_in_mount("pnpm dev", "/tmp", &env, Some(41230));
        assert_eq!(
            in_mount
                .get_env("PORT")
                .map(|v| v.to_string_lossy().into_owned()),
            Some("41230".to_string())
        );
        let outside = script_command_in_mount("pnpm dev", "/tmp", &env, None);
        assert_eq!(
            outside
                .get_env("PORT")
                .map(|v| v.to_string_lossy().into_owned()),
            Some("3000".to_string())
        );
    }

    #[test]
    fn registry_retains_and_lists_live_run_metadata() {
        let registry = ScriptRegistry::new();
        let metadata = LiveScriptRun {
            run_id: "run-1".to_string(),
            script_id: "script-1".to_string(),
            name: "Script one".to_string(),
            session_id: "session-1".to_string(),
            cwd: "/work/ledger-core".to_string(),
            pid: Some(4321),
            started_at: 1234,
        };
        registry.0.lock().unwrap().insert(
            metadata.run_id.clone(),
            ScriptSlot {
                run: Arc::new(Mutex::new(None)),
                metadata: metadata.clone(),
                ring: new_shared_ring(),
                was_stopped: Arc::new(AtomicBool::new(false)),
            },
        );

        assert_eq!(registry.list_live().unwrap(), vec![metadata]);
    }

    #[cfg(unix)]
    fn spawn_pty_run(body: &str) -> (PtyRun, Box<dyn Read + Send>) {
        spawn_pty_run_with_env(body, &[])
    }

    #[cfg(unix)]
    fn spawn_pty_run_with_env(
        body: &str,
        login_env: &[(String, String)],
    ) -> (PtyRun, Box<dyn Read + Send>) {
        let pair = native_pty_system()
            .openpty(PtySize {
                rows: 24,
                cols: 80,
                pixel_width: 0,
                pixel_height: 0,
            })
            .expect("open pty");
        let mut cmd = build_script_command(body, "/tmp", login_env);
        let tag = crate::aux_spawn::tag_pty_spawn(&mut cmd, crate::aux_spawn::SpawnKind::Script);
        let child = pair.slave.spawn_command(cmd).expect("spawn script");
        drop(pair.slave);
        let attached =
            crate::proc::pty::attach(pair.master, &child, CursorReply::FromApp).expect("attach");
        let run = PtyRun {
            spawn_id: tag.id,
            _input: attached.input,
            _master: attached.master,
            child,
        };
        (run, attached.reader)
    }

    #[cfg(unix)]
    fn read_background_pid(mut reader: Box<dyn Read + Send>) -> libc::pid_t {
        let mut seen = String::new();
        let mut buf = [0u8; 256];
        loop {
            let count = reader.read(&mut buf).expect("read pty");
            assert!(count > 0, "pty closed before the pid was printed: {seen}");
            seen.push_str(&String::from_utf8_lossy(&buf[..count]));
            let pid = seen
                .lines()
                .filter_map(|line| line.trim().strip_prefix("pid=")?.parse().ok())
                .next();
            if let Some(pid) = pid {
                thread::spawn(move || std::io::copy(&mut reader, &mut std::io::sink()));
                return pid;
            }
        }
    }

    #[cfg(unix)]
    #[test]
    fn stop_run_kills_a_descendant_that_ignores_hangup() {
        let (run, reader) = spawn_pty_run("trap \"\" HUP; sleep 30 & echo pid=$!; wait");
        let descendant = read_background_pid(reader);
        assert!(crate::proc::signal::exists(descendant as u32));

        let signalled = stop_run(run);

        assert!(signalled >= 1);
        let mut alive = true;
        for _ in 0..20 {
            if !crate::proc::signal::exists(descendant as u32) {
                alive = false;
                break;
            }
            thread::sleep(std::time::Duration::from_millis(50));
        }
        assert!(!alive, "the script's background process outlived Stop");
    }

    #[cfg(unix)]
    #[test]
    fn stop_run_reaps_an_orphan_that_left_the_session_by_its_tag() {
        use crate::proc::reap::unix::test_support::{
            is_gone, is_running, HELPER_FLAG, HELPER_TEST,
        };
        let exe = std::env::current_exe().expect("test executable");
        let body = format!(
            "(perl -MPOSIX -e 'POSIX::setsid(); exec @ARGV' -- '{}' --exact {} --nocapture --test-threads=1 >/dev/null 2>&1 </dev/null & echo pid=$!); sleep 30",
            exe.display(),
            HELPER_TEST
        );
        let env = vec![(HELPER_FLAG.to_string(), "1".to_string())];
        let (run, reader) = spawn_pty_run_with_env(&body, &env);
        let orphan = read_background_pid(reader) as u32;
        std::thread::sleep(std::time::Duration::from_millis(500));
        assert!(is_running(orphan));

        stop_run(run);

        assert!(is_gone(orphan), "the orphan outlived Stop");
    }

    #[cfg(unix)]
    fn run_script_to_exit_code(body: &str) -> i32 {
        use tauri::Listener;
        let dir = crate::proc::ledger::test_support::scratch_dir("exit");
        let app = tauri::test::mock_app();
        let (sender, receiver) = std::sync::mpsc::channel::<String>();
        app.handle().listen("script-exit", move |event| {
            let _ = sender.send(event.payload().to_string());
        });
        spawn_script(ScriptSpawnRequest {
            app: app.handle().clone(),
            registry: Arc::new(Mutex::new(HashMap::new())),
            exited: Arc::new(ExitedStore::default()),
            script_id: "script-1".to_string(),
            name: "Exit probe".to_string(),
            body: body.to_string(),
            run_id: "run-exit".to_string(),
            session_id: "session-1".to_string(),
            mount_id: None,
            port: None,
            cwd: dir.to_string_lossy().into_owned(),
            cols: 80,
            rows: 24,
        })
        .expect("spawn the script");
        let payload = receiver
            .recv_timeout(std::time::Duration::from_secs(10))
            .expect("script-exit");
        let _ = std::fs::remove_dir_all(&dir);
        let value: serde_json::Value = serde_json::from_str(&payload).expect("payload json");
        value["exitCode"].as_i64().expect("exit code") as i32
    }

    #[cfg(unix)]
    #[test]
    fn a_finished_script_snapshot_keeps_the_tail_and_the_exit_code() {
        use tauri::Listener;
        let dir = crate::proc::ledger::test_support::scratch_dir("snapshot");
        let app = tauri::test::mock_app();
        let (sender, receiver) = std::sync::mpsc::channel::<String>();
        app.handle().listen("script-exit", move |event| {
            let _ = sender.send(event.payload().to_string());
        });
        let registry = ScriptRegistry::new();
        spawn_script(ScriptSpawnRequest {
            app: app.handle().clone(),
            registry: Arc::clone(&registry.0),
            exited: Arc::clone(&registry.1),
            script_id: "script-1".to_string(),
            name: "Snapshot probe".to_string(),
            body: "i=1; while [ $i -le 600 ]; do echo line-$i; i=$((i+1)); done; exit 4"
                .to_string(),
            run_id: "run-snapshot".to_string(),
            session_id: "session-1".to_string(),
            mount_id: None,
            port: None,
            cwd: dir.to_string_lossy().into_owned(),
            cols: 80,
            rows: 24,
        })
        .expect("spawn the script");
        receiver
            .recv_timeout(std::time::Duration::from_secs(10))
            .expect("script-exit");
        let snapshot = snapshot_run(&registry, "run-snapshot").expect("snapshot");
        let _ = std::fs::remove_dir_all(&dir);
        let text = String::from_utf8(STANDARD.decode(snapshot.data).unwrap()).unwrap();
        assert!(text.contains("line-600"));
        assert!(text.contains("line-1\r\n"));
        assert_eq!(snapshot.offset, 0);
        assert_eq!(snapshot.exit_code, Some(4));
        assert_eq!(
            snapshot_run(&registry, "unknown").expect("empty").data,
            String::new()
        );
    }

    #[cfg(unix)]
    #[test]
    fn a_script_reports_its_real_exit_code() {
        assert_eq!(run_script_to_exit_code("exit 0"), 0);
        assert_eq!(run_script_to_exit_code("exit 3"), 3);
        assert_eq!(run_script_to_exit_code("exit 255"), 255);
    }

    #[cfg(unix)]
    #[test]
    fn a_script_killed_by_sigkill_reports_137() {
        assert_eq!(run_script_to_exit_code("kill -9 $$"), 137);
    }

    #[cfg(unix)]
    #[test]
    fn a_script_killed_by_sigterm_reports_143() {
        assert_eq!(run_script_to_exit_code("kill -15 $$"), 143);
    }

    #[cfg(unix)]
    #[test]
    fn an_unknown_signal_name_keeps_the_pty_exit_code() {
        assert_eq!(
            exit_code_of(&portable_pty::ExitStatus::with_signal("not a signal")),
            1
        );
        assert_eq!(
            exit_code_of(&portable_pty::ExitStatus::with_exit_code(7)),
            7
        );
    }

    #[cfg(unix)]
    #[test]
    fn a_running_script_is_in_the_ledger_with_its_pid_and_cwd_until_it_ends() {
        let dir = crate::proc::ledger::test_support::scratch_dir("script");
        let cwd = dir.to_string_lossy().into_owned();
        let flag = dir.join("stop");
        let body = format!("while [ ! -e '{}' ]; do sleep 0.05; done", flag.display());
        let app = tauri::test::mock_app();
        let registry = ScriptRegistry::new();

        spawn_script(ScriptSpawnRequest {
            app: app.handle().clone(),
            registry: Arc::clone(&registry.0),
            exited: Arc::clone(&registry.1),
            script_id: "script-1".to_string(),
            name: "Wait for flag".to_string(),
            body,
            run_id: "run-ledger".to_string(),
            session_id: "session-3".to_string(),
            mount_id: Some("mount-credit".to_string()),
            port: None,
            cwd: cwd.clone(),
            cols: 80,
            rows: 24,
        })
        .expect("spawn the script");

        let row = crate::proc::ledger::test_support::wait_for_row(&cwd);
        assert_eq!(row.kind, "script");
        assert_eq!(row.session_id.as_deref(), Some("session-3"));
        assert_eq!(row.mount_id.as_deref(), Some("mount-credit"));
        assert!(row.pid > 0);
        let live = registry.list_live().expect("list");
        assert_eq!(live.len(), 1);
        assert_eq!(live[0].pid, Some(row.pid));

        std::fs::write(&flag, "").expect("write the flag");

        crate::proc::ledger::test_support::assert_row_gone(&cwd);
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[cfg(unix)]
    fn request_for(
        app: &tauri::App<tauri::test::MockRuntime>,
        registry: &ScriptRegistry,
        run_id: &str,
        cwd: &str,
        body: &str,
    ) -> ScriptSpawnRequest<tauri::test::MockRuntime> {
        ScriptSpawnRequest {
            app: app.handle().clone(),
            registry: Arc::clone(&registry.0),
            exited: Arc::clone(&registry.1),
            script_id: "script-1".to_string(),
            name: "Probe".to_string(),
            body: body.to_string(),
            run_id: run_id.to_string(),
            session_id: "session-5".to_string(),
            mount_id: None,
            port: None,
            cwd: cwd.to_string(),
            cols: 80,
            rows: 24,
        }
    }

    #[cfg(unix)]
    #[test]
    fn stopping_a_run_saves_the_stop_code_and_the_branch_it_started_on() {
        use std::sync::atomic::AtomicU64;
        use tauri::Manager;

        let conn = crate::test_support::migrated_connection();
        conn.execute_batch(
            "INSERT INTO workspaces (id, name, slug, created_at, updated_at)
               VALUES ('w1', 'Harborline', 'harborline', 1, 1);
             INSERT INTO sessions (id, workspace_id, goal, state_kind, created_at, updated_at)
               VALUES ('session-5', 'w1', 'Ship payments-api', 'idle', 1, 1);
             INSERT INTO session_worktrees (id, session_id, worktree_path, branch, created_at)
               VALUES ('mount-1', 'session-5', '/work/payments-api', 'nw/retry', 1);",
        )
        .expect("seed applies");
        let dir = crate::proc::ledger::test_support::scratch_dir("script-stop");
        let cwd = dir.to_string_lossy().into_owned();
        let app = tauri::test::mock_app();
        app.manage(Db(
            Mutex::new(conn),
            std::path::PathBuf::new(),
            AtomicU64::new(0),
        ));
        let registry = ScriptRegistry::new();
        let mut request = request_for(&app, &registry, "run-stop", &cwd, "sleep 30");
        request.mount_id = Some("mount-1".to_string());
        spawn_script(request).expect("spawn the script");
        crate::proc::ledger::test_support::wait_for_row(&cwd);

        let slot = take_for_stop(&registry.0, "run-stop")
            .expect("registry readable")
            .expect("run is live");
        let run = lock_or_recover(&slot).take().expect("run is held");
        stop_run(run);

        let db = app.state::<Db>();
        let deadline = std::time::Instant::now() + std::time::Duration::from_secs(10);
        let saved = loop {
            let row = lock_or_recover(&db.0)
                .query_row(
                    "SELECT exit_code, payload_json FROM work_events WHERE run_id = 'run-stop'",
                    [],
                    |row| Ok((row.get::<_, Option<i32>>(0)?, row.get::<_, String>(1)?)),
                )
                .expect("run row exists");
            if row.0.is_some() || std::time::Instant::now() > deadline {
                break row;
            }
            thread::sleep(std::time::Duration::from_millis(50));
        };

        assert_eq!(saved.0, Some(crate::work_ledger::STOPPED_EXIT_CODE));
        let payload: serde_json::Value = serde_json::from_str(&saved.1).expect("payload parses");
        assert_eq!(payload["branch"], serde_json::json!("nw/retry"));
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[cfg(unix)]
    #[test]
    fn a_run_id_that_is_still_live_is_refused_and_the_first_run_keeps_its_entry() {
        let dir = crate::proc::ledger::test_support::scratch_dir("script-duplicate");
        let cwd = dir.to_string_lossy().into_owned();
        let flag = dir.join("stop");
        let wait_body = format!("while [ ! -e '{}' ]; do sleep 0.05; done", flag.display());
        let app = tauri::test::mock_app();
        let registry = ScriptRegistry::new();
        spawn_script(request_for(&app, &registry, "run-dup", &cwd, &wait_body)).expect("first run");
        let first = crate::proc::ledger::test_support::wait_for_row(&cwd);

        let second = spawn_script(request_for(&app, &registry, "run-dup", &cwd, "echo second"));

        assert!(matches!(second, Err(ScriptError::Duplicate(id)) if id == "run-dup"));
        let live = registry.list_live().expect("list");
        assert_eq!(live.len(), 1);
        assert_eq!(live[0].pid, Some(first.pid));
        std::fs::write(&flag, "").expect("write the flag");
        crate::proc::ledger::test_support::assert_row_gone(&cwd);
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn registering_over_a_live_run_id_is_refused() {
        let registry = ScriptRegistry::new();
        let slot = |run_id: &str| ScriptSlot {
            run: Arc::new(Mutex::new(None)),
            metadata: LiveScriptRun {
                run_id: run_id.to_string(),
                script_id: "script-1".to_string(),
                name: "Probe".to_string(),
                session_id: "session-1".to_string(),
                cwd: "/work/ledger-core".to_string(),
                pid: None,
                started_at: 1,
            },
            ring: new_shared_ring(),
            was_stopped: Arc::new(AtomicBool::new(false)),
        };

        assert!(register_run(&registry.0, "run-a", slot("run-a")));
        assert!(!register_run(&registry.0, "run-a", slot("run-a")));
        assert!(ensure_run_id_is_free(&registry.0, "run-a").is_err());
        assert!(ensure_run_id_is_free(&registry.0, "run-b").is_ok());
    }

    #[test]
    fn a_finished_run_removes_only_its_own_entry() {
        let registry = ScriptRegistry::new();
        let old: PtySlot = Arc::new(Mutex::new(None));
        let current: PtySlot = Arc::new(Mutex::new(None));
        registry.0.lock().unwrap().insert(
            "run-a".to_string(),
            ScriptSlot {
                run: Arc::clone(&current),
                metadata: LiveScriptRun {
                    run_id: "run-a".to_string(),
                    script_id: "script-1".to_string(),
                    name: "Probe".to_string(),
                    session_id: "session-1".to_string(),
                    cwd: "/work/ledger-core".to_string(),
                    pid: None,
                    started_at: 1,
                },
                ring: new_shared_ring(),
                was_stopped: Arc::new(AtomicBool::new(false)),
            },
        );

        assert!(!owns_run(&registry.0, "run-a", &old));
        release_run(&registry.0, "run-a", &old);
        assert_eq!(registry.0.lock().unwrap().len(), 1);

        assert!(owns_run(&registry.0, "run-a", &current));
        release_run(&registry.0, "run-a", &current);
        assert!(registry.0.lock().unwrap().is_empty());
        assert!(owns_run(&registry.0, "run-a", &old));
    }

    #[cfg(unix)]
    #[test]
    fn waiting_for_a_run_never_holds_its_slot_lock() {
        let dir = crate::proc::ledger::test_support::scratch_dir("script-lock");
        let cwd = dir.to_string_lossy().into_owned();
        let flag = dir.join("stop");
        let body = format!("while [ ! -e '{}' ]; do sleep 0.05; done", flag.display());
        let app = tauri::test::mock_app();
        let registry = ScriptRegistry::new();
        spawn_script(request_for(&app, &registry, "run-lock", &cwd, &body)).expect("run");
        crate::proc::ledger::test_support::wait_for_row(&cwd);
        let slot = Arc::clone(&registry.0.lock().unwrap().get("run-lock").unwrap().run);

        for _ in 0..10 {
            assert!(slot.try_lock().is_ok(), "the reader holds the slot lock");
            thread::sleep(std::time::Duration::from_millis(30));
        }

        std::fs::write(&flag, "").expect("write the flag");
        crate::proc::ledger::test_support::assert_row_gone(&cwd);
        let _ = std::fs::remove_dir_all(&dir);
    }
}
