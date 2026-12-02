use std::f32::consts::PI;
use std::sync::OnceLock;

use goodboy_transcribe::diarize::fbank::{log_mel, MEL_BINS};
use goodboy_transcribe::diarize::session::{EmbedError, Embedder};

use super::voice::{say, Random, Voice};

const COEFFICIENTS: usize = 12;

#[derive(Clone)]
pub struct Cepstrum {
    population: Vec<f32>,
}

static POPULATION: OnceLock<Cepstrum> = OnceLock::new();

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
    pub fn trained_on_a_population() -> Self {
        POPULATION.get_or_init(Self::trained).clone()
    }

    fn trained() -> Self {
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
