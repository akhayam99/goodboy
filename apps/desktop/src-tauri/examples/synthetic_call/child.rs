use std::io::BufRead;
use std::time::{SystemTime, UNIX_EPOCH};

use crate::audio_process::{read_now, read_processes, CoreAudioSource, Reading};
use crate::process_owner::{OwnerMemo, SystemOwners};
use crate::tone::{Side, Stream};

pub fn micros() -> u128 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map_or(0, |elapsed| elapsed.as_micros())
}

fn side_of(word: &str) -> Option<Side> {
    match word {
        "input" => Some(Side::Input),
        "output" => Some(Side::Output),
        _ => None,
    }
}

fn is_listed(reading: &Reading, pid: i32) -> bool {
    match reading {
        Reading::Known(processes) => processes.iter().any(|process| process.pid == pid),
        Reading::Unknown => false,
    }
}

fn own_flags(reading: &Reading, pid: i32) -> String {
    match reading {
        Reading::Known(processes) => processes.iter().find(|process| process.pid == pid).map_or(
            "absent".to_string(),
            |process| {
                format!(
                    "in={} out={}",
                    process.input.label(),
                    process.output.label()
                )
            },
        ),
        Reading::Unknown => "unknown".to_string(),
    }
}

fn self_check() {
    let pid = std::process::id() as i32;
    let unskipped = read_processes(
        &CoreAudioSource,
        &SystemOwners,
        &mut OwnerMemo::default(),
        -1,
        &|_| false,
    );
    let with_skip = is_listed(&read_now(&|_| false), pid);
    println!(
        "self listed_without_skip={} listed_with_skip={with_skip} flags {}",
        is_listed(&unskipped, pid),
        own_flags(&unskipped, pid)
    );
}

pub fn run() {
    let pid = std::process::id();
    let mut input = Stream::open(Side::Input);
    let mut output = Stream::open(Side::Output);
    println!(
        "ready pid={pid} input_device={} output_device={}",
        input.is_some(),
        output.is_some()
    );
    for line in std::io::stdin().lock().lines().map_while(Result::ok) {
        let words: Vec<&str> = line.split_whitespace().collect();
        let command = words.first().copied().unwrap_or("");
        let side = words.get(1).copied().and_then(side_of);
        let stream = match side {
            Some(Side::Input) => input.as_mut(),
            Some(Side::Output) => output.as_mut(),
            None => None,
        };
        match (command, stream) {
            ("start", Some(stream)) => {
                println!("starting {} at={}", words[1], micros());
                let is_ok = stream.start();
                println!("started {} ok={is_ok} at={}", words[1], micros());
            }
            ("stop", Some(stream)) => {
                println!("stopping {} at={}", words[1], micros());
                stream.stop();
                println!("stopped {} at={}", words[1], micros());
            }
            ("self-check", _) => self_check(),
            ("quit", _) => break,
            _ => println!("ignored {line}"),
        }
    }
    input.take();
    output.take();
}
