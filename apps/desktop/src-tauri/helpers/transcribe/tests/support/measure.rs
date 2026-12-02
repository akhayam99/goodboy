use std::fs;
use std::path::Path;
use std::rc::Rc;

use goodboy_transcribe::diarize::cluster::Turn;
use goodboy_transcribe::diarize::session::{Embedder, Session, SessionError};
use serde::{Deserialize, Serialize};

use super::voice::SAMPLES_PER_MS;
use super::wav;

pub const PASS_SHARE: f32 = 0.90;
pub const PASS_SPAN_MS: u64 = 2_000;
pub const SPAN_LENGTHS_MS: [u64; 3] = [1_000, 2_000, 3_000];

pub fn floor_of(name: &str) -> Option<f32> {
    match name {
        "you_vs_call" => Some(0.95),
        "speaker_a_b" => Some(0.65),
        _ => None,
    }
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct Said {
    pub start_ms: u64,
    pub end_ms: u64,
    pub who: usize,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct Labels {
    pub speakers: Vec<String>,
    pub said: Vec<Said>,
}

#[derive(Debug, Clone, PartialEq)]
pub struct Fixture {
    pub name: String,
    pub is_generated: bool,
    pub audio: Vec<f32>,
    pub labels: Labels,
}

#[derive(Debug, Clone, Copy, PartialEq)]
pub struct Score {
    pub span_ms: u64,
    pub spans: usize,
    pub right: usize,
    pub unheard: usize,
}

impl Score {
    pub fn share(&self) -> f32 {
        if self.spans == 0 {
            return 0.0;
        }
        self.right as f32 / self.spans as f32
    }

    pub fn wrong(&self) -> usize {
        self.spans - self.right - self.unheard
    }
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Tally {
    pub table: Vec<Vec<usize>>,
    pub unheard: usize,
}

pub fn spans_of(said: &[Said], span_ms: u64) -> Vec<Said> {
    let mut spans = Vec::new();
    for line in said {
        let mut start_ms = line.start_ms;
        while start_ms + span_ms <= line.end_ms {
            spans.push(Said {
                start_ms,
                end_ms: start_ms + span_ms,
                who: line.who,
            });
            start_ms += span_ms;
        }
    }
    spans
}

fn speaker_at(turns: &[Turn], at_ms: u64) -> Option<usize> {
    turns
        .iter()
        .find(|turn| turn.start_ms <= at_ms && at_ms < turn.end_ms)
        .map(|turn| turn.speaker as usize)
}

pub fn tally(spans: &[Said], turns: &[Turn], speakers: usize) -> Tally {
    let clusters = turns
        .iter()
        .map(|turn| turn.speaker as usize + 1)
        .max()
        .unwrap_or(0);
    let mut table = vec![vec![0_usize; clusters]; speakers];
    let mut unheard = 0;
    for span in spans {
        let middle = (span.start_ms + span.end_ms) / 2;
        match speaker_at(turns, middle) {
            Some(guess) => table[span.who][guess] += 1,
            None => unheard += 1,
        }
    }
    Tally { table, unheard }
}

fn best_from(table: &[Vec<usize>], row: usize, taken: &mut [bool]) -> usize {
    let Some(counts) = table.get(row) else {
        return 0;
    };
    let mut best = best_from(table, row + 1, taken);
    for guess in 0..counts.len() {
        if taken[guess] {
            continue;
        }
        taken[guess] = true;
        best = best.max(counts[guess] + best_from(table, row + 1, taken));
        taken[guess] = false;
    }
    best
}

pub fn right_of(table: &[Vec<usize>]) -> usize {
    let clusters = table.first().map_or(0, Vec::len);
    best_from(table, 0, &mut vec![false; clusters])
}

pub fn measure(
    embedder: &Rc<dyn Embedder>,
    fixture: &Fixture,
    span_ms: u64,
) -> Result<Score, SessionError> {
    let spans = spans_of(&fixture.labels.said, span_ms);
    let mut session = Session::new(Rc::clone(embedder));
    for span in &spans {
        let from = (span.start_ms * SAMPLES_PER_MS) as usize;
        let to = ((span.end_ms * SAMPLES_PER_MS) as usize).min(fixture.audio.len());
        session.hear(span.start_ms, &fixture.audio[from..to])?;
    }
    let turns = session.finish()?;
    let counted = tally(&spans, &turns, fixture.labels.speakers.len());
    Ok(Score {
        span_ms,
        spans: spans.len(),
        right: right_of(&counted.table),
        unheard: counted.unheard,
    })
}

pub fn save(fixture: &Fixture, folder: &Path) -> Result<(), String> {
    fs::create_dir_all(folder).map_err(|error| format!("{}: {error}", folder.display()))?;
    wav::write(
        &folder.join(format!("{}.wav", fixture.name)),
        &fixture.audio,
    )?;
    let text = serde_json::to_string_pretty(&fixture.labels).map_err(|error| error.to_string())?;
    let path = folder.join(format!("{}.json", fixture.name));
    fs::write(&path, text).map_err(|error| format!("{}: {error}", path.display()))
}

pub fn load(audio: &Path, labels: &Path) -> Result<Fixture, String> {
    let text =
        fs::read_to_string(labels).map_err(|error| format!("{}: {error}", labels.display()))?;
    let labels: Labels =
        serde_json::from_str(&text).map_err(|error| format!("{}: {error}", labels.display()))?;
    let name = audio
        .file_stem()
        .map(|stem| stem.to_string_lossy().to_string())
        .unwrap_or_default();
    let fixture = Fixture {
        name,
        is_generated: false,
        audio: wav::read(audio)?,
        labels,
    };
    check(&fixture)?;
    Ok(fixture)
}

pub fn check(fixture: &Fixture) -> Result<(), String> {
    let speakers = fixture.labels.speakers.len();
    if !(2..=8).contains(&speakers) {
        return Err(format!("{}: need 2 to 8 speakers", fixture.name));
    }
    for line in &fixture.labels.said {
        let is_inside = line.end_ms * SAMPLES_PER_MS <= fixture.audio.len() as u64;
        if line.who >= speakers || line.start_ms >= line.end_ms || !is_inside {
            return Err(format!(
                "{}: a label at {} ms is outside the audio or names no speaker",
                fixture.name, line.start_ms
            ));
        }
    }
    Ok(())
}
