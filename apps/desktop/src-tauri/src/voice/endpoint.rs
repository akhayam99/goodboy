use std::collections::VecDeque;

use super::types::MAX_CAPTURE_SAMPLES;
use crate::meeting_recorder::capture::SAMPLE_RATE;

pub(crate) const PHRASE_END_SILENCE_MS: usize = 800;
pub(crate) const FRAME_SAMPLES: usize = SAMPLE_RATE as usize / 50;
const FRAME_MS: usize = 20;
const END_FRAMES: usize = PHRASE_END_SILENCE_MS / FRAME_MS;
const START_FRAMES: usize = 5;
const OPENING_VOICED_FRAMES: usize = 2;
const PAD_FRAMES: usize = 20;
const MIN_VOICED_FRAMES: usize = 6;
const WINDOW_FRAMES: usize = 250;
const SPLIT_SEARCH_FRAMES: usize = 75;
const ABSOLUTE_FLOOR: f32 = 0.004;
const NOISE_MARGIN: f32 = 3.0;
const LOUD_SHARE: f32 = 0.3;
const STEADY_RATIO: f32 = 2.5;
const STEADY_LIFT: f32 = 1.5;

#[derive(Debug, Clone, PartialEq)]
pub(crate) struct Phrase {
    pub seq: u64,
    pub samples: Vec<f32>,
    pub started_at_ms: i64,
    pub spoken_at_ms: i64,
    pub ended_at_ms: i64,
    pub is_over_reply: bool,
}

impl Phrase {
    pub(crate) fn until(mut self, mark_ms: Option<i64>) -> Option<Self> {
        let Some(mark_ms) = mark_ms else {
            return Some(self);
        };
        if self.spoken_at_ms >= mark_ms {
            return None;
        }
        let kept_ms = usize::try_from(mark_ms - self.started_at_ms).unwrap_or(0);
        self.samples.truncate(kept_ms / FRAME_MS * FRAME_SAMPLES);
        self.ended_at_ms = self.ended_at_ms.min(mark_ms);
        Some(self)
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum Mode {
    Idle {
        voiced_run: usize,
    },
    Phrase {
        silent_run: usize,
        last_voiced: usize,
    },
}

pub(crate) struct Endpointer {
    origin_ms: i64,
    seq: u64,
    next_seq: u64,
    tail: Vec<f32>,
    first_frame: usize,
    spoken_frame: usize,
    recent: VecDeque<f32>,
    samples: Vec<f32>,
    levels: Vec<f32>,
    mode: Mode,
    muted_until: Option<usize>,
}

fn percentile(sorted: &[f32], per_hundred: usize) -> f32 {
    sorted
        .get(sorted.len() * per_hundred / 100)
        .or(sorted.last())
        .copied()
        .unwrap_or(0.0)
}

fn threshold_of(recent: &VecDeque<f32>) -> f32 {
    let mut sorted: Vec<f32> = recent.iter().copied().collect();
    sorted.sort_by(|a, b| a.total_cmp(b));
    let quiet = percentile(&sorted, 10);
    let loud = percentile(&sorted, 90);
    if quiet > 0.0 && loud < quiet * STEADY_RATIO {
        return (loud * STEADY_LIFT).max(ABSOLUTE_FLOOR);
    }
    let above_noise = percentile(&sorted, 20) * NOISE_MARGIN;
    let below_speech = loud * LOUD_SHARE;
    above_noise.min(below_speech).max(ABSOLUTE_FLOOR)
}

fn level_of_frame(frame: &[f32]) -> f32 {
    let energy: f32 = frame.iter().map(|sample| sample * sample).sum();
    (energy / frame.len() as f32).sqrt()
}

pub(crate) fn is_speech_at(samples: &[f32], from: usize) -> bool {
    let mut levels: Vec<f32> = samples.chunks(FRAME_SAMPLES).map(level_of_frame).collect();
    let opening: Vec<f32> = samples
        .get(from..)
        .unwrap_or(&[])
        .chunks(FRAME_SAMPLES)
        .take(START_FRAMES)
        .map(level_of_frame)
        .collect();
    levels.sort_by(|a, b| a.total_cmp(b));
    let threshold = (percentile(&levels, 90) * LOUD_SHARE).max(ABSOLUTE_FLOOR);
    let voiced = opening.iter().filter(|level| **level > threshold).count();
    voiced >= OPENING_VOICED_FRAMES
}

impl Endpointer {
    pub(crate) fn new(origin_ms: i64, first_seq: u64) -> Self {
        Endpointer {
            origin_ms,
            seq: first_seq,
            next_seq: first_seq,
            tail: Vec::new(),
            first_frame: 0,
            spoken_frame: 0,
            recent: VecDeque::new(),
            samples: Vec::new(),
            levels: Vec::new(),
            mode: Mode::Idle { voiced_run: 0 },
            muted_until: None,
        }
    }

    pub(crate) fn is_in_phrase(&self) -> bool {
        matches!(self.mode, Mode::Phrase { .. })
    }

    pub(crate) fn next_seq(&self) -> u64 {
        self.next_seq
    }

    pub(crate) fn seq_in_phrase(&self) -> Option<u64> {
        self.is_in_phrase().then_some(self.seq)
    }

    pub(crate) fn heard_until_ms(&self) -> i64 {
        self.time_of(self.levels.len())
    }

    pub(crate) fn phrase_started_at_ms(&self) -> Option<i64> {
        self.is_in_phrase().then(|| self.time_of(0))
    }

    pub(crate) fn peek(&self) -> Option<Phrase> {
        if !self.is_in_phrase() {
            return None;
        }
        Some(Phrase {
            seq: self.seq,
            samples: self.samples.clone(),
            started_at_ms: self.time_of(0),
            spoken_at_ms: self.spoken_at_ms(),
            ended_at_ms: self.time_of(self.levels.len()),
            is_over_reply: false,
        })
    }

    fn begin_phrase(&mut self) {
        self.seq = self.next_seq;
        self.next_seq += 1;
    }

    pub(crate) fn push(&mut self, incoming: &[f32]) -> Vec<Phrase> {
        self.take(incoming, false)
    }

    pub(crate) fn push_muted(&mut self, count: usize) -> Vec<Phrase> {
        let done = self.take(&vec![0.0; count], true);
        self.muted_until = Some(self.first_frame + self.levels.len());
        done
    }

    fn take(&mut self, incoming: &[f32], is_muted: bool) -> Vec<Phrase> {
        let mut done = Vec::new();
        self.tail.extend_from_slice(incoming);
        let whole = self.tail.len() / FRAME_SAMPLES * FRAME_SAMPLES;
        let frames: Vec<f32> = self.tail.drain(..whole).collect();
        for frame in frames.chunks(FRAME_SAMPLES) {
            self.step(frame, is_muted, &mut done);
        }
        done
    }

    pub(crate) fn flush(&mut self) -> Option<Phrase> {
        let Mode::Phrase { last_voiced, .. } = self.mode else {
            return None;
        };
        let end = (last_voiced + 1 + PAD_FRAMES).min(self.levels.len());
        let phrase = self.cut(end);
        self.reset();
        phrase
    }

    fn reset(&mut self) {
        self.first_frame += self.levels.len();
        self.samples.clear();
        self.levels.clear();
        self.mode = Mode::Idle { voiced_run: 0 };
    }

    fn time_of(&self, frame: usize) -> i64 {
        self.origin_ms + ((self.first_frame + frame) * FRAME_MS) as i64
    }

    fn spoken_at_ms(&self) -> i64 {
        self.origin_ms + (self.spoken_frame * FRAME_MS) as i64
    }

    fn is_over_reply(&self, end: usize) -> bool {
        let reopened = self
            .muted_until
            .and_then(|until| until.checked_sub(self.first_frame))
            .filter(|from| *from < end);
        reopened.is_some_and(|from| {
            is_speech_at(&self.samples[..end * FRAME_SAMPLES], from * FRAME_SAMPLES)
        })
    }

    fn cut(&self, end: usize) -> Option<Phrase> {
        let threshold = threshold_of(&self.recent);
        let voiced = self.levels[..end]
            .iter()
            .filter(|level| **level > threshold)
            .count();
        if voiced < MIN_VOICED_FRAMES {
            return None;
        }
        Some(Phrase {
            seq: self.seq,
            samples: self.samples[..end * FRAME_SAMPLES].to_vec(),
            started_at_ms: self.time_of(0),
            spoken_at_ms: self.spoken_at_ms(),
            ended_at_ms: self.time_of(end),
            is_over_reply: self.is_over_reply(end),
        })
    }

    fn step(&mut self, frame: &[f32], is_muted: bool, done: &mut Vec<Phrase>) {
        let level = level_of_frame(frame);
        if !is_muted {
            if self.recent.len() == WINDOW_FRAMES {
                self.recent.pop_front();
            }
            self.recent.push_back(level);
        }
        self.samples.extend_from_slice(frame);
        self.levels.push(level);
        let threshold = threshold_of(&self.recent);
        let is_voiced = level > threshold;
        let last = self.levels.len() - 1;
        match self.mode {
            Mode::Idle { voiced_run } => self.step_idle(is_voiced, voiced_run),
            Mode::Phrase {
                silent_run,
                last_voiced,
            } => self.step_phrase(is_voiced, silent_run, last_voiced, last, done),
        }
    }

    fn step_idle(&mut self, is_voiced: bool, voiced_run: usize) {
        let run = match is_voiced {
            true => voiced_run + 1,
            false => 0,
        };
        if run >= START_FRAMES {
            let last = self.levels.len() - 1;
            self.begin_phrase();
            self.spoken_frame = self.first_frame + last + 1 - run;
            self.mode = Mode::Phrase {
                silent_run: 0,
                last_voiced: last,
            };
            self.drop_front((last + 1).saturating_sub(run + PAD_FRAMES));
            return;
        }
        self.mode = Mode::Idle { voiced_run: run };
        self.drop_front(self.levels.len().saturating_sub(START_FRAMES + PAD_FRAMES));
    }

    fn drop_front(&mut self, frames: usize) {
        if frames == 0 {
            return;
        }
        self.samples.drain(..frames * FRAME_SAMPLES);
        self.levels.drain(..frames);
        self.first_frame += frames;
        if let Mode::Phrase { last_voiced, .. } = &mut self.mode {
            *last_voiced = last_voiced.saturating_sub(frames);
        }
    }

    fn step_phrase(
        &mut self,
        is_voiced: bool,
        silent_run: usize,
        last_voiced: usize,
        last: usize,
        done: &mut Vec<Phrase>,
    ) {
        let (silent_run, last_voiced) = match is_voiced {
            true => (0, last),
            false => (silent_run + 1, last_voiced),
        };
        self.mode = Mode::Phrase {
            silent_run,
            last_voiced,
        };
        if silent_run >= END_FRAMES {
            let end = (last_voiced + 1 + PAD_FRAMES).min(self.levels.len());
            done.extend(self.cut(end));
            self.reset();
            return;
        }
        if self.samples.len() >= MAX_CAPTURE_SAMPLES {
            self.split(done);
        }
    }

    fn split(&mut self, done: &mut Vec<Phrase>) {
        let total = self.levels.len();
        let from = total.saturating_sub(SPLIT_SEARCH_FRAMES);
        let cut = (from..total)
            .min_by(|a, b| self.levels[*a].total_cmp(&self.levels[*b]))
            .unwrap_or(total);
        done.extend(self.cut(cut));
        self.drop_front(cut);
        self.begin_phrase();
        self.spoken_frame = self.first_frame;
        let threshold = threshold_of(&self.recent);
        let last_voiced = self
            .levels
            .iter()
            .rposition(|level| *level > threshold)
            .unwrap_or(0);
        self.mode = Mode::Phrase {
            silent_run: self.levels.len() - 1 - last_voiced,
            last_voiced,
        };
    }
}

#[cfg(test)]
pub(crate) mod test_support {
    use crate::meeting_recorder::capture::SAMPLE_RATE;

    pub(crate) fn tone(seconds: f32, amplitude: f32) -> Vec<f32> {
        let count = (seconds * SAMPLE_RATE as f32) as usize;
        let rate = SAMPLE_RATE as f32;
        (0..count)
            .map(|index| {
                let time = index as f32 / rate;
                let carrier = (time * 2.0 * std::f32::consts::PI * 220.0).sin();
                let syllable = 0.55 - 0.45 * (time * 2.0 * std::f32::consts::PI * 4.0).cos();
                amplitude * syllable * carrier
            })
            .collect()
    }

    pub(crate) fn silence(seconds: f32) -> Vec<f32> {
        vec![0.0; (seconds * SAMPLE_RATE as f32) as usize]
    }

    pub(crate) fn hiss(seconds: f32, amplitude: f32) -> Vec<f32> {
        let count = (seconds * SAMPLE_RATE as f32) as usize;
        let mut state = 0x2545_f491_u32;
        (0..count)
            .map(|_| {
                state ^= state << 13;
                state ^= state >> 17;
                state ^= state << 5;
                amplitude * ((state as f32 / u32::MAX as f32) * 2.0 - 1.0)
            })
            .collect()
    }
}

#[cfg(test)]
mod tests {
    use super::test_support::{hiss, silence, tone};
    use super::*;

    fn feed(endpointer: &mut Endpointer, parts: Vec<Vec<f32>>) -> Vec<Phrase> {
        let mut phrases = Vec::new();
        for part in parts {
            for chunk in part.chunks(1_234) {
                phrases.extend(endpointer.push(chunk));
            }
        }
        phrases
    }

    #[test]
    fn a_short_pause_does_not_end_a_phrase() {
        let mut endpointer = Endpointer::new(0, 0);
        let phrases = feed(
            &mut endpointer,
            vec![
                silence(1.0),
                tone(1.0, 0.3),
                silence(0.5),
                tone(1.0, 0.3),
                silence(0.5),
            ],
        );
        assert!(phrases.is_empty());
        assert!(endpointer.is_in_phrase());
    }

    #[test]
    fn a_pause_past_the_silence_limit_ends_the_phrase_once() {
        let mut endpointer = Endpointer::new(0, 0);
        let phrases = feed(
            &mut endpointer,
            vec![
                silence(1.0),
                tone(1.0, 0.3),
                silence(0.5),
                tone(1.0, 0.3),
                silence(1.0),
            ],
        );
        assert_eq!(phrases.len(), 1);
        assert!(!endpointer.is_in_phrase());
        assert!(phrases[0].samples.len() > SAMPLE_RATE as usize * 2);
    }

    #[test]
    fn two_phrases_in_a_row_come_out_in_order_with_their_times() {
        let mut endpointer = Endpointer::new(5_000, 0);
        let phrases = feed(
            &mut endpointer,
            vec![
                silence(1.0),
                tone(1.0, 0.3),
                silence(1.2),
                tone(1.5, 0.3),
                silence(1.2),
            ],
        );
        assert_eq!(phrases.len(), 2);
        assert!(phrases[0].ended_at_ms <= phrases[1].started_at_ms + 400);
        assert!(phrases[0].started_at_ms >= 5_000 + 500);
        assert!(phrases[1].started_at_ms > phrases[0].started_at_ms);
        let span = phrases[1].ended_at_ms - phrases[1].started_at_ms;
        assert_eq!(
            span as usize * SAMPLE_RATE as usize / 1_000,
            phrases[1].samples.len()
        );
    }

    #[test]
    fn the_first_word_after_silence_keeps_its_lead_in() {
        let mut endpointer = Endpointer::new(0, 0);
        let phrases = feed(
            &mut endpointer,
            vec![silence(2.0), tone(1.0, 0.3), silence(1.2)],
        );
        assert_eq!(phrases.len(), 1);
        assert!(phrases[0].started_at_ms <= 2_000 - 100);
    }

    #[test]
    fn the_spoken_time_is_the_first_voiced_frame_not_the_padded_buffer() {
        let mut endpointer = Endpointer::new(10_000, 0);
        let mut phrases = feed(&mut endpointer, vec![silence(2.0), tone(1.0, 0.3)]);
        let live = endpointer.peek().unwrap();
        assert!((12_000..=12_040).contains(&live.spoken_at_ms));
        assert!(live.started_at_ms <= 12_000 - 300);
        phrases.extend(feed(&mut endpointer, vec![silence(1.2)]));
        assert_eq!(phrases.len(), 1);
        assert_eq!(phrases[0].spoken_at_ms, live.spoken_at_ms);
        assert_eq!(phrases[0].started_at_ms, live.started_at_ms);
    }

    #[test]
    fn the_second_half_of_a_cut_phrase_is_spoken_from_the_cut() {
        let mut endpointer = Endpointer::new(0, 0);
        let phrases = feed(
            &mut endpointer,
            vec![silence(0.5), tone(40.0, 0.3), silence(1.2)],
        );
        assert_eq!(phrases.len(), 2);
        assert_eq!(phrases[1].spoken_at_ms, phrases[1].started_at_ms);
        assert!(phrases[0].spoken_at_ms > phrases[0].started_at_ms);
    }

    #[test]
    fn nonstop_speech_is_cut_at_the_limit_and_loses_no_sample() {
        let mut endpointer = Endpointer::new(0, 0);
        let phrases = feed(
            &mut endpointer,
            vec![silence(0.5), tone(40.0, 0.3), silence(1.2)],
        );
        assert_eq!(phrases.len(), 2);
        assert!(phrases[0].samples.len() <= MAX_CAPTURE_SAMPLES);
        assert_eq!(phrases[0].ended_at_ms, phrases[1].started_at_ms);
        let kept: usize = phrases.iter().map(|phrase| phrase.samples.len()).sum();
        assert!(kept >= SAMPLE_RATE as usize * 40);
    }

    #[test]
    fn a_silent_minute_and_a_steady_fan_hold_no_phrase() {
        let mut endpointer = Endpointer::new(0, 0);
        let phrases = feed(&mut endpointer, vec![silence(60.0), hiss(60.0, 0.02)]);
        assert!(phrases.is_empty());
        assert!(!endpointer.is_in_phrase());
    }

    #[test]
    fn a_voice_over_a_steady_fan_is_still_a_phrase() {
        let voice = [silence(5.0), tone(2.0, 0.3), silence(2.0)].concat();
        let fan = hiss(9.0, 0.02);
        let mixed: Vec<f32> = voice.iter().zip(fan).map(|(a, b)| a + b).collect();
        let mut endpointer = Endpointer::new(0, 0);
        assert_eq!(feed(&mut endpointer, vec![mixed]).len(), 1);
    }

    #[test]
    fn a_click_is_not_a_phrase() {
        let mut endpointer = Endpointer::new(0, 0);
        let phrases = feed(
            &mut endpointer,
            vec![silence(1.0), tone(0.1, 0.5), silence(1.5)],
        );
        assert!(phrases.is_empty());
    }

    #[test]
    fn each_phrase_gets_its_own_number_and_peek_shows_the_one_in_progress() {
        let mut endpointer = Endpointer::new(0, 7);
        assert!(endpointer.peek().is_none());
        let mut phrases = feed(&mut endpointer, vec![silence(1.0), tone(1.0, 0.3)]);
        assert!(phrases.is_empty());
        assert_eq!(endpointer.seq_in_phrase(), Some(7));
        let live = endpointer.peek().unwrap();
        assert_eq!(live.seq, 7);
        assert!(live.samples.len() > SAMPLE_RATE as usize);
        phrases.extend(feed(
            &mut endpointer,
            vec![silence(1.2), tone(1.0, 0.3), silence(1.2)],
        ));
        assert_eq!(
            phrases.iter().map(|phrase| phrase.seq).collect::<Vec<_>>(),
            vec![7, 8]
        );
        assert_eq!(endpointer.next_seq(), 9);
        assert!(endpointer.peek().is_none());
    }

    #[test]
    fn flushing_mid_phrase_returns_what_was_said_and_starts_clean() {
        let mut endpointer = Endpointer::new(0, 0);
        feed(&mut endpointer, vec![silence(1.0), tone(1.0, 0.3)]);
        let phrase = endpointer.flush();
        assert!(phrase.is_some());
        assert!(endpointer.flush().is_none());
        assert!(!endpointer.is_in_phrase());
    }
}
