use std::fs;
use std::path::Path;
use std::rc::Rc;

use goodboy_transcribe::diarize::cluster::Turn;
use goodboy_transcribe::diarize::owner::room_of;
use goodboy_transcribe::diarize::session::{Embedder, Session, SessionError};
use serde::{Deserialize, Serialize};

use super::voice::SAMPLES_PER_MS;
use super::wav;

pub const PASS_SHARE: f32 = 0.90;
pub const PASS_SPAN_MS: u64 = 2_000;
pub const SPAN_LENGTHS_MS: [u64; 3] = [1_000, 2_000, 3_000];

pub fn floor_of(name: &str) -> Option<f32> {
    match name {
        "you_vs_call" => Some(1.0),
        "speaker_a_b" => Some(1.0),
        _ => None,
    }
}

pub struct Pinned {
    pub name: &'static str,
    pub span_ms: u64,
    pub spans: usize,
    pub right: usize,
}

pub const PINNED: [Pinned; 6] = [
    Pinned {
        name: "you_vs_call",
        span_ms: 1_000,
        spans: 101,
        right: 101,
    },
    Pinned {
        name: "you_vs_call",
        span_ms: 2_000,
        spans: 47,
        right: 47,
    },
    Pinned {
        name: "you_vs_call",
        span_ms: 3_000,
        spans: 28,
        right: 28,
    },
    Pinned {
        name: "speaker_a_b",
        span_ms: 1_000,
        spans: 92,
        right: 91,
    },
    Pinned {
        name: "speaker_a_b",
        span_ms: 2_000,
        spans: 41,
        right: 41,
    },
    Pinned {
        name: "speaker_a_b",
        span_ms: 3_000,
        spans: 23,
        right: 23,
    },
];

pub const OWNER_KEPT_FLOOR: f32 = 1.0;
pub const ROOM_FOUND_FLOOR: f32 = 1.0;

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

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct RoomScore {
    pub owner_ms: u64,
    pub owner_kept_ms: u64,
    pub room_ms: u64,
    pub room_found_ms: u64,
}

impl RoomScore {
    pub fn owner_share(&self) -> f32 {
        if self.owner_ms == 0 {
            return 1.0;
        }
        self.owner_kept_ms as f32 / self.owner_ms as f32
    }

    pub fn room_share(&self) -> f32 {
        if self.room_ms == 0 {
            return 1.0;
        }
        self.room_found_ms as f32 / self.room_ms as f32
    }
}

fn overlap_ms(line: &Said, room: &[Turn]) -> u64 {
    room.iter()
        .map(|turn| {
            let from = line.start_ms.max(turn.start_ms);
            let to = line.end_ms.min(turn.end_ms);
            to.saturating_sub(from)
        })
        .sum()
}

pub fn measure_room(embedder: &Rc<dyn Embedder>, fixture: &Fixture) -> RoomScore {
    let mut session = Session::new(Rc::clone(embedder));
    for line in &fixture.labels.said {
        let from = (line.start_ms * SAMPLES_PER_MS) as usize;
        let to = ((line.end_ms * SAMPLES_PER_MS) as usize).min(fixture.audio.len());
        session
            .hear(line.start_ms, &fixture.audio[from..to])
            .expect("a line embeds");
    }
    let room = room_of(&session.spans());
    let mut score = RoomScore {
        owner_ms: 0,
        owner_kept_ms: 0,
        room_ms: 0,
        room_found_ms: 0,
    };
    for line in &fixture.labels.said {
        let length = line.end_ms - line.start_ms;
        let found = overlap_ms(line, &room);
        match line.who {
            0 => {
                score.owner_ms += length;
                score.owner_kept_ms += length - found;
            }
            _ => {
                score.room_ms += length;
                score.room_found_ms += found;
            }
        }
    }
    score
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
