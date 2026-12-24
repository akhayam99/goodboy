mod attention;
mod codec;
mod dense;
mod flow;
mod lm;
mod voice;
mod weights;

use std::path::Path;
use std::sync::Mutex;

use candle_core::{Device, Tensor};
use rand::rngs::StdRng;
use rand::{Rng, SeedableRng};
use rand_distr::{Distribution, Normal};
use tokenizers::Tokenizer;

use crate::protocol::FailureReason;
use crate::server::{Failure, Paths};
use crate::speak::{Engine, Step};
use crate::text::split::Tokens;

use codec::{Codec, Decoding};
use flow::Flow;
use lm::{Lm, Memory, LATENT};
use voice::Voice;
use weights::Weights;

pub const TEMPERATURE: f32 = 0.3;
const END_THRESHOLD: f32 = -4.0;
const VOCABULARY: usize = 4_000;

pub struct Voiced {
    tokenizer: Tokenizer,
    lm: Lm,
    flow: Flow,
    codec: Codec,
    voice: Voice,
    mean: Tensor,
    spread: Tensor,
    noise: Normal<f32>,
    seeds: Mutex<StdRng>,
}

pub struct Line {
    memory: Memory,
    input: Tensor,
    random: StdRng,
}

fn bad_model(file: &str, error: impl std::fmt::Display) -> Failure {
    Failure::new(FailureReason::BadModel, &format!("{file}: {error}"))
}

fn told(error: candle_core::Error) -> String {
    error.to_string()
}

impl Voiced {
    pub fn load(paths: &Paths, temperature: f32, seed: Option<u64>) -> Result<Self, Failure> {
        let tokenizer = Tokenizer::from_file(Path::new(&paths.tokenizer))
            .map_err(|error| bad_model("tokenizer", error))?;
        if tokenizer.get_vocab_size(true) != VOCABULARY {
            return Err(bad_model("tokenizer", "an unexpected size"));
        }
        let weights =
            Weights::open(Path::new(&paths.model)).map_err(|error| bad_model("model", error))?;
        let seeds = match seed {
            Some(seed) => StdRng::seed_from_u64(seed),
            None => StdRng::from_os_rng(),
        };
        let lm = Lm::load(&weights).map_err(|error| bad_model("model", error))?;
        Ok(Self {
            tokenizer,
            voice: Voice::load(Path::new(&paths.voice), lm.layers())
                .map_err(|error| bad_model("voice", error))?,
            lm,
            flow: Flow::load(&weights).map_err(|error| bad_model("model", error))?,
            codec: Codec::load(&weights).map_err(|error| bad_model("model", error))?,
            mean: weights
                .tensor("flow_lm.emb_mean")
                .map_err(|error| bad_model("model", error))?,
            spread: weights
                .tensor("flow_lm.emb_std")
                .map_err(|error| bad_model("model", error))?,
            noise: Normal::new(0.0, temperature.sqrt())
                .map_err(|error| bad_model("temperature", error))?,
            seeds: Mutex::new(seeds),
        })
    }
}

impl Tokens for Voiced {
    fn encode(&self, text: &str) -> Result<Vec<u32>, String> {
        let encoding = self
            .tokenizer
            .encode(text, true)
            .map_err(|error| error.to_string())?;
        Ok(encoding.get_ids().to_vec())
    }

    fn decode(&self, tokens: &[u32]) -> Result<String, String> {
        self.tokenizer
            .decode(tokens, true)
            .map_err(|error| error.to_string())
    }
}

impl Engine for Voiced {
    type Line = Line;
    type Decoding = Decoding;

    fn begin(&self, tokens: &[u32], max_pieces: usize) -> Result<Line, String> {
        let seed = self
            .seeds
            .lock()
            .map_err(|_| "the seeds are poisoned".to_string())?
            .random::<u64>();
        let mut memory = Memory::after(&self.voice, tokens.len() + max_pieces).map_err(told)?;
        self.lm.read(tokens, &mut memory).map_err(told)?;
        Ok(Line {
            memory,
            input: self.lm.start(),
            random: StdRng::seed_from_u64(seed),
        })
    }

    fn step(&self, line: &mut Line) -> Result<Step, String> {
        let thought = self.lm.think(&line.input, &mut line.memory).map_err(told)?;
        let noise: Vec<f32> = (0..LATENT)
            .map(|_| self.noise.sample(&mut line.random))
            .collect();
        let noise = Tensor::from_vec(noise, (1, LATENT), &Device::Cpu).map_err(told)?;
        let latent = self.flow.latent(&thought.last, &noise).map_err(told)?;
        line.input = latent.reshape((1, 1, LATENT)).map_err(told)?;
        Ok(Step {
            latent: latent
                .flatten_all()
                .and_then(|flat| flat.to_vec1::<f32>())
                .map_err(told)?,
            is_end: thought.end_score > END_THRESHOLD,
        })
    }

    fn decoding(&self) -> Decoding {
        self.codec.begin()
    }

    fn sound(&self, decoding: &mut Decoding, latent: &[f32]) -> Result<Vec<f32>, String> {
        let scaled = Tensor::from_vec(latent.to_vec(), (1, 1, LATENT), &Device::Cpu)
            .and_then(|latent| latent.broadcast_mul(&self.spread))
            .and_then(|latent| latent.broadcast_add(&self.mean))
            .map_err(told)?;
        self.codec.sound(&scaled, decoding).map_err(told)
    }
}
