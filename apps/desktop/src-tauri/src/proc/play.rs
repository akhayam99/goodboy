use std::io::Write;
use std::path::Path;
use std::process::{Command, Stdio};
use std::time::{Duration, Instant};

const SCRIPT_ENV: &str = "GOODBOY_PLAY";
const READY_ENV: &str = "GOODBOY_PLAY_READY";
const PLAYER_TEST: &str = "proc::play::player";
const CHILD_MARK: &str = "child-pid=";
const GONE_BUDGET: Duration = Duration::from_secs(10);

pub(crate) fn player_binary() -> String {
    std::env::current_exe()
        .expect("test executable")
        .to_string_lossy()
        .into_owned()
}

pub(crate) fn player_args() -> Vec<String> {
    ["--exact", PLAYER_TEST, "--nocapture", "--test-threads=1"]
        .map(str::to_string)
        .to_vec()
}

pub(crate) fn player_env(script: &str, ready: &Path) -> Vec<(String, String)> {
    vec![
        (SCRIPT_ENV.to_string(), script.to_string()),
        (READY_ENV.to_string(), ready.to_string_lossy().into_owned()),
    ]
}

pub(crate) fn child_pid_in(output: &str) -> u32 {
    let (_, rest) = output.split_once(CHILD_MARK).expect("the child was named");
    rest.lines()
        .next()
        .and_then(|line| line.trim().parse().ok())
        .expect("a process id")
}

#[cfg(unix)]
fn is_alive(pid: u32) -> bool {
    crate::proc::reap::unix::test_support::is_running(pid)
}

#[cfg(windows)]
fn is_alive(pid: u32) -> bool {
    crate::proc::job::is_pid_alive(pid)
}

pub(crate) fn is_gone(pid: u32) -> bool {
    let deadline = Instant::now() + GONE_BUDGET;
    while is_alive(pid) {
        if Instant::now() >= deadline {
            return false;
        }
        std::thread::sleep(Duration::from_millis(25));
    }
    true
}

#[test]
fn player() {
    let Ok(script) = std::env::var(SCRIPT_ENV) else {
        return;
    };
    script.split_whitespace().for_each(play);
}

fn play(step: &str) {
    let (verb, value) = step.split_once(':').unwrap_or((step, ""));
    match verb {
        "wait" => std::thread::sleep(Duration::from_millis(value.parse().expect("milliseconds"))),
        "say" => say(value),
        "child" => say(&format!("{CHILD_MARK}{}", start_child(value))),
        "ready" => std::fs::write(std::env::var(READY_ENV).expect("a ready file"), "ready")
            .expect("write the ready file"),
        "exit" => std::process::exit(value.parse().expect("an exit code")),
        _ => panic!("no such step: {step}"),
    }
}

fn say(text: &str) {
    let mut out = std::io::stdout();
    writeln!(out, "{text}").expect("write a line");
    out.flush().expect("flush the line");
}

fn start_child(lifetime: &str) -> u32 {
    let child = Command::new(player_binary())
        .args(player_args())
        .env(SCRIPT_ENV, format!("wait:{lifetime}"))
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(Stdio::null())
        .spawn()
        .expect("start the child");
    let pid = child.id();
    std::mem::forget(child);
    pid
}
