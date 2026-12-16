use std::fs;
use std::path::{Path, PathBuf};
use std::process::ExitCode;
use std::time::Instant;

use goodboy_transcribe::command::CommandJob;
use goodboy_transcribe::pipeline::Pipeline;
use goodboy_transcribe::whisper::WhisperDecoder;

const RUNS: usize = 5;
const MAX_AUTO_OVERHEAD_MS: f32 = 200.0;
const VOCABULARY: [&str; 4] = ["ledger-core", "notify-relay", "payments-api", "Harborline"];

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

fn median(mut values: Vec<f32>) -> f32 {
    values.sort_by(|a, b| a.total_cmp(b));
    values[values.len() / 2]
}

struct Timing {
    ms: f32,
    text: String,
    language: Option<String>,
}

fn timed(
    pipeline: &mut Pipeline<WhisperDecoder>,
    samples: &[f32],
    language: &str,
    vocabulary: &[&str],
) -> Timing {
    let job = CommandJob {
        language: language.to_string(),
        vocabulary: vocabulary.iter().map(|word| word.to_string()).collect(),
        is_partial: false,
        samples: samples.to_vec(),
    };
    let started = Instant::now();
    let answer = pipeline.run_command(&job).expect("command");
    Timing {
        ms: started.elapsed().as_secs_f32() * 1_000.0,
        text: answer.text,
        language: answer.language,
    }
}

fn load(model: &str) -> Pipeline<WhisperDecoder> {
    Pipeline::new(WhisperDecoder::load(model).expect("load the model"))
}

fn series(
    pipeline: &mut Pipeline<WhisperDecoder>,
    samples: &[f32],
    language: &str,
    vocabulary: &[&str],
) -> (f32, Timing) {
    let warm = timed(pipeline, samples, language, vocabulary);
    let runs: Vec<Timing> = (0..RUNS)
        .map(|_| timed(pipeline, samples, language, vocabulary))
        .collect();
    let ms = median(runs.iter().map(|run| run.ms).collect());
    drop(warm);
    (ms, runs.into_iter().next().expect("a run"))
}

fn main() -> ExitCode {
    let mut args = std::env::args().skip(1);
    let model = args.next().expect("the speech model path");
    let dir = PathBuf::from(args.next().expect("the folder render.sh wrote"));
    let mut worst_overhead = 0.0_f32;
    for (code, prefix) in [("it", "cmd_it"), ("en", "cmd_en")] {
        for (index, seconds) in [1, 3, 6].into_iter().enumerate() {
            let samples = read_wav(&dir.join(format!("{prefix}_{}.wav", index + 1)));
            let length = samples.len() as f32 / 16_000.0;
            let mut pipeline = load(&model);
            let (fixed, fixed_run) = series(&mut pipeline, &samples, code, &[]);
            let (fixed_vocab, vocab_run) = series(&mut pipeline, &samples, code, &VOCABULARY);
            let (hinted, hinted_run) = series(&mut pipeline, &samples, "auto", &[]);
            let mut cold = load(&model);
            let cold_run = timed(&mut cold, &samples, "auto", &[]);
            let overhead = hinted - fixed;
            worst_overhead = worst_overhead.max(overhead);
            println!(
                "{code} {seconds}s ({length:.1}s audio): fixed {fixed:.0} ms, fixed+vocab {fixed_vocab:.0} ms, auto(hint) {hinted:.0} ms (+{overhead:.0}), auto(cold) {:.0} ms",
                cold_run.ms
            );
            println!("  fixed: {:?}", fixed_run.text);
            println!("  vocab: {:?}", vocab_run.text);
            println!("  auto:  {:?} {:?}", hinted_run.text, hinted_run.language);
            println!("  cold:  {:?} {:?}", cold_run.text, cold_run.language);
        }
    }
    println!("worst auto overhead {worst_overhead:.0} ms (target {MAX_AUTO_OVERHEAD_MS:.0})");
    match worst_overhead <= MAX_AUTO_OVERHEAD_MS {
        true => ExitCode::SUCCESS,
        false => ExitCode::FAILURE,
    }
}
