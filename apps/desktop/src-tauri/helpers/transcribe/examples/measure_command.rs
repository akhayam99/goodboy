use std::fs;
use std::path::{Path, PathBuf};
use std::process::ExitCode;
use std::time::Instant;

use goodboy_transcribe::command::CommandJob;
use goodboy_transcribe::evidence::LanguageWords;
use goodboy_transcribe::pipeline::Pipeline;
use goodboy_transcribe::whisper::WhisperDecoder;

const SAMPLE_RATE: usize = 16_000;
const MIXED_WER_BAR: f32 = 0.10;
const P50_BAR_MS: f32 = 550.0;
const NAMES: [&str; 5] = [
    "ledger-core",
    "notify-relay",
    "payments-api",
    "Harborline",
    "Northwind",
];
const LOAN_WORDS: [&str; 27] = [
    "overview",
    "card",
    "drawer",
    "board",
    "main",
    "rebase",
    "branch",
    "merge",
    "pull request",
    "review",
    "sidebar",
    "browser",
    "YouTube",
    "Figma",
    "login",
    "diff",
    "commit",
    "deploy",
    "setup",
    "worktree",
    "retry",
    "webhook",
    "checkout",
    "push",
    "GitHub",
    "Linear",
    "onboarding",
];

struct Phrase {
    kind: String,
    language: String,
    text: String,
}

struct Spoken {
    language: String,
    offered: Vec<String>,
    words: LanguageWords,
    settled: Option<String>,
}

struct Outcome {
    line: usize,
    errors: usize,
    words: usize,
    names_seen: usize,
    names_total: usize,
    loans_seen: usize,
    loans_total: usize,
    ms: f32,
    language: Option<String>,
    heard: String,
}

fn read_wav(path: &Path) -> Vec<f32> {
    let bytes = fs::read(path).unwrap_or_else(|error| panic!("{}: {error}", path.display()));
    let mut at = 12;
    while at + 8 <= bytes.len() {
        let size = u32::from_le_bytes([bytes[at + 4], bytes[at + 5], bytes[at + 6], bytes[at + 7]])
            as usize;
        if &bytes[at..at + 4] == b"data" {
            let end = (at + 8 + size).min(bytes.len());
            return bytes[at + 8..end]
                .as_chunks::<2>()
                .0
                .iter()
                .map(|pair| f32::from(i16::from_le_bytes(*pair)) / 32_768.0)
                .collect();
        }
        at += 8 + size + size % 2;
    }
    panic!("{}: no data chunk", path.display())
}

fn noise(seconds: f32, amplitude: f32, seed: u32) -> Vec<f32> {
    let mut state = seed;
    let mut last = 0.0_f32;
    (0..(seconds * SAMPLE_RATE as f32) as usize)
        .map(|_| {
            state = state.wrapping_mul(1_664_525).wrapping_add(1_013_904_223);
            let white = (state >> 8) as f32 / 8_388_608.0 - 1.0;
            last = last * 0.9 + white * 0.1;
            last * amplitude * 4.0
        })
        .collect()
}

fn typing(seconds: f32) -> Vec<f32> {
    let mut samples = noise(seconds, 0.002, 7);
    let mut at = SAMPLE_RATE / 4;
    while at + 400 < samples.len() {
        for step in 0..400 {
            let decay = 1.0 - step as f32 / 400.0;
            samples[at + step] += if step % 2 == 0 { 0.2 } else { -0.2 } * decay;
        }
        at += SAMPLE_RATE * 3 / 10;
    }
    samples
}

fn burst(seconds: f32, seed: u32) -> Vec<f32> {
    let mut samples = noise(seconds, 0.002, seed);
    let loud = noise(0.35, 0.08, seed.wrapping_add(1));
    let at = SAMPLE_RATE / 2;
    for (step, value) in loud.iter().enumerate() {
        let swell = (step as f32 / loud.len() as f32 * std::f32::consts::PI).sin();
        samples[at + step] += value * swell;
    }
    samples
}

fn knock(seconds: f32, seed: u32) -> Vec<f32> {
    let mut samples = noise(seconds, 0.002, seed);
    for hit in 0..3 {
        let at = SAMPLE_RATE / 2 + hit * SAMPLE_RATE * 2 / 5;
        for step in 0..1_600 {
            let decay = (-(step as f32) / 300.0).exp();
            let wave =
                (step as f32 * 2.0 * std::f32::consts::PI * 140.0 / SAMPLE_RATE as f32).sin();
            samples[at + step] += 0.35 * decay * wave;
        }
    }
    samples
}

fn hum(seconds: f32, seed: u32) -> Vec<f32> {
    noise(seconds, 0.004, seed)
        .into_iter()
        .enumerate()
        .map(|(step, value)| {
            let time = step as f32 / SAMPLE_RATE as f32;
            let swell = 0.5 - 0.5 * (time * 2.0 * std::f32::consts::PI * 0.7).cos();
            value + 0.05 * swell * (time * 2.0 * std::f32::consts::PI * 100.0).sin()
        })
        .collect()
}

fn synthetic(marker: &str) -> Vec<f32> {
    let inner = marker.trim_matches(|character| character == '<' || character == '>');
    let (name, seed) = inner.split_once(':').unwrap_or((inner, "7"));
    let seed: u32 = seed.parse().unwrap_or(7);
    match name {
        "silence" => vec![0.0; SAMPLE_RATE * 2],
        "silence-short" => vec![0.0; SAMPLE_RATE / 2],
        "fan" => noise(2.0, 0.02, seed),
        "burst" => burst(2.0, seed),
        "knock" => knock(2.5, seed),
        "hum" => hum(2.5, seed),
        _ => typing(2.0),
    }
}

fn with_noise(samples: Vec<f32>, amplitude: f32, seed: u32) -> Vec<f32> {
    if amplitude <= 0.0 {
        return samples;
    }
    let seconds = samples.len() as f32 / SAMPLE_RATE as f32 + 1.0;
    samples
        .into_iter()
        .zip(noise(seconds, amplitude, seed))
        .map(|(voice, floor)| voice + floor)
        .collect()
}

fn fold(text: &str) -> Vec<String> {
    let mut folded = String::new();
    for character in text.to_lowercase().chars() {
        match character {
            'à' | 'á' | 'â' | 'ä' => folded.push('a'),
            'è' | 'é' | 'ê' | 'ë' => folded.push('e'),
            'ì' | 'í' | 'î' | 'ï' => folded.push('i'),
            'ò' | 'ó' | 'ô' | 'ö' => folded.push('o'),
            'ù' | 'ú' | 'û' | 'ü' => folded.push('u'),
            '-' | '\'' | '’' => folded.push(' '),
            other if other.is_alphanumeric() => folded.push(other),
            _ => folded.push(' '),
        }
    }
    folded.split_whitespace().map(str::to_string).collect()
}

fn edit_distance(reference: &[String], heard: &[String]) -> usize {
    let mut row: Vec<usize> = (0..=heard.len()).collect();
    for (index, word) in reference.iter().enumerate() {
        let mut diagonal = row[0];
        row[0] = index + 1;
        for (column, other) in heard.iter().enumerate() {
            let above = row[column + 1];
            let cost = usize::from(word != other);
            row[column + 1] = (diagonal + cost).min(above + 1).min(row[column] + 1);
            diagonal = above;
        }
    }
    row[heard.len()]
}

fn names_in(names: &[&str], reference: &str, heard: &str) -> (usize, usize) {
    let joined = format!(" {} ", fold(heard).join(" "));
    let mut seen = 0;
    let mut total = 0;
    let said = format!(" {} ", fold(reference).join(" "));
    for name in names {
        let words = fold(name).join(" ");
        if said.contains(&format!(" {words} ")) {
            total += 1;
            if joined.contains(&format!(" {words} ")) {
                seen += 1;
            }
        }
    }
    (seen, total)
}

fn percentile(values: &[f32], fraction: f32) -> f32 {
    if values.is_empty() {
        return 0.0;
    }
    let mut sorted = values.to_vec();
    sorted.sort_by(|a, b| a.total_cmp(b));
    let at = ((sorted.len() - 1) as f32 * fraction).round() as usize;
    sorted[at]
}

fn phrases(dir: &Path, set: &str) -> Vec<Phrase> {
    let text = fs::read_to_string(dir.join(format!("{set}.txt"))).expect("the set in the folder");
    text.lines()
        .map(|line| {
            let mut parts = line.splitn(3, '|');
            Phrase {
                kind: parts.next().unwrap_or_default().to_string(),
                language: parts.next().unwrap_or_default().to_string(),
                text: parts.next().unwrap_or_default().to_string(),
            }
        })
        .collect()
}

fn vocabulary(mode: &str, path: &str) -> Vec<String> {
    match (mode, path) {
        ("none", _) => Vec::new(),
        (_, "") => NAMES.iter().map(|name| name.to_string()).collect(),
        (_, path) => {
            let text = fs::read_to_string(path).unwrap_or_else(|error| panic!("{path}: {error}"));
            serde_json::from_str(&text).expect("a list of names")
        }
    }
}

fn command_words(path: &str) -> LanguageWords {
    if path == "none" {
        return LanguageWords::new();
    }
    let text = fs::read_to_string(path).unwrap_or_else(|error| panic!("{path}: {error}"));
    serde_json::from_str(&text).expect("the command words by language")
}

fn run(
    pipeline: &mut Pipeline<WhisperDecoder>,
    samples: &[f32],
    vocabulary: &[String],
    spoken: &Spoken,
) -> (String, Option<String>, f32) {
    let job = CommandJob {
        language: spoken.language.clone(),
        vocabulary: vocabulary.to_vec(),
        words: spoken.words.clone(),
        offered: spoken.offered.clone(),
        settled: spoken.settled.clone(),
        is_partial: false,
        samples: samples.to_vec(),
    };
    let started = Instant::now();
    let answer = pipeline.run_command(&job).expect("command");
    (
        answer.text,
        answer.language,
        started.elapsed().as_secs_f32() * 1_000.0,
    )
}

fn main() -> ExitCode {
    let args: Vec<String> = std::env::args().skip(1).collect();
    let model = args.first().expect("the speech model path");
    let dir = PathBuf::from(args.get(1).expect("the folder render.sh wrote"));
    let flag = |name: &str, fallback: &str| {
        args.iter()
            .find_map(|arg| arg.strip_prefix(&format!("--{name}=")).map(str::to_string))
            .unwrap_or_else(|| fallback.to_string())
    };
    let vocab = vocabulary(&flag("vocab", "names"), &flag("names", ""));
    let set = flag("set", "cmd_mix");
    let floor: f32 = flag("noise", "0").parse().expect("a noise amplitude");
    let spoken = Spoken {
        language: flag("language", "auto"),
        offered: flag("offered", "")
            .split(',')
            .filter(|entry| !entry.is_empty())
            .map(str::to_string)
            .collect(),
        words: command_words(&flag(
            "words",
            concat!(
                env!("CARGO_MANIFEST_DIR"),
                "/tests/speech/command_words.json"
            ),
        )),
        settled: Some(flag("settled", "")).filter(|language| !language.is_empty()),
    };
    let is_fresh = flag("fresh", "no") == "yes";
    let load = || Pipeline::new(WhisperDecoder::load(model).expect("load the model"));
    let loading = Instant::now();
    let mut pipeline = load();
    println!(
        "model load {:.0} ms",
        loading.elapsed().as_secs_f32() * 1_000.0
    );
    let mut outcomes: Vec<(Phrase, Outcome)> = Vec::new();
    let mut false_texts = 0;
    let mut negatives = 0;
    let mut ordered: Vec<(usize, Phrase)> = phrases(&dir, &set).into_iter().enumerate().collect();
    let only = flag("only", "");
    ordered.retain(|(_, phrase)| only.is_empty() || phrase.language == only);
    if flag("order", "file") == "language" {
        ordered.sort_by(|(_, left), (_, right)| left.language.cmp(&right.language));
    }
    for (index, phrase) in ordered {
        let is_negative = phrase.kind == "none";
        let clip = dir.join(format!("{set}_{}.wav", index + 1));
        let samples = match (is_negative, phrase.text == "<clip>") {
            (true, false) => synthetic(&phrase.text),
            (true, true) => read_wav(&clip),
            (false, _) => with_noise(read_wav(&clip), floor, index as u32 + 1),
        };
        if is_fresh {
            pipeline = load();
        }
        let (heard, picked, ms) = run(&mut pipeline, &samples, &vocab, &spoken);
        if is_negative {
            negatives += 1;
            if !heard.is_empty() {
                false_texts += 1;
                println!("negative {:?} heard {:?}", phrase.text, heard);
            }
            continue;
        }
        let reference = fold(&phrase.text);
        let (names_seen, names_total) = names_in(&NAMES, &phrase.text, &heard);
        let (loans_seen, loans_total) = names_in(&LOAN_WORDS, &phrase.text, &heard);
        outcomes.push((
            phrase,
            Outcome {
                line: index + 1,
                errors: edit_distance(&reference, &fold(&heard)),
                words: reference.len(),
                names_seen,
                names_total,
                loans_seen,
                loans_total,
                ms,
                language: picked,
                heard,
            },
        ));
    }
    for (phrase, outcome) in &outcomes {
        println!(
            "{:5} {} {:>5.0} ms {:?} -> {:?} ({} of {} words wrong)",
            phrase.kind,
            outcome.language.as_deref().unwrap_or("-"),
            outcome.ms,
            phrase.text,
            outcome.heard,
            outcome.errors,
            outcome.words
        );
    }
    let mut mixed_wer = 1.0;
    let mut kinds: Vec<&str> = Vec::new();
    for (phrase, _) in &outcomes {
        if !kinds.contains(&phrase.kind.as_str()) {
            kinds.push(&phrase.kind);
        }
    }
    let first_kind = kinds.first().copied().unwrap_or_default();
    for kind in kinds {
        let group: Vec<&(Phrase, Outcome)> = outcomes
            .iter()
            .filter(|(phrase, _)| phrase.kind == kind)
            .collect();
        let errors: usize = group.iter().map(|(_, outcome)| outcome.errors).sum();
        let words: usize = group.iter().map(|(_, outcome)| outcome.words).sum();
        let seen: usize = group.iter().map(|(_, outcome)| outcome.names_seen).sum();
        let total: usize = group.iter().map(|(_, outcome)| outcome.names_total).sum();
        let loans_seen: usize = group.iter().map(|(_, outcome)| outcome.loans_seen).sum();
        let loans_total: usize = group.iter().map(|(_, outcome)| outcome.loans_total).sum();
        let picked = group
            .iter()
            .filter(|(phrase, outcome)| {
                outcome.language.as_deref() == Some(phrase.language.as_str())
            })
            .count();
        let wer = errors as f32 / words.max(1) as f32;
        if kind == first_kind {
            mixed_wer = wer;
        }
        println!(
            "{kind:5} WER {:.1}% name recall {seen}/{total} english words {loans_seen}/{loans_total} language pick {picked}/{}",
            wer * 100.0,
            group.len()
        );
    }
    let times: Vec<f32> = outcomes.iter().map(|(_, outcome)| outcome.ms).collect();
    let p50 = percentile(&times, 0.5);
    let p95 = percentile(&times, 0.95);
    let mean = times.iter().sum::<f32>() / times.len().max(1) as f32;
    let right = outcomes
        .iter()
        .filter(|(phrase, outcome)| outcome.language.as_deref() == Some(phrase.language.as_str()))
        .count();
    let errors: usize = outcomes.iter().map(|(_, outcome)| outcome.errors).sum();
    let words: usize = outcomes.iter().map(|(_, outcome)| outcome.words).sum();
    println!(
        "all   language right {right}/{} WER {:.1}% noise clips that gave text {false_texts}/{negatives}",
        outcomes.len(),
        errors as f32 / words.max(1) as f32 * 100.0
    );
    for (name, parity) in [("odd", 1), ("even", 0)] {
        let half: Vec<&(Phrase, Outcome)> = outcomes
            .iter()
            .filter(|(_, outcome)| outcome.line % 2 == parity)
            .collect();
        let right = half
            .iter()
            .filter(|(phrase, outcome)| {
                outcome.language.as_deref() == Some(phrase.language.as_str())
            })
            .count();
        let errors: usize = half.iter().map(|(_, outcome)| outcome.errors).sum();
        let words: usize = half.iter().map(|(_, outcome)| outcome.words).sum();
        println!(
            "{name:5} lines language right {right}/{} WER {:.1}%",
            half.len(),
            errors as f32 / words.max(1) as f32 * 100.0
        );
    }
    println!("ms per phrase mean {mean:.0} p50 {p50:.0} p95 {p95:.0} (bar {P50_BAR_MS:.0})");
    match mixed_wer <= MIXED_WER_BAR && p50 <= P50_BAR_MS && false_texts == 0 {
        true => ExitCode::SUCCESS,
        false => ExitCode::FAILURE,
    }
}
