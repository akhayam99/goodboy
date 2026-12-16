use std::fs;
use std::path::{Path, PathBuf};
use std::process::ExitCode;

use goodboy_transcribe::pipeline::{Pipeline, Window};
use goodboy_transcribe::protocol::Channel;
use goodboy_transcribe::whisper::WhisperDecoder;

const RATE: usize = 16_000;
const WINDOW_SAMPLES: usize = 30 * RATE;
const FRAME_SAMPLES: usize = RATE / 50;
const CUT_SEARCH_SAMPLES: usize = 8 * RATE;
const PAUSE_SAMPLES: usize = RATE / 5;
const PAUSE_SECONDS: f32 = 1.4;
const HISS: f32 = 0.002;
const FAN: f32 = 0.02;
const MAX_WORD_ERROR_RATE: f32 = 0.15;

struct Noise(u64);

impl Noise {
    fn next(&mut self) -> f32 {
        self.0 = self
            .0
            .wrapping_mul(6_364_136_223_846_793_005)
            .wrapping_add(1_442_695_040_888_963_407);
        ((self.0 >> 40) as f32 / (1_u64 << 24) as f32) * 2.0 - 1.0
    }

    fn hiss(&mut self, seconds: f32, level: f32) -> Vec<f32> {
        (0..(seconds * RATE as f32) as usize)
            .map(|_| self.next() * level)
            .collect()
    }
}

fn quiet_cut(window: &[f32]) -> usize {
    if window.len() < WINDOW_SAMPLES {
        return window.len();
    }
    let search_from = window.len() - CUT_SEARCH_SAMPLES;
    let frames: Vec<f32> = window[search_from..]
        .chunks(FRAME_SAMPLES)
        .map(|frame| frame.iter().map(|sample| sample * sample).sum())
        .collect();
    let run = PAUSE_SAMPLES / FRAME_SAMPLES;
    frames
        .windows(run)
        .map(|frames| frames.iter().sum::<f32>())
        .enumerate()
        .fold(
            None,
            |best: Option<(usize, f32)>, (index, energy)| match best {
                Some((_, lowest)) if lowest < energy => best,
                _ => Some((index, energy)),
            },
        )
        .map_or(window.len(), |(index, _)| {
            search_from + (index + run / 2) * FRAME_SAMPLES
        })
}

fn windows_of(audio: &[f32]) -> Vec<(u64, Vec<f32>)> {
    let mut windows = Vec::new();
    let mut from = 0;
    while from < audio.len() {
        let to = (from + WINDOW_SAMPLES).min(audio.len());
        let cut = from + quiet_cut(&audio[from..to]);
        windows.push(((from / (RATE / 1_000)) as u64, audio[from..cut].to_vec()));
        from = cut;
    }
    windows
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
                .chunks_exact(2)
                .map(|pair| f32::from(i16::from_le_bytes([pair[0], pair[1]])) / 32_768.0)
                .collect();
        }
        at += 8 + size + size % 2;
    }
    panic!("{}: no data chunk", path.display())
}

fn words_of(text: &str) -> Vec<String> {
    text.to_lowercase()
        .split(|character: char| !character.is_alphanumeric() && character != '\'')
        .filter(|word| !word.is_empty())
        .map(str::to_string)
        .collect()
}

fn word_error_rate(reference: &[String], heard: &[String]) -> f32 {
    if reference.is_empty() {
        return heard.len() as f32;
    }
    let mut row: Vec<usize> = (0..=heard.len()).collect();
    for (index, expected) in reference.iter().enumerate() {
        let mut previous = row[0];
        row[0] = index + 1;
        for (column, word) in heard.iter().enumerate() {
            let substitution = previous + usize::from(expected != word);
            previous = row[column + 1];
            row[column + 1] = substitution.min(row[column] + 1).min(previous + 1);
        }
    }
    row[heard.len()] as f32 / reference.len() as f32
}

struct Scene {
    audio: Vec<f32>,
    reference: String,
}

fn spoken(dir: &Path, prefixes: &[&str], level: f32) -> Scene {
    let mut noise = Noise(7);
    let mut audio = noise.hiss(PAUSE_SECONDS, level);
    let mut reference = Vec::new();
    for prefix in prefixes {
        let lines = fs::read_to_string(dir.join(format!("{prefix}.txt"))).expect("the lines");
        for (index, line) in lines.lines().enumerate() {
            let path: PathBuf = dir.join(format!("{prefix}_{}.wav", index + 1));
            let voice = read_wav(&path);
            let hiss = noise.hiss(voice.len() as f32 / RATE as f32, level);
            audio.extend(voice.iter().zip(hiss).map(|(voice, hiss)| voice + hiss));
            audio.extend(noise.hiss(PAUSE_SECONDS, level));
            reference.push(line.to_string());
        }
    }
    Scene {
        audio,
        reference: reference.join(" "),
    }
}

fn quiet(level: f32) -> Scene {
    Scene {
        audio: Noise(11).hiss(90.0, level),
        reference: String::new(),
    }
}

struct Case {
    name: &'static str,
    requested: &'static str,
    expected: Option<&'static str>,
    scene: Scene,
}

fn passes(model: &str, case: Case) -> bool {
    let decoder = WhisperDecoder::load(model).expect("load the model");
    let mut pipeline = Pipeline::new(decoder);
    let mut heard = Vec::new();
    let mut language = None;
    for (start_ms, samples) in windows_of(&case.scene.audio) {
        let output = pipeline
            .run(Window {
                channel: Channel::Mic,
                start_ms,
                language: case.requested.to_string(),
                samples,
            })
            .expect("decode");
        heard.extend(
            output
                .utterances
                .into_iter()
                .map(|utterance| utterance.text),
        );
        language = output.language;
    }
    let rate = word_error_rate(
        &words_of(&case.scene.reference),
        &words_of(&heard.join(" ")),
    );
    let is_pass = rate <= MAX_WORD_ERROR_RATE && language.as_deref() == case.expected;
    let verdict = match is_pass {
        true => "PASS",
        false => "FAIL",
    };
    println!(
        "{verdict} {} requested={} language={language:?} wer={rate:.3} lines={}",
        case.name,
        case.requested,
        heard.len()
    );
    is_pass
}

fn main() -> ExitCode {
    let mut args = std::env::args().skip(1);
    let model = args.next().expect("the speech model path");
    let dir = PathBuf::from(args.next().expect("the folder render.sh wrote"));
    let cases = [
        Case {
            name: "italian",
            requested: "auto",
            expected: Some("it"),
            scene: spoken(&dir, &["it"], HISS),
        },
        Case {
            name: "english",
            requested: "auto",
            expected: Some("en"),
            scene: spoken(&dir, &["en"], HISS),
        },
        Case {
            name: "short_english_reply_then_italian",
            requested: "auto",
            expected: Some("it"),
            scene: spoken(&dir, &["lead", "it"], HISS),
        },
        Case {
            name: "italian_chosen",
            requested: "it",
            expected: Some("it"),
            scene: spoken(&dir, &["it"], HISS),
        },
        Case {
            name: "italian_over_a_fan",
            requested: "auto",
            expected: Some("it"),
            scene: spoken(&dir, &["it"], FAN),
        },
        Case {
            name: "silence",
            requested: "auto",
            expected: None,
            scene: quiet(0.0),
        },
        Case {
            name: "hiss",
            requested: "auto",
            expected: None,
            scene: quiet(FAN),
        },
    ];
    let failures = cases
        .into_iter()
        .map(|case| passes(&model, case))
        .filter(|is_pass| !is_pass)
        .count();
    if failures > 0 {
        return ExitCode::FAILURE;
    }
    ExitCode::SUCCESS
}
