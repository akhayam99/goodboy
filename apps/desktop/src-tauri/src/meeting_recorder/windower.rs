use std::collections::HashMap;

use super::capture::{Channel, CHANNELS, SAMPLE_RATE};
use super::engine::AudioWindow;

pub(crate) const WINDOW_SECONDS: usize = 30;
const MIN_TAIL_SAMPLES: usize = SAMPLE_RATE as usize / 2;
const SILENCE_RMS: f32 = 0.002;
const FRAME_SAMPLES: usize = SAMPLE_RATE as usize / 50;
const CUT_SEARCH_SAMPLES: usize = 8 * SAMPLE_RATE as usize;
const PAUSE_SAMPLES: usize = SAMPLE_RATE as usize / 5;

#[derive(Default)]
struct Pending {
    first_sample: u64,
    samples: Vec<f32>,
}

pub(crate) struct Windower {
    window_samples: usize,
    pending: HashMap<Channel, Pending>,
}

fn ms_of(sample: u64) -> u64 {
    sample * 1_000 / u64::from(SAMPLE_RATE)
}

pub(crate) fn is_silent(samples: &[f32]) -> bool {
    if samples.is_empty() {
        return true;
    }
    let energy: f32 = samples.iter().map(|sample| sample * sample).sum();
    (energy / samples.len() as f32).sqrt() < SILENCE_RMS
}

fn energy_of(frame: &[f32]) -> f32 {
    frame.iter().map(|sample| sample * sample).sum()
}

pub(crate) fn quiet_cut(window: &[f32]) -> usize {
    if window.len() < CUT_SEARCH_SAMPLES * 2 {
        return window.len();
    }
    let search_from = window.len() - CUT_SEARCH_SAMPLES;
    let frames: Vec<f32> = window[search_from..]
        .chunks(FRAME_SAMPLES)
        .map(energy_of)
        .collect();
    let run = PAUSE_SAMPLES / FRAME_SAMPLES;
    frames
        .windows(run)
        .map(|frames| frames.iter().sum::<f32>())
        .enumerate()
        .fold(
            None,
            |best: Option<(usize, f32)>, (index, energy)| match best {
                Some((_, lowest)) if lowest < energy => best,
                _ => Some((index, energy)),
            },
        )
        .map_or(window.len(), |(index, _)| {
            search_from + (index + run / 2) * FRAME_SAMPLES
        })
}

impl Windower {
    pub(crate) fn new(window_samples: usize) -> Self {
        Windower {
            window_samples: window_samples.max(1),
            pending: HashMap::new(),
        }
    }

    pub(crate) fn push(&mut self, channel: Channel, samples: Vec<f32>) -> Vec<AudioWindow> {
        let window_samples = self.window_samples;
        let pending = self.pending.entry(channel).or_default();
        pending.samples.extend(samples);
        let mut ready = Vec::new();
        while pending.samples.len() >= window_samples {
            let cut = quiet_cut(&pending.samples[..window_samples]);
            let rest = pending.samples.split_off(cut);
            let window = std::mem::replace(&mut pending.samples, rest);
            ready.push(AudioWindow {
                channel,
                start_ms: ms_of(pending.first_sample),
                samples: window,
            });
            pending.first_sample += cut as u64;
        }
        ready
    }

    fn min_tail(&self) -> usize {
        MIN_TAIL_SAMPLES.min(self.window_samples / 2)
    }

    pub(crate) fn skip(&mut self, gap_ms: u64) -> Vec<AudioWindow> {
        let min_tail = self.min_tail();
        let gap_samples = gap_ms * u64::from(SAMPLE_RATE) / 1_000;
        let mut ready = Vec::new();
        for channel in CHANNELS {
            let pending = self.pending.entry(channel).or_default();
            let samples = std::mem::take(&mut pending.samples);
            let first_sample = pending.first_sample;
            pending.first_sample += samples.len() as u64 + gap_samples;
            if samples.len() >= min_tail {
                ready.push(AudioWindow {
                    channel,
                    start_ms: ms_of(first_sample),
                    samples,
                });
            }
        }
        ready
    }

    pub(crate) fn flush(&mut self) -> Vec<AudioWindow> {
        let mut ready = Vec::new();
        for channel in CHANNELS {
            let Some(pending) = self.pending.remove(&channel) else {
                continue;
            };
            if pending.samples.len() >= self.min_tail() {
                ready.push(AudioWindow {
                    channel,
                    start_ms: ms_of(pending.first_sample),
                    samples: pending.samples,
                });
            }
        }
        ready
    }
}

#[cfg(test)]
mod tests {
    use super::{is_silent, quiet_cut, Windower, CUT_SEARCH_SAMPLES};
    use crate::meeting_recorder::capture::Channel;

    #[test]
    fn a_full_window_is_cut_and_the_rest_waits() {
        let mut windower = Windower::new(1_000);
        assert!(windower.push(Channel::Mic, vec![0.5; 600]).is_empty());
        let ready = windower.push(Channel::Mic, vec![0.5; 600]);
        assert_eq!(ready.len(), 1);
        assert_eq!(ready[0].samples.len(), 1_000);
        assert_eq!(ready[0].start_ms, 0);
    }

    #[test]
    fn the_next_window_starts_where_the_last_one_ended() {
        let mut windower = Windower::new(16_000);
        let ready = windower.push(Channel::System, vec![0.5; 48_000]);
        let starts: Vec<u64> = ready.iter().map(|window| window.start_ms).collect();
        assert_eq!(starts, [0, 1_000, 2_000]);
    }

    fn talking(seconds: usize) -> Vec<f32> {
        (0..seconds * 16_000)
            .map(|index| 0.3 * (index as f32 * 0.07).sin())
            .collect()
    }

    #[test]
    fn a_window_is_cut_in_the_pause_near_its_end_not_mid_word() {
        let mut samples = talking(31);
        let pause = 25 * 16_000 + 8_000;
        samples[pause..pause + 4_800].fill(0.0);
        let mut windower = Windower::new(30 * 16_000);
        let ready = windower.push(Channel::Mic, samples);
        assert_eq!(ready.len(), 1);
        let cut = ready[0].samples.len();
        assert!(cut >= pause && cut < pause + 4_800);
        let tail = windower.flush();
        assert_eq!(tail[0].start_ms, cut as u64 / 16);
        assert_eq!(cut + tail[0].samples.len(), 31 * 16_000);
    }

    #[test]
    fn a_window_with_no_pause_still_ends_within_the_search() {
        let window = talking(30);
        let cut = quiet_cut(&window);
        assert!(cut <= window.len());
        assert!(cut >= window.len() - CUT_SEARCH_SAMPLES);
    }

    #[test]
    fn channels_never_mix_in_a_window() {
        let mut windower = Windower::new(1_000);
        windower.push(Channel::Mic, vec![0.5; 700]);
        let ready = windower.push(Channel::System, vec![0.5; 700]);
        assert!(ready.is_empty());
        let ready = windower.push(Channel::Mic, vec![0.5; 400]);
        assert_eq!(ready.len(), 1);
        assert_eq!(ready[0].channel, Channel::Mic);
    }

    #[test]
    fn flush_returns_a_long_enough_tail_per_channel_and_drops_a_short_one() {
        let mut windower = Windower::new(160_000);
        windower.push(Channel::Mic, vec![0.5; 8_000]);
        windower.push(Channel::System, vec![0.5; 4_000]);
        let flushed = windower.flush();
        assert_eq!(flushed.len(), 1);
        assert_eq!(flushed[0].channel, Channel::Mic);
        assert_eq!(flushed[0].samples.len(), 8_000);
        assert!(windower.flush().is_empty());
    }

    #[test]
    fn a_skip_hands_over_the_tail_and_moves_the_clock_past_the_gap() {
        let mut windower = Windower::new(160_000);
        windower.push(Channel::Mic, vec![0.5; 16_000]);
        let tail = windower.skip(30_000);
        assert_eq!(tail.len(), 1);
        assert_eq!(tail[0].start_ms, 0);
        assert_eq!(tail[0].samples.len(), 16_000);
        let ready = windower.push(Channel::Mic, vec![0.5; 160_000]);
        assert_eq!(ready[0].start_ms, 31_000);
        let call = windower.push(Channel::System, vec![0.5; 160_000]);
        assert_eq!(call[0].start_ms, 30_000);
    }

    #[test]
    fn a_skip_drops_a_tail_too_short_to_transcribe() {
        let mut windower = Windower::new(160_000);
        windower.push(Channel::Mic, vec![0.5; 100]);
        assert!(windower.skip(1_000).is_empty());
        let ready = windower.push(Channel::Mic, vec![0.5; 160_000]);
        assert_eq!(ready[0].start_ms, 1_006);
    }

    #[test]
    fn silence_is_detected_and_speech_is_not() {
        assert!(is_silent(&[]));
        assert!(is_silent(&vec![0.0; 16_000]));
        assert!(is_silent(&vec![0.0005; 16_000]));
        assert!(!is_silent(&vec![0.1; 16_000]));
    }
}
