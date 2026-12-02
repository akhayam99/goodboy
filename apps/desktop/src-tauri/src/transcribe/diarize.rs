use super::speaker_store::{Applied, CallLine, Piece, RoomSpan, SpeakerStore};

const SPLIT_MIN_MS: u64 = 1_500;
const SPLIT_MIN_WORDS: usize = 4;
const GAP_MS: u64 = 2_000;
const TIMELINE_SLACK_MS: u64 = 5_000;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(crate) struct SpeakerTurn {
    pub start_ms: u64,
    pub end_ms: u64,
    pub speaker: u8,
}

#[derive(Debug, Clone, PartialEq, Eq, Default)]
pub(crate) struct Heard {
    pub turns: Vec<SpeakerTurn>,
    pub room: Vec<SpeakerTurn>,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub(crate) enum DiarizeError {
    Unavailable,
    TooShort,
    Failed(String),
}

pub(crate) trait Diarizer: Send + Sync {
    fn turns(&self, capture_id: &str) -> Result<Heard, DiarizeError>;
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub(crate) enum Outcome {
    Matched { speakers: usize },
    Kept(DiarizeError),
    StoreFailed(String),
    Dropped,
}

pub(crate) struct MatchParams<'a> {
    pub capture_id: &'a str,
    pub diarizer: &'a dyn Diarizer,
    pub store: &'a dyn SpeakerStore,
}

pub(crate) fn speaker_key_of(speaker: u8) -> String {
    char::from(b'A' + speaker.min(25)).to_string()
}

#[derive(Debug, Clone, Copy)]
struct Run {
    start_ms: u64,
    end_ms: u64,
    speaker: u8,
}

fn length_of(run: &Run) -> u64 {
    run.end_ms - run.start_ms
}

fn speaker_at(turns: &[SpeakerTurn], at_ms: u64) -> Option<u8> {
    turns
        .iter()
        .find(|turn| turn.start_ms <= at_ms && at_ms < turn.end_ms)
        .map(|turn| turn.speaker)
}

fn cuts_of(line: &CallLine, turns: &[SpeakerTurn]) -> Vec<u64> {
    let mut cuts = vec![line.start_ms, line.end_ms];
    for turn in turns {
        for edge in [turn.start_ms, turn.end_ms] {
            if edge > line.start_ms && edge < line.end_ms {
                cuts.push(edge);
            }
        }
    }
    cuts.sort_unstable();
    cuts.dedup();
    cuts
}

fn filled(spans: Vec<(u64, u64, Option<u8>)>) -> Vec<Run> {
    let first_known = spans.iter().find_map(|span| span.2);
    let Some(mut last) = first_known else {
        return Vec::new();
    };
    spans
        .into_iter()
        .map(|(start_ms, end_ms, speaker)| {
            last = speaker.unwrap_or(last);
            Run {
                start_ms,
                end_ms,
                speaker: last,
            }
        })
        .collect()
}

fn joined(runs: Vec<Run>) -> Vec<Run> {
    let mut out: Vec<Run> = Vec::new();
    for run in runs {
        match out.last_mut() {
            Some(last) if last.speaker == run.speaker => last.end_ms = run.end_ms,
            _ => out.push(run),
        }
    }
    out
}

fn neighbour_of(runs: &[Run], index: usize) -> usize {
    if index == 0 {
        return 1;
    }
    if index == runs.len() - 1 {
        return index - 1;
    }
    if length_of(&runs[index - 1]) >= length_of(&runs[index + 1]) {
        return index - 1;
    }
    index + 1
}

fn without_short(runs: Vec<Run>) -> Vec<Run> {
    let mut current = runs;
    while current.len() > 1 {
        let Some(index) = current.iter().position(|run| length_of(run) < SPLIT_MIN_MS) else {
            return current;
        };
        let into = neighbour_of(&current, index);
        current[index].speaker = current[into].speaker;
        current = joined(current);
    }
    current
}

fn nearest_turn(line: &CallLine, turns: &[SpeakerTurn]) -> Option<u8> {
    turns
        .iter()
        .map(|turn| {
            let before = line.start_ms.saturating_sub(turn.end_ms);
            let after = turn.start_ms.saturating_sub(line.end_ms);
            (before.max(after), turn.speaker)
        })
        .filter(|(distance, _)| *distance <= GAP_MS)
        .min_by_key(|(distance, _)| *distance)
        .map(|(_, speaker)| speaker)
}

fn runs_of(line: &CallLine, turns: &[SpeakerTurn]) -> Vec<Run> {
    let cuts = cuts_of(line, turns);
    let spans = cuts
        .windows(2)
        .map(|pair| {
            let middle = pair[0] + (pair[1] - pair[0]) / 2;
            (pair[0], pair[1], speaker_at(turns, middle))
        })
        .collect();
    without_short(joined(filled(spans)))
}

fn majority_of(runs: &[Run]) -> Option<u8> {
    let mut totals: Vec<(u8, u64)> = Vec::new();
    for run in runs {
        match totals
            .iter_mut()
            .find(|(speaker, _)| *speaker == run.speaker)
        {
            Some(total) => total.1 += length_of(run),
            None => totals.push((run.speaker, length_of(run))),
        }
    }
    totals
        .iter()
        .max_by_key(|(_, total)| *total)
        .map(|(speaker, _)| *speaker)
}

fn word_counts_of(runs: &[Run], line: &CallLine, words: usize) -> Vec<usize> {
    let duration = (line.end_ms - line.start_ms).max(1);
    let mut taken = 0;
    let mut counts = Vec::new();
    for (index, run) in runs.iter().enumerate() {
        if index == runs.len() - 1 {
            counts.push(words - taken);
            break;
        }
        let elapsed = run.end_ms - line.start_ms;
        let upto = ((words as u64 * elapsed + duration / 2) / duration) as usize;
        let upto = upto.clamp(taken, words);
        counts.push(upto - taken);
        taken = upto;
    }
    counts
}

fn whole(line: &CallLine, speaker: Option<u8>) -> Vec<Piece> {
    vec![Piece {
        line_id: line.id.clone(),
        id: line.id.clone(),
        start_ms: line.start_ms,
        end_ms: line.end_ms,
        text: line.text.clone(),
        speaker_key: speaker.map(speaker_key_of),
    }]
}

fn split(line: &CallLine, runs: &[Run], words: &[&str]) -> Vec<Piece> {
    let counts = word_counts_of(runs, line, words.len());
    let mut pieces: Vec<Piece> = Vec::new();
    let mut cursor = 0;
    let mut pending_start: Option<u64> = None;
    for (run, count) in runs.iter().zip(counts) {
        let text = words[cursor..cursor + count].join(" ");
        cursor += count;
        let key = Some(speaker_key_of(run.speaker));
        if count == 0 {
            match pieces.last_mut() {
                Some(last) => last.end_ms = run.end_ms,
                None => pending_start = pending_start.or(Some(run.start_ms)),
            }
            continue;
        }
        match pieces.last_mut() {
            Some(last) if last.speaker_key == key => {
                last.end_ms = run.end_ms;
                last.text = format!("{} {}", last.text, text);
            }
            _ => {
                let id = match pieces.len() {
                    0 => line.id.clone(),
                    index => format!("{}.{}", line.id, index),
                };
                pieces.push(Piece {
                    line_id: line.id.clone(),
                    id,
                    start_ms: pending_start.take().unwrap_or(run.start_ms),
                    end_ms: run.end_ms,
                    text,
                    speaker_key: key,
                });
            }
        }
    }
    pieces
}

fn pieces_of(line: &CallLine, turns: &[SpeakerTurn]) -> Vec<Piece> {
    let runs = runs_of(line, turns);
    if runs.is_empty() {
        return whole(line, nearest_turn(line, turns));
    }
    let words: Vec<&str> = line.text.split_whitespace().collect();
    if runs.len() == 1 || words.len() < SPLIT_MIN_WORDS {
        return whole(line, majority_of(&runs));
    }
    let pieces = split(line, &runs, &words);
    if pieces.len() < 2 {
        return whole(line, majority_of(&runs));
    }
    pieces
}

pub(crate) fn align(lines: &[CallLine], turns: &[SpeakerTurn]) -> Vec<Piece> {
    lines
        .iter()
        .flat_map(|line| pieces_of(line, turns))
        .collect()
}

fn speakers_in(pieces: &[Piece]) -> usize {
    let mut keys: Vec<&String> = pieces
        .iter()
        .filter_map(|piece| piece.speaker_key.as_ref())
        .collect();
    keys.sort();
    keys.dedup();
    keys.len()
}

fn is_shifted(lines: &[CallLine], turns: &[SpeakerTurn]) -> bool {
    let first_line = lines.iter().map(|line| line.start_ms).min();
    let first_turn = turns.iter().map(|turn| turn.start_ms).min();
    match (first_line, first_turn) {
        (Some(line), Some(turn)) => turn + TIMELINE_SLACK_MS < line,
        _ => false,
    }
}

pub(crate) fn match_speakers(params: MatchParams) -> Outcome {
    let MatchParams {
        capture_id,
        diarizer,
        store,
    } = params;
    let lines = match store.call_lines(capture_id) {
        Ok(Some(lines)) => lines,
        Ok(None) => return Outcome::Dropped,
        Err(error) => return Outcome::StoreFailed(error.0),
    };
    if lines.is_empty() {
        return Outcome::Kept(DiarizeError::TooShort);
    }
    let Heard { turns, room } = match diarizer.turns(capture_id) {
        Ok(heard) => heard,
        Err(error) => return Outcome::Kept(error),
    };
    if turns.is_empty() && room.is_empty() {
        return Outcome::Kept(DiarizeError::TooShort);
    }
    let mut speakers = 0;
    if !turns.is_empty() {
        if is_shifted(&lines, &turns) {
            return Outcome::Kept(DiarizeError::Failed(
                "the voice timeline does not match the transcript".to_string(),
            ));
        }
        let pieces = align(&lines, &turns);
        match store.apply(capture_id, &pieces) {
            Ok(Applied::Done) => speakers = speakers_in(&pieces),
            Ok(Applied::Dropped) => return Outcome::Dropped,
            Err(error) => return Outcome::StoreFailed(error.0),
        }
    }
    if !room.is_empty() {
        let spans: Vec<RoomSpan> = room
            .iter()
            .map(|turn| RoomSpan {
                start_ms: turn.start_ms,
                end_ms: turn.end_ms,
            })
            .collect();
        match store.apply_room(capture_id, &spans) {
            Ok(Applied::Done) => {}
            Ok(Applied::Dropped) => return Outcome::Dropped,
            Err(error) => return Outcome::StoreFailed(error.0),
        }
    }
    Outcome::Matched { speakers }
}

#[cfg(test)]
mod tests;
