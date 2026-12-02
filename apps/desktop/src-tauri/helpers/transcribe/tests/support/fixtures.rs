use std::sync::OnceLock;

use super::measure::{Fixture, Labels, Said};
use super::voice::{say, Random, Voice, RATE};

const OWNER: Voice = Voice {
    pitch_hz: 105.0,
    tract: 1.0,
};
const GUEST: Voice = Voice {
    pitch_hz: 210.0,
    tract: 1.3,
};
const FIRST: Voice = Voice {
    pitch_hz: 120.0,
    tract: 1.05,
};
const SECOND: Voice = Voice {
    pitch_hz: 195.0,
    tract: 1.24,
};

const ORDER: [usize; 18] = [0, 1, 0, 1, 1, 0, 1, 0, 0, 1, 0, 1, 0, 1, 1, 0, 0, 1];

fn call_of(name: &str, names: [&str; 2], cast: [Voice; 2], seed: u64) -> Fixture {
    let mut random = Random(seed);
    let mut audio: Vec<f32> = Vec::new();
    let mut said = Vec::new();
    for who in ORDER {
        let pause = random.between(0.4, 1.6);
        audio.extend(vec![0.0; (pause * RATE) as usize]);
        let seconds = random.between(2.5, 9.0);
        let start_ms = audio.len() as u64 * 1_000 / RATE as u64;
        audio.extend(say(cast[who], seconds, &mut random));
        said.push(Said {
            start_ms,
            end_ms: audio.len() as u64 * 1_000 / RATE as u64,
            who,
        });
    }
    Fixture {
        name: name.to_string(),
        is_generated: true,
        audio,
        labels: Labels {
            speakers: names.iter().map(|name| name.to_string()).collect(),
            said,
        },
    }
}

static YOU_VS_CALL: OnceLock<Fixture> = OnceLock::new();
static SPEAKER_A_B: OnceLock<Fixture> = OnceLock::new();

pub fn you_vs_call() -> Fixture {
    YOU_VS_CALL
        .get_or_init(|| call_of("you_vs_call", ["You", "Call"], [OWNER, GUEST], 11))
        .clone()
}

pub fn speaker_a_b() -> Fixture {
    SPEAKER_A_B
        .get_or_init(|| {
            call_of(
                "speaker_a_b",
                ["Speaker A", "Speaker B"],
                [FIRST, SECOND],
                23,
            )
        })
        .clone()
}
