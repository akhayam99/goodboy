use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::mpsc::{channel, Receiver};
use std::time::{Duration, Instant};

use crate::audio_process::{read_now, AudioProcess, Reading};
use crate::guide::{Action, AppSpec, Guide, Typed, APPS};
use crate::report::{out_dir, render_csv, render_guided, write_report};
use crate::speaker::Speaker;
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

fn arg_value(args: &[String], flag: &str) -> Option<String> {
    let position = args.iter().position(|arg| arg == flag)?;
    args.get(position + 1).cloned()
}

fn seconds_arg(args: &[String]) -> Option<u64> {
    arg_value(args, "--seconds")?.parse().ok()
}

fn apps_arg(args: &[String]) -> Vec<&'static AppSpec> {
    let Some(list) = arg_value(args, "--apps") else {
        return APPS.iter().collect();
    };
    list.split(',')
        .filter_map(|key| APPS.iter().find(|app| app.key == key.trim()))
        .collect()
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

struct Run<'a> {
    guide: &'a mut Guide,
    speaker: &'a mut Speaker,
    marks: &'a mut Vec<Mark>,
    receiver: &'a Receiver<(u64, String)>,
    started: Instant,
}

fn pump_guide(run: &mut Run) -> bool {
    let mut is_done = false;
    loop {
        let typed = run
            .receiver
            .try_recv()
            .ok()
            .map(|(at_ms, text)| Typed { at_ms, text });
        let now_ms = run.started.elapsed().as_millis() as u64;
        for action in run.guide.advance(now_ms, typed.as_ref()) {
            match action {
                Action::Say(text) => {
                    println!("{}  say   {text}", stamp());
                    run.speaker.say(&text);
                }
                Action::Print(text) => println!("{}  note  {text}", stamp()),
                Action::Mark(mark) => {
                    println!("{}  mark  {} {:?}", stamp(), mark.label, mark.event);
                    run.marks.push(mark);
                }
                Action::Done => is_done = true,
            }
        }
        if typed.is_none() {
            return is_done;
        }
    }
}

fn print_reading(reading: &Reading, started: Instant, is_quiet: bool) -> Vec<Row> {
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
    let rows: Vec<Row> = shown
        .iter()
        .map(|process| Row {
            bundle: bundle_of(process),
            pid: process.pid,
            is_input: process.input.is_yes(),
            is_output: process.output.is_yes(),
        })
        .collect();
    if shown.is_empty() {
        println!("{now}  t={at:03}  no audio processes");
    }
    for (process, row) in shown.iter().zip(&rows) {
        if is_quiet && !row.is_input && !row.is_output {
            continue;
        }
        println!(
            "{now}  t={at:03}  {}  pid={}  in={}  out={}",
            row.bundle,
            process.pid,
            process.input.label(),
            process.output.label()
        );
    }
    rows
}

fn finish_guided(args: &[String], guide: &Guide, ticks: &[Tick], marks: &[Mark]) {
    let text = render_guided(ticks, marks, guide.apps(), guide.skipped());
    println!("{text}");
    match write_report(&out_dir(args), &render_csv(ticks, marks), &text) {
        Ok((csv_path, text_path)) => {
            println!("csv      {}", csv_path.display());
            println!("verdict  {}", text_path.display());
        }
        Err(error) => println!("could not write the report files: {error}"),
    }
}

pub fn run() {
    unsafe {
        libc::signal(
            libc::SIGINT,
            on_interrupt as extern "C" fn(libc::c_int) as usize,
        );
    }
    let args: Vec<String> = std::env::args().collect();
    let is_guided = args.iter().any(|arg| arg == "--guided");
    let limit = seconds_arg(&args);
    let started = Instant::now();
    let receiver = spawn_marks(started);
    let mut guide = Guide::new(if is_guided {
        apps_arg(&args)
    } else {
        Vec::new()
    });
    let mut speaker = Speaker::default();
    let mut ticks: Vec<Tick> = Vec::new();
    let mut marks: Vec<Mark> = Vec::new();
    let mut count = 0_u32;
    if is_guided {
        println!("call_probe guided: follow the voice, press Enter as you click, Ctrl C stops");
    } else {
        println!("call_probe: one line per second, Ctrl C prints the summary");
        println!("type `<app> join|mute|unmute|leave|close` and Enter to mark an event");
    }
    let mut is_done = false;
    while !IS_STOPPED.load(Ordering::Relaxed) && !is_done {
        if limit.is_some_and(|seconds| started.elapsed().as_secs() >= seconds) {
            break;
        }
        let at_ms = started.elapsed().as_millis() as u64;
        let rows = print_reading(&read_now(), started, is_guided);
        ticks.push(Tick { at_ms, rows });
        count += 1;
        let next = started + TICK * count;
        while Instant::now() < next && !IS_STOPPED.load(Ordering::Relaxed) && !is_done {
            if is_guided {
                is_done = pump_guide(&mut Run {
                    guide: &mut guide,
                    speaker: &mut speaker,
                    marks: &mut marks,
                    receiver: &receiver,
                    started,
                });
            } else {
                drain_marks(&receiver, &mut marks);
            }
            std::thread::sleep(STEP);
        }
    }
    speaker.stop();
    println!();
    if is_guided {
        finish_guided(&args, &guide, &ticks, &marks);
        return;
    }
    println!("{}", render_summary(&ticks, &marks));
}
