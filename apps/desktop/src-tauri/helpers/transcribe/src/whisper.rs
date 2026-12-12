use whisper_rs::{
    get_lang_str, FullParams, SamplingStrategy, WhisperContext, WhisperContextParameters,
    WhisperState,
};

use crate::pipeline::{Decoded, DecodedSegment, Decoder, AUTO_LANGUAGE};
use crate::protocol::FailureReason;
use crate::server::Failure;

const NO_SPEECH_THRESHOLD: f32 = 0.6;
const CENTISECOND_MS: u64 = 10;
const MAX_THREADS: usize = 8;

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
        Ok(WhisperDecoder {
            state,
            threads: thread_count(),
        })
    }
}

fn centiseconds_to_ms(value: i64) -> u64 {
    value.max(0) as u64 * CENTISECOND_MS
}

impl WhisperDecoder {
    fn detect(&mut self, samples: &[f32]) -> Option<(String, f32)> {
        let threads = self.threads as usize;
        self.state.pcm_to_mel(samples, threads).ok()?;
        let (id, probabilities) = self.state.lang_detect(0, threads).ok()?;
        let probability = probabilities.get(usize::try_from(id).ok()?).copied()?;
        get_lang_str(id).map(|language| (language.to_string(), probability))
    }
}

impl Decoder for WhisperDecoder {
    fn decode(&mut self, samples: &[f32], language: &str) -> Result<Decoded, String> {
        let guess = if language == AUTO_LANGUAGE {
            self.detect(samples)
        } else {
            None
        };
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
        let (detected, language_probability) = match (language == AUTO_LANGUAGE, guess) {
            (false, _) => (Some(language.to_string()), 1.0),
            (true, Some((guessed, probability))) => (Some(guessed), probability),
            (true, None) => (
                get_lang_str(self.state.full_lang_id_from_state()).map(str::to_string),
                0.0,
            ),
        };
        let segments = self
            .state
            .as_iter()
            .map(|segment| DecodedSegment {
                start_ms: centiseconds_to_ms(segment.start_timestamp()),
                end_ms: centiseconds_to_ms(segment.end_timestamp()),
                text: segment
                    .to_str_lossy()
                    .map_or_else(|_| String::new(), |text| text.into_owned()),
                no_speech: segment.no_speech_probability(),
            })
            .collect();
        Ok(Decoded {
            language: detected,
            language_probability,
            segments,
        })
    }
}
