use std::io::Write;
use std::path::{Path, PathBuf};
use std::process::{Command, Stdio};
use std::time::{Duration, Instant};

use crate::proc::tree::{start, Road, StartParams};
use crate::util::test_time::at_most;

const SCRIPT_ENV: &str = "GOODBOY_PLAY";
const READY_ENV: &str = "GOODBOY_PLAY_READY";
const PLAYER_TEST: &str = "proc::play::player";
const CHILD_MARK: &str = "child-pid=";
pub(crate) const HEARD_MARK: &str = "heard=";
const GONE_BUDGET: Duration = Duration::from_secs(10);
const READY_BUDGET: Duration = Duration::from_secs(20);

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

pub(crate) fn child_pids_in(output: &str) -> Vec<u32> {
    output
        .split(CHILD_MARK)
        .skip(1)
        .filter_map(|rest| rest.split(|letter: char| !letter.is_ascii_digit()).next())
        .filter_map(|digits| digits.parse().ok())
        .collect()
}

pub(crate) fn child_pid_in(output: &str) -> u32 {
    *child_pids_in(output).first().expect("the child was named")
}

#[cfg(unix)]
pub(crate) fn is_alive(pid: u32) -> bool {
    crate::proc::reap::unix::test_support::is_running(pid)
}

#[cfg(windows)]
pub(crate) fn is_alive(pid: u32) -> bool {
    crate::proc::process_handle::is_pid_alive(pid)
}

pub(crate) fn is_gone(pid: u32) -> bool {
    let deadline = Instant::now() + at_most(GONE_BUDGET);
    while is_alive(pid) {
        if Instant::now() >= deadline {
            return false;
        }
        std::thread::sleep(Duration::from_millis(25));
    }
    true
}

pub(crate) struct ReadyFile(PathBuf);

impl ReadyFile {
    pub(crate) fn new() -> Self {
        let name = format!("goodboy-play-{}", crate::util::uuid_v4());
        Self(std::env::temp_dir().join(name))
    }

    pub(crate) fn path(&self) -> &Path {
        &self.0
    }

    fn who_is_ready(&self) -> Option<u32> {
        std::fs::read_to_string(&self.0).ok()?.parse().ok()
    }

    pub(crate) fn wait(&self) -> u32 {
        let deadline = Instant::now() + at_most(READY_BUDGET);
        loop {
            if let Some(pid) = self.who_is_ready() {
                return pid;
            }
            assert!(Instant::now() < deadline, "the program never got ready");
            std::thread::sleep(Duration::from_millis(20));
        }
    }
}

impl Drop for ReadyFile {
    fn drop(&mut self) {
        let _ = std::fs::remove_file(&self.0);
    }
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
        "wait" => std::thread::sleep(millis(value)),
        "say" => say(value),
        "hear" => say(&format!("{HEARD_MARK}{}", hear())),
        "burn" => while_it_lasts(millis(value), || {
            std::hint::black_box((0..10_000_u64).sum::<u64>());
        }),
        "flood" => while_it_lasts(millis(value), || say("a line that fills the screen")),
        "child" => say(&format!("{CHILD_MARK}{}", start_child(value))),
        "run" => say(&format!("{CHILD_MARK}{}", start_run(value))),
        "loose" => start_loose(value),
        #[cfg(windows)]
        "window" => window::open(),
        "ready" => std::fs::write(
            std::env::var(READY_ENV).expect("a ready file"),
            std::process::id().to_string(),
        )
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

fn millis(value: &str) -> Duration {
    Duration::from_millis(value.parse().expect("milliseconds"))
}

fn while_it_lasts(lifetime: Duration, mut act: impl FnMut()) {
    let deadline = Instant::now() + lifetime;
    while Instant::now() < deadline {
        act();
    }
}

fn hear() -> String {
    let mut line = String::new();
    std::io::stdin().read_line(&mut line).expect("a line");
    line.trim().to_string()
}

fn another_player(script: &str) -> Command {
    let mut command = Command::new(player_binary());
    command
        .args(player_args())
        .env(SCRIPT_ENV, script)
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(Stdio::null());
    command
}

fn start_child(lifetime: &str) -> u32 {
    let child = another_player(&format!("wait:{lifetime}"))
        .spawn()
        .expect("start the child");
    let pid = child.id();
    std::mem::forget(child);
    pid
}

fn start_run(lifetime: &str) -> u32 {
    let run = start(StartParams {
        command: &mut another_player(&format!("wait:{lifetime}")),
        road: Road::Run,
    })
    .expect("start the run");
    let pid = run.id();
    std::mem::forget(run);
    pid
}

fn start_loose(script: &str) {
    let mut command = another_player(&script.replace(',', " ").replace('=', ":"));
    without_our_console(&mut command);
    crate::proc::detach::launch(&mut command).expect("start a loose program");
}

#[cfg(windows)]
fn without_our_console(command: &mut Command) {
    use std::os::windows::process::CommandExt;
    use windows_sys::Win32::System::Threading::DETACHED_PROCESS;

    command.creation_flags(DETACHED_PROCESS);
}

#[cfg(not(windows))]
fn without_our_console(_command: &mut Command) {}

#[cfg(windows)]
mod window {
    use windows_sys::Win32::UI::WindowsAndMessaging::{
        CreateWindowExW, WS_OVERLAPPEDWINDOW, WS_VISIBLE,
    };

    pub(super) fn open() {
        let class: Vec<u16> = "STATIC\0".encode_utf16().collect();
        let title: Vec<u16> = "Harborline\0".encode_utf16().collect();
        let window = unsafe {
            CreateWindowExW(
                0,
                class.as_ptr(),
                title.as_ptr(),
                WS_OVERLAPPEDWINDOW | WS_VISIBLE,
                0,
                0,
                200,
                100,
                std::ptr::null_mut(),
                std::ptr::null_mut(),
                std::ptr::null_mut(),
                std::ptr::null(),
            )
        };
        assert!(!window.is_null(), "{}", std::io::Error::last_os_error());
    }
}
