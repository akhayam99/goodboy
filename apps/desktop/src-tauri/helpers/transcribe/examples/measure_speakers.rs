#[path = "../tests/support/mod.rs"]
mod support;

use std::path::{Path, PathBuf};
use std::process::ExitCode;
use std::rc::Rc;

use goodboy_transcribe::diarize::embed::load_embedder;
use goodboy_transcribe::diarize::session::Embedder;
use support::fixtures::{speaker_a_b, you_vs_call};
use support::measure::{load, measure, save, Fixture, PASS_SHARE, PASS_SPAN_MS, SPAN_LENGTHS_MS};
use support::pieces::from_folder;
use support::standin::Cepstrum;

#[derive(Default)]
struct Options {
    model: Option<String>,
    is_stand_in: bool,
    wavs: Vec<(PathBuf, PathBuf)>,
    pieces: Vec<PathBuf>,
    write_to: Option<PathBuf>,
}

fn options_of(args: &[String]) -> Result<Options, String> {
    let mut options = Options::default();
    let mut wav: Option<PathBuf> = None;
    let mut at = 0;
    while at < args.len() {
        let flag = args[at].as_str();
        if flag == "--stand-in" {
            options.is_stand_in = true;
            at += 1;
            continue;
        }
        let Some(value) = args.get(at + 1) else {
            return Err(format!("{flag} needs a value"));
        };
        match flag {
            "--model" => options.model = Some(value.clone()),
            "--wav" => wav = Some(PathBuf::from(value)),
            "--labels" => {
                let Some(audio) = wav.take() else {
                    return Err("--labels comes after its --wav".to_string());
                };
                options.wavs.push((audio, PathBuf::from(value)));
            }
            "--pieces" => options.pieces.push(PathBuf::from(value)),
            "--write" => options.write_to = Some(PathBuf::from(value)),
            other => return Err(format!("unknown flag {other}")),
        }
        at += 2;
    }
    if wav.is_some() {
        return Err("--wav needs a --labels after it".to_string());
    }
    Ok(options)
}

fn embedder_of(options: &Options) -> Result<Rc<dyn Embedder>, String> {
    if options.is_stand_in {
        return Ok(Rc::new(Cepstrum::trained_on_a_population()));
    }
    let Some(model) = &options.model else {
        return Err("give --model <speaker.onnx>, or --stand-in".to_string());
    };
    load_embedder(model).map_err(|failure| failure.message)
}

fn fixtures_of(options: &Options) -> Result<Vec<Fixture>, String> {
    let mut fixtures = Vec::new();
    for (audio, labels) in &options.wavs {
        fixtures.push(load(audio, labels)?);
    }
    for folder in &options.pieces {
        let name = folder
            .file_name()
            .map(|name| name.to_string_lossy().to_string())
            .unwrap_or_else(|| "pieces".to_string());
        fixtures.push(from_folder(folder, &name)?);
    }
    if fixtures.is_empty() {
        fixtures.push(you_vs_call());
        fixtures.push(speaker_a_b());
    }
    Ok(fixtures)
}

fn run(args: &[String]) -> Result<bool, String> {
    let options = options_of(args)?;
    let fixtures = fixtures_of(&options)?;
    if let Some(folder) = &options.write_to {
        for fixture in &fixtures {
            save(fixture, Path::new(folder))?;
            println!("wrote {} to {}", fixture.name, folder.display());
        }
        return Ok(true);
    }
    let embedder = embedder_of(&options)?;
    println!(
        "pass number: {:.0} percent of {} ms spans labelled to the right voice",
        PASS_SHARE * 100.0,
        PASS_SPAN_MS
    );
    let mut is_pass = true;
    for fixture in &fixtures {
        for span_ms in SPAN_LENGTHS_MS {
            let score = measure(&embedder, fixture, span_ms)
                .map_err(|error| format!("{}: {error:?}", fixture.name))?;
            let verdict = match (span_ms == PASS_SPAN_MS, score.share() >= PASS_SHARE) {
                (false, _) => "info",
                (true, true) => "pass",
                (true, false) => {
                    is_pass = false;
                    "below the pass number"
                }
            };
            println!(
                "{} {} ms: {}/{} = {:.3} {}",
                fixture.name,
                span_ms,
                score.right,
                score.spans,
                score.share(),
                verdict
            );
        }
    }
    let word = match is_pass {
        true => "PASS",
        false => "FAIL",
    };
    println!("{word}");
    Ok(is_pass)
}

fn main() -> ExitCode {
    let args: Vec<String> = std::env::args().skip(1).collect();
    match run(&args) {
        Ok(true) => ExitCode::SUCCESS,
        Ok(false) => ExitCode::from(1),
        Err(message) => {
            eprintln!("{message}");
            ExitCode::from(2)
        }
    }
}
