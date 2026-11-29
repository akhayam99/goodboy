use std::collections::HashMap;

use super::capture::{Channel, CHANNELS, SAMPLE_RATE};
use super::engine::AudioWindow;

pub(crate) const WINDOW_SECONDS: usize = 30;
const MIN_TAIL_SAMPLES: usize = SAMPLE_RATE as usize / 2;
const SILENCE_RMS: f32 = 0.002;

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
            let rest = pending.samples.split_off(window_samples);
            let window = std::mem::replace(&mut pending.samples, rest);
            ready.push(AudioWindow {
                channel,
                start_ms: ms_of(pending.first_sample),
                samples: window,
            });
            pending.first_sample += window_samples as u64;
        }
        ready
    }

    pub(crate) fn flush(&mut self) -> Vec<AudioWindow> {
        let mut ready = Vec::new();
        for channel in CHANNELS {
            let Some(pending) = self.pending.remove(&channel) else {
                continue;
            };
            if pending.samples.len() >= MIN_TAIL_SAMPLES.min(self.window_samples / 2) {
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
    use super::{is_silent, Windower};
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
    fn silence_is_detected_and_speech_is_not() {
        assert!(is_silent(&[]));
        assert!(is_silent(&vec![0.0; 16_000]));
        assert!(is_silent(&vec![0.0005; 16_000]));
        assert!(!is_silent(&vec![0.1; 16_000]));
    }
}
