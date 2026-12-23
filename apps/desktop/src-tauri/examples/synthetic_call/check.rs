use std::io::{BufRead, BufReader, Write};
use std::path::{Path, PathBuf};
use std::process::{Child, ChildStdin, Command, Stdio};
use std::sync::mpsc::{channel, Receiver, RecvTimeoutError};
use std::time::{Duration, Instant};

use crate::audio_process::{read_now, Reading};
use crate::bundle;
use crate::child::micros;

const POLL: Duration = Duration::from_millis(5);
const TIMEOUT: Duration = Duration::from_secs(8);
const FLIP_LIMIT_MS: f64 = 2000.0;
const MOCK_BUNDLE_ID: &str = "com.northwind.synthetic-call";

#[derive(Clone, Debug)]
struct View {
    bundle: Option<String>,
    is_input: bool,
    is_output: bool,
}

fn view_of(pid: i32) -> Option<View> {
    match read_now(&|_| false) {
        Reading::Known(list) => {
            list.into_iter()
                .find(|process| process.pid == pid)
                .map(|process| View {
                    bundle: process.bundle_id,
                    is_input: process.input.is_yes(),
                    is_output: process.output.is_yes(),
                })
        }
        Reading::Unknown => None,
    }
}

fn has_input(view: Option<&View>) -> bool {
    view.is_some_and(|view| view.is_input)
}

fn has_output(view: Option<&View>) -> bool {
    view.is_some_and(|view| view.is_output)
}

fn wait_until(pid: i32, test: impl Fn(Option<&View>) -> bool) -> Option<u128> {
    let deadline = Instant::now() + TIMEOUT;
    while Instant::now() < deadline {
        let view = view_of(pid);
        if test(view.as_ref()) {
            return Some(micros());
        }
        std::thread::sleep(POLL);
    }
    None
}

struct Worker {
    child: Child,
    stdin: ChildStdin,
    lines: Receiver<String>,
    pid: i32,
}

impl Worker {
    fn spawn(exe: &Path) -> Option<Worker> {
        let mut child = Command::new(exe)
            .arg("tone")
            .stdin(Stdio::piped())
            .stdout(Stdio::piped())
            .stderr(Stdio::null())
            .spawn()
            .ok()?;
        let stdin = child.stdin.take()?;
        let stdout = child.stdout.take()?;
        let (sender, lines) = channel();
        std::thread::spawn(move || {
            for line in BufReader::new(stdout).lines().map_while(Result::ok) {
                if sender.send(line).is_err() {
                    return;
                }
            }
        });
        let pid = child.id() as i32;
        let worker = Worker {
            child,
            stdin,
            lines,
            pid,
        };
        worker.expect("ready")?;
        Some(worker)
    }

    fn send(&mut self, line: &str) {
        let _ = writeln!(self.stdin, "{line}");
        let _ = self.stdin.flush();
    }

    fn expect(&self, prefix: &str) -> Option<String> {
        let deadline = Instant::now() + TIMEOUT;
        while Instant::now() < deadline {
            match self.lines.recv_timeout(Duration::from_millis(100)) {
                Ok(line) if line.starts_with(prefix) => return Some(line),
                Ok(_) | Err(RecvTimeoutError::Timeout) => {}
                Err(RecvTimeoutError::Disconnected) => return None,
            }
        }
        None
    }

    fn quit(&mut self) {
        self.send("quit");
        let _ = self.child.wait();
    }
}

impl Drop for Worker {
    fn drop(&mut self) {
        let _ = self.child.kill();
        let _ = self.child.wait();
    }
}

fn at_of(line: &str) -> Option<u128> {
    line.split("at=").nth(1)?.trim().parse().ok()
}

fn flip(
    worker: &mut Worker,
    command: &str,
    side: &str,
    test: impl Fn(Option<&View>) -> bool,
) -> Option<f64> {
    worker.send(&format!("{command} {side}"));
    let seen = wait_until(worker.pid, test)?;
    let marker = match command == "start" {
        true => "starting",
        false => "stopping",
    };
    let from = at_of(&worker.expect(&format!("{marker} {side}"))?)?;
    Some(seen.saturating_sub(from) as f64 / 1000.0)
}

struct Check {
    name: &'static str,
    is_pass: bool,
    detail: String,
}

fn latency_check(name: &'static str, value: Option<f64>) -> Check {
    match value {
        Some(ms) => Check {
            name,
            is_pass: ms <= FLIP_LIMIT_MS,
            detail: format!("{ms:.0} ms, limit {FLIP_LIMIT_MS:.0} ms"),
        },
        None => Check {
            name,
            is_pass: false,
            detail: "flag never flipped".to_string(),
        },
    }
}

fn wav_of(seconds: u32) -> Vec<u8> {
    let rate = 44_100_u32;
    let count = rate * seconds;
    let mut bytes = Vec::new();
    bytes.extend(b"RIFF");
    bytes.extend((36 + count * 2).to_le_bytes());
    bytes.extend(b"WAVEfmt ");
    bytes.extend(16_u32.to_le_bytes());
    bytes.extend(1_u16.to_le_bytes());
    bytes.extend(1_u16.to_le_bytes());
    bytes.extend(rate.to_le_bytes());
    bytes.extend((rate * 2).to_le_bytes());
    bytes.extend(2_u16.to_le_bytes());
    bytes.extend(16_u16.to_le_bytes());
    bytes.extend(b"data");
    bytes.extend((count * 2).to_le_bytes());
    for index in 0..count {
        let phase = std::f64::consts::TAU * 440.0 * f64::from(index) / f64::from(rate);
        bytes.extend(((phase.sin() * 1500.0) as i16).to_le_bytes());
    }
    bytes
}

fn music_check(dir: &Path) -> Check {
    let name = "a music player is never an input";
    let wav = dir.join("music.wav");
    if std::fs::write(&wav, wav_of(4)).is_err() {
        return Check {
            name,
            is_pass: false,
            detail: "could not write the wav".to_string(),
        };
    }
    let Ok(mut player) = Command::new("afplay").arg(&wav).spawn() else {
        return Check {
            name,
            is_pass: false,
            detail: "afplay did not start".to_string(),
        };
    };
    let pid = player.id() as i32;
    let (mut samples, mut outputs, mut inputs) = (0_u32, 0_u32, 0_u32);
    let deadline = Instant::now() + Duration::from_millis(3500);
    while Instant::now() < deadline {
        let view = view_of(pid);
        samples += 1;
        outputs += u32::from(has_output(view.as_ref()));
        inputs += u32::from(has_input(view.as_ref()));
        std::thread::sleep(POLL);
    }
    let _ = player.kill();
    let _ = player.wait();
    Check {
        name,
        is_pass: outputs > 0 && inputs == 0,
        detail: format!(
            "afplay seen with output in {outputs} of {samples} reads, input in {inputs}"
        ),
    }
}

fn bundle_label(view: &Option<View>) -> String {
    view.as_ref()
        .and_then(|view| view.bundle.clone())
        .unwrap_or_else(|| "none".to_string())
}

fn average_read_ms() -> f64 {
    let started = Instant::now();
    for _ in 0..20 {
        let _ = read_now(&|_| false);
    }
    started.elapsed().as_secs_f64() * 1000.0 / 20.0
}

fn scenario(
    exe: &Path,
    bundled: Option<PathBuf>,
    dir: &Path,
    checks: &mut Vec<Check>,
) -> Option<()> {
    let mut first = Worker::spawn(exe)?;
    let before = view_of(first.pid);
    checks.push(Check {
        name: "a process with no audio is not listed as a caller",
        is_pass: !has_input(before.as_ref()) && !has_output(before.as_ref()),
        detail: format!(
            "before start: {}",
            match before.is_none() {
                true => "absent",
                false => "listed, flags off",
            }
        ),
    });
    let start_in = flip(&mut first, "start", "input", has_input);
    checks.push(latency_check("flip latency, input starts", start_in));
    let view = view_of(first.pid);
    checks.push(Check {
        name: "input flag alone, output stays off",
        is_pass: has_input(view.as_ref()) && !has_output(view.as_ref()),
        detail: format!(
            "in={} out={}",
            has_input(view.as_ref()),
            has_output(view.as_ref())
        ),
    });
    let start_out = flip(&mut first, "start", "output", has_output);
    checks.push(latency_check("flip latency, output starts", start_out));
    let stop_in = flip(&mut first, "stop", "input", |view| !has_input(view));
    checks.push(latency_check("flip latency, input stops", stop_in));
    let view = view_of(first.pid);
    checks.push(Check {
        name: "output stays on when only input stops",
        is_pass: has_output(view.as_ref()) && !has_input(view.as_ref()),
        detail: format!(
            "in={} out={}",
            has_input(view.as_ref()),
            has_output(view.as_ref())
        ),
    });
    first.send("start input");
    wait_until(first.pid, has_input)?;
    first.send("self-check");
    let line = first.expect("self")?;
    checks.push(Check {
        name: "own pid is skipped",
        is_pass: line.contains("listed_without_skip=true")
            && line.contains("listed_with_skip=false"),
        detail: line,
    });
    let first_view = view_of(first.pid);
    let second_exe = bundled.clone().unwrap_or_else(|| exe.to_path_buf());
    let mut second = Worker::spawn(&second_exe)?;
    second.send("start input");
    second.send("start output");
    wait_until(second.pid, |view| has_input(view) && has_output(view))?;
    let a = view_of(first.pid);
    let b = view_of(second.pid);
    checks.push(Check {
        name: "two apps at once, each its own row",
        is_pass: has_input(a.as_ref()) && has_input(b.as_ref()) && first.pid != second.pid,
        detail: format!("pids {} and {}, both input yes", first.pid, second.pid),
    });
    checks.push(Check {
        name: "ids: a bare binary has no bundle id, a bundled copy has its own",
        is_pass: bundle_label(&first_view) == "none"
            && (bundled.is_none() || bundle_label(&b) == MOCK_BUNDLE_ID),
        detail: format!(
            "bare: {}, bundled: {}",
            bundle_label(&first_view),
            bundle_label(&b)
        ),
    });
    first.send("stop input");
    wait_until(first.pid, |view| !has_input(view))?;
    let a = view_of(first.pid);
    let b = view_of(second.pid);
    checks.push(Check {
        name: "one app stops, the other keeps its input",
        is_pass: !has_input(a.as_ref()) && has_input(b.as_ref()),
        detail: format!(
            "first in={} second in={}",
            has_input(a.as_ref()),
            has_input(b.as_ref())
        ),
    });
    let sent = micros();
    first.send("quit");
    let gone = wait_until(first.pid, |view| view.is_none());
    let _ = first.child.wait();
    checks.push(latency_check(
        "process exit, row disappears",
        gone.map(|seen| seen.saturating_sub(sent) as f64 / 1000.0),
    ));
    let sent = micros();
    let _ = second.child.kill();
    let gone = wait_until(second.pid, |view| view.is_none());
    checks.push(latency_check(
        "process killed, row disappears",
        gone.map(|seen| seen.saturating_sub(sent) as f64 / 1000.0),
    ));
    second.quit();
    checks.push(music_check(dir));
    Some(())
}

pub fn run() -> i32 {
    let Ok(exe) = std::env::current_exe() else {
        eprintln!("synthetic_call: no executable path");
        return 1;
    };
    let dir = std::env::temp_dir().join(format!("synthetic-call-{}", std::process::id()));
    if std::fs::create_dir_all(&dir).is_err() {
        eprintln!("synthetic_call: no temp dir");
        return 1;
    }
    let bundled = bundle::make(&dir, MOCK_BUNDLE_ID);
    let mut checks = Vec::new();
    let read_ms = average_read_ms();
    println!("synthetic_call: one read of the audio process list takes {read_ms:.1} ms");
    println!(
        "bundled copy with a mock bundle id: {}",
        match bundled.is_some() {
            true => "made",
            false => "not made",
        }
    );
    if scenario(&exe, bundled, &dir, &mut checks).is_none() {
        checks.push(Check {
            name: "scenario ran to the end",
            is_pass: false,
            detail: "a worker did not start, or a flag never flipped".to_string(),
        });
    }
    let _ = std::fs::remove_dir_all(&dir);
    println!();
    println!("| check | result | detail |");
    println!("| --- | --- | --- |");
    for check in &checks {
        println!(
            "| {} | {} | {} |",
            check.name,
            match check.is_pass {
                true => "pass",
                false => "fail",
            },
            check.detail
        );
    }
    let failed = checks.iter().filter(|check| !check.is_pass).count();
    println!();
    println!("{} checks, {failed} failed", checks.len());
    i32::from(failed > 0)
}
