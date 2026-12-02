mod support;

use goodboy_transcribe::diarize::cluster::Turn;
use goodboy_transcribe::diarize::session::Session;
use support::standin::Cepstrum;
use support::voice::{say, Random, Voice, RATE, SAMPLES_PER_MS};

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
        let from = (line.start_ms * SAMPLES_PER_MS) as usize;
        let to = ((line.end_ms * SAMPLES_PER_MS) as usize).min(call.audio.len());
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
    assert!(mean >= 0.999, "mean {mean}");
    assert!(worst >= 0.999, "worst {worst}");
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
        "three voices: mean {mean:.3} worst {worst:.3} over {} calls, shares {shares:.3?}",
        shares.len()
    );
    assert!(mean >= 0.795, "mean {mean}");
    assert!(worst >= 0.61, "worst {worst}");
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
            Ok(turns) => {
                let top = turns.iter().map(|turn| turn.speaker).max().unwrap_or(0);
                assert_eq!(top, 0, "seed {seed}: the close pair was split into voices");
                shares.push(right_share(&call, &turns, 2));
            }
            Err(_) => shares.push(0.5),
        }
    }
    let mean = shares.iter().sum::<f32>() / shares.len() as f32;
    eprintln!("two close voices: mean {mean:.3}");
}
