use std::io::Read;
use std::os::windows::io::{AsRawHandle, OwnedHandle};
use std::sync::mpsc::{channel, Receiver};
use std::sync::{Arc, Mutex};
use std::thread;
use std::time::{Duration, Instant};

use portable_pty::{native_pty_system, CommandBuilder, PtySize};

use super::CursorQueryScan;
use crate::proc::job::{self, Job};
use crate::proc::pty::{attach, Attached, CursorReply, PtyChild};

const GONE_BUDGET: Duration = Duration::from_secs(5);
const EOF_BUDGET: Duration = Duration::from_secs(10);

struct Session {
    child: PtyChild,
    attached: Attached,
    output: Arc<Mutex<Vec<u8>>>,
    ended: Receiver<()>,
}

fn open(args: &[&str]) -> Session {
    let pair = native_pty_system()
        .openpty(PtySize {
            rows: 24,
            cols: 80,
            pixel_width: 0,
            pixel_height: 0,
        })
        .expect("open pty");
    let mut command = CommandBuilder::new("cmd.exe");
    command.args(args);
    command.cwd(std::env::temp_dir());
    let child = crate::path_env::spawn_pty(pair.slave.as_ref(), command).expect("spawn cmd");
    drop(pair.slave);
    let mut attached = attach(pair.master, &child, CursorReply::FromApp).expect("attach");
    let mut reader = std::mem::replace(&mut attached.reader, Box::new(std::io::empty()));
    let output = Arc::new(Mutex::new(Vec::new()));
    let (done, ended) = channel();
    let sink = Arc::clone(&output);
    thread::spawn(move || {
        let mut buffer = [0u8; 4096];
        loop {
            match reader.read(&mut buffer) {
                Ok(0) | Err(_) => break,
                Ok(count) => sink.lock().unwrap().extend_from_slice(&buffer[..count]),
            }
        }
        let _ = done.send(());
    });
    Session {
        child,
        attached,
        output,
        ended,
    }
}

fn grandchild_of(leader: u32) -> u32 {
    let deadline = Instant::now() + Duration::from_secs(15);
    loop {
        let job = Job::of_leader(leader).expect("the pty child runs in a job");
        if let Some(pid) = job.member_pids().into_iter().find(|pid| *pid != leader) {
            return pid;
        }
        assert!(Instant::now() < deadline, "the grandchild never started");
        thread::sleep(Duration::from_millis(50));
    }
}

fn watch(pid: u32) -> OwnedHandle {
    job::open_to_wait(pid).expect("open process")
}

fn is_gone(process: &OwnedHandle) -> bool {
    job::wait_for_exit(process.as_raw_handle(), GONE_BUDGET)
}

fn text_of(output: &Mutex<Vec<u8>>) -> String {
    String::from_utf8_lossy(&output.lock().unwrap()).into_owned()
}

#[test]
fn the_cursor_query_is_found_across_chunks() {
    let mut scan = CursorQueryScan::default();
    assert_eq!(scan.count(b"plain text"), 0);
    assert_eq!(scan.count(b"a\x1b[6nb\x1b[6n"), 2);
    assert_eq!(scan.count(b"\x1b["), 0);
    assert_eq!(scan.count(b"6n"), 1);
    assert_eq!(scan.count(b"\x1b\x1b[6n"), 1);
    assert_eq!(scan.count(b"\x1b[5n\x1b[6"), 0);
    assert_eq!(scan.count(b"m"), 0);
}

#[test]
fn closing_a_session_ends_its_child_and_grandchild() {
    let mut session = open(&["/d", "/c", "ping -n 120 127.0.0.1 >NUL"]);
    let leader = session.child.process_id().expect("pid");
    let grandchild = grandchild_of(leader);
    let leader_process = watch(leader);
    let grandchild_process = watch(grandchild);

    let signalled = crate::proc::pty::stop(&mut session.child, "w3-close-test", "test kill");
    drop(session.attached);
    drop(session.child);

    assert!(signalled >= 1, "the grandchild was not counted");
    assert!(is_gone(&leader_process), "cmd survived the close");
    assert!(is_gone(&grandchild_process), "ping survived the close");
    assert!(
        session.ended.recv_timeout(EOF_BUDGET).is_ok(),
        "the reader never reached the end"
    );
}

#[test]
fn dropping_a_session_without_stopping_it_ends_the_tree() {
    let session = open(&["/d", "/c", "ping -n 120 127.0.0.1 >NUL"]);
    let leader = session.child.process_id().expect("pid");
    let grandchild = grandchild_of(leader);
    let grandchild_process = watch(grandchild);

    drop(session.child);

    assert!(
        is_gone(&grandchild_process),
        "ping outlived the closed job handle"
    );
    drop(session.attached);
    assert!(session.ended.recv_timeout(EOF_BUDGET).is_ok());
}

#[test]
fn an_interactive_cmd_echoes_resizes_and_exits_without_a_hang() {
    let started = Instant::now();
    let mut session = open(&["/d", "/q"]);
    session
        .attached
        .input
        .send(b"echo goodboy-%COMSPEC:~0,0%ok\r".to_vec())
        .expect("send echo");
    let deadline = Instant::now() + Duration::from_secs(20);
    while !text_of(&session.output).contains("goodboy-ok") {
        assert!(
            Instant::now() < deadline,
            "no echo: {:?}",
            text_of(&session.output)
        );
        thread::sleep(Duration::from_millis(50));
    }

    session
        .attached
        .master
        .resize(PtySize {
            rows: 30,
            cols: 100,
            pixel_width: 0,
            pixel_height: 0,
        })
        .expect("resize");
    session
        .attached
        .input
        .send(b"exit 7\r".to_vec())
        .expect("send exit");

    let deadline = Instant::now() + Duration::from_secs(15);
    let status = loop {
        if let Some(status) = session.child.try_wait().expect("try wait") {
            break status;
        }
        assert!(Instant::now() < deadline, "cmd never exited");
        thread::sleep(Duration::from_millis(20));
    };
    assert_eq!(status.exit_code(), 7);
    assert!(
        session.ended.recv_timeout(EOF_BUDGET).is_ok(),
        "the reader hung after a clean exit"
    );
    assert!(started.elapsed() < Duration::from_secs(40));
}

#[test]
fn an_exit_code_of_259_is_an_exit_not_a_running_process() {
    let mut session = open(&["/d", "/c", "exit 259"]);
    let deadline = Instant::now() + Duration::from_secs(15);
    let status = loop {
        if let Some(status) = session.child.try_wait().expect("try wait") {
            break status;
        }
        assert!(Instant::now() < deadline, "the exit was never seen");
        thread::sleep(Duration::from_millis(20));
    };
    assert_eq!(status.exit_code(), 259);
    assert!(session.ended.recv_timeout(EOF_BUDGET).is_ok());
}
