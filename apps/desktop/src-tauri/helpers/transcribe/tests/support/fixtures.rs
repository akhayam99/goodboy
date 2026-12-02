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
const COLLEAGUE: Voice = Voice {
    pitch_hz: 165.0,
    tract: 1.12,
};

const ORDER: [usize; 18] = [0, 1, 0, 1, 1, 0, 1, 0, 0, 1, 0, 1, 0, 1, 1, 0, 0, 1];
const MOSTLY_OWNER: [usize; 18] = [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0];
const ONLY_OWNER: [usize; 18] = [0; 18];

struct Call<'a> {
    name: &'a str,
    names: [&'a str; 2],
    cast: [Voice; 2],
    order: &'a [usize],
    seed: u64,
}

fn call_of(call: Call) -> Fixture {
    let mut random = Random(call.seed);
    let mut audio: Vec<f32> = Vec::new();
    let mut said = Vec::new();
    for who in call.order.iter().copied() {
        let pause = random.between(0.4, 1.6);
        audio.extend(vec![0.0; (pause * RATE) as usize]);
        let seconds = random.between(2.5, 9.0);
        let start_ms = audio.len() as u64 * 1_000 / RATE as u64;
        audio.extend(say(call.cast[who], seconds, &mut random));
        said.push(Said {
            start_ms,
            end_ms: audio.len() as u64 * 1_000 / RATE as u64,
            who,
        });
    }
    Fixture {
        name: call.name.to_string(),
        is_generated: true,
        audio,
        labels: Labels {
            speakers: call.names.iter().map(|name| name.to_string()).collect(),
            said,
        },
    }
}

static YOU_VS_CALL: OnceLock<Fixture> = OnceLock::new();
static SPEAKER_A_B: OnceLock<Fixture> = OnceLock::new();
static YOU_VS_ROOM: OnceLock<Fixture> = OnceLock::new();
static YOU_ALONE: OnceLock<Fixture> = OnceLock::new();

pub fn you_vs_call() -> Fixture {
    YOU_VS_CALL
        .get_or_init(|| {
            call_of(Call {
                name: "you_vs_call",
                names: ["You", "Call"],
                cast: [OWNER, GUEST],
                order: &ORDER,
                seed: 11,
            })
        })
        .clone()
}

pub fn speaker_a_b() -> Fixture {
    SPEAKER_A_B
        .get_or_init(|| {
            call_of(Call {
                name: "speaker_a_b",
                names: ["Speaker A", "Speaker B"],
                cast: [FIRST, SECOND],
                order: &ORDER,
                seed: 23,
            })
        })
        .clone()
}

pub fn you_vs_room() -> Fixture {
    YOU_VS_ROOM
        .get_or_init(|| {
            call_of(Call {
                name: "you_vs_room",
                names: ["You", "Room"],
                cast: [OWNER, COLLEAGUE],
                order: &MOSTLY_OWNER,
                seed: 31,
            })
        })
        .clone()
}

pub fn you_alone() -> Fixture {
    YOU_ALONE
        .get_or_init(|| {
            call_of(Call {
                name: "you_alone",
                names: ["You", "Room"],
                cast: [OWNER, COLLEAGUE],
                order: &ONLY_OWNER,
                seed: 37,
            })
        })
        .clone()
}
