use std::io;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::mpsc;

use crate::protocol::DoneReason;
use crate::text::prepare::{prepare, Rules};
use crate::text::split::{split, Tokens};
use crate::text::spoken::spoken;

pub const MIN_PIECES_BEFORE_END: usize = 6;
pub const PIECES_PER_TOKEN_FLOOR: f64 = 1.3;
const TOKENS_PER_SECOND: f64 = 3.0;
const SECONDS_OF_ROOM: f64 = 2.0;
const PIECES_PER_SECOND: f64 = 12.5;
const FADE_SAMPLES: usize = 120;

pub struct Step {
    pub latent: Vec<f32>,
    pub is_end: bool,
}

pub trait Engine: Tokens + Sync {
    type Line;
    type Decoding: Send;

    fn begin(&self, tokens: &[u32], max_pieces: usize) -> Result<Self::Line, String>;
    fn step(&self, line: &mut Self::Line) -> Result<Step, String>;
    fn decoding(&self) -> Self::Decoding;
    fn sound(&self, decoding: &mut Self::Decoding, latent: &[f32]) -> Result<Vec<f32>, String>;
}

#[derive(Debug)]
pub enum SpeakError {
    Model(String),
    Output(io::Error),
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Outcome {
    pub pieces: u32,
    pub reason: DoneReason,
}

pub type Sink<'sink> = dyn FnMut(u32, &[f32]) -> io::Result<()> + Send + 'sink;

pub fn piece_floor(tokens: usize) -> usize {
    let floor = (tokens as f64 * PIECES_PER_TOKEN_FLOOR).ceil() as usize;
    floor.max(MIN_PIECES_BEFORE_END)
}

pub fn piece_limit(tokens: usize) -> usize {
    let seconds = tokens as f64 / TOKENS_PER_SECOND + SECONDS_OF_ROOM;
    (seconds * PIECES_PER_SECOND).ceil() as usize
}

fn fade_in(samples: &mut [f32]) {
    for (index, sample) in samples.iter_mut().take(FADE_SAMPLES).enumerate() {
        *sample *= index as f32 / FADE_SAMPLES as f32;
    }
}

struct Walk<'walk, E: Engine> {
    engine: &'walk E,
    should_stop: &'walk AtomicBool,
    floor: usize,
    limit: usize,
    tail_pieces: usize,
}

impl<E: Engine> Walk<'_, E> {
    fn run(&self, line: &mut E::Line, latents: &mpsc::Sender<Vec<f32>>) -> Result<bool, String> {
        let mut end = None;
        let mut was_early = false;
        for piece in 0..self.limit {
            if self.should_stop.load(Ordering::Relaxed) {
                return Ok(false);
            }
            let step = self.engine.step(line)?;
            let is_new_end = step.is_end && end.is_none() && piece >= MIN_PIECES_BEFORE_END;
            if is_new_end && piece >= self.floor {
                end = Some(piece);
            }
            if is_new_end && piece < self.floor {
                was_early = true;
            }
            if end.is_some_and(|end| piece >= end + self.tail_pieces) {
                return Ok(was_early);
            }
            if latents.send(step.latent).is_err() {
                return Ok(false);
            }
        }
        Ok(true)
    }
}

fn speak_line<E: Engine>(
    engine: &E,
    chunk: &str,
    rules: &Rules,
    first: u32,
    should_stop: &AtomicBool,
    sink: &mut Sink,
) -> Result<Outcome, SpeakError> {
    let Some(prepared) = prepare(chunk, rules) else {
        return Ok(Outcome {
            pieces: 0,
            reason: DoneReason::Finished,
        });
    };
    let tokens = engine.encode(&prepared.text).map_err(SpeakError::Model)?;
    let walk = Walk {
        engine,
        should_stop,
        floor: piece_floor(tokens.len()),
        limit: piece_limit(tokens.len()),
        tail_pieces: prepared.tail_pieces,
    };
    let mut line = engine
        .begin(&tokens, walk.limit)
        .map_err(SpeakError::Model)?;
    let (send, receive) = mpsc::channel::<Vec<f32>>();
    let (walked, decoded) = std::thread::scope(|scope| {
        let decoder = scope.spawn(move || -> Result<u32, SpeakError> {
            let mut decoding = engine.decoding();
            let mut pieces = 0;
            for latent in receive {
                if should_stop.load(Ordering::Relaxed) {
                    continue;
                }
                let mut samples = engine
                    .sound(&mut decoding, &latent)
                    .map_err(SpeakError::Model)?;
                if pieces == 0 {
                    fade_in(&mut samples);
                }
                sink(first + pieces, &samples).map_err(SpeakError::Output)?;
                pieces += 1;
            }
            Ok(pieces)
        });
        let walked = walk.run(&mut line, &send);
        drop(send);
        (walked, decoder.join())
    });
    let pieces = decoded.map_err(|_| SpeakError::Model("the decoder stopped".to_string()))??;
    let is_short = walked.map_err(SpeakError::Model)?;
    let reason = match (should_stop.load(Ordering::Relaxed), is_short) {
        (true, _) => DoneReason::Stopped,
        (false, true) => DoneReason::CutShort,
        (false, false) => DoneReason::Finished,
    };
    Ok(Outcome { pieces, reason })
}

pub fn speak<E: Engine>(
    engine: &E,
    text: &str,
    language: &str,
    should_stop: &AtomicBool,
    sink: &mut Sink,
) -> Result<Outcome, SpeakError> {
    speak_as_written(
        engine,
        &spoken(text, language),
        &Rules::of(language),
        should_stop,
        sink,
    )
}

pub fn speak_as_written<E: Engine>(
    engine: &E,
    text: &str,
    rules: &Rules,
    should_stop: &AtomicBool,
    sink: &mut Sink,
) -> Result<Outcome, SpeakError> {
    let chunks = split(engine, text, rules).map_err(SpeakError::Model)?;
    let mut total = Outcome {
        pieces: 0,
        reason: DoneReason::Finished,
    };
    for chunk in chunks {
        if should_stop.load(Ordering::Relaxed) {
            total.reason = DoneReason::Stopped;
            return Ok(total);
        }
        let line = speak_line(engine, &chunk, rules, total.pieces, should_stop, sink)?;
        total.pieces += line.pieces;
        if line.reason != DoneReason::Finished {
            total.reason = line.reason;
        }
        if line.reason == DoneReason::Stopped {
            return Ok(total);
        }
    }
    Ok(total)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::fake::FakeEngine;

    fn said(engine: &FakeEngine, text: &str) -> (Outcome, Vec<u32>) {
        let mut sequences = Vec::new();
        let outcome = speak(
            engine,
            text,
            "it",
            &AtomicBool::new(false),
            &mut |sequence, _: &[f32]| {
                sequences.push(sequence);
                Ok(())
            },
        )
        .expect("spoken");
        (outcome, sequences)
    }

    #[test]
    fn the_floor_and_the_limit_follow_the_token_count() {
        assert_eq!(piece_floor(1), 6);
        assert_eq!(piece_floor(10), 13);
        assert_eq!(piece_floor(20), 26);
        assert_eq!(piece_limit(9), 63);
        assert_eq!(piece_limit(20), 109);
    }

    #[test]
    fn a_line_ends_its_tail_after_the_end_mark() {
        let engine = FakeEngine::ending_at(&[30]);
        let (outcome, sequences) = said(&engine, "Ho fatto il rebase su main, nessun conflitto.");
        assert_eq!(outcome.reason, DoneReason::Finished);
        assert_eq!(outcome.pieces, 33);
        assert_eq!(sequences, (0..33).collect::<Vec<_>>());
    }

    #[test]
    fn an_end_mark_before_the_floor_is_not_obeyed_and_the_line_says_cut_short() {
        let engine = FakeEngine::ending_at(&[8, 20]);
        let text = "Ho fatto il rebase su main, nessun conflitto.";
        let tokens = engine.encode("Ho fatto il rebase su main, nessun conflitto.");
        let floor = piece_floor(tokens.expect("tokens").len());
        assert_eq!(floor, 15);
        let (outcome, _) = said(&engine, text);
        assert_eq!(outcome.reason, DoneReason::CutShort);
        assert_eq!(outcome.pieces, 23);
    }

    #[test]
    fn an_end_mark_in_the_first_pieces_is_noise() {
        let engine = FakeEngine::ending_at(&[2, 30]);
        let (outcome, _) = said(&engine, "Ho fatto il rebase su main, nessun conflitto.");
        assert_eq!(outcome.reason, DoneReason::Finished);
        assert_eq!(outcome.pieces, 33);
    }

    #[test]
    fn a_line_with_no_end_mark_stops_at_the_limit_and_says_cut_short() {
        let engine = FakeEngine::ending_at(&[]);
        let (outcome, _) = said(&engine, "Vuoi che faccia il push?");
        let tokens = engine.encode("Vuoi che faccia il push?").expect("tokens");
        assert_eq!(outcome.reason, DoneReason::CutShort);
        assert_eq!(outcome.pieces as usize, piece_limit(tokens.len()));
    }

    #[test]
    fn a_long_text_is_spoken_sentence_after_sentence_with_one_count() {
        let engine = FakeEngine::ending_at(&[80]);
        let sentence = "una parola dopo l'altra fino a riempire tutta la riga che serve qui adesso";
        let text = format!("{sentence}. {sentence}. {sentence}. {sentence}. {sentence}.");
        let (outcome, sequences) = said(&engine, &text);
        assert_eq!(engine.lines(), 2);
        assert_eq!(outcome.pieces, 2 * 83);
        assert_eq!(sequences, (0..2 * 83).collect::<Vec<_>>());
    }

    #[test]
    fn a_stop_set_before_the_start_says_nothing() {
        let engine = FakeEngine::ending_at(&[30]);
        let outcome = speak(
            &engine,
            "Ho fatto il rebase.",
            "it",
            &AtomicBool::new(true),
            &mut |_, _: &[f32]| Ok(()),
        )
        .expect("spoken");
        assert_eq!(outcome.pieces, 0);
        assert_eq!(outcome.reason, DoneReason::Stopped);
        assert_eq!(engine.lines(), 0);
    }

    #[test]
    fn a_stop_while_speaking_ends_the_line_at_once() {
        let engine = FakeEngine::ending_at(&[30]);
        let should_stop = AtomicBool::new(false);
        let mut heard = 0;
        let outcome = speak(
            &engine,
            "Ho fatto il rebase su main, nessun conflitto.",
            "it",
            &should_stop,
            &mut |_, _: &[f32]| {
                heard += 1;
                if heard == 4 {
                    should_stop.store(true, Ordering::Relaxed);
                }
                Ok(())
            },
        )
        .expect("spoken");
        assert_eq!(outcome.reason, DoneReason::Stopped);
        assert_eq!(outcome.pieces, 4);
    }

    #[test]
    fn text_that_is_only_marks_is_done_with_no_sound() {
        let engine = FakeEngine::ending_at(&[30]);
        let (outcome, sequences) = said(&engine, "```\nlet a = 1;\n```");
        assert_eq!(outcome.pieces, 0);
        assert_eq!(outcome.reason, DoneReason::Finished);
        assert!(sequences.is_empty());
    }

    #[test]
    fn a_broken_output_is_an_error() {
        let engine = FakeEngine::ending_at(&[30]);
        let outcome = speak(
            &engine,
            "Ho fatto il rebase.",
            "it",
            &AtomicBool::new(false),
            &mut |_, _: &[f32]| Err(io::Error::new(io::ErrorKind::BrokenPipe, "closed")),
        );
        assert!(matches!(outcome, Err(SpeakError::Output(_))));
    }

    #[test]
    fn the_first_piece_of_a_line_fades_in() {
        let engine = FakeEngine::ending_at(&[30]);
        let mut first = Vec::new();
        speak(
            &engine,
            "Ho fatto il rebase su main.",
            "it",
            &AtomicBool::new(false),
            &mut |sequence, samples: &[f32]| {
                if sequence == 0 {
                    first = samples.to_vec();
                }
                Ok(())
            },
        )
        .expect("spoken");
        assert_eq!(first[0], 0.0);
        assert!(first[1] > 0.0 && first[1] < first[3]);
    }
}
