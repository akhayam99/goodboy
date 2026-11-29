use std::io::{stdin, stdout, BufReader, BufWriter};
use std::process::ExitCode;

use goodboy_transcribe::server::{serve, PipelineBackend};

#[cfg(feature = "whisper")]
fn run() -> std::io::Result<()> {
    use goodboy_transcribe::whisper::WhisperDecoder;

    let mut backend = PipelineBackend::new(WhisperDecoder::load)
        .with_speaker(Box::new(goodboy_transcribe::diarize::embed::load_embedder));
    serve(
        BufReader::new(stdin().lock()),
        BufWriter::new(stdout().lock()),
        &mut backend,
    )
}

#[cfg(not(feature = "whisper"))]
fn run() -> std::io::Result<()> {
    use goodboy_transcribe::pipeline::{Decoded, Decoder};
    use goodboy_transcribe::protocol::FailureReason;
    use goodboy_transcribe::server::Failure;

    struct Absent;

    impl Decoder for Absent {
        fn decode(&mut self, _: &[f32], _: &str) -> Result<Decoded, String> {
            Err("this helper was built without the speech engine".to_string())
        }
    }

    let mut backend = PipelineBackend::new(|_: &str| -> Result<Absent, Failure> {
        Err(Failure::new(
            FailureReason::Unsupported,
            "this helper was built without the speech engine",
        ))
    });
    serve(
        BufReader::new(stdin().lock()),
        BufWriter::new(stdout().lock()),
        &mut backend,
    )
}

fn main() -> ExitCode {
    match run() {
        Ok(()) => ExitCode::SUCCESS,
        Err(_) => ExitCode::FAILURE,
    }
}
