#[path = "../tests/support/mod.rs"]
mod support;

use std::path::Path;
use std::process::ExitCode;
use std::rc::Rc;

use goodboy_transcribe::diarize::embed::load_embedder;
use goodboy_transcribe::diarize::session::Embedder;
use support::cli::{
    exit_code_of, note_of, options_of, verdict_of, word_of, Measured, Options, Verdict,
};
use support::fixtures::{speaker_a_b, you_alone, you_vs_call, you_vs_room};
use support::measure::{
    load, measure, measure_room, save, Fixture, PASS_SHARE, PASS_SPAN_MS, SPAN_LENGTHS_MS,
};
use support::pieces::from_folder;
use support::standin::Cepstrum;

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

fn run(args: &[String]) -> Result<Verdict, String> {
    let options = options_of(args)?;
    let fixtures = fixtures_of(&options)?;
    if let Some(folder) = &options.write_to {
        for fixture in &fixtures {
            save(fixture, Path::new(folder))?;
            println!("wrote {} to {}", fixture.name, folder.display());
        }
        return Ok(Verdict::Pass);
    }
    let embedder = embedder_of(&options)?;
    println!(
        "pass number: {:.0} percent of {} ms spans labelled to the right voice",
        PASS_SHARE * 100.0,
        PASS_SPAN_MS
    );
    let mut gate = Vec::new();
    for fixture in &fixtures {
        for span_ms in SPAN_LENGTHS_MS {
            let score = measure(&embedder, fixture, span_ms)
                .map_err(|error| format!("{}: {error:?}", fixture.name))?;
            let measured = Measured {
                name: fixture.name.clone(),
                is_generated: fixture.is_generated,
                share: score.share(),
            };
            println!(
                "{} {} ms: {}/{} = {:.3} (wrong voice {}, unheard {}) {}",
                fixture.name,
                span_ms,
                score.right,
                score.spans,
                score.share(),
                score.wrong(),
                score.unheard,
                note_of(options.is_stand_in, &measured, span_ms)
            );
            if span_ms == PASS_SPAN_MS {
                gate.push(measured);
            }
        }
    }
    if options.wavs.is_empty() && options.pieces.is_empty() {
        for fixture in [you_vs_room(), you_alone()] {
            let score = measure_room(&embedder, &fixture);
            println!(
                "{} mic: owner kept {:.3}, room found {:.3} info",
                fixture.name,
                score.owner_share(),
                score.room_share()
            );
        }
    }
    let verdict = verdict_of(options.is_stand_in, &gate);
    println!("{}", word_of(verdict));
    Ok(verdict)
}

fn main() -> ExitCode {
    let args: Vec<String> = std::env::args().skip(1).collect();
    let outcome = run(&args);
    if let Err(message) = &outcome {
        eprintln!("{message}");
    }
    ExitCode::from(exit_code_of(&outcome))
}
