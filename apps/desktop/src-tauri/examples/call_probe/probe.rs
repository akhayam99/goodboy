use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::mpsc::{channel, Receiver};
use std::time::{Duration, Instant};

use crate::audio_process::{read_now, AudioProcess, Reading};
use crate::guide::{Action, AppSpec, Guide, Typed, APPS};
use crate::report::{out_dir, render_csv, render_guided, write_report};
use crate::speaker::Speaker;
use crate::summary::{parse_mark, render_summary, Family, Mark, Row, Tick};

const GOODBOY_BUNDLE_PREFIX: &str = "com.goodboy.desktop";
const GOODBOY_EXECUTABLE: &str = "goodboy-desktop";
const TICK: Duration = Duration::from_secs(1);
const STEP: Duration = Duration::from_millis(50);

static IS_STOPPED: AtomicBool = AtomicBool::new(false);

extern "C" fn on_interrupt(_signal: libc::c_int) {
    IS_STOPPED.store(true, Ordering::Relaxed);
}

fn bundle_of(process: &AudioProcess) -> String {
    process
        .owner_bundle_id
        .clone()
        .or_else(|| process.bundle_id.clone())
        .unwrap_or_else(|| format!("pid:{}", process.pid))
}

fn executable_of(pid: i32) -> Option<String> {
    let mut buffer = [0_u8; 64];
    let length = unsafe { libc::proc_name(pid, buffer.as_mut_ptr().cast(), buffer.len() as u32) };
    if length <= 0 {
        return None;
    }
    Some(String::from_utf8_lossy(&buffer[..length as usize]).to_string())
}

fn is_goodboy_named(bundle: Option<&str>, executable: Option<&str>) -> bool {
    bundle.is_some_and(|id| id.starts_with(GOODBOY_BUNDLE_PREFIX))
        || executable == Some(GOODBOY_EXECUTABLE)
}

fn is_goodboy(process: &AudioProcess) -> bool {
    is_goodboy_named(
        process.bundle_id.as_deref(),
        executable_of(process.pid).as_deref(),
    )
}

fn arg_value(args: &[String], flag: &str) -> Option<String> {
    let position = args.iter().position(|arg| arg == flag)?;
    args.get(position + 1).cloned()
}

fn seconds_arg(args: &[String]) -> Result<Option<u64>, String> {
    let Some(value) = arg_value(args, "--seconds") else {
        return Ok(None);
    };
    value
        .parse()
        .map(Some)
        .map_err(|_| format!("--seconds takes a whole number, got `{value}`"))
}

fn apps_arg(args: &[String]) -> Result<Vec<&'static AppSpec>, String> {
    let Some(list) = arg_value(args, "--apps") else {
        return Ok(APPS.iter().collect());
    };
    let mut apps = Vec::new();
    for key in list.split(',') {
        let key = key.trim();
        let Some(app) = APPS.iter().find(|app| app.key == key) else {
            let valid: Vec<&str> = APPS.iter().map(|app| app.key).collect();
            return Err(format!(
                "--apps has an unknown app `{key}`, the valid ones are {}",
                valid.join(", ")
            ));
        };
        apps.push(app);
    }
    Ok(apps)
}

fn families_arg(args: &[String]) -> Result<Vec<Family>, String> {
    let mut families: Vec<Family> = APPS
        .iter()
        .map(|app| Family {
            label: app.key.to_string(),
            prefix: app.family.to_string(),
        })
        .collect();
    for (index, arg) in args.iter().enumerate() {
        if arg != "--bundle" {
            continue;
        }
        let pair = args
            .get(index + 1)
            .and_then(|value| value.split_once('='))
            .filter(|(label, prefix)| !label.is_empty() && !prefix.is_empty());
        let Some((label, prefix)) = pair else {
            return Err("--bundle takes `<app>=<bundle id prefix>`".to_string());
        };
        let label = label.to_lowercase();
        families.retain(|family| family.label != label);
        families.push(Family {
            label,
            prefix: prefix.to_string(),
        });
    }
    Ok(families)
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
        .filter(|process| !process.is_ours && !is_goodboy(process))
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

fn finish(args: &[String], name: &str, text: &str, ticks: &[Tick], marks: &[Mark]) {
    println!("{text}");
    match write_report(&out_dir(args), &render_csv(ticks, marks), text) {
        Ok((csv_path, text_path)) => {
            println!("csv      {}", csv_path.display());
            println!("{name:<8} {}", text_path.display());
        }
        Err(error) => println!("could not write the report files: {error}"),
    }
}

struct Options {
    is_guided: bool,
    limit: Option<u64>,
    apps: Vec<&'static AppSpec>,
    families: Vec<Family>,
}

fn options_of(args: &[String]) -> Result<Options, String> {
    let is_guided = args.iter().any(|arg| arg == "--guided");
    Ok(Options {
        is_guided,
        limit: seconds_arg(args)?,
        apps: match is_guided {
            true => apps_arg(args)?,
            false => Vec::new(),
        },
        families: families_arg(args)?,
    })
}

pub fn run() {
    let args: Vec<String> = std::env::args().collect();
    let options = match options_of(&args) {
        Ok(options) => options,
        Err(message) => {
            eprintln!("call_probe: {message}");
            std::process::exit(2);
        }
    };
    unsafe {
        libc::signal(
            libc::SIGINT,
            on_interrupt as extern "C" fn(libc::c_int) as usize,
        );
    }
    let is_guided = options.is_guided;
    let started = Instant::now();
    let receiver = spawn_marks(started);
    let mut guide = Guide::new(options.apps);
    let mut speaker = Speaker::default();
    let mut ticks: Vec<Tick> = Vec::new();
    let mut marks: Vec<Mark> = Vec::new();
    let mut count = 0_u32;
    if is_guided {
        println!("call_probe guided: follow the voice, press Enter as you click, Ctrl C stops");
    }
    if !is_guided {
        println!("call_probe: one line per second, Ctrl C prints the summary");
        println!("type `<app> join|mute|unmute|leave|close` and Enter to mark an event");
    }
    let mut is_done = false;
    while !IS_STOPPED.load(Ordering::Relaxed) && !is_done {
        if options
            .limit
            .is_some_and(|seconds| started.elapsed().as_secs() >= seconds)
        {
            break;
        }
        let at_ms = started.elapsed().as_millis() as u64;
        let rows = print_reading(&read_now(&|_| false), started, is_guided);
        ticks.push(Tick { at_ms, rows });
        count += 1;
        let next = started + TICK * count;
        while Instant::now() < next && !IS_STOPPED.load(Ordering::Relaxed) && !is_done {
            match is_guided {
                true => {
                    is_done = pump_guide(&mut Run {
                        guide: &mut guide,
                        speaker: &mut speaker,
                        marks: &mut marks,
                        receiver: &receiver,
                        started,
                    });
                }
                false => drain_marks(&receiver, &mut marks),
            }
            std::thread::sleep(STEP);
        }
    }
    speaker.stop();
    println!();
    if is_guided {
        let text = render_guided(
            &ticks,
            &marks,
            guide.apps(),
            guide.skipped(),
            &options.families,
        );
        finish(&args, "verdict", &text, &ticks, &marks);
        return;
    }
    let text = render_summary(&ticks, &marks, &options.families);
    finish(&args, "summary", &text, &ticks, &marks);
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::audio_process::Running;
    use crate::summary::Event;

    fn args(values: &[&str]) -> Vec<String> {
        values.iter().map(|value| value.to_string()).collect()
    }

    fn process(pid: i32, bundle: Option<&str>) -> AudioProcess {
        AudioProcess {
            pid,
            bundle_id: bundle.map(str::to_string),
            owner_bundle_id: None,
            is_ours: false,
            input: Running::Yes,
            output: Running::No,
        }
    }

    #[test]
    fn it_reads_the_seconds_flag_and_refuses_a_bad_one() {
        assert_eq!(seconds_arg(&args(&[])), Ok(None));
        assert_eq!(seconds_arg(&args(&["--seconds", "90"])), Ok(Some(90)));
        let error = seconds_arg(&args(&["--seconds", "soon"])).expect_err("bad number");
        assert!(error.contains("soon"));
    }

    #[test]
    fn it_takes_every_app_or_the_named_ones_in_order() {
        let all = apps_arg(&args(&[])).expect("all");
        assert_eq!(all.len(), APPS.len());
        let named = apps_arg(&args(&["--apps", "zoom, meet"])).expect("named");
        let keys: Vec<&str> = named.iter().map(|app| app.key).collect();
        assert_eq!(keys, vec!["zoom", "meet"]);
    }

    #[test]
    fn it_refuses_an_unknown_app_and_lists_the_valid_ones() {
        let error = apps_arg(&args(&["--apps", "zom"])).expect_err("typo");
        assert!(error.contains("`zom`"));
        for app in APPS.iter() {
            assert!(error.contains(app.key));
        }
        assert!(apps_arg(&args(&["--apps", ""])).is_err());
    }

    #[test]
    fn it_lets_a_bundle_flag_replace_the_family_of_an_app() {
        let defaults = families_arg(&args(&[])).expect("defaults");
        assert_eq!(defaults.len(), APPS.len());
        let replaced =
            families_arg(&args(&["--bundle", "Zoom=com.northwind.callapp"])).expect("replaced");
        let zoom: Vec<&Family> = replaced
            .iter()
            .filter(|family| family.label == "zoom")
            .collect();
        assert_eq!(zoom.len(), 1);
        assert_eq!(zoom[0].prefix, "com.northwind.callapp");
        assert!(families_arg(&args(&["--bundle", "zoom"])).is_err());
        assert!(families_arg(&args(&["--bundle"])).is_err());
    }

    #[test]
    fn it_reads_the_marks_typed_and_names_the_ones_it_ignores() {
        let (sender, receiver) = channel();
        sender.send((1_500, "zoom join".to_string())).expect("send");
        sender.send((2_000, "dance".to_string())).expect("send");
        sender.send((3_000, "mute".to_string())).expect("send");
        let mut marks = Vec::new();
        drain_marks(&receiver, &mut marks);
        assert_eq!(marks.len(), 2);
        assert_eq!(marks[0].label, "zoom");
        assert_eq!(marks[0].event, Event::Join);
        assert_eq!(marks[1].label, "zoom");
        assert_eq!(marks[1].event, Event::Mute);
        assert_eq!(marks[1].at_ms, 3_000);
    }

    #[test]
    fn it_ends_a_guide_with_no_apps_at_once() {
        let (_sender, receiver) = channel();
        let mut guide = Guide::new(Vec::new());
        let mut speaker = Speaker::default();
        let mut marks = Vec::new();
        let is_done = pump_guide(&mut Run {
            guide: &mut guide,
            speaker: &mut speaker,
            marks: &mut marks,
            receiver: &receiver,
            started: Instant::now(),
        });
        assert!(is_done);
        assert!(marks.is_empty());
    }

    #[test]
    fn it_says_unknown_and_returns_no_rows_when_the_selectors_fail() {
        let rows = print_reading(&Reading::Unknown, Instant::now(), true);
        assert!(rows.is_empty());
    }

    #[test]
    fn it_returns_a_row_per_process_with_a_pid_row_for_a_bare_binary() {
        let reading = Reading::Known(vec![process(7, Some("com.acme.callapp")), process(8, None)]);
        let rows = print_reading(&reading, Instant::now(), false);
        assert_eq!(rows.len(), 2);
        assert_eq!(rows[0].bundle, "com.acme.callapp");
        assert!(rows[0].is_input);
        assert_eq!(rows[1].bundle, "pid:8");
    }

    #[test]
    fn it_skips_goodboy_by_bundle_or_by_executable_name() {
        assert!(is_goodboy_named(Some("com.goodboy.desktop"), None));
        assert!(is_goodboy_named(None, Some("goodboy-desktop")));
        assert!(!is_goodboy_named(Some("com.acme.callapp"), Some("callapp")));
        assert!(!is_goodboy_named(None, None));
    }
}
