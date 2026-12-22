use std::sync::atomic::{AtomicUsize, Ordering};
use std::sync::mpsc::Receiver;
use std::sync::Mutex;

use crate::speak::{Engine, Step};
use crate::text::split::Tokens;

const WORD_START: char = '\u{2581}';
const MARKS: [char; 6] = ['.', '!', '?', ',', ';', ':'];

static PIECES: Mutex<Vec<String>> = Mutex::new(Vec::new());

fn id_of(piece: &str) -> u32 {
    let mut pieces = PIECES.lock().expect("the piece table");
    let known = pieces.iter().position(|known| known == piece);
    let index = known.unwrap_or_else(|| {
        pieces.push(piece.to_string());
        pieces.len() - 1
    });
    index as u32 + 1
}

fn encode(text: &str) -> Vec<u32> {
    let mut ids = vec![0];
    for word in text.split_whitespace() {
        let mut piece = String::from(WORD_START);
        for letter in word.chars() {
            if !MARKS.contains(&letter) {
                piece.push(letter);
                continue;
            }
            if !piece.is_empty() && piece != WORD_START.to_string() {
                ids.push(id_of(&piece));
            }
            ids.push(id_of(&letter.to_string()));
            piece = String::new();
        }
        if !piece.is_empty() && piece != WORD_START.to_string() {
            ids.push(id_of(&piece));
        }
    }
    ids
}

fn decode(tokens: &[u32]) -> String {
    let pieces = PIECES.lock().expect("the piece table");
    let joined: String = tokens
        .iter()
        .filter(|id| **id > 0)
        .map(|id| pieces[*id as usize - 1].as_str())
        .collect();
    joined.replace(WORD_START, " ").trim_start().to_string()
}

pub struct WordTokens;

impl Tokens for WordTokens {
    fn encode(&self, text: &str) -> Result<Vec<u32>, String> {
        Ok(encode(text))
    }

    fn decode(&self, tokens: &[u32]) -> Result<String, String> {
        Ok(decode(tokens))
    }
}

pub struct FakeEngine {
    ends: Vec<usize>,
    lines: AtomicUsize,
    gate: Option<Mutex<Receiver<()>>>,
}

pub struct FakeLine {
    piece: usize,
}

impl FakeEngine {
    pub fn ending_at(ends: &[usize]) -> Self {
        Self {
            ends: ends.to_vec(),
            lines: AtomicUsize::new(0),
            gate: None,
        }
    }

    pub fn gated(ends: &[usize], gate: Receiver<()>) -> Self {
        Self {
            ends: ends.to_vec(),
            lines: AtomicUsize::new(0),
            gate: Some(Mutex::new(gate)),
        }
    }

    pub fn lines(&self) -> usize {
        self.lines.load(Ordering::Relaxed)
    }
}

impl Tokens for FakeEngine {
    fn encode(&self, text: &str) -> Result<Vec<u32>, String> {
        Ok(encode(text))
    }

    fn decode(&self, tokens: &[u32]) -> Result<String, String> {
        Ok(decode(tokens))
    }
}

impl Engine for FakeEngine {
    type Line = FakeLine;
    type Decoding = ();

    fn begin(&self, _: &[u32], _: usize) -> Result<FakeLine, String> {
        self.lines.fetch_add(1, Ordering::Relaxed);
        Ok(FakeLine { piece: 0 })
    }

    fn step(&self, line: &mut FakeLine) -> Result<Step, String> {
        if let Some(gate) = &self.gate {
            gate.lock()
                .expect("the gate")
                .recv()
                .map_err(|_| "the gate closed".to_string())?;
        }
        let piece = line.piece;
        line.piece += 1;
        Ok(Step {
            latent: vec![piece as f32],
            is_end: self.ends.contains(&piece),
        })
    }

    fn decoding(&self) {}

    fn sound(&self, _: &mut (), _: &[f32]) -> Result<Vec<f32>, String> {
        Ok(vec![1.0; 4])
    }
}
