use whisper_rs::{
    get_lang_str, FullParams, SamplingStrategy, WhisperContext, WhisperContextParameters,
    WhisperState,
};

use crate::command::{FINAL_FLOOR_FRAMES, FIRST_PASS_LANGUAGE};
use crate::pipeline::{CommandDecode, Decoded, DecodedSegment, Decoder, Guess};
use crate::protocol::FailureReason;
use crate::server::Failure;
use crate::vad::SAMPLE_RATE;

const NO_SPEECH_THRESHOLD: f32 = 0.6;
const CENTISECOND_MS: u64 = 10;
const MAX_THREADS: usize = 8;
const SPECIAL_TOKEN_PREFIX: &str = "[_";
const MIN_TOKEN_PROBABILITY: f32 = 1e-6;

pub struct WhisperDecoder {
    state: WhisperState,
    threads: i32,
}

fn thread_count() -> i32 {
    std::thread::available_parallelism()
        .map_or(4, |count| count.get())
        .min(MAX_THREADS) as i32
}

impl WhisperDecoder {
    pub fn load(model_path: &str) -> Result<Self, Failure> {
        let mut parameters = WhisperContextParameters::default();
        parameters.use_gpu(cfg!(all(feature = "metal", target_arch = "aarch64")));
        let context = WhisperContext::new_with_params(model_path, parameters)
            .map_err(|error| Failure::new(FailureReason::BadModel, &error.to_string()))?;
        let state = context
            .create_state()
            .map_err(|error| Failure::new(FailureReason::BadModel, &error.to_string()))?;
        let mut decoder = WhisperDecoder {
            state,
            threads: thread_count(),
        };
        decoder.warm();
        Ok(decoder)
    }

    fn warm(&mut self) {
        let quiet = vec![0.0; SAMPLE_RATE];
        self.decode_command(&CommandDecode {
            samples: &quiet,
            language: FIRST_PASS_LANGUAGE,
            prompt: "",
            audio_ctx: FINAL_FLOOR_FRAMES as i32,
            max_tokens: 1,
        })
        .ok();
    }

    fn segments(&self) -> Vec<DecodedSegment> {
        self.state
            .as_iter()
            .map(|segment| DecodedSegment {
                start_ms: centiseconds_to_ms(segment.start_timestamp()),
                end_ms: centiseconds_to_ms(segment.end_timestamp()),
                text: segment
                    .to_str_lossy()
                    .map_or_else(|_| String::new(), |text| text.into_owned()),
                no_speech: segment.no_speech_probability(),
                log_probability: mean_log_probability(
                    (0..segment.n_tokens())
                        .filter_map(|index| segment.get_token(index))
                        .filter(|token| {
                            token
                                .to_str_lossy()
                                .is_ok_and(|text| !text.starts_with(SPECIAL_TOKEN_PREFIX))
                        })
                        .map(|token| token.token_probability()),
                ),
            })
            .collect()
    }
}

fn mean_log_probability(probabilities: impl Iterator<Item = f32>) -> f32 {
    let logs: Vec<f32> = probabilities
        .map(|probability| probability.max(MIN_TOKEN_PROBABILITY).ln())
        .collect();
    if logs.is_empty() {
        return 0.0;
    }
    logs.iter().sum::<f32>() / logs.len() as f32
}

fn centiseconds_to_ms(value: i64) -> u64 {
    value.max(0) as u64 * CENTISECOND_MS
}

impl Decoder for WhisperDecoder {
    fn detect(&mut self, samples: &[f32]) -> Option<Guess> {
        let threads = self.threads as usize;
        self.state.pcm_to_mel(samples, threads).ok()?;
        let (id, probabilities) = self.state.lang_detect(0, threads).ok()?;
        let probability = probabilities.get(usize::try_from(id).ok()?).copied()?;
        get_lang_str(id).map(|language| Guess {
            language: language.to_string(),
            probability,
        })
    }

    fn decode_command(&mut self, job: &CommandDecode) -> Result<Decoded, String> {
        let mut params = FullParams::new(SamplingStrategy::Greedy { best_of: 1 });
        params.set_n_threads(self.threads);
        params.set_language(Some(job.language));
        params.set_translate(false);
        params.set_no_context(true);
        params.set_single_segment(true);
        params.set_max_tokens(job.max_tokens);
        params.set_suppress_blank(true);
        params.set_temperature_inc(0.0);
        params.set_audio_ctx(job.audio_ctx);
        params.set_no_speech_thold(NO_SPEECH_THRESHOLD);
        params.set_print_special(false);
        params.set_print_progress(false);
        params.set_print_realtime(false);
        params.set_print_timestamps(false);
        if !job.prompt.is_empty() {
            params.set_initial_prompt(job.prompt);
        }
        self.state
            .full(params, job.samples)
            .map_err(|error| error.to_string())?;
        Ok(Decoded {
            segments: self.segments(),
        })
    }

    fn command_guesses(&mut self, samples: &[f32]) -> Option<Vec<Guess>> {
        let threads = self.threads as usize;
        self.state.pcm_to_mel(samples, threads).ok()?;
        let (_, probabilities) = self.state.lang_detect(0, threads).ok()?;
        let guesses = probabilities
            .iter()
            .enumerate()
            .filter_map(|(id, probability)| {
                let language = get_lang_str(i32::try_from(id).ok()?)?;
                Some(Guess {
                    language: language.to_string(),
                    probability: *probability,
                })
            })
            .collect();
        Some(guesses)
    }

    fn decode(&mut self, samples: &[f32], language: &str) -> Result<Decoded, String> {
        let mut params = FullParams::new(SamplingStrategy::Greedy { best_of: 1 });
        params.set_n_threads(self.threads);
        params.set_language(Some(language));
        params.set_translate(false);
        params.set_no_context(true);
        params.set_suppress_blank(true);
        params.set_no_speech_thold(NO_SPEECH_THRESHOLD);
        params.set_print_special(false);
        params.set_print_progress(false);
        params.set_print_realtime(false);
        params.set_print_timestamps(false);
        self.state
            .full(params, samples)
            .map_err(|error| error.to_string())?;
        Ok(Decoded {
            segments: self.segments(),
        })
    }
}
