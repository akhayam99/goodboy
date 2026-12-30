use std::ops::Range;

pub const SAMPLE_RATE: usize = 16_000;
pub const FRAME_SAMPLES: usize = 320;
const FRAME_MS: u64 = 20;
const ABSOLUTE_FLOOR: f32 = 0.004;
const NOISE_MARGIN: f32 = 3.0;
const LOUD_SHARE: f32 = 0.3;
const MIN_PAUSE_FRAMES: usize = 30;
const MIN_SPEECH_FRAMES: usize = 10;
const PAD_FRAMES: usize = 20;
const MAX_SPAN_FRAMES: usize = 1_400;
const SPLIT_SEARCH_FRAMES: usize = 150;
const STEADY_RATIO: f32 = 2.5;
const EDGE_FRAMES: usize = 25;
const EDGE_SHARE: f32 = 0.5;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Span {
    pub start_frame: usize,
    pub end_frame: usize,
}

impl Span {
    pub fn start_sample(&self) -> usize {
        self.start_frame * FRAME_SAMPLES
    }

    pub fn end_sample(&self, total: usize) -> usize {
        (self.end_frame * FRAME_SAMPLES).min(total)
    }

    pub fn start_ms(&self) -> u64 {
        self.start_frame as u64 * FRAME_MS
    }
}

pub fn frame_levels(samples: &[f32]) -> Vec<f32> {
    samples
        .chunks(FRAME_SAMPLES)
        .map(|frame| {
            let energy: f32 = frame.iter().map(|sample| sample * sample).sum();
            (energy / frame.len() as f32).sqrt()
        })
        .collect()
}

fn percentile(sorted: &[f32], per_hundred: usize) -> f32 {
    sorted
        .get(sorted.len() * per_hundred / 100)
        .or(sorted.last())
        .copied()
        .unwrap_or(0.0)
}

pub fn threshold_of(levels: &[f32]) -> f32 {
    let mut sorted = levels.to_vec();
    sorted.sort_by(|a, b| a.total_cmp(b));
    let above_noise = percentile(&sorted, 20) * NOISE_MARGIN;
    let below_speech = percentile(&sorted, 90) * LOUD_SHARE;
    above_noise.min(below_speech).max(ABSOLUTE_FLOOR)
}

fn voiced_runs(levels: &[f32], threshold: f32) -> Vec<Span> {
    let mut runs: Vec<Span> = Vec::new();
    let mut open: Option<usize> = None;
    for (index, level) in levels.iter().enumerate() {
        let is_voiced = *level > threshold;
        match (is_voiced, open) {
            (true, None) => open = Some(index),
            (false, Some(start)) => {
                runs.push(Span {
                    start_frame: start,
                    end_frame: index,
                });
                open = None;
            }
            _ => {}
        }
    }
    if let Some(start) = open {
        runs.push(Span {
            start_frame: start,
            end_frame: levels.len(),
        });
    }
    runs
}

fn is_varied(span: &Span, levels: &[f32]) -> bool {
    let mut sorted =
        levels[span.start_frame.min(levels.len())..span.end_frame.min(levels.len())].to_vec();
    sorted.sort_by(|a, b| a.total_cmp(b));
    percentile(&sorted, 90) >= percentile(&sorted, 10) * STEADY_RATIO
}

fn merge_close(runs: Vec<Span>) -> Vec<Span> {
    let mut merged: Vec<Span> = Vec::new();
    for run in runs {
        match merged.last_mut() {
            Some(last) if run.start_frame - last.end_frame < MIN_PAUSE_FRAMES => {
                last.end_frame = run.end_frame;
            }
            _ => merged.push(run),
        }
    }
    merged
}

fn quietest_frame(levels: &[f32], from: usize, to: usize) -> usize {
    (from..to)
        .min_by(|a, b| levels[*a].total_cmp(&levels[*b]))
        .unwrap_or(to)
}

fn split_long(span: Span, levels: &[f32]) -> Vec<Span> {
    let mut parts = Vec::new();
    let mut start = span.start_frame;
    while span.end_frame - start > MAX_SPAN_FRAMES {
        let search_from = start + MAX_SPAN_FRAMES - SPLIT_SEARCH_FRAMES;
        let cut = quietest_frame(levels, search_from, start + MAX_SPAN_FRAMES);
        parts.push(Span {
            start_frame: start,
            end_frame: cut,
        });
        start = cut;
    }
    parts.push(Span {
        start_frame: start,
        end_frame: span.end_frame,
    });
    parts
}

fn padded(span: Span, frame_count: usize) -> Span {
    Span {
        start_frame: span.start_frame.saturating_sub(PAD_FRAMES),
        end_frame: (span.end_frame + PAD_FRAMES).min(frame_count),
    }
}

const MIN_COMMAND_FRAMES: usize = 4;

pub fn has_voice(samples: &[f32]) -> bool {
    let levels = frame_levels(samples);
    let threshold = threshold_of(&levels);
    merge_close(voiced_runs(&levels, threshold))
        .into_iter()
        .filter(|span| span.end_frame - span.start_frame >= MIN_COMMAND_FRAMES)
        .any(|span| is_varied(&span, &levels))
}

pub fn spoken_range(samples: &[f32]) -> Range<usize> {
    let levels = frame_levels(samples);
    let threshold = (threshold_of(&levels) * EDGE_SHARE).max(ABSOLUTE_FLOOR);
    let is_voiced = |level: &f32| *level > threshold;
    let first = levels.iter().position(is_voiced).unwrap_or(0);
    let last = levels.iter().rposition(is_voiced).unwrap_or(levels.len());
    let start = first.saturating_sub(EDGE_FRAMES) * FRAME_SAMPLES;
    let end = (last + 1 + EDGE_FRAMES) * FRAME_SAMPLES;
    start..end.min(samples.len())
}

pub fn voiced_ms(samples: &[f32]) -> u64 {
    let levels = frame_levels(samples);
    let threshold = threshold_of(&levels);
    levels.iter().filter(|level| **level > threshold).count() as u64 * FRAME_MS
}

pub fn speech_spans(samples: &[f32]) -> Vec<Span> {
    let levels = frame_levels(samples);
    let threshold = threshold_of(&levels);
    merge_close(voiced_runs(&levels, threshold))
        .into_iter()
        .filter(|span| span.end_frame - span.start_frame >= MIN_SPEECH_FRAMES)
        .filter(|span| is_varied(span, &levels))
        .flat_map(|span| split_long(span, &levels))
        .map(|span| padded(span, levels.len()))
        .collect()
}

#[cfg(test)]
pub mod test_support {
    use super::SAMPLE_RATE;

    pub fn tone(seconds: f32, amplitude: f32) -> Vec<f32> {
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

    pub fn silence(seconds: f32) -> Vec<f32> {
        vec![0.0; (seconds * SAMPLE_RATE as f32) as usize]
    }

    pub fn hiss(seconds: f32, amplitude: f32) -> Vec<f32> {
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

    fn joined(parts: Vec<Vec<f32>>) -> Vec<f32> {
        parts.into_iter().flatten().collect()
    }

    #[test]
    fn ten_silent_minutes_hold_no_span() {
        let samples = silence(600.0);
        assert!(speech_spans(&samples).is_empty());
    }

    #[test]
    fn a_hissing_channel_with_no_voice_holds_no_span() {
        let samples = hiss(60.0, 0.003);
        assert!(speech_spans(&samples).is_empty());
    }

    #[test]
    fn a_steady_fan_louder_than_the_floor_holds_no_span() {
        let samples = hiss(60.0, 0.02);
        assert!(speech_spans(&samples).is_empty());
    }

    #[test]
    fn a_voice_over_a_steady_fan_is_still_found() {
        let voice = joined(vec![silence(1.0), tone(4.0, 0.3), silence(1.0)]);
        let fan = hiss(6.0, 0.02);
        let samples: Vec<f32> = voice.iter().zip(fan).map(|(a, b)| a + b).collect();
        let spans = speech_spans(&samples);
        assert_eq!(spans.len(), 1);
        assert!(spans[0].start_ms() <= 1_000);
    }

    #[test]
    fn a_pause_longer_than_the_gap_cuts_two_spans() {
        let samples = joined(vec![
            silence(1.0),
            tone(2.0, 0.3),
            silence(1.5),
            tone(2.0, 0.3),
            silence(1.0),
        ]);
        let spans = speech_spans(&samples);
        assert_eq!(spans.len(), 2);
        assert!(spans[0].end_frame <= spans[1].start_frame + 2 * PAD_FRAMES);
    }

    #[test]
    fn a_short_pause_keeps_one_span() {
        let samples = joined(vec![
            silence(0.5),
            tone(1.0, 0.3),
            silence(0.3),
            tone(1.0, 0.3),
        ]);
        assert_eq!(speech_spans(&samples).len(), 1);
    }

    #[test]
    fn a_click_shorter_than_the_minimum_is_dropped() {
        let samples = joined(vec![silence(1.0), tone(0.1, 0.5), silence(1.0)]);
        assert!(speech_spans(&samples).is_empty());
    }

    #[test]
    fn neighbours_overlap_by_the_pad() {
        let samples = joined(vec![
            silence(1.0),
            tone(2.0, 0.3),
            silence(0.7),
            tone(2.0, 0.3),
            silence(1.0),
        ]);
        let spans = speech_spans(&samples);
        assert_eq!(spans.len(), 2);
        assert!(spans[0].end_frame > spans[1].start_frame);
    }

    #[test]
    fn a_span_stays_inside_the_audio() {
        let samples = tone(2.0, 0.3);
        let spans = speech_spans(&samples);
        assert_eq!(spans.len(), 1);
        assert_eq!(spans[0].start_frame, 0);
        assert_eq!(spans[0].end_sample(samples.len()), samples.len());
    }

    #[test]
    fn nonstop_speech_is_cut_under_the_decoder_limit() {
        let samples = tone(55.0, 0.3);
        let spans = speech_spans(&samples);
        assert!(spans.len() >= 2);
        for span in spans {
            assert!(span.end_frame - span.start_frame <= MAX_SPAN_FRAMES + 2 * PAD_FRAMES);
        }
    }

    #[test]
    fn long_silent_edges_are_left_out_with_a_margin_kept() {
        let samples = [silence(2.0), tone(1.0, 0.3), silence(3.0)].concat();
        let kept = spoken_range(&samples);
        assert!(kept.start > SAMPLE_RATE && kept.start <= SAMPLE_RATE * 8 / 5);
        assert!(kept.end >= SAMPLE_RATE * 17 / 5 && kept.end < SAMPLE_RATE * 4);
    }

    #[test]
    fn a_quiet_last_word_and_a_phrase_with_no_silence_are_never_cut() {
        let fading = [tone(4.0, 0.3), silence(1.0), tone(0.4, 0.04), silence(2.0)].concat();
        assert!(spoken_range(&fading).end >= SAMPLE_RATE * 27 / 5);
        let full = tone(2.0, 0.3);
        assert_eq!(spoken_range(&full), 0..full.len());
        assert_eq!(spoken_range(&[]), 0..0);
    }
}
