#![cfg_attr(not(unix), allow(dead_code))]

mod args;
mod auto_child;
mod browser;
mod browser_act;
mod cli;
mod dispatch;
mod github;
mod harmless_mentions;
mod limits;
mod long_text;
pub mod mount;
#[cfg(windows)]
mod pipe;
mod program;
pub mod project;
pub mod protocol;
mod series;
mod session_files;
mod slack;
pub mod tool_need;
mod untrusted;

use std::path::{Path, PathBuf};
use std::process::Command;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::OnceLock;

use protocol::{
    QueryRequest, QueryResponse, BIN_ENV, MOUNT_ENV, RUN_ENV, SESSION_ENV, SOCKET_ENV,
    SOCKET_PREFIX, SOCKET_SUFFIX, WORKSPACE_ENV,
};

pub(crate) use auto_child::{
    spawn_turn, SpawnTurnParams, TurnId, TurnKind, TurnProcess, TurnScope, ACTING_ROLE,
};
pub(crate) use cli::dispatch as run_cli;
#[cfg(feature = "query-program")]
pub(crate) use cli::explain;
pub(crate) use program::{exe_path, lead_path_with_program, path_with_program};

#[cfg(all(test, unix))]
pub(crate) use auto_child::{caller_of, kind_of_pid, Caller};
#[cfg(all(test, windows))]
pub(crate) use cli::said_to;

#[cfg(all(test, windows))]
mod windows_tests;

#[cfg(all(test, not(windows)))]
use crate::app_paths::APP_DIR;
const SOCKET_DIR: &str = "query";
const SWEEP_SUFFIX: &str = ".sweep-";

static SOCKET_PATH: OnceLock<Option<PathBuf>> = OnceLock::new();
static LISTENING: AtomicBool = AtomicBool::new(false);

fn socket_file_name(pid: u32) -> String {
    format!("{}{}{}", SOCKET_PREFIX, pid, SOCKET_SUFFIX)
}

fn socket_pid(file_name: &str) -> Option<u32> {
    file_name
        .strip_prefix(SOCKET_PREFIX)?
        .strip_suffix(SOCKET_SUFFIX)?
        .parse::<u32>()
        .ok()
}

fn socket_path() -> Option<&'static Path> {
    SOCKET_PATH.get_or_init(bridge_address).as_deref()
}

#[cfg(not(windows))]
fn bridge_address() -> Option<PathBuf> {
    crate::app_paths::data_dir().ok().map(|dir| {
        dir.join(SOCKET_DIR)
            .join(socket_file_name(std::process::id()))
    })
}

#[cfg(windows)]
fn bridge_address() -> Option<PathBuf> {
    Some(crate::proc::windows_pipe::fresh_name("query").into())
}

#[cfg(not(windows))]
pub(crate) fn socket_directory() -> Option<&'static Path> {
    socket_path()?.parent()
}

#[cfg(windows)]
pub(crate) fn socket_directory() -> Option<&'static Path> {
    None
}

fn abandoned_sockets<'a>(
    file_names: impl Iterator<Item = &'a str>,
    is_alive: &dyn Fn(u32) -> bool,
) -> Vec<(String, u32)> {
    file_names
        .filter_map(|name| socket_pid(name).map(|pid| (name.to_string(), pid)))
        .filter(|(_, pid)| !is_alive(*pid))
        .collect()
}

fn sweeper_pid(file_name: &str) -> Option<u32> {
    file_name.rsplit_once(SWEEP_SUFFIX)?.1.parse::<u32>().ok()
}

fn abandoned_staged_files<'a>(
    file_names: impl Iterator<Item = &'a str>,
    is_alive: &dyn Fn(u32) -> bool,
) -> Vec<String> {
    file_names
        .filter(|name| sweeper_pid(name).is_some_and(|pid| !is_alive(pid)))
        .map(str::to_string)
        .collect()
}

#[cfg(not(windows))]
fn serving(is_listening: bool, socket: Option<&Path>) -> bool {
    is_listening && socket.map(Path::exists).unwrap_or(false)
}

#[cfg(windows)]
fn serving(is_listening: bool, socket: Option<&Path>) -> bool {
    is_listening && socket.is_some() && exe_path().is_some()
}

pub(crate) fn is_serving() -> bool {
    serving(LISTENING.load(Ordering::SeqCst), socket_path())
}

#[tauri::command]
pub fn query_bridge_serving() -> bool {
    is_serving()
}

pub(crate) struct TurnBinding<'a> {
    pub(crate) workspace_id: Option<&'a str>,
    pub(crate) session_id: Option<&'a str>,
    pub(crate) mount_id: Option<&'a str>,
    pub(crate) run_id: Option<&'a str>,
}

pub(crate) fn apply_turn_env(command: &mut Command, binding: TurnBinding<'_>) {
    if !is_serving() {
        return;
    }
    let Some(socket) = socket_path() else {
        return;
    };
    command.env(SOCKET_ENV, socket);
    if let Some(workspace_id) = binding.workspace_id {
        command.env(WORKSPACE_ENV, workspace_id);
    }
    if let Some(session_id) = binding.session_id {
        command.env(SESSION_ENV, session_id);
    }
    if let Some(mount_id) = binding.mount_id {
        command.env(MOUNT_ENV, mount_id);
    }
    if let Some(run_id) = binding.run_id {
        command.env(RUN_ENV, run_id);
    }
    if let Some(exe) = exe_path() {
        command.env(BIN_ENV, exe);
    }
    lead_path_with_program(command);
}

#[cfg(unix)]
fn is_pid_alive(pid: u32) -> bool {
    if pid == 0 {
        return true;
    }
    crate::proc::signal::is_reachable(pid)
}

#[cfg(unix)]
fn has_listener(path: &Path) -> bool {
    std::os::unix::net::UnixStream::connect(path).is_ok()
}

#[cfg(unix)]
fn staged_name(path: &Path) -> PathBuf {
    let mut name = path.as_os_str().to_os_string();
    name.push(format!("{}{}", SWEEP_SUFFIX, std::process::id()));
    PathBuf::from(name)
}

#[cfg(unix)]
fn restore_staged(staged: &Path, path: &Path) {
    if std::fs::hard_link(staged, path).is_err() {
        return;
    }
    let _ = std::fs::remove_file(staged);
}

#[cfg(unix)]
fn discard_unless_owned(path: &Path, is_owned: &dyn Fn(&Path) -> bool) {
    let staged = staged_name(path);
    if std::fs::rename(path, &staged).is_err() {
        return;
    }
    if is_owned(&staged) {
        restore_staged(&staged, path);
        return;
    }
    let _ = std::fs::remove_file(&staged);
}

#[cfg(unix)]
fn sweep_abandoned_sockets(dir: &Path) {
    let Ok(entries) = std::fs::read_dir(dir) else {
        return;
    };
    let file_names: Vec<String> = entries
        .filter_map(|entry| entry.ok())
        .filter_map(|entry| entry.file_name().into_string().ok())
        .collect();
    for (name, pid) in abandoned_sockets(file_names.iter().map(String::as_str), &is_pid_alive) {
        discard_unless_owned(&dir.join(name), &|_| is_pid_alive(pid));
    }
    for name in abandoned_staged_files(file_names.iter().map(String::as_str), &is_pid_alive) {
        let _ = std::fs::remove_file(dir.join(name));
    }
    discard_unless_owned(&dir.join(protocol::LEGACY_SOCKET_FILE), &has_listener);
}

#[cfg(unix)]
fn is_private_dir(path: &Path) -> bool {
    use std::os::unix::fs::PermissionsExt;
    std::fs::symlink_metadata(path)
        .is_ok_and(|meta| meta.file_type().is_dir() && meta.permissions().mode() & 0o077 == 0)
}

#[cfg(unix)]
fn prepare_socket_dir(dir: &Path) -> std::io::Result<()> {
    prepare_socket_dir_racing(dir, &|| {})
}

#[cfg(unix)]
fn tolerate(outcome: std::io::Result<()>, kind: std::io::ErrorKind) -> std::io::Result<()> {
    match outcome {
        Err(error) if error.kind() == kind => Ok(()),
        other => other,
    }
}

#[cfg(unix)]
fn is_real_dir(path: &Path) -> bool {
    std::fs::symlink_metadata(path).is_ok_and(|meta| meta.file_type().is_dir())
}

#[cfg(unix)]
fn prepare_socket_dir_racing(dir: &Path, between: &dyn Fn()) -> std::io::Result<()> {
    use std::io::ErrorKind;
    use std::os::unix::fs::{OpenOptionsExt, PermissionsExt};

    match std::fs::symlink_metadata(dir) {
        Ok(meta) if meta.file_type().is_dir() => {}
        Ok(_) => {
            between();
            let removed = tolerate(std::fs::remove_file(dir), ErrorKind::NotFound);
            if removed.is_err() && !is_real_dir(dir) {
                return removed;
            }
            tolerate(std::fs::create_dir(dir), ErrorKind::AlreadyExists)?;
        }
        Err(error) if error.kind() == ErrorKind::NotFound => {
            if let Some(parent) = dir.parent() {
                std::fs::create_dir_all(parent)?;
            }
            between();
            tolerate(std::fs::create_dir(dir), ErrorKind::AlreadyExists)?;
        }
        Err(error) => return Err(error),
    }
    let opened = std::fs::OpenOptions::new()
        .read(true)
        .custom_flags(libc::O_NOFOLLOW | libc::O_DIRECTORY)
        .open(dir)?;
    opened.set_permissions(std::fs::Permissions::from_mode(0o700))?;
    if !is_private_dir(dir) {
        return Err(std::io::Error::other("the socket folder is not private"));
    }
    Ok(())
}

fn watch_turn_ends(app: &tauri::AppHandle) {
    let app = app.clone();
    auto_child::on_turn_end(move |pid| crate::browser::act::turn_ended(&app, pid));
}

#[cfg(unix)]
pub(crate) fn start(app: tauri::AppHandle) {
    use std::os::unix::fs::PermissionsExt;
    use tokio::net::UnixListener;

    watch_turn_ends(&app);

    let Some(path) = socket_path() else {
        return;
    };
    let Some(parent) = path.parent() else {
        return;
    };
    if let Err(error) = prepare_socket_dir(parent) {
        log::warn!("query bridge: socket directory unavailable: {error}");
        return;
    }
    sweep_abandoned_sockets(parent);
    if let Some(state) = parent.parent() {
        sweep_abandoned_sockets(state);
    }
    let _ = std::fs::remove_file(path);
    tauri::async_runtime::spawn(async move {
        let Some(path) = socket_path() else {
            return;
        };
        let listener = match UnixListener::bind(path) {
            Ok(listener) => listener,
            Err(error) => {
                log::warn!("query bridge: socket unavailable: {error}");
                return;
            }
        };
        if let Err(error) = std::fs::set_permissions(path, std::fs::Permissions::from_mode(0o600)) {
            log::warn!("query bridge: socket permissions not narrowed: {error}");
            let _ = std::fs::remove_file(path);
            return;
        }
        LISTENING.store(true, Ordering::SeqCst);
        let slots = std::sync::Arc::new(tokio::sync::Semaphore::new(limits::MAX_CONNECTIONS));
        loop {
            let Ok((stream, _)) = listener.accept().await else {
                break;
            };
            if !limits::is_same_user(stream.peer_cred().ok().map(|cred| cred.uid())) {
                log::warn!("query bridge: refused a connection from another user");
                continue;
            }
            let Some(slot) = limits::acquire_slot(&slots) else {
                log::warn!("query bridge: refused a connection over the limit");
                continue;
            };
            let app = app.clone();
            tauri::async_runtime::spawn(async move {
                serve_connection(stream, app).await;
                drop(slot);
            });
        }
        LISTENING.store(false, Ordering::SeqCst);
    });
}

#[cfg(windows)]
pub(crate) fn start(app: tauri::AppHandle) {
    watch_turn_ends(&app);

    let Some(name) = socket_path().map(|path| path.as_os_str().to_os_string()) else {
        return;
    };
    tauri::async_runtime::spawn(async move {
        let listener = match crate::proc::windows_pipe::Listener::open(name) {
            Ok(listener) => listener,
            Err(error) => {
                log::warn!("query bridge: pipe unavailable: {error}");
                return;
            }
        };
        LISTENING.store(true, Ordering::SeqCst);
        let answer = move |peer, line| answer_line(app.clone(), peer, line);
        if let Err(error) = serve_callers(listener, answer).await {
            log::warn!("query bridge: pipe lost: {error}");
        }
        LISTENING.store(false, Ordering::SeqCst);
    });
}

#[cfg(windows)]
async fn serve_callers<A, F>(
    mut listener: crate::proc::windows_pipe::Listener,
    answer: A,
) -> std::io::Result<()>
where
    A: Fn(auto_child::Peer, String) -> F + Clone + Send + Sync + 'static,
    F: std::future::Future<Output = QueryResponse> + Send + 'static,
{
    let slots = std::sync::Arc::new(tokio::sync::Semaphore::new(limits::MAX_CONNECTIONS));
    loop {
        let Some(caller) = listener.next().await? else {
            continue;
        };
        let Some(slot) = limits::acquire_slot(&slots) else {
            log::warn!("query bridge: refused a connection over the limit");
            continue;
        };
        let answer = answer.clone();
        tokio::spawn(async move {
            let peer = auto_child::peer_of(Some(caller.pid));
            serve_lines(caller.stream, |line| answer(peer.clone(), line)).await;
            drop(slot);
        });
    }
}

#[cfg(not(any(unix, windows)))]
pub(crate) fn start(app: tauri::AppHandle) {
    watch_turn_ends(&app);
}

pub(crate) fn shutdown() {
    LISTENING.store(false, Ordering::SeqCst);
    #[cfg(not(windows))]
    if let Some(path) = socket_path() {
        let _ = std::fs::remove_file(path);
    }
}

#[cfg(unix)]
async fn serve_connection(stream: tokio::net::UnixStream, app: tauri::AppHandle) {
    let peer = auto_child::peer_of(peer_pid(&stream));
    serve_lines(stream, |line| answer_line(app.clone(), peer.clone(), line)).await;
}

async fn answer_line(app: tauri::AppHandle, peer: auto_child::Peer, line: String) -> QueryResponse {
    answer(&app, &line, &peer).await
}

async fn serve_lines<S, A, F>(stream: S, mut respond: A)
where
    S: tokio::io::AsyncRead + tokio::io::AsyncWrite,
    A: FnMut(String) -> F,
    F: std::future::Future<Output = QueryResponse>,
{
    use tokio::io::{AsyncWriteExt, BufReader};

    let (reader, mut writer) = tokio::io::split(stream);
    let mut reader = BufReader::new(reader);
    loop {
        let outcome = limits::read_line(limits::ReadLineParams {
            reader: &mut reader,
            max_bytes: limits::MAX_LINE_BYTES,
            timeout: limits::LINE_TIMEOUT,
        })
        .await;
        let (response, is_final) = match outcome {
            limits::LineOutcome::Line(line) if line.trim().is_empty() => continue,
            limits::LineOutcome::Line(line) => (respond(line).await, false),
            limits::LineOutcome::TooLong => (
                QueryResponse::failed("request too long: the limit is 1 MiB per line"),
                true,
            ),
            limits::LineOutcome::Closed | limits::LineOutcome::TimedOut => break,
        };
        let mut payload = match serde_json::to_string(&response) {
            Ok(payload) => payload,
            Err(error) => format!("{{\"ok\":false,\"error\":\"{}\"}}", error),
        };
        payload.push('\n');
        if writer.write_all(payload.as_bytes()).await.is_err() || is_final {
            break;
        }
    }
}

#[cfg(unix)]
fn peer_pid(stream: &tokio::net::UnixStream) -> Option<u32> {
    let pid = stream.peer_cred().ok()?.pid()?;
    u32::try_from(pid).ok().filter(|pid| *pid > 0)
}

async fn answer(app: &tauri::AppHandle, line: &str, peer: &auto_child::Peer) -> QueryResponse {
    let request = match serde_json::from_str::<QueryRequest>(line) {
        Ok(request) => request,
        Err(error) => return QueryResponse::failed(format!("malformed request: {}", error)),
    };
    match dispatch::dispatch(app, &request, peer).await {
        Ok(data) => QueryResponse::ok(data),
        Err(error) => QueryResponse::refused(error),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[cfg(unix)]
    fn race_scratch(name: &str) -> PathBuf {
        let scratch = std::env::temp_dir().join(format!(
            "goodboy-query-{name}-{}-{}",
            std::process::id(),
            std::time::SystemTime::now()
                .duration_since(std::time::UNIX_EPOCH)
                .map(|elapsed| elapsed.as_nanos())
                .unwrap_or_default()
        ));
        std::fs::create_dir_all(&scratch).unwrap();
        scratch
    }

    #[cfg(unix)]
    fn assert_private(folder: &Path) {
        use std::os::unix::fs::PermissionsExt;
        let meta = std::fs::symlink_metadata(folder).unwrap();
        assert!(meta.file_type().is_dir());
        assert_eq!(meta.permissions().mode() & 0o777, 0o700);
    }

    #[cfg(unix)]
    #[test]
    fn two_starts_that_both_create_the_socket_folder_both_bind() {
        let scratch = race_scratch("create-race");
        let folder = scratch.join("state").join(SOCKET_DIR);
        prepare_socket_dir_racing(&folder, &|| {
            prepare_socket_dir(&folder).unwrap();
        })
        .unwrap();
        prepare_socket_dir(&folder).unwrap();
        assert_private(&folder);
        std::fs::remove_dir_all(&scratch).unwrap();
    }

    #[cfg(unix)]
    #[test]
    fn two_starts_that_both_replace_a_planted_link_both_bind() {
        let scratch = race_scratch("link-race");
        let target = scratch.join("projects");
        std::fs::create_dir_all(&target).unwrap();
        let folder = scratch.join(SOCKET_DIR);
        for other_finishes in [false, true] {
            let _ = std::fs::remove_dir(&folder);
            std::os::unix::fs::symlink(&target, &folder).unwrap();
            prepare_socket_dir_racing(&folder, &|| {
                std::fs::remove_file(&folder).unwrap();
                if other_finishes {
                    std::fs::create_dir(&folder).unwrap();
                }
            })
            .unwrap();
            assert_private(&folder);
        }
        std::fs::remove_dir_all(&scratch).unwrap();
    }

    #[cfg(unix)]
    #[test]
    fn a_planted_link_for_the_socket_folder_is_replaced_and_its_target_never_chmodded() {
        use std::os::unix::fs::PermissionsExt;

        let scratch = std::env::temp_dir().join(format!(
            "goodboy-query-link-{}-{}",
            std::process::id(),
            std::time::SystemTime::now()
                .duration_since(std::time::UNIX_EPOCH)
                .map(|elapsed| elapsed.as_nanos())
                .unwrap_or_default()
        ));
        let target = scratch.join("projects");
        let state = scratch.join("state");
        std::fs::create_dir_all(&target).unwrap();
        std::fs::create_dir_all(&state).unwrap();
        std::fs::set_permissions(&target, std::fs::Permissions::from_mode(0o755)).unwrap();
        std::fs::write(target.join("keep.txt"), "mine\n").unwrap();
        let folder = state.join(SOCKET_DIR);
        std::os::unix::fs::symlink(&target, &folder).unwrap();

        prepare_socket_dir(&folder).unwrap();

        let target_mode = std::fs::metadata(&target).unwrap().permissions().mode() & 0o777;
        assert_eq!(target_mode, 0o755);
        assert_eq!(
            std::fs::read_to_string(target.join("keep.txt")).unwrap(),
            "mine\n"
        );
        let meta = std::fs::symlink_metadata(&folder).unwrap();
        assert!(meta.file_type().is_dir());
        assert_eq!(meta.permissions().mode() & 0o777, 0o700);
        std::fs::remove_dir_all(&scratch).unwrap();
    }

    #[cfg(windows)]
    #[test]
    fn on_windows_the_bridge_is_a_pipe_with_no_folder_to_hand_a_turn() {
        let path = socket_path().expect("a pipe name");

        assert!(path
            .to_string_lossy()
            .starts_with(r"\\.\pipe\goodboy-query-"));
        assert_eq!(socket_directory(), None);
    }

    #[cfg(windows)]
    #[test]
    fn on_windows_serving_follows_the_listener_and_never_probes_the_pipe() {
        let path = socket_path().expect("a pipe name");

        assert!(serving(true, Some(path)));
        assert!(!serving(false, Some(path)));
        assert!(!serving(true, None));
    }

    #[cfg(not(windows))]
    #[test]
    fn the_socket_lives_in_its_own_folder_inside_the_state_directory() {
        let path = socket_path().expect("a home directory");

        assert!(path.ends_with(format!(
            "{}/{}/{}",
            APP_DIR,
            SOCKET_DIR,
            socket_file_name(std::process::id())
        )));
        assert_eq!(
            socket_directory().and_then(Path::file_name),
            Some(std::ffi::OsStr::new(SOCKET_DIR))
        );
    }

    #[cfg(not(windows))]
    #[test]
    fn every_running_instance_binds_a_socket_named_after_its_own_pid() {
        let path = socket_path().expect("a home directory");
        let name = path
            .file_name()
            .and_then(|name| name.to_str())
            .expect("a file name");

        assert_eq!(socket_pid(name), Some(std::process::id()));
        assert_ne!(socket_file_name(1), socket_file_name(2));
    }

    #[test]
    fn only_a_pid_suffixed_socket_answers_for_an_owner() {
        assert_eq!(socket_pid("query-4321.sock"), Some(4321));
        assert_eq!(socket_pid(protocol::LEGACY_SOCKET_FILE), None);
        assert_eq!(socket_pid("query-.sock"), None);
        assert_eq!(socket_pid("query-abc.sock"), None);
        assert_eq!(socket_pid("query-12.sock.bak"), None);
        assert_eq!(socket_pid("data.db"), None);
    }

    #[test]
    fn the_sweep_takes_the_dead_and_spares_every_live_instance() {
        let names = [
            "query-11.sock",
            "query-22.sock",
            "query-33.sock",
            "query.sock",
            "data.db",
        ];
        let alive = |pid: u32| pid == 22;

        let taken = abandoned_sockets(names.into_iter(), &alive);

        assert_eq!(
            taken,
            vec![
                ("query-11.sock".to_string(), 11),
                ("query-33.sock".to_string(), 33)
            ]
        );
    }

    #[test]
    fn a_staged_file_belongs_to_the_sweeper_named_in_it() {
        assert_eq!(sweeper_pid("query-9.sock.sweep-4321"), Some(4321));
        assert_eq!(sweeper_pid("query.sock.sweep-7"), Some(7));
        assert_eq!(sweeper_pid("query-9.sock"), None);
        assert_eq!(sweeper_pid("query-9.sock.sweep-"), None);
        assert_eq!(sweeper_pid("query-9.sock.sweep-abc"), None);
        assert_eq!(sweeper_pid("data.db"), None);
    }

    #[test]
    fn a_sweeper_that_died_mid_operation_leaves_nothing_behind() {
        let names = [
            "query-9.sock.sweep-11",
            "query-9.sock.sweep-22",
            "query.sock.sweep-33",
            "query-9.sock",
            "data.db",
        ];
        let alive = |pid: u32| pid == 22;

        let taken = abandoned_staged_files(names.into_iter(), &alive);

        assert_eq!(taken, vec!["query-9.sock.sweep-11", "query.sock.sweep-33"]);
    }

    #[cfg(unix)]
    fn scratch_dir(name: &str) -> PathBuf {
        static NEXT_SCRATCH: std::sync::atomic::AtomicU32 = std::sync::atomic::AtomicU32::new(0);
        let serial = NEXT_SCRATCH.fetch_add(1, std::sync::atomic::Ordering::SeqCst);
        let dir =
            std::env::temp_dir().join(format!("gbqb-{}-{}-{}", name, std::process::id(), serial));
        let _ = std::fs::remove_dir_all(&dir);
        std::fs::create_dir_all(&dir).expect("a scratch directory");
        dir
    }

    #[cfg(unix)]
    #[test]
    fn the_process_running_the_sweep_is_alive_and_a_free_pid_is_not() {
        assert!(is_pid_alive(std::process::id()));
        assert!(!is_pid_alive(0x7fff_fffe));
    }

    #[cfg(unix)]
    #[test]
    fn a_legacy_socket_survives_only_while_a_listener_answers_on_it() {
        let dir = scratch_dir("legacy");
        let path = dir.join(protocol::LEGACY_SOCKET_FILE);
        let listener = std::os::unix::net::UnixListener::bind(&path).expect("a legacy listener");

        sweep_abandoned_sockets(&dir);

        assert!(path.exists());
        assert!(has_listener(&path));
        assert_eq!(staged_leftovers(&dir), Vec::<String>::new());

        drop(listener);
        wait_until_nobody_listens(&path);
        sweep_abandoned_sockets(&dir);

        assert!(!path.exists());
        assert_eq!(staged_leftovers(&dir), Vec::<String>::new());

        sweep_abandoned_sockets(&dir);

        let _ = std::fs::remove_dir_all(&dir);
    }

    #[cfg(unix)]
    fn wait_until_nobody_listens(path: &Path) {
        let deadline = std::time::Instant::now() + std::time::Duration::from_secs(10);
        while has_listener(path) && std::time::Instant::now() < deadline {
            std::thread::sleep(std::time::Duration::from_millis(20));
        }
    }

    #[cfg(unix)]
    fn staged_leftovers(dir: &Path) -> Vec<String> {
        let mut names: Vec<String> = std::fs::read_dir(dir)
            .expect("a readable directory")
            .filter_map(|entry| entry.ok())
            .filter_map(|entry| entry.file_name().into_string().ok())
            .filter(|name| name.contains(SWEEP_SUFFIX))
            .collect();
        names.sort();
        names
    }

    #[cfg(unix)]
    #[test]
    fn a_socket_taken_out_of_the_way_goes_back_when_its_owner_still_answers() {
        let dir = scratch_dir("restore");
        let path = dir.join(socket_file_name(std::process::id()));
        std::fs::write(&path, b"").expect("a probe file");

        discard_unless_owned(&path, &|_| true);

        assert!(path.exists());
        assert_eq!(staged_leftovers(&dir), Vec::<String>::new());

        discard_unless_owned(&path, &|_| false);

        assert!(!path.exists());
        assert_eq!(staged_leftovers(&dir), Vec::<String>::new());

        let _ = std::fs::remove_dir_all(&dir);
    }

    #[cfg(unix)]
    #[test]
    fn a_restore_puts_the_very_same_file_back_under_its_own_name() {
        let dir = scratch_dir("restore-back");
        let path = dir.join(socket_file_name(std::process::id()));
        std::fs::write(&path, b"owner").expect("a probe file");
        let staged = staged_name(&path);
        std::fs::rename(&path, &staged).expect("a staged file");

        restore_staged(&staged, &path);

        assert_eq!(std::fs::read_to_string(&path).expect("the file"), "owner");
        assert!(!staged.exists());

        let _ = std::fs::remove_dir_all(&dir);
    }

    #[cfg(unix)]
    #[test]
    fn a_restore_never_lands_on_a_name_another_process_took_meanwhile() {
        let dir = scratch_dir("restore-taken");
        let path = dir.join(socket_file_name(std::process::id()));
        std::fs::write(&path, b"owner").expect("a probe file");
        let staged = staged_name(&path);
        std::fs::rename(&path, &staged).expect("a staged file");
        std::fs::write(&path, b"newcomer").expect("a newcomer file");

        restore_staged(&staged, &path);

        assert_eq!(
            std::fs::read_to_string(&path).expect("the file"),
            "newcomer"
        );
        assert!(staged.exists());

        let _ = std::fs::remove_dir_all(&dir);
    }

    #[cfg(unix)]
    #[test]
    fn a_staged_file_outlives_its_sweeper_only_while_that_sweeper_runs() {
        let dir = scratch_dir("staged");
        let mine = dir.join(format!(
            "{}{}{}",
            socket_file_name(7),
            SWEEP_SUFFIX,
            std::process::id()
        ));
        let orphan = dir.join(format!(
            "{}{}{}",
            socket_file_name(7),
            SWEEP_SUFFIX,
            0x7fff_fffe_u32
        ));
        for path in [&mine, &orphan] {
            std::fs::write(path, b"").expect("a probe file");
        }

        sweep_abandoned_sockets(&dir);

        assert!(mine.exists());
        assert!(!orphan.exists());

        let _ = std::fs::remove_dir_all(&dir);
    }

    #[cfg(unix)]
    #[test]
    fn a_crash_leftover_goes_and_this_instance_keeps_its_own_socket() {
        let dir = scratch_dir("sweep");
        let mine = dir.join(socket_file_name(std::process::id()));
        let leftover = dir.join(socket_file_name(0x7fff_fffe));
        let legacy = dir.join(protocol::LEGACY_SOCKET_FILE);
        let unrelated = dir.join("data.db");
        for path in [&mine, &leftover, &legacy, &unrelated] {
            std::fs::write(path, b"").expect("a probe file");
        }

        sweep_abandoned_sockets(&dir);

        assert!(mine.exists());
        assert!(!leftover.exists());
        assert!(!legacy.exists());
        assert!(unrelated.exists());
        assert_eq!(staged_leftovers(&dir), Vec::<String>::new());

        let _ = std::fs::remove_dir_all(&dir);
    }

    fn apply_env(command: &mut Command, workspace_id: Option<&str>, session_id: Option<&str>) {
        apply_turn_env(
            command,
            TurnBinding {
                workspace_id,
                session_id,
                mount_id: None,
                run_id: None,
            },
        );
    }

    fn injected_names(workspace_id: Option<&str>) -> Vec<String> {
        let mut command = Command::new("true");
        apply_env(&mut command, workspace_id, Some("session-1"));
        command
            .get_envs()
            .filter_map(|(key, _)| key.to_str().map(str::to_string))
            .collect()
    }

    #[test]
    fn a_child_is_told_about_the_bridge_only_while_it_is_serving() {
        let names = injected_names(Some("ws-1"));

        assert_eq!(names.contains(&SOCKET_ENV.to_string()), is_serving());
        assert_eq!(names.contains(&BIN_ENV.to_string()), is_serving());
        assert_eq!(names.contains(&WORKSPACE_ENV.to_string()), is_serving());
        assert_eq!(names.contains(&SESSION_ENV.to_string()), is_serving());
    }

    #[test]
    fn the_socket_a_child_is_handed_is_the_one_this_instance_binds() {
        let mut command = Command::new("true");
        apply_env(&mut command, Some("ws-1"), Some("session-1"));
        let injected = command
            .get_envs()
            .find(|(key, _)| *key == std::ffi::OsStr::new(SOCKET_ENV))
            .and_then(|(_, value)| value);

        assert_eq!(
            injected,
            is_serving().then(|| socket_path().expect("a home directory").as_os_str())
        );
    }

    #[test]
    fn the_advertisement_and_the_injection_answer_to_one_predicate() {
        let advertised = query_bridge_serving();

        assert_eq!(advertised, is_serving());
        assert_eq!(injected_names(Some("ws-1")).is_empty(), !advertised);
    }

    #[test]
    fn a_socket_file_no_listener_owns_serves_nobody() {
        assert!(!LISTENING.load(Ordering::SeqCst));

        assert!(!is_serving());
        assert!(!query_bridge_serving());
        assert!(injected_names(Some("ws-1")).is_empty());
    }

    #[cfg(not(windows))]
    #[test]
    fn serving_needs_a_live_listener_and_the_socket_file_it_bound() {
        let pid = std::process::id();
        let file = std::env::temp_dir().join(format!("gbqb-serving-{pid}.probe"));
        std::fs::write(&file, b"").expect("a probe file");
        let missing = std::env::temp_dir().join(format!("gbqb-serving-{pid}.absent"));
        let _ = std::fs::remove_file(&missing);

        assert!(serving(true, Some(&file)));
        assert!(!serving(false, Some(&file)));
        assert!(!serving(true, Some(&missing)));
        assert!(!serving(true, None));

        let _ = std::fs::remove_file(&file);
    }

    #[cfg(not(windows))]
    #[test]
    fn the_advertised_binary_is_the_running_executable_by_absolute_path() {
        let exe = exe_path().expect("a current executable");

        assert!(exe.is_absolute(), "{}", exe.display());
        assert_eq!(exe, std::env::current_exe().expect("a current executable"));
    }

    #[cfg(unix)]
    #[test]
    fn the_bridge_reads_the_pid_of_the_process_on_the_other_end_from_the_socket() {
        let runtime = tokio::runtime::Builder::new_current_thread()
            .enable_all()
            .build()
            .expect("a runtime");
        let pid = runtime.block_on(async {
            let (ours, _theirs) = tokio::net::UnixStream::pair().expect("a socket pair");
            peer_pid(&ours)
        });

        assert_eq!(pid, Some(std::process::id()));
    }

    fn served_lines(input: Vec<u8>) -> String {
        use tokio::io::{AsyncReadExt, AsyncWriteExt};

        let runtime = tokio::runtime::Builder::new_current_thread()
            .enable_all()
            .build()
            .expect("a runtime");
        runtime.block_on(async move {
            let (mut client, app_side) = tokio::io::duplex(4 * limits::MAX_LINE_BYTES);
            let served = tokio::spawn(serve_lines(app_side, |line: String| async move {
                QueryResponse::ok(serde_json::json!(line.len()))
            }));
            client.write_all(&input).await.expect("a request");
            client.shutdown().await.expect("a closed request side");
            let mut output = String::new();
            client
                .read_to_string(&mut output)
                .await
                .expect("the answers");
            served.await.expect("the connection loop");
            output
        })
    }

    #[test]
    fn every_request_line_gets_one_answer_line_and_blank_lines_get_none() {
        let output = served_lines(b"abc\n\n  \nde\n".to_vec());

        assert_eq!(
            output,
            "{\"ok\":true,\"data\":3}\n{\"ok\":true,\"data\":2}\n"
        );
    }

    #[test]
    fn a_line_over_the_limit_gets_a_final_refusal_and_the_connection_closes() {
        let mut input = vec![b'a'; limits::MAX_LINE_BYTES + 1];
        input.extend_from_slice(b"\nabc\n");

        let output = served_lines(input);

        assert_eq!(output.lines().count(), 1);
        assert!(output.contains("request too long"), "{output}");
    }

    #[test]
    fn a_malformed_request_is_answered_rather_than_dropped() {
        let response = QueryResponse::failed("malformed request: expected value");

        assert!(!response.ok);
        assert!(response.data.is_none());
        assert!(response
            .error
            .expect("an error")
            .contains("malformed request"));
    }
}
