use std::ffi::{OsStr, OsString};
use std::os::windows::fs::OpenOptionsExt;

use tokio::net::windows::named_pipe::NamedPipeServer;
use windows_sys::Win32::Foundation::ERROR_PIPE_BUSY;
use windows_sys::Win32::Storage::FileSystem::{SECURITY_IDENTIFICATION, SECURITY_SQOS_PRESENT};

use super::protocol::{QueryRequest, QueryResponse};
use crate::proc::windows_pipe::{self, PipeServerParams, PrivateSecurity};

const PIPE_PREFIX: &str = r"\\.\pipe\goodboy-";
const BUSY_WAIT_MS: u32 = 2_000;
const BUSY_ATTEMPTS: usize = 5;

pub(super) fn pipe_name(pid: u32) -> Option<String> {
    let sid = windows_pipe::own_sid()?;
    Some(format!("{PIPE_PREFIX}{:016x}-query-{pid}", user_key(sid)))
}

fn user_key(sid: &str) -> u64 {
    sid.bytes().fold(0xcbf2_9ce4_8422_2325, |hash, byte| {
        (hash ^ u64::from(byte)).wrapping_mul(0x0100_0000_01b3)
    })
}

pub(super) struct ServeParams<R, H> {
    pub(super) name: OsString,
    pub(super) on_ready: R,
    pub(super) handle: H,
}

pub(super) async fn serve<R, H>(
    ServeParams {
        name,
        on_ready,
        mut handle,
    }: ServeParams<R, H>,
) -> std::io::Result<()>
where
    R: FnOnce(),
    H: FnMut(NamedPipeServer, u32),
{
    let security = PrivateSecurity::for_current_user()
        .ok_or_else(|| std::io::Error::other("pipe_security_unavailable"))?;
    let instance = |is_first: bool| {
        windows_pipe::create_private_server(PipeServerParams {
            name: &name,
            security: &security,
            is_first,
        })
    };
    let mut server = instance(true)?;
    on_ready();
    loop {
        if let Err(error) = server.connect().await {
            log::warn!("query bridge: pipe connection dropped: {error}");
            server = instance(false)?;
            continue;
        }
        let connected = std::mem::replace(&mut server, instance(false)?);
        let Some(pid) =
            windows_pipe::client_pid(&connected).filter(|pid| windows_pipe::is_same_user(*pid))
        else {
            log::warn!("query bridge: refused a connection from another user");
            continue;
        };
        handle(connected, pid);
    }
}

pub(super) fn ask(name: &OsStr, request: &QueryRequest) -> Result<QueryResponse, String> {
    let pipe = open(name)?;
    let is_ours = windows_pipe::server_pid(&pipe).is_some_and(windows_pipe::is_same_user);
    if !is_ours {
        return Err(format!(
            "{} is not served by Goodboy for this user",
            name.to_string_lossy()
        ));
    }
    super::cli::exchange(pipe, request)
}

fn open(name: &OsStr) -> Result<std::fs::File, String> {
    let mut attempt = 0;
    loop {
        let opened = std::fs::OpenOptions::new()
            .read(true)
            .write(true)
            .custom_flags(SECURITY_SQOS_PRESENT | SECURITY_IDENTIFICATION)
            .open(name);
        match opened {
            Ok(pipe) => return Ok(pipe),
            Err(error)
                if error.raw_os_error() == Some(ERROR_PIPE_BUSY as i32)
                    && attempt < BUSY_ATTEMPTS =>
            {
                attempt += 1;
                windows_pipe::wait_for_free_instance(name, BUSY_WAIT_MS);
            }
            Err(error) => {
                return Err(format!(
                    "Goodboy is not answering at {}: {}",
                    name.to_string_lossy(),
                    error
                ))
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn unique_name(label: &str) -> OsString {
        static NEXT: std::sync::atomic::AtomicU32 = std::sync::atomic::AtomicU32::new(0);
        let serial = NEXT.fetch_add(1, std::sync::atomic::Ordering::SeqCst);
        OsString::from(format!(
            r"\\.\pipe\goodboy-test-{label}-{}-{serial}",
            std::process::id()
        ))
    }

    fn request(verb: &str) -> QueryRequest {
        QueryRequest {
            workspace_id: "ws-acme".to_string(),
            session_id: String::new(),
            project: String::new(),
            mount: String::new(),
            run_id: None,
            provider: "linear".to_string(),
            verb: verb.to_string(),
            args: Default::default(),
        }
    }

    fn runtime() -> tokio::runtime::Runtime {
        tokio::runtime::Builder::new_multi_thread()
            .worker_threads(2)
            .enable_all()
            .build()
            .expect("a runtime")
    }

    fn start_echo(
        runtime: &tokio::runtime::Runtime,
        name: &OsStr,
    ) -> std::sync::mpsc::Receiver<u32> {
        let (ready_tx, ready_rx) = std::sync::mpsc::channel::<()>();
        let (peer_tx, peer_rx) = std::sync::mpsc::channel::<u32>();
        let name = name.to_os_string();
        runtime.spawn(async move {
            let _ = serve(ServeParams {
                name,
                on_ready: move || {
                    let _ = ready_tx.send(());
                },
                handle: move |stream, pid| {
                    let _ = peer_tx.send(pid);
                    tokio::spawn(super::super::serve_lines(
                        stream,
                        |line: String| async move {
                            let parsed: QueryRequest =
                                serde_json::from_str(&line).expect("a framed request");
                            QueryResponse::ok(serde_json::json!({ "verb": parsed.verb }))
                        },
                    ));
                },
            })
            .await;
        });
        ready_rx
            .recv_timeout(std::time::Duration::from_secs(10))
            .expect("the pipe is listening");
        peer_rx
    }

    #[test]
    fn a_request_goes_through_the_pipe_and_its_answer_comes_back_framed_as_one_line() {
        let runtime = runtime();
        let name = unique_name("round-trip");
        let peers = start_echo(&runtime, &name);

        let first = ask(&name, &request("issue")).expect("an answer");
        let second = ask(&name, &request("issues")).expect("a second answer");

        assert!(first.ok);
        assert_eq!(first.data, Some(serde_json::json!({ "verb": "issue" })));
        assert_eq!(second.data, Some(serde_json::json!({ "verb": "issues" })));
        assert_eq!(peers.recv().expect("the client pid"), std::process::id());
    }

    #[test]
    fn a_client_outside_the_current_user_is_refused_by_the_pipe_itself() {
        let runtime = runtime();
        let open_default = unique_name("default");
        let default_server = {
            let _guard = runtime.enter();
            tokio::net::windows::named_pipe::ServerOptions::new()
                .first_pipe_instance(true)
                .create(&open_default)
                .expect("a pipe with the default descriptor")
        };
        let private = unique_name("private");
        let _peers = start_echo(&runtime, &private);

        let through_default = windows_pipe::open_as_anonymous(&open_default);
        let through_private = windows_pipe::open_as_anonymous(&private);

        assert!(
            through_default.is_ok(),
            "the default descriptor lets anonymous read: {through_default:?}"
        );
        assert_eq!(
            through_private
                .expect_err("the private pipe refuses")
                .kind(),
            std::io::ErrorKind::PermissionDenied
        );
        drop(default_server);
    }

    #[test]
    fn a_name_someone_already_holds_is_never_served() {
        let runtime = runtime();
        let name = unique_name("squatted");
        let _squatter = {
            let _guard = runtime.enter();
            tokio::net::windows::named_pipe::ServerOptions::new()
                .first_pipe_instance(true)
                .create(&name)
                .expect("a squatting pipe")
        };
        let is_ready = std::sync::Arc::new(std::sync::atomic::AtomicBool::new(false));
        let flag = is_ready.clone();

        let outcome = runtime.block_on(serve(ServeParams {
            name: name.clone(),
            on_ready: move || flag.store(true, std::sync::atomic::Ordering::SeqCst),
            handle: |_stream, _pid| {},
        }));

        assert!(outcome.is_err());
        assert!(!is_ready.load(std::sync::atomic::Ordering::SeqCst));
    }

    #[test]
    fn the_pipe_name_is_scoped_to_the_user_and_the_instance() {
        let name = pipe_name(std::process::id()).expect("a pipe name");

        assert!(name.starts_with(PIPE_PREFIX), "{name}");
        assert!(name.ends_with(&format!("-query-{}", std::process::id())));
        assert_ne!(pipe_name(1), pipe_name(2));
        assert_ne!(user_key("S-1-5-21-1"), user_key("S-1-5-21-2"));
    }
}
