use std::f32::consts::PI;

use goodboy_transcribe::diarize::cluster::Turn;
use goodboy_transcribe::diarize::fbank::{log_mel, MEL_BINS};
use goodboy_transcribe::diarize::session::{EmbedError, Embedder, Session};

const RATE: f32 = 16_000.0;
const VOWELS: [[f32; 3]; 5] = [
    [730.0, 1090.0, 2440.0],
    [270.0, 2290.0, 3010.0],
    [300.0, 870.0, 2240.0],
    [530.0, 1840.0, 2480.0],
    [570.0, 840.0, 2410.0],
];
const COEFFICIENTS: usize = 12;

#[derive(Clone, Copy)]
struct Voice {
    pitch_hz: f32,
    tract: f32,
}

const ADA: Voice = Voice {
    pitch_hz: 110.0,
    tract: 1.0,
};
const TEO: Voice = Voice {
    pitch_hz: 190.0,
    tract: 1.22,
};
const MIRA: Voice = Voice {
    pitch_hz: 150.0,
    tract: 1.1,
};
const ADA_NEAR: Voice = Voice {
    pitch_hz: 120.0,
    tract: 1.03,
};

struct Random(u64);

impl Random {
    fn next(&mut self) -> f32 {
        self.0 = self
            .0
            .wrapping_mul(6_364_136_223_846_793_005)
            .wrapping_add(1_442_695_040_888_963_407);
        ((self.0 >> 40) as f32) / (1u64 << 24) as f32
    }

    fn between(&mut self, low: f32, high: f32) -> f32 {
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

fn say(voice: Voice, seconds: f32, random: &mut Random) -> Vec<f32> {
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

struct Cepstrum {
    population: Vec<f32>,
}

fn cepstrum_of(samples: &[f32]) -> Result<Vec<f32>, EmbedError> {
    let rows = log_mel(samples);
    if rows.is_empty() {
        return Err(EmbedError("too short".to_string()));
    }
    let mut mean = [0.0_f32; MEL_BINS];
    for row in &rows {
        for (slot, value) in mean.iter_mut().zip(row) {
            *slot += value / rows.len() as f32;
        }
    }
    Ok((1..=COEFFICIENTS)
        .map(|order| {
            mean.iter()
                .enumerate()
                .map(|(bin, value)| {
                    value * (PI * order as f32 * (bin as f32 + 0.5) / MEL_BINS as f32).cos()
                })
                .sum()
        })
        .collect())
}

impl Cepstrum {
    fn trained_on_a_population() -> Self {
        let mut random = Random(99);
        let mut total = vec![0.0_f32; COEFFICIENTS];
        let voices = 12;
        for index in 0..voices {
            let voice = Voice {
                pitch_hz: 95.0 + 12.0 * index as f32,
                tract: 0.95 + 0.03 * index as f32,
            };
            let heard = cepstrum_of(&say(voice, 3.0, &mut random)).expect("embeds");
            total
                .iter_mut()
                .zip(&heard)
                .for_each(|(a, b)| *a += b / voices as f32);
        }
        Cepstrum { population: total }
    }
}

impl Embedder for Cepstrum {
    fn embed(&self, samples: &[f32]) -> Result<Vec<f32>, EmbedError> {
        let heard = cepstrum_of(samples)?;
        Ok(heard
            .iter()
            .zip(&self.population)
            .map(|(value, centre)| value - centre)
            .collect())
    }
}

struct Spoken {
    start_ms: u64,
    end_ms: u64,
    who: usize,
}

struct Call {
    audio: Vec<f32>,
    spoken: Vec<Spoken>,
}

fn call_of(cast: &[Voice], order: &[usize], seed: u64) -> Call {
    let mut random = Random(seed);
    let mut audio = Vec::new();
    let mut spoken = Vec::new();
    for who in order {
        let pause = random.between(0.4, 1.6);
        audio.extend(vec![0.0; (pause * RATE) as usize]);
        let seconds = random.between(2.5, 9.0);
        let start_ms = audio.len() as u64 * 1_000 / RATE as u64;
        audio.extend(say(cast[*who], seconds, &mut random));
        spoken.push(Spoken {
            start_ms,
            end_ms: audio.len() as u64 * 1_000 / RATE as u64,
            who: *who,
        });
    }
    Call { audio, spoken }
}

fn heard(call: &Call) -> Result<Vec<Turn>, goodboy_transcribe::diarize::session::SessionError> {
    let mut session = Session::new(Cepstrum::trained_on_a_population());
    for line in &call.spoken {
        let from = (line.start_ms * 16) as usize;
        let to = ((line.end_ms * 16) as usize).min(call.audio.len());
        session
            .hear(line.start_ms, &call.audio[from..to])
            .expect("embeds");
    }
    session.finish()
}

fn speaker_at(turns: &[Turn], at_ms: u64) -> Option<u8> {
    turns
        .iter()
        .find(|turn| turn.start_ms <= at_ms && at_ms < turn.end_ms)
        .map(|turn| turn.speaker)
}

fn right_share(call: &Call, turns: &[Turn], speakers: usize) -> f32 {
    let mut table = vec![vec![0_u64; 8]; speakers];
    for line in &call.spoken {
        let middle = (line.start_ms + line.end_ms) / 2;
        let Some(guess) = speaker_at(turns, middle) else {
            continue;
        };
        table[line.who][guess as usize] += line.end_ms - line.start_ms;
    }
    let total: u64 = call
        .spoken
        .iter()
        .map(|line| line.end_ms - line.start_ms)
        .sum();
    let mut right = 0;
    let mut taken = [false; 8];
    for row in &table {
        let best = (0..row.len())
            .filter(|guess| !taken[*guess])
            .max_by_key(|guess| row[*guess]);
        if let Some(guess) = best {
            taken[guess] = true;
            right += row[guess];
        }
    }
    right as f32 / total as f32
}

const TWO: [usize; 14] = [0, 1, 0, 1, 1, 0, 1, 0, 0, 1, 0, 1, 0, 1];
const THREE: [usize; 18] = [0, 1, 2, 0, 1, 2, 1, 0, 2, 2, 1, 0, 1, 2, 0, 0, 1, 2];

#[test]
fn two_synthetic_voices_are_told_apart() {
    let mut shares = Vec::new();
    for seed in 1..=6 {
        let call = call_of(&[ADA, TEO], &TWO, seed);
        let turns = heard(&call).expect("a two voice call clusters");
        shares.push(right_share(&call, &turns, 2));
    }
    let worst = shares.iter().copied().fold(1.0_f32, f32::min);
    let mean = shares.iter().sum::<f32>() / shares.len() as f32;
    eprintln!(
        "two voices: mean {mean:.3} worst {worst:.3} over {} calls",
        shares.len()
    );
    assert!(mean >= 0.9, "mean {mean}");
    assert!(worst >= 0.7, "worst {worst}");
}

#[test]
fn three_synthetic_voices_are_told_apart() {
    let mut shares = Vec::new();
    for seed in 1..=6 {
        let call = call_of(&[ADA, TEO, MIRA], &THREE, seed);
        let turns = heard(&call).expect("a three voice call clusters");
        shares.push(right_share(&call, &turns, 3));
    }
    let worst = shares.iter().copied().fold(1.0_f32, f32::min);
    let mean = shares.iter().sum::<f32>() / shares.len() as f32;
    eprintln!(
        "three voices: mean {mean:.3} worst {worst:.3} over {} calls",
        shares.len()
    );
    assert!(mean >= 0.8, "mean {mean}");
    assert!(worst >= 0.45, "worst {worst}");
}

#[test]
fn one_synthetic_voice_stays_one_speaker() {
    let call = call_of(&[ADA, ADA], &TWO, 3);
    assert!(heard(&call).is_err());
}

#[test]
fn two_close_synthetic_voices_are_the_known_weak_spot() {
    let mut shares = Vec::new();
    for seed in 1..=6 {
        let call = call_of(&[ADA, ADA_NEAR], &TWO, seed);
        match heard(&call) {
            Ok(turns) => shares.push(right_share(&call, &turns, 2)),
            Err(_) => shares.push(0.5),
        }
    }
    let mean = shares.iter().sum::<f32>() / shares.len() as f32;
    eprintln!("two close voices: mean {mean:.3}");
}
