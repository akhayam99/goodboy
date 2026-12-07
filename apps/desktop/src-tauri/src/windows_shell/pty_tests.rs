use std::io::Read;
use std::sync::mpsc::{channel, Receiver};
use std::sync::{Arc, Mutex};
use std::thread;
use std::time::{Duration, Instant};

use portable_pty::{native_pty_system, CommandBuilder, PtySize};

use super::*;
use crate::proc::pty::{attach, Attached, CursorReply, PtyChild};
use crate::terminal_exit_mark::{ExitMark, ExitMarks};

const EOF_BUDGET: Duration = Duration::from_secs(15);

struct Session {
    child: PtyChild,
    attached: Attached,
    output: Arc<Mutex<Vec<u8>>>,
    ended: Receiver<()>,
}

fn open(mut command: CommandBuilder) -> Session {
    let pair = native_pty_system()
        .openpty(PtySize {
            rows: 24,
            cols: 100,
            pixel_width: 0,
            pixel_height: 0,
        })
        .expect("open pty");
    command.cwd(std::env::temp_dir());
    command.env("PATH", crate::path_env::resolved_path());
    let child = crate::path_env::spawn_pty(pair.slave.as_ref(), command).expect("spawn");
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

fn text_of(session: &Session) -> String {
    String::from_utf8_lossy(&session.output.lock().unwrap()).into_owned()
}

fn marks_of(session: &Session) -> Vec<ExitMark> {
    let bytes = session.output.lock().unwrap().clone();
    let mut marks = ExitMarks::default();
    bytes
        .chunks(512)
        .filter_map(|chunk| marks.feed(chunk))
        .collect()
}

fn wait_for(session: &Session, what: &str, check: impl Fn(&Session) -> bool) {
    let deadline = Instant::now() + Duration::from_secs(60);
    while !check(session) {
        assert!(
            Instant::now() < deadline,
            "{what} never came: {:?}",
            text_of(session)
        );
        thread::sleep(Duration::from_millis(50));
    }
}

fn send(session: &Session, line: &str) {
    session
        .attached
        .input
        .send(format!("{line}\r").into_bytes())
        .expect("send");
}

fn resize(session: &Session) {
    session
        .attached
        .master
        .resize(PtySize {
            rows: 40,
            cols: 132,
            pixel_width: 0,
            pixel_height: 0,
        })
        .expect("resize");
}

fn exit_code_after(mut session: Session, line: &str) -> u32 {
    send(&session, line);
    let deadline = Instant::now() + Duration::from_secs(30);
    let status = loop {
        if let Some(status) = session.child.try_wait().expect("try wait") {
            break status;
        }
        assert!(Instant::now() < deadline, "the shell never exited");
        thread::sleep(Duration::from_millis(20));
    };
    drop(session.attached);
    assert!(
        session.ended.recv_timeout(EOF_BUDGET).is_ok(),
        "the reader hung after a clean exit"
    );
    status.exit_code()
}

#[test]
fn the_terminal_runs_powershell_and_marks_each_exit_code() {
    let command = terminal_command(true);
    let program = command.get_argv()[0].to_string_lossy().to_lowercase();
    assert!(
        program.ends_with("pwsh.exe") || program.ends_with("powershell.exe"),
        "got {program}"
    );
    let session = open(command);
    send(&session, "cmd /c exit 3");
    wait_for(&session, "the exit 3 mark", |session| {
        marks_of(session).iter().any(|mark| mark.code == 3)
    });
    resize(&session);
    send(&session, "Write-Output goodboy-$(6*7)");
    wait_for(&session, "the echo and its mark", |session| {
        text_of(session).contains("goodboy-42")
            && marks_of(session).iter().any(|mark| {
                mark.code == 0 && mark.command.as_deref() == Some("Write-Output goodboy-$(6*7)")
            })
    });
    send(&session, "Get-Item C:\\goodboy\\no\\such\\file");
    wait_for(&session, "the cmdlet failure mark", |session| {
        marks_of(session).last().is_some_and(|mark| mark.code == 1)
    });
    assert_eq!(exit_code_after(session, "exit 0"), 0);
}

#[test]
fn the_terminal_without_marks_runs_powershell_with_no_injected_prompt() {
    let session = open(terminal_command(false));
    send(&session, "cmd /c exit 4");
    send(&session, "Write-Output goodboy-$(2*21)");
    wait_for(&session, "the echo", |session| {
        text_of(session).contains("goodboy-42")
    });
    assert!(marks_of(&session).is_empty());
    assert_eq!(exit_code_after(session, "exit 0"), 0);
}

#[test]
fn a_cmd_terminal_echoes_resizes_and_exits_cleanly() {
    let session = open(CommandBuilder::new(cmd_exe()));
    send(&session, "echo goodboy-%COMSPEC:~0,0%ok");
    wait_for(&session, "the echo", |session| {
        text_of(session).contains("goodboy-ok")
    });
    resize(&session);
    assert_eq!(exit_code_after(session, "exit 0"), 0);
}

fn run_script(launch: ScriptLaunch) -> (u32, String) {
    let mut session = open(launch.command);
    let deadline = Instant::now() + Duration::from_secs(60);
    let status = loop {
        if let Some(status) = session.child.try_wait().expect("try wait") {
            break status;
        }
        assert!(Instant::now() < deadline, "the script never exited");
        thread::sleep(Duration::from_millis(20));
    };
    drop(session.attached);
    let _ = session.ended.recv_timeout(EOF_BUDGET);
    let text = String::from_utf8_lossy(&session.output.lock().unwrap()).into_owned();
    (status.exit_code(), text)
}

#[test]
fn a_script_runs_in_git_bash_when_it_is_installed() {
    let Some(bash) = git_bash() else {
        panic!("the windows runner ships Git for Windows, so Git Bash must be found");
    };
    assert!(bash.ends_with("bin\\bash.exe"), "got {}", bash.display());
    let launch = script_launch("echo \"goodboy-$((40+2))\"\nexit 5").expect("launch");
    assert!(launch.note.is_none() && launch.file.is_none());
    let (code, text) = run_script(launch);
    assert_eq!(code, 5);
    assert!(text.contains("goodboy-42"), "{text:?}");
}

#[test]
fn a_cmd_script_file_runs_keeps_its_exit_code_and_is_removed() {
    let dir = std::env::temp_dir();
    let file = write_script_file(&dir, "echo goodboy-%COMSPEC:~0,0%ok\nexit /b 4").expect("write");
    let mut command = CommandBuilder::new(cmd_exe());
    command.args(["/d", "/c"]);
    command.arg(&file);
    let (code, text) = run_script(ScriptLaunch {
        command,
        note: Some(CMD_SCRIPT_NOTE),
        file: Some(file.clone()),
    });
    assert_eq!(code, 4);
    assert!(text.contains("goodboy-ok"), "{text:?}");
    assert!(
        !text.contains("echo goodboy"),
        "the script echoed its lines: {text:?}"
    );
    remove_script_file(&dir, &file);
    assert!(!file.exists());
}

#[test]
fn the_agent_env_points_claude_at_git_bash() {
    let command = crate::path_env::command("git");
    let set = command
        .get_envs()
        .find(|(key, _)| *key == std::ffi::OsStr::new("CLAUDE_CODE_GIT_BASH_PATH"))
        .and_then(|(_, value)| value.map(PathBuf::from));
    if std::env::var_os("CLAUDE_CODE_GIT_BASH_PATH").is_some() {
        return;
    }
    assert_eq!(set.as_deref(), git_bash());
}
