use std::f32::consts::PI;

pub const SAMPLE_RATE: u32 = 16_000;
pub const RATE: f32 = SAMPLE_RATE as f32;
pub const SAMPLES_PER_MS: u64 = SAMPLE_RATE as u64 / 1_000;

const VOWELS: [[f32; 3]; 5] = [
    [730.0, 1090.0, 2440.0],
    [270.0, 2290.0, 3010.0],
    [300.0, 870.0, 2240.0],
    [530.0, 1840.0, 2480.0],
    [570.0, 840.0, 2410.0],
];

#[derive(Clone, Copy)]
pub struct Voice {
    pub pitch_hz: f32,
    pub tract: f32,
}

pub struct Random(pub u64);

impl Random {
    pub fn next(&mut self) -> f32 {
        self.0 = self
            .0
            .wrapping_mul(6_364_136_223_846_793_005)
            .wrapping_add(1_442_695_040_888_963_407);
        ((self.0 >> 40) as f32) / (1u64 << 24) as f32
    }

    pub fn between(&mut self, low: f32, high: f32) -> f32 {
        low + (high - low) * self.next()
    }
}

fn envelope(frequency: f32, formants: &[f32; 3], tract: f32) -> f32 {
    let mut gain = 0.02;
    for (index, formant) in formants.iter().enumerate() {
        let center = formant * tract;
        let width = 90.0 + 60.0 * index as f32;
        gain += (-0.5 * ((frequency - center) / width).powi(2)).exp() / (1.0 + index as f32);
    }
    gain
}

pub fn say(voice: Voice, seconds: f32, random: &mut Random) -> Vec<f32> {
    let total = (seconds * RATE) as usize;
    let drift = random.between(0.93, 1.07);
    let mut phase = 0.0_f32;
    let mut vowel = 0;
    let mut vowel_left = 0;
    let mut out = Vec::with_capacity(total);
    for index in 0..total {
        if vowel_left == 0 {
            vowel = (random.next() * VOWELS.len() as f32) as usize % VOWELS.len();
            vowel_left = (random.between(0.12, 0.3) * RATE) as usize;
        }
        vowel_left -= 1;
        let seconds_in = index as f32 / RATE;
        let pitch = voice.pitch_hz * drift * (1.0 + 0.03 * (2.0 * PI * 5.0 * seconds_in).sin());
        phase += 2.0 * PI * pitch / RATE;
        let mut sample = 0.0;
        let mut harmonic = 1.0;
        while harmonic * pitch < 7_000.0 {
            let gain = envelope(harmonic * pitch, &VOWELS[vowel], voice.tract);
            sample += gain * (harmonic * phase).sin();
            harmonic += 1.0;
        }
        let syllables = 0.75 + 0.25 * (2.0 * PI * 4.0 * seconds_in).sin();
        let edge = (index.min(total - 1 - index) as f32 / (0.03 * RATE)).min(1.0);
        out.push(0.08 * sample * syllables * edge + 0.004 * (random.next() - 0.5));
    }
    out
}
