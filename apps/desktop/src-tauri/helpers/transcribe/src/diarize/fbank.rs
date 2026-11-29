use std::f32::consts::PI;

pub const SAMPLE_RATE: f32 = 16_000.0;
pub const FRAME_SAMPLES: usize = 400;
pub const SHIFT_SAMPLES: usize = 160;
pub const MEL_BINS: usize = 80;
const FFT_SIZE: usize = 512;
const FFT_BINS: usize = FFT_SIZE / 2;
const LOW_HZ: f32 = 20.0;
const PREEMPHASIS: f32 = 0.97;
const WAVEFORM_SCALE: f32 = 32_768.0;

pub fn samples_for_frames(frames: usize) -> usize {
    FRAME_SAMPLES + frames.saturating_sub(1) * SHIFT_SAMPLES
}

fn mel_of(hz: f32) -> f32 {
    1_127.0 * (1.0 + hz / 700.0).ln()
}

fn window() -> Vec<f32> {
    (0..FRAME_SAMPLES)
        .map(|index| 0.54 - 0.46 * (2.0 * PI * index as f32 / (FRAME_SAMPLES - 1) as f32).cos())
        .collect()
}

fn mel_banks() -> Vec<Vec<f32>> {
    let high_hz = SAMPLE_RATE / 2.0;
    let mel_low = mel_of(LOW_HZ);
    let mel_high = mel_of(high_hz);
    let step = (mel_high - mel_low) / (MEL_BINS + 1) as f32;
    let bin_hz = SAMPLE_RATE / FFT_SIZE as f32;
    (0..MEL_BINS)
        .map(|bank| {
            let left = mel_low + bank as f32 * step;
            let center = left + step;
            let right = center + step;
            (0..FFT_BINS)
                .map(|bin| {
                    let mel = mel_of(bin as f32 * bin_hz);
                    if mel <= left || mel >= right {
                        return 0.0;
                    }
                    if mel <= center {
                        return (mel - left) / (center - left);
                    }
                    (right - mel) / (right - center)
                })
                .collect()
        })
        .collect()
}

fn fft(real: &mut [f32], imaginary: &mut [f32]) {
    let size = real.len();
    let mut target = 0;
    for index in 1..size {
        let mut bit = size >> 1;
        while target & bit != 0 {
            target ^= bit;
            bit >>= 1;
        }
        target |= bit;
        if index < target {
            real.swap(index, target);
            imaginary.swap(index, target);
        }
    }
    let mut length = 2;
    while length <= size {
        let angle = -2.0 * PI / length as f32;
        for start in (0..size).step_by(length) {
            for offset in 0..length / 2 {
                let (sin, cos) = (angle * offset as f32).sin_cos();
                let low = start + offset;
                let high = low + length / 2;
                let product_real = real[high] * cos - imaginary[high] * sin;
                let product_imaginary = real[high] * sin + imaginary[high] * cos;
                real[high] = real[low] - product_real;
                imaginary[high] = imaginary[low] - product_imaginary;
                real[low] += product_real;
                imaginary[low] += product_imaginary;
            }
        }
        length <<= 1;
    }
}

fn prepared(frame: &[f32], window: &[f32]) -> Vec<f32> {
    let mut scaled: Vec<f32> = frame.iter().map(|sample| sample * WAVEFORM_SCALE).collect();
    let mean = scaled.iter().sum::<f32>() / scaled.len() as f32;
    scaled.iter_mut().for_each(|sample| *sample -= mean);
    for index in (1..scaled.len()).rev() {
        scaled[index] -= PREEMPHASIS * scaled[index - 1];
    }
    scaled[0] -= PREEMPHASIS * scaled[0];
    scaled
        .iter()
        .zip(window)
        .map(|(sample, weight)| sample * weight)
        .collect()
}

pub fn log_mel(samples: &[f32]) -> Vec<[f32; MEL_BINS]> {
    if samples.len() < FRAME_SAMPLES {
        return Vec::new();
    }
    let frames = 1 + (samples.len() - FRAME_SAMPLES) / SHIFT_SAMPLES;
    let window = window();
    let banks = mel_banks();
    (0..frames)
        .map(|frame| {
            let from = frame * SHIFT_SAMPLES;
            let mut real = prepared(&samples[from..from + FRAME_SAMPLES], &window);
            real.resize(FFT_SIZE, 0.0);
            let mut imaginary = vec![0.0; FFT_SIZE];
            fft(&mut real, &mut imaginary);
            let power: Vec<f32> = (0..FFT_BINS)
                .map(|bin| real[bin] * real[bin] + imaginary[bin] * imaginary[bin])
                .collect();
            let mut row = [0.0; MEL_BINS];
            for (slot, bank) in row.iter_mut().zip(&banks) {
                let energy: f32 = bank.iter().zip(&power).map(|(a, b)| a * b).sum();
                *slot = energy.max(f32::EPSILON).ln();
            }
            row
        })
        .collect()
}

pub fn centered(rows: &mut [[f32; MEL_BINS]]) {
    if rows.is_empty() {
        return;
    }
    for bin in 0..MEL_BINS {
        let mean = rows.iter().map(|row| row[bin]).sum::<f32>() / rows.len() as f32;
        rows.iter_mut().for_each(|row| row[bin] -= mean);
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn tone(hz: f32, seconds: f32, level: f32) -> Vec<f32> {
        (0..(SAMPLE_RATE * seconds) as usize)
            .map(|index| level * (2.0 * PI * hz * index as f32 / SAMPLE_RATE).sin())
            .collect()
    }

    fn loudest_bin(row: &[f32; MEL_BINS]) -> usize {
        row.iter()
            .enumerate()
            .max_by(|left, right| left.1.total_cmp(right.1))
            .map(|(index, _)| index)
            .unwrap_or(0)
    }

    #[test]
    fn two_seconds_make_two_hundred_frames_of_eighty_bins() {
        let rows = log_mel(&tone(440.0, 3.0, 0.3)[..samples_for_frames(200)]);
        assert_eq!(rows.len(), 200);
        assert_eq!(samples_for_frames(200), 32_240);
    }

    #[test]
    fn audio_shorter_than_one_frame_has_no_rows() {
        assert!(log_mel(&[0.1; 399]).is_empty());
    }

    #[test]
    fn a_higher_tone_lights_a_higher_mel_bin() {
        let low = log_mel(&tone(300.0, 0.5, 0.3));
        let high = log_mel(&tone(3_000.0, 0.5, 0.3));
        assert!(loudest_bin(&high[5]) > loudest_bin(&low[5]) + 20);
    }

    #[test]
    fn centering_leaves_every_bin_with_a_zero_mean() {
        let mut rows = log_mel(&tone(700.0, 1.0, 0.2));
        centered(&mut rows);
        for bin in 0..MEL_BINS {
            let mean = rows.iter().map(|row| row[bin]).sum::<f32>() / rows.len() as f32;
            assert!(mean.abs() < 1e-3, "bin {bin} mean {mean}");
        }
    }

    #[test]
    fn silence_is_floored_and_not_infinite() {
        let rows = log_mel(&[0.0; 1_000]);
        assert!(rows
            .iter()
            .all(|row| row.iter().all(|value| value.is_finite())));
    }

    #[test]
    fn the_fft_finds_a_pure_bin_frequency() {
        let mut real: Vec<f32> = (0..FFT_SIZE)
            .map(|index| (2.0 * PI * 32.0 * index as f32 / FFT_SIZE as f32).cos())
            .collect();
        let mut imaginary = vec![0.0; FFT_SIZE];
        fft(&mut real, &mut imaginary);
        let magnitude = |bin: usize| (real[bin].powi(2) + imaginary[bin].powi(2)).sqrt();
        assert!((magnitude(32) - FFT_SIZE as f32 / 2.0).abs() < 1.0);
        assert!(magnitude(10) < 1.0);
    }
}
