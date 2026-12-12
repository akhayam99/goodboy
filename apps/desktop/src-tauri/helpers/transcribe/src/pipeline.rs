use std::collections::HashMap;

use crate::echo::EchoGate;
use crate::guard::{Guard, NO_SPEECH_LIMIT};
use crate::language_lock::{locked_language, Observation, KEPT_OBSERVATIONS};
use crate::protocol::{Channel, Utterance};
use crate::vad::{frame_levels, speech_spans, Span};

pub const AUTO_LANGUAGE: &str = "auto";
const FRAME_MS: u64 = 20;

pub struct Window {
    pub channel: Channel,
    pub start_ms: u64,
    pub language: String,
    pub samples: Vec<f32>,
}

#[derive(Debug, Clone, PartialEq)]
pub struct DecodedSegment {
    pub start_ms: u64,
    pub end_ms: u64,
    pub text: String,
    pub no_speech: f32,
}

#[derive(Debug, Clone, PartialEq)]
pub struct Decoded {
    pub language: Option<String>,
    pub language_probability: f32,
    pub segments: Vec<DecodedSegment>,
}

pub trait Decoder {
    fn decode(&mut self, samples: &[f32], language: &str) -> Result<Decoded, String>;
}

#[derive(Debug, Clone, PartialEq)]
pub struct Output {
    pub language: Option<String>,
    pub utterances: Vec<Utterance>,
}

pub struct Pipeline<D: Decoder> {
    decoder: D,
    gate: EchoGate,
    guard: Guard,
    locked_language: Option<String>,
    observations: Vec<Observation>,
    last_start: HashMap<Channel, u64>,
}

impl<D: Decoder> Pipeline<D> {
    pub fn new(decoder: D) -> Self {
        Pipeline {
            decoder,
            gate: EchoGate::default(),
            guard: Guard::default(),
            locked_language: None,
            observations: Vec::new(),
            last_start: HashMap::new(),
        }
    }

    fn begin_if_new_meeting(&mut self, channel: Channel, start_ms: u64) {
        let is_new = self
            .last_start
            .get(&channel)
            .is_some_and(|last| start_ms <= *last);
        if is_new {
            self.gate.reset();
            self.guard.reset();
            self.locked_language = None;
            self.observations.clear();
            self.last_start.clear();
        }
        self.last_start.insert(channel, start_ms);
    }

    fn language_for(&self, requested: &str) -> String {
        if requested != AUTO_LANGUAGE {
            return requested.to_string();
        }
        self.locked_language
            .clone()
            .unwrap_or_else(|| AUTO_LANGUAGE.to_string())
    }

    fn is_echo(&self, window: &Window, levels: &[f32], span: &Span) -> bool {
        if window.channel != Channel::Mic {
            return false;
        }
        let from = span.start_frame.min(levels.len());
        let to = span.end_frame.min(levels.len());
        let absolute = (window.start_ms / FRAME_MS) as usize + span.start_frame;
        self.gate.is_echo(absolute, &levels[from..to])
    }

    fn decode_span(
        &mut self,
        window: &Window,
        span: &Span,
        language: &str,
    ) -> Result<Vec<Utterance>, String> {
        let from = span.start_sample();
        let to = span.end_sample(window.samples.len());
        let decoded = self.decoder.decode(&window.samples[from..to], language)?;
        let offset = span.start_ms();
        let is_heard = decoded
            .segments
            .iter()
            .any(|segment| segment.no_speech <= NO_SPEECH_LIMIT);
        let utterances: Vec<Utterance> = decoded
            .segments
            .into_iter()
            .filter_map(|segment| {
                let text = self
                    .guard
                    .admit(window.channel, &segment.text, segment.no_speech)?;
                Some(Utterance {
                    start_ms: offset + segment.start_ms,
                    end_ms: offset + segment.end_ms,
                    text,
                })
            })
            .collect();
        if language == AUTO_LANGUAGE && self.locked_language.is_none() {
            self.observe(Observation {
                language: decoded.language,
                probability: decoded.language_probability,
                is_speech: is_heard && !utterances.is_empty(),
            });
        }
        Ok(utterances)
    }

    fn observe(&mut self, observation: Observation) {
        self.observations.push(observation);
        if self.observations.len() > KEPT_OBSERVATIONS {
            self.observations.remove(0);
        }
        self.locked_language = locked_language(&self.observations);
    }

    pub fn run(&mut self, window: Window) -> Result<Output, String> {
        self.begin_if_new_meeting(window.channel, window.start_ms);
        let levels = frame_levels(&window.samples);
        if window.channel == Channel::System {
            self.gate
                .record_system((window.start_ms / FRAME_MS) as usize, &levels);
        }
        let mut utterances = Vec::new();
        for span in speech_spans(&window.samples) {
            if self.is_echo(&window, &levels, &span) {
                continue;
            }
            let language = self.language_for(&window.language);
            utterances.extend(self.decode_span(&window, &span, &language)?);
        }
        let language = match window.language.as_str() {
            AUTO_LANGUAGE => self.locked_language.clone(),
            chosen => Some(chosen.to_string()),
        };
        Ok(Output {
            language,
            utterances,
        })
    }
}

#[cfg(test)]
pub mod fake {
    use super::{Decoded, DecodedSegment, Decoder};

    pub struct ScriptedDecoder {
        pub calls: Vec<(usize, String)>,
        pub detected: Option<String>,
        pub probability: f32,
        pub text: String,
        pub no_speech: f32,
    }

    impl ScriptedDecoder {
        pub fn saying(text: &str) -> Self {
            ScriptedDecoder {
                calls: Vec::new(),
                detected: Some("it".to_string()),
                probability: 0.95,
                text: text.to_string(),
                no_speech: 0.0,
            }
        }
    }

    impl Decoder for ScriptedDecoder {
        fn decode(&mut self, samples: &[f32], language: &str) -> Result<Decoded, String> {
            self.calls.push((samples.len(), language.to_string()));
            Ok(Decoded {
                language: self.detected.clone(),
                language_probability: self.probability,
                segments: vec![DecodedSegment {
                    start_ms: 0,
                    end_ms: (samples.len() as u64 * 1_000) / 16_000,
                    text: self.text.clone(),
                    no_speech: self.no_speech,
                }],
            })
        }
    }
}

#[cfg(test)]
mod tests {
    use super::fake::ScriptedDecoder;
    use super::*;
    use crate::vad::test_support::{hiss, silence, tone};

    fn window(channel: Channel, start_ms: u64, language: &str, samples: Vec<f32>) -> Window {
        Window {
            channel,
            start_ms,
            language: language.to_string(),
            samples,
        }
    }

    fn speech_window() -> Vec<f32> {
        [silence(1.0), tone(2.0, 0.3), silence(1.0)]
            .into_iter()
            .flatten()
            .collect()
    }

    #[test]
    fn a_silent_ten_minute_channel_makes_no_decoder_call_and_no_segment() {
        let mut pipeline = Pipeline::new(ScriptedDecoder::saying("never"));
        let mut total = 0;
        for index in 0..20 {
            let output = pipeline
                .run(window(
                    Channel::System,
                    index * 30_000,
                    "auto",
                    silence(30.0),
                ))
                .expect("run");
            total += output.utterances.len();
        }
        assert_eq!(total, 0);
        assert!(pipeline.decoder.calls.is_empty());
    }

    #[test]
    fn a_hissing_channel_makes_no_segment() {
        let mut pipeline = Pipeline::new(ScriptedDecoder::saying("never"));
        let output = pipeline
            .run(window(Channel::Mic, 0, "auto", hiss(30.0, 0.003)))
            .expect("run");
        assert!(output.utterances.is_empty());
        assert!(pipeline.decoder.calls.is_empty());
    }

    #[test]
    fn speech_times_are_relative_to_the_window() {
        let mut pipeline = Pipeline::new(ScriptedDecoder::saying("Ciao da Harborline"));
        let output = pipeline
            .run(window(Channel::Mic, 30_000, "it", speech_window()))
            .expect("run");
        assert_eq!(output.utterances.len(), 1);
        let utterance = &output.utterances[0];
        assert!(utterance.start_ms >= 500 && utterance.start_ms <= 1_000);
        assert!(utterance.end_ms > utterance.start_ms);
        assert_eq!(utterance.text, "Ciao da Harborline");
    }

    #[test]
    fn two_pauses_make_two_decoder_calls_in_order() {
        let samples: Vec<f32> = [
            silence(0.5),
            tone(1.5, 0.3),
            silence(1.5),
            tone(1.5, 0.3),
            silence(0.5),
        ]
        .into_iter()
        .flatten()
        .collect();
        let mut pipeline = Pipeline::new(ScriptedDecoder::saying("one"));
        let output = pipeline
            .run(window(Channel::Mic, 0, "en", samples))
            .expect("run");
        assert_eq!(pipeline.decoder.calls.len(), 2);
        assert_eq!(output.utterances.len(), 1);
    }

    #[test]
    fn the_language_is_detected_once_and_then_locked() {
        let mut pipeline = Pipeline::new(ScriptedDecoder::saying("uno"));
        pipeline
            .run(window(Channel::Mic, 0, "auto", speech_window()))
            .expect("first");
        pipeline.decoder.text = "due".to_string();
        pipeline.decoder.detected = Some("en".to_string());
        let output = pipeline
            .run(window(Channel::Mic, 30_000, "auto", speech_window()))
            .expect("second");
        let languages: Vec<&str> = pipeline
            .decoder
            .calls
            .iter()
            .map(|(_, language)| language.as_str())
            .collect();
        assert_eq!(languages, ["auto", "it"]);
        assert_eq!(output.language.as_deref(), Some("it"));
    }

    #[test]
    fn a_doubtful_first_span_does_not_lock_the_language() {
        let mut pipeline = Pipeline::new(ScriptedDecoder::saying("Harborline update"));
        pipeline.decoder.detected = Some("en".to_string());
        pipeline.decoder.probability = 0.3;
        pipeline
            .run(window(Channel::Mic, 0, "auto", speech_window()))
            .expect("first");
        pipeline.decoder.text = "ciao a tutti da Northwind".to_string();
        pipeline.decoder.detected = Some("it".to_string());
        pipeline.decoder.probability = 0.92;
        let second = pipeline
            .run(window(Channel::Mic, 30_000, "auto", speech_window()))
            .expect("second");
        pipeline.decoder.text = "il ledger-core e pronto".to_string();
        pipeline
            .run(window(Channel::Mic, 60_000, "auto", speech_window()))
            .expect("third");
        let languages: Vec<&str> = pipeline
            .decoder
            .calls
            .iter()
            .map(|(_, language)| language.as_str())
            .collect();
        assert_eq!(languages, ["auto", "auto", "it"]);
        assert_eq!(second.language.as_deref(), Some("it"));
    }

    #[test]
    fn a_hallucinated_line_on_noise_does_not_lock_english() {
        let mut pipeline = Pipeline::new(ScriptedDecoder::saying("Thank you."));
        pipeline.decoder.detected = Some("en".to_string());
        pipeline.decoder.probability = 0.99;
        let first = pipeline
            .run(window(Channel::Mic, 0, "auto", speech_window()))
            .expect("first");
        assert!(first.utterances.is_empty());
        assert_eq!(first.language, None);
    }

    #[test]
    fn a_span_the_model_doubts_does_not_lock_even_when_sure_of_the_language() {
        let mut pipeline =
            Pipeline::new(ScriptedDecoder::saying("some long noisy line here today"));
        pipeline.decoder.detected = Some("en".to_string());
        pipeline.decoder.probability = 0.99;
        pipeline.decoder.no_speech = 0.9;
        let output = pipeline
            .run(window(Channel::Mic, 0, "auto", speech_window()))
            .expect("run");
        assert_eq!(output.language, None);
    }

    #[test]
    fn an_explicit_language_is_reported_back() {
        let mut pipeline = Pipeline::new(ScriptedDecoder::saying("ciao"));
        let output = pipeline
            .run(window(Channel::Mic, 0, "it", speech_window()))
            .expect("run");
        assert_eq!(output.language.as_deref(), Some("it"));
    }

    #[test]
    fn an_explicit_language_overrides_detection() {
        let mut pipeline = Pipeline::new(ScriptedDecoder::saying("hello"));
        pipeline
            .run(window(Channel::Mic, 0, "en", speech_window()))
            .expect("run");
        assert_eq!(pipeline.decoder.calls[0].1, "en");
    }

    #[test]
    fn a_new_meeting_forgets_the_locked_language() {
        let mut pipeline = Pipeline::new(ScriptedDecoder::saying("uno"));
        pipeline
            .run(window(Channel::Mic, 0, "auto", speech_window()))
            .expect("first");
        pipeline
            .run(window(Channel::Mic, 30_000, "auto", speech_window()))
            .expect("second");
        pipeline.decoder.text = "nuova riunione".to_string();
        pipeline
            .run(window(Channel::Mic, 0, "auto", speech_window()))
            .expect("third");
        let last = pipeline.decoder.calls.last().expect("a call");
        assert_eq!(last.1, "auto");
    }

    #[test]
    fn a_repeated_line_is_dropped_and_a_new_meeting_may_say_it_again() {
        let mut pipeline = Pipeline::new(ScriptedDecoder::saying("Thanks for joining"));
        let first = pipeline
            .run(window(Channel::Mic, 0, "en", speech_window()))
            .expect("first");
        let second = pipeline
            .run(window(Channel::Mic, 30_000, "en", speech_window()))
            .expect("second");
        let restarted = pipeline
            .run(window(Channel::Mic, 0, "en", speech_window()))
            .expect("restart");
        assert_eq!(first.utterances.len(), 1);
        assert!(second.utterances.is_empty());
        assert_eq!(restarted.utterances.len(), 1);
    }

    #[test]
    fn the_call_leaking_into_the_mic_with_speakers_on_is_not_transcribed_twice() {
        let call: Vec<f32> = [silence(1.0), tone(3.0, 0.3), silence(1.0)]
            .into_iter()
            .flatten()
            .collect();
        let leak: Vec<f32> = call.iter().map(|sample| sample * 0.3).collect();
        let mut pipeline = Pipeline::new(ScriptedDecoder::saying("the call said this"));
        let heard = pipeline
            .run(window(Channel::System, 0, "en", call))
            .expect("call");
        let echoed = pipeline
            .run(window(Channel::Mic, 0, "en", leak))
            .expect("mic");
        assert_eq!(heard.utterances.len(), 1);
        assert!(echoed.utterances.is_empty());
        assert_eq!(pipeline.decoder.calls.len(), 1);
    }

    #[test]
    fn my_voice_in_a_quiet_call_is_transcribed() {
        let mut pipeline = Pipeline::new(ScriptedDecoder::saying("my turn"));
        pipeline
            .run(window(Channel::System, 0, "en", silence(5.0)))
            .expect("call");
        let mine = pipeline
            .run(window(Channel::Mic, 0, "en", speech_window()))
            .expect("mic");
        assert_eq!(mine.utterances.len(), 1);
    }

    #[test]
    fn a_decoder_failure_surfaces() {
        struct Broken;
        impl Decoder for Broken {
            fn decode(&mut self, _: &[f32], _: &str) -> Result<Decoded, String> {
                Err("the model could not decode".to_string())
            }
        }
        let mut pipeline = Pipeline::new(Broken);
        let result = pipeline.run(window(Channel::Mic, 0, "en", speech_window()));
        assert_eq!(result, Err("the model could not decode".to_string()));
    }
}
