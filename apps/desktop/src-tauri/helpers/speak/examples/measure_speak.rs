use std::collections::HashMap;
use std::path::{Path, PathBuf};
use std::process::ExitCode;
use std::sync::atomic::AtomicBool;
use std::time::Instant;

use goodboy_speak::model::{Voiced, TEMPERATURE};
use goodboy_speak::protocol::{DoneReason, SAMPLE_RATE};
use goodboy_speak::server::Paths;
use goodboy_speak::speak::{speak, speak_as_written};
use goodboy_speak::text::prepare::Rules;
use goodboy_speak::text::split::split;
use goodboy_speak::text::spoken::spoken;
use goodboy_speak::threads::{limit_threads, THREADS};

const USAGE: &str = "usage: measure_speak <model.safetensors> <tokenizer.json> <voice.safetensors> <lines.json> [threads=N] [temperature=T] [seed=N] [reference=DIR] [out=DIR] [as_written=1] [language=xx]";
const MIN_CORRELATION: f64 = 0.98;
const DEFAULT_LANGUAGE: &str = "it";

struct Line {
    parts: Vec<String>,
    samples: Vec<f32>,
    first_secs: f64,
    made_secs: f64,
    longest_gap_secs: f64,
    reason: DoneReason,
}

fn resident_megabytes() -> f64 {
    std::process::Command::new("ps")
        .args(["-o", "rss=", "-p", &std::process::id().to_string()])
        .output()
        .ok()
        .and_then(|output| String::from_utf8(output.stdout).ok())
        .and_then(|text| text.trim().parse::<f64>().ok())
        .map_or(0.0, |kilobytes| kilobytes / 1024.0)
}

#[cfg(unix)]
fn peak_megabytes() -> f64 {
    let mut usage = std::mem::MaybeUninit::<libc::rusage>::zeroed();
    let is_read = unsafe { libc::getrusage(libc::RUSAGE_SELF, usage.as_mut_ptr()) } == 0;
    if !is_read {
        return 0.0;
    }
    let peak = unsafe { usage.assume_init() }.ru_maxrss as f64;
    match cfg!(target_os = "macos") {
        true => peak / 1_048_576.0,
        false => peak / 1024.0,
    }
}

#[cfg(not(unix))]
fn peak_megabytes() -> f64 {
    0.0
}

fn number_at(bytes: &[u8], at: usize, width: usize) -> usize {
    bytes[at..at + width]
        .iter()
        .rev()
        .fold(0, |number, byte| number << 8 | usize::from(*byte))
}

fn read_wav(path: &Path) -> Result<Vec<f32>, String> {
    let bytes = std::fs::read(path).map_err(|error| format!("{}: {error}", path.display()))?;
    let mut at = 12;
    let mut format = 1;
    let mut width = 2;
    while at + 8 <= bytes.len() {
        let size = number_at(&bytes, at + 4, 4);
        let body = at + 8;
        let end = (body + size).min(bytes.len());
        match &bytes[at..at + 4] {
            b"fmt " => {
                format = number_at(&bytes, body, 2);
                width = number_at(&bytes, body + 14, 2) / 8;
            }
            b"data" if format == 3 && width == 4 => {
                return Ok(bytes[body..end]
                    .as_chunks::<4>()
                    .0
                    .iter()
                    .map(|chunk| f32::from_le_bytes(*chunk))
                    .collect());
            }
            b"data" if format == 1 && width == 2 => {
                return Ok(bytes[body..end]
                    .as_chunks::<2>()
                    .0
                    .iter()
                    .map(|chunk| f32::from(i16::from_le_bytes(*chunk)) / 32_768.0)
                    .collect());
            }
            _ => {}
        }
        at = body + size + size % 2;
    }
    Err(format!("{}: no samples this reader knows", path.display()))
}

fn write_wav(path: &Path, samples: &[f32]) -> Result<(), String> {
    let size = samples.len() as u32 * 2;
    let mut bytes = Vec::with_capacity(44 + size as usize);
    bytes.extend_from_slice(b"RIFF");
    bytes.extend_from_slice(&(36 + size).to_le_bytes());
    bytes.extend_from_slice(b"WAVEfmt ");
    bytes.extend_from_slice(&16_u32.to_le_bytes());
    bytes.extend_from_slice(&1_u16.to_le_bytes());
    bytes.extend_from_slice(&1_u16.to_le_bytes());
    bytes.extend_from_slice(&SAMPLE_RATE.to_le_bytes());
    bytes.extend_from_slice(&(SAMPLE_RATE * 2).to_le_bytes());
    bytes.extend_from_slice(&2_u16.to_le_bytes());
    bytes.extend_from_slice(&16_u16.to_le_bytes());
    bytes.extend_from_slice(b"data");
    bytes.extend_from_slice(&size.to_le_bytes());
    for sample in samples {
        bytes.extend_from_slice(&((sample.clamp(-1.0, 1.0) * 32_767.0) as i16).to_le_bytes());
    }
    std::fs::write(path, bytes).map_err(|error| format!("{}: {error}", path.display()))
}

fn correlation(ours: &[f32], theirs: &[f32]) -> f64 {
    let count = ours.len().min(theirs.len());
    if count == 0 {
        return 0.0;
    }
    let mean = |samples: &[f32]| {
        samples.iter().map(|sample| f64::from(*sample)).sum::<f64>() / count as f64
    };
    let (our_mean, their_mean) = (mean(&ours[..count]), mean(&theirs[..count]));
    let mut both = 0.0;
    let mut our_power = 0.0;
    let mut their_power = 0.0;
    for (our, their) in ours[..count].iter().zip(&theirs[..count]) {
        let (our, their) = (f64::from(*our) - our_mean, f64::from(*their) - their_mean);
        both += our * their;
        our_power += our * our;
        their_power += their * their;
    }
    both / (our_power * their_power).sqrt().max(f64::MIN_POSITIVE)
}

fn say(engine: &Voiced, text: &str, language: &str, is_as_written: bool) -> Result<Line, String> {
    let started = Instant::now();
    let mut samples = Vec::new();
    let mut times = Vec::new();
    let should_stop = AtomicBool::new(false);
    let said = match is_as_written {
        true => text.to_string(),
        false => spoken(text, language),
    };
    let parts = split(engine, &said, &Rules::of(language))?;
    let mut sink = |_: u32, piece: &[f32]| {
        times.push(started.elapsed().as_secs_f64());
        samples.extend_from_slice(piece);
        Ok(())
    };
    let outcome = match is_as_written {
        true => speak_as_written(engine, text, &Rules::of(language), &should_stop, &mut sink),
        false => speak(engine, text, language, &should_stop, &mut sink),
    }
    .map_err(|error| format!("{error:?}"))?;
    Ok(Line {
        parts,
        samples,
        first_secs: times.first().copied().unwrap_or(0.0),
        made_secs: started.elapsed().as_secs_f64(),
        longest_gap_secs: times
            .windows(2)
            .map(|pair| pair[1] - pair[0])
            .fold(0.0, f64::max),
        reason: outcome.reason,
    })
}

fn run() -> Result<bool, String> {
    let born = Instant::now();
    let args: Vec<String> = std::env::args().skip(1).collect();
    if args.len() < 4 {
        return Err(USAGE.to_string());
    }
    let options: HashMap<&str, &str> = args[4..]
        .iter()
        .filter_map(|pair| pair.split_once('='))
        .collect();
    let number = |name: &str| {
        options
            .get(name)
            .and_then(|value| value.parse::<f64>().ok())
    };
    let threads = number("threads").map_or(THREADS, |count| count as usize);
    let temperature = number("temperature").map_or(TEMPERATURE, |value| value as f32);
    let language = options.get("language").copied().unwrap_or(DEFAULT_LANGUAGE);
    let seed = number("seed").map(|seed| seed as u64);
    limit_threads(threads);
    let paths = Paths {
        model: args[0].clone(),
        tokenizer: args[1].clone(),
        voice: args[2].clone(),
    };
    let lines: Vec<String> = std::fs::read_to_string(&args[3])
        .map_err(|error| error.to_string())
        .and_then(|text| serde_json::from_str(&text).map_err(|error| error.to_string()))?;
    let engine = Voiced::load(&paths, temperature, seed).map_err(|failure| failure.message)?;
    let load_secs = born.elapsed().as_secs_f64();
    let loaded_megabytes = resident_megabytes();
    let reference = options.get("reference").map(PathBuf::from);
    let out = options.get("out").map(PathBuf::from);
    if let Some(out) = &out {
        std::fs::create_dir_all(out).map_err(|error| error.to_string())?;
    }
    let mut is_same = true;
    let mut spoken_secs = 0.0;
    let mut made_secs = 0.0;
    let mut slowest_first = 0.0_f64;
    let mut longest_gap = 0.0_f64;
    let mut first_ever = None;
    for (index, text) in lines.iter().enumerate() {
        let line = say(&engine, text, language, options.contains_key("as_written"))?;
        first_ever.get_or_insert(born.elapsed().as_secs_f64() - line.made_secs + line.first_secs);
        let seconds = line.samples.len() as f64 / f64::from(SAMPLE_RATE);
        spoken_secs += seconds;
        made_secs += line.made_secs;
        slowest_first = slowest_first.max(line.first_secs);
        longest_gap = longest_gap.max(line.longest_gap_secs);
        let peak = line
            .samples
            .iter()
            .fold(0.0_f32, |peak, sample| peak.max(sample.abs()));
        print!(
            "{index:02} {:?} {seconds:.2} s in {} parts, first sound {:.3} s, peak {peak:.3}",
            line.reason,
            line.parts.len(),
            line.first_secs
        );
        if let Some(reference) = &reference {
            let theirs = read_wav(&reference.join(format!("{index:02}.wav")))?;
            let alike = correlation(&line.samples, &theirs);
            let is_line_same = line.samples.len() == theirs.len() && alike > MIN_CORRELATION;
            is_same = is_same && is_line_same;
            print!(
                ", samples {} against {}, correlation {alike:.4}",
                line.samples.len(),
                theirs.len()
            );
        }
        println!();
        for part in &line.parts {
            println!("   {part}");
        }
        if let Some(out) = &out {
            write_wav(&out.join(format!("{index:02}.wav")), &line.samples)?;
        }
    }
    println!("threads {threads}, temperature {temperature}");
    println!(
        "load {load_secs:.2} s, start to first sound {:.2} s",
        first_ever.unwrap_or(0.0)
    );
    println!("first sound, slowest line {slowest_first:.3} s, longest gap {longest_gap:.3} s");
    println!(
        "speed {:.2}x",
        spoken_secs / made_secs.max(f64::MIN_POSITIVE)
    );
    println!(
        "memory after load {loaded_megabytes:.0} MB, after speaking {:.0} MB, peak {:.0} MB",
        resident_megabytes(),
        peak_megabytes()
    );
    let verdict = match is_same {
        true => "PASS",
        false => "FAIL",
    };
    if reference.is_some() {
        println!("reference {verdict}");
    }
    Ok(is_same)
}

fn main() -> ExitCode {
    match run() {
        Ok(true) => ExitCode::SUCCESS,
        Ok(false) => ExitCode::FAILURE,
        Err(message) => {
            eprintln!("{message}");
            ExitCode::FAILURE
        }
    }
}
