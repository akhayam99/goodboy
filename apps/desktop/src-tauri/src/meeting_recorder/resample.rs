use super::capture::SAMPLE_RATE;

pub(crate) struct Resampler {
    step: f64,
    cursor: f64,
    next_edge: f64,
    sum: f64,
}

pub(crate) fn mono_of_buffers(buffers: &[(usize, &[f32])]) -> Vec<f32> {
    let usable: Vec<(usize, &[f32])> = buffers
        .iter()
        .filter(|(channels, _)| *channels > 0)
        .copied()
        .collect();
    let total: usize = usable.iter().map(|(channels, _)| *channels).sum();
    let frames = usable
        .iter()
        .map(|(channels, samples)| samples.len() / channels)
        .min()
        .unwrap_or(0);
    if total == 0 {
        return Vec::new();
    }
    (0..frames)
        .map(|frame| {
            let sum: f32 = usable
                .iter()
                .map(|(channels, samples)| {
                    samples[frame * channels..(frame + 1) * channels]
                        .iter()
                        .sum::<f32>()
                })
                .sum();
            sum / total as f32
        })
        .collect()
}

impl Resampler {
    pub(crate) fn new(from_rate: f64) -> Self {
        let step = (from_rate / f64::from(SAMPLE_RATE)).max(f64::EPSILON);
        Resampler {
            step,
            cursor: 0.0,
            next_edge: step,
            sum: 0.0,
        }
    }

    pub(crate) fn process(&mut self, input: &[f32]) -> Vec<f32> {
        let mut output = Vec::with_capacity((input.len() as f64 / self.step) as usize + 1);
        for sample in input {
            let end = self.cursor + 1.0;
            let mut from = self.cursor;
            while self.next_edge <= end {
                self.sum += f64::from(*sample) * (self.next_edge - from);
                output.push((self.sum / self.step) as f32);
                self.sum = 0.0;
                from = self.next_edge;
                self.next_edge += self.step;
            }
            self.sum += f64::from(*sample) * (end - from);
            self.cursor = end;
        }
        output
    }
}

#[cfg(test)]
mod tests {
    use super::{mono_of_buffers, Resampler};

    #[test]
    fn a_constant_signal_keeps_its_level_when_downsampled() {
        let mut resampler = Resampler::new(48_000.0);
        let output = resampler.process(&vec![0.25; 48_000]);
        assert_eq!(output.len(), 16_000);
        assert!(output.iter().all(|sample| (sample - 0.25).abs() < 1e-4));
    }

    #[test]
    fn a_fractional_ratio_gives_the_expected_length() {
        let mut resampler = Resampler::new(44_100.0);
        let output = resampler.process(&vec![0.5; 44_100]);
        assert!((output.len() as i64 - 16_000).abs() <= 1);
        assert!(output.iter().all(|sample| (sample - 0.5).abs() < 1e-4));
    }

    #[test]
    fn chunks_give_the_same_output_as_one_pass() {
        let signal: Vec<f32> = (0..9_600)
            .map(|index| ((index as f32) * 0.05).sin())
            .collect();
        let whole = Resampler::new(48_000.0).process(&signal);
        let mut split = Resampler::new(48_000.0);
        let mut joined = Vec::new();
        for chunk in signal.chunks(777) {
            joined.extend(split.process(chunk));
        }
        assert_eq!(whole.len(), joined.len());
        assert!(whole
            .iter()
            .zip(&joined)
            .all(|(left, right)| (left - right).abs() < 1e-5));
    }

    #[test]
    fn a_lower_rate_is_stretched_to_sixteen_kilohertz() {
        let mut resampler = Resampler::new(8_000.0);
        let output = resampler.process(&vec![0.4; 8_000]);
        assert!((output.len() as i64 - 16_000).abs() <= 1);
        assert!(output.iter().all(|sample| (sample - 0.4).abs() < 1e-4));
    }

    #[test]
    fn separate_channel_buffers_are_averaged_into_one() {
        let left = [1.0, 0.0, 0.5];
        let right = [0.0, 1.0, 0.5];
        assert_eq!(mono_of_buffers(&[(1, &left), (1, &right)]), [0.5, 0.5, 0.5]);
        assert!(mono_of_buffers(&[]).is_empty());
    }

    #[test]
    fn an_interleaved_buffer_is_averaged_frame_by_frame() {
        let stereo = [1.0, 0.0, 0.0, 1.0, 0.5, 0.5];
        assert_eq!(mono_of_buffers(&[(2, &stereo)]), [0.5, 0.5, 0.5]);
    }

    #[test]
    fn a_mono_buffer_passes_through_and_an_empty_channel_count_is_ignored() {
        let mono = [0.25, -0.25];
        assert_eq!(mono_of_buffers(&[(1, &mono), (0, &[9.0])]), [0.25, -0.25]);
        assert!(mono_of_buffers(&[(0, &mono)]).is_empty());
    }

    #[test]
    fn a_short_trailing_frame_is_dropped_not_read_past() {
        let ragged = [1.0, 1.0, 1.0];
        assert_eq!(mono_of_buffers(&[(2, &ragged)]), [1.0]);
    }
}
