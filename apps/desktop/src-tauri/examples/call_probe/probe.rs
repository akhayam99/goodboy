use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::mpsc::{channel, Receiver};
use std::time::{Duration, Instant};

use crate::audio_process::{read_now, AudioProcess, Reading};
use crate::summary::{parse_mark, render_summary, Mark, Row, Tick};

const GOODBOY_BUNDLE_PREFIX: &str = "com.goodboy.desktop";
const TICK: Duration = Duration::from_secs(1);
const STEP: Duration = Duration::from_millis(50);

static IS_STOPPED: AtomicBool = AtomicBool::new(false);

extern "C" fn on_interrupt(_signal: libc::c_int) {
    IS_STOPPED.store(true, Ordering::Relaxed);
}

fn bundle_of(process: &AudioProcess) -> String {
    process
        .bundle_id
        .clone()
        .unwrap_or_else(|| format!("pid:{}", process.pid))
}

fn is_goodboy(process: &AudioProcess) -> bool {
    process
        .bundle_id
        .as_deref()
        .is_some_and(|id| id.starts_with(GOODBOY_BUNDLE_PREFIX))
}

fn seconds_arg() -> Option<u64> {
    let args: Vec<String> = std::env::args().collect();
    let position = args.iter().position(|arg| arg == "--seconds")?;
    args.get(position + 1)?.parse().ok()
}

fn stamp() -> String {
    chrono::Local::now().format("%H:%M:%S").to_string()
}

fn spawn_marks(started: Instant) -> Receiver<(u64, String)> {
    let (sender, receiver) = channel();
    std::thread::spawn(move || {
        for line in std::io::stdin().lines().map_while(Result::ok) {
            let at_ms = started.elapsed().as_millis() as u64;
            if sender.send((at_ms, line)).is_err() {
                return;
            }
        }
    });
    receiver
}

fn drain_marks(receiver: &Receiver<(u64, String)>, marks: &mut Vec<Mark>) {
    while let Ok((at_ms, line)) = receiver.try_recv() {
        let last = marks.last().map(|mark| mark.label.clone());
        let Some((label, event)) = parse_mark(&line, last.as_deref()) else {
            println!(
                "{}  ignored `{}`: type `<app> join|mute|unmute|leave|close`",
                stamp(),
                line.trim()
            );
            continue;
        };
        println!("{}  mark  {label} {event:?}", stamp());
        marks.push(Mark {
            at_ms,
            label,
            event,
        });
    }
}

fn print_reading(reading: &Reading, started: Instant) -> Vec<Row> {
    let at = started.elapsed().as_secs();
    let now = stamp();
    let processes = match reading {
        Reading::Unknown => {
            println!(
                "{now}  t={at:03}  unknown: this macOS does not answer the audio process selectors"
            );
            return Vec::new();
        }
        Reading::Known(processes) => processes,
    };
    let mut shown: Vec<&AudioProcess> = processes
        .iter()
        .filter(|process| !is_goodboy(process))
        .collect();
    shown.sort_by_key(|process| (bundle_of(process), process.pid));
    if shown.is_empty() {
        println!("{now}  t={at:03}  no audio processes");
    }
    shown
        .into_iter()
        .map(|process| {
            let bundle = bundle_of(process);
            println!(
                "{now}  t={at:03}  {bundle}  pid={}  in={}  out={}",
                process.pid,
                process.input.label(),
                process.output.label()
            );
            Row {
                bundle,
                is_input: process.input.is_yes(),
                is_output: process.output.is_yes(),
            }
        })
        .collect()
}

pub fn run() {
    unsafe {
        libc::signal(
            libc::SIGINT,
            on_interrupt as extern "C" fn(libc::c_int) as usize,
        );
    }
    let limit = seconds_arg();
    let started = Instant::now();
    let receiver = spawn_marks(started);
    let mut ticks: Vec<Tick> = Vec::new();
    let mut marks: Vec<Mark> = Vec::new();
    let mut count = 0_u32;
    println!("call_probe: one line per second, Ctrl C prints the summary");
    println!("type `<app> join|mute|unmute|leave|close` and Enter to mark an event");
    while !IS_STOPPED.load(Ordering::Relaxed) {
        if limit.is_some_and(|seconds| started.elapsed().as_secs() >= seconds) {
            break;
        }
        drain_marks(&receiver, &mut marks);
        let at_ms = started.elapsed().as_millis() as u64;
        let rows = print_reading(&read_now(), started);
        ticks.push(Tick { at_ms, rows });
        count += 1;
        let next = started + TICK * count;
        while Instant::now() < next && !IS_STOPPED.load(Ordering::Relaxed) {
            std::thread::sleep(STEP);
            drain_marks(&receiver, &mut marks);
        }
    }
    println!();
    println!("{}", render_summary(&ticks, &marks));
}
