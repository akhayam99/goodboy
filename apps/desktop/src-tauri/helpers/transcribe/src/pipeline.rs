use std::collections::HashMap;
use std::time::{Duration, Instant};

use crate::command::{answer_command, CommandAnswer, CommandJob};
use crate::echo::EchoGate;
use crate::guard::{Guard, NO_SPEECH_LIMIT};
use crate::language_lock::{LanguageLock, Observation};
use crate::prior::Prior;
use crate::protocol::{Channel, Utterance};
use crate::vad::{frame_levels, speech_spans, Span, SAMPLE_RATE};

pub const AUTO_LANGUAGE: &str = "auto";
pub const CONTEXT_SAMPLES: usize = 30 * SAMPLE_RATE;
pub const COMMAND_REST: Duration = Duration::from_secs(180);
const FRAME_MS: u64 = 20;
const SAMPLES_PER_MS: usize = SAMPLE_RATE / 1_000;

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
    pub log_probability: f32,
}

#[derive(Debug, Clone, PartialEq)]
pub struct Decoded {
    pub segments: Vec<DecodedSegment>,
}

#[derive(Debug, Clone, PartialEq)]
pub struct Guess {
    pub language: String,
    pub probability: f32,
}

pub struct CommandDecode<'a> {
    pub samples: &'a [f32],
    pub language: &'a str,
    pub prompt: &'a str,
    pub audio_ctx: i32,
    pub max_tokens: i32,
}

pub trait Decoder {
    fn detect(&mut self, _samples: &[f32]) -> Option<Guess> {
        None
    }

    fn decode_command(&mut self, job: &CommandDecode) -> Result<Decoded, String> {
        self.decode(job.samples, job.language)
    }

    fn command_guesses(&mut self, _samples: &[f32]) -> Option<Vec<Guess>> {
        None
    }

    fn decode(&mut self, samples: &[f32], language: &str) -> Result<Decoded, String>;
}

#[derive(Debug, Clone, PartialEq)]
pub struct Output {
    pub language: Option<String>,
    pub utterances: Vec<Utterance>,
}

#[derive(Default)]
struct Listener {
    heard: Vec<f32>,
    lock: LanguageLock,
}

struct Spoken {
    utterances: Vec<Utterance>,
    is_heard: bool,
}

fn keep_recent(samples: &mut Vec<f32>) {
    if samples.len() > CONTEXT_SAMPLES {
        samples.drain(..samples.len() - CONTEXT_SAMPLES);
    }
}

pub struct Pipeline<D: Decoder> {
    decoder: D,
    gate: EchoGate,
    guard: Guard,
    listeners: HashMap<Channel, Listener>,
    last_start: HashMap<Channel, u64>,
    command_prior: Prior,
    last_command: Option<Instant>,
}

impl<D: Decoder> Pipeline<D> {
    pub fn new(decoder: D) -> Self {
        Pipeline {
            decoder,
            gate: EchoGate::default(),
            guard: Guard::default(),
            listeners: HashMap::new(),
            last_start: HashMap::new(),
            command_prior: Prior::default(),
            last_command: None,
        }
    }

    pub fn run_command(&mut self, job: &CommandJob) -> Result<CommandAnswer, String> {
        self.run_command_at(job, Instant::now())
    }

    pub fn run_command_at(
        &mut self,
        job: &CommandJob,
        now: Instant,
    ) -> Result<CommandAnswer, String> {
        let is_rested = self
            .last_command
            .is_some_and(|last| now.saturating_duration_since(last) >= COMMAND_REST);
        if is_rested {
            self.command_prior.rest();
        }
        self.last_command = Some(now);
        answer_command(&mut self.decoder, &mut self.command_prior, job)
    }

    fn begin_if_new_meeting(&mut self, channel: Channel, start_ms: u64) {
        let is_new = self
            .last_start
            .get(&channel)
            .is_some_and(|last| start_ms <= *last);
        if is_new {
            self.gate.reset();
            self.guard.reset();
            self.listeners.clear();
            self.last_start.clear();
        }
        self.last_start.insert(channel, start_ms);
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

    fn guess_of(&mut self, window: &Window, spans: &[Span]) -> Option<Guess> {
        let listener = self.listeners.entry(window.channel).or_default();
        let mut context = listener.heard.clone();
        for span in spans {
            let to = span.end_sample(window.samples.len());
            context.extend_from_slice(&window.samples[span.start_sample().min(to)..to]);
        }
        keep_recent(&mut context);
        self.decoder.detect(&context)
    }

    fn language_of(&self, channel: Channel, guess: Option<&Guess>) -> String {
        let locked = self
            .listeners
            .get(&channel)
            .and_then(|listener| listener.lock.language());
        if let Some(language) = locked {
            return language.to_string();
        }
        guess.map_or_else(|| AUTO_LANGUAGE.to_string(), |guess| guess.language.clone())
    }

    fn decode_span(
        &mut self,
        window: &Window,
        span: &Span,
        language: &str,
    ) -> Result<Spoken, String> {
        let from = span.start_sample();
        let to = span.end_sample(window.samples.len());
        let decoded = self.decoder.decode(&window.samples[from..to], language)?;
        let offset = span.start_ms();
        let is_clear = decoded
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
        Ok(Spoken {
            is_heard: is_clear && !utterances.is_empty(),
            utterances,
        })
    }

    fn remember(&mut self, channel: Channel, heard: Vec<f32>, guess: Option<Guess>) {
        let listener = self.listeners.entry(channel).or_default();
        let is_speech = !heard.is_empty();
        listener.heard.extend(heard);
        keep_recent(&mut listener.heard);
        let Some(guess) = guess else {
            return;
        };
        listener.lock.observe(&Observation {
            language: Some(guess.language),
            probability: guess.probability,
            speech_ms: (listener.heard.len() / SAMPLES_PER_MS) as u64,
            is_speech,
        });
    }

    pub fn run(&mut self, window: Window) -> Result<Output, String> {
        self.begin_if_new_meeting(window.channel, window.start_ms);
        let levels = frame_levels(&window.samples);
        if window.channel == Channel::System {
            self.gate
                .record_system((window.start_ms / FRAME_MS) as usize, &levels);
        }
        let spans: Vec<Span> = speech_spans(&window.samples)
            .into_iter()
            .filter(|span| !self.is_echo(&window, &levels, span))
            .collect();
        let is_auto = window.language == AUTO_LANGUAGE;
        let guess = (is_auto && !spans.is_empty())
            .then(|| self.guess_of(&window, &spans))
            .flatten();
        let language = match is_auto {
            true => self.language_of(window.channel, guess.as_ref()),
            false => window.language.clone(),
        };
        let mut utterances = Vec::new();
        let mut heard = Vec::new();
        for span in &spans {
            let spoken = self.decode_span(&window, span, &language)?;
            if spoken.is_heard {
                let to = span.end_sample(window.samples.len());
                heard.extend_from_slice(&window.samples[span.start_sample().min(to)..to]);
            }
            utterances.extend(spoken.utterances);
        }
        self.remember(window.channel, heard, guess);
        let language = match is_auto {
            true => self
                .listeners
                .get(&window.channel)
                .and_then(|listener| listener.lock.language())
                .map(str::to_string),
            false => Some(window.language),
        };
        Ok(Output {
            language,
            utterances,
        })
    }
}

#[cfg(test)]
pub mod fake {
    use super::{Decoded, DecodedSegment, Decoder, Guess};

    pub struct ScriptedDecoder {
        pub calls: Vec<(usize, String)>,
        pub detections: Vec<usize>,
        pub detected: Option<String>,
        pub probability: f32,
        pub text: String,
        pub no_speech: f32,
    }

    impl ScriptedDecoder {
        pub fn saying(text: &str) -> Self {
            ScriptedDecoder {
                calls: Vec::new(),
                detections: Vec::new(),
                detected: Some("it".to_string()),
                probability: 0.95,
                text: text.to_string(),
                no_speech: 0.0,
            }
        }
    }

    impl Decoder for ScriptedDecoder {
        fn detect(&mut self, samples: &[f32]) -> Option<Guess> {
            self.detections.push(samples.len());
            self.detected.clone().map(|language| Guess {
                language,
                probability: self.probability,
            })
        }

        fn decode(&mut self, samples: &[f32], language: &str) -> Result<Decoded, String> {
            self.calls.push((samples.len(), language.to_string()));
            Ok(Decoded {
                segments: vec![DecodedSegment {
                    start_ms: 0,
                    end_ms: (samples.len() as u64 * 1_000) / 16_000,
                    text: self.text.clone(),
                    no_speech: self.no_speech,
                    log_probability: 0.0,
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

    fn long_speech_window() -> Vec<f32> {
        [silence(1.0), tone(8.0, 0.3), silence(1.0)]
            .into_iter()
            .flatten()
            .collect()
    }

    fn languages_of(decoder: &ScriptedDecoder) -> Vec<&str> {
        decoder
            .calls
            .iter()
            .map(|(_, language)| language.as_str())
            .collect()
    }

    struct Bilingual {
        detected: &'static str,
    }

    impl Decoder for Bilingual {
        fn decode(&mut self, _: &[f32], language: &str) -> Result<Decoded, String> {
            Ok(Decoded {
                segments: vec![DecodedSegment {
                    start_ms: 0,
                    end_ms: 500,
                    text: format!("open Northwind in {language}"),
                    no_speech: 0.0,
                    log_probability: 0.0,
                }],
            })
        }

        fn command_guesses(&mut self, _: &[f32]) -> Option<Vec<Guess>> {
            Some(vec![Guess {
                language: self.detected.to_string(),
                probability: 0.9,
            }])
        }
    }

    fn settled_after(gap: Duration) -> Option<String> {
        let mut pipeline = Pipeline::new(Bilingual { detected: "en" });
        let job = CommandJob {
            language: AUTO_LANGUAGE.to_string(),
            vocabulary: Vec::new(),
            words: Default::default(),
            offered: Vec::new(),
            settled: None,
            is_partial: false,
            samples: speech_window(),
        };
        let start = Instant::now();
        pipeline.run_command_at(&job, start).expect("first");
        pipeline.decoder.detected = "it";
        pipeline
            .run_command_at(&job, start + gap)
            .expect("second")
            .settled
    }

    #[test]
    fn a_new_conversation_after_a_rest_does_not_start_on_the_old_language() {
        assert_eq!(settled_after(Duration::from_secs(5)).as_deref(), Some("en"));
        assert_eq!(settled_after(COMMAND_REST).as_deref(), Some("it"));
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
    fn a_long_speech_window_locks_its_language_and_one_odd_window_keeps_it() {
        let mut pipeline = Pipeline::new(ScriptedDecoder::saying("uno"));
        let first = pipeline
            .run(window(Channel::Mic, 0, "auto", long_speech_window()))
            .expect("first");
        pipeline.decoder.text = "due".to_string();
        pipeline.decoder.detected = Some("en".to_string());
        let second = pipeline
            .run(window(Channel::Mic, 30_000, "auto", long_speech_window()))
            .expect("second");
        assert_eq!(languages_of(&pipeline.decoder), ["it", "it"]);
        assert_eq!(first.language.as_deref(), Some("it"));
        assert_eq!(second.language.as_deref(), Some("it"));
    }

    #[test]
    fn a_short_english_reply_first_does_not_lock_an_italian_meeting_on_english() {
        let mut pipeline = Pipeline::new(ScriptedDecoder::saying("Got it"));
        pipeline.decoder.detected = Some("en".to_string());
        pipeline.decoder.probability = 0.99;
        let reply = pipeline
            .run(window(Channel::Mic, 0, "auto", speech_window()))
            .expect("reply");
        pipeline.decoder.text = "allora apriamo la card di Harborline".to_string();
        pipeline.decoder.detected = Some("it".to_string());
        pipeline.decoder.probability = 0.93;
        let meeting = pipeline
            .run(window(Channel::Mic, 30_000, "auto", long_speech_window()))
            .expect("meeting");
        assert_eq!(reply.language, None);
        assert_eq!(languages_of(&pipeline.decoder), ["en", "it"]);
        assert_eq!(meeting.language.as_deref(), Some("it"));
    }

    #[test]
    fn detection_hears_the_speech_of_earlier_windows() {
        let mut pipeline = Pipeline::new(ScriptedDecoder::saying("uno"));
        pipeline.decoder.detected = None;
        pipeline
            .run(window(Channel::Mic, 0, "auto", speech_window()))
            .expect("first");
        pipeline.decoder.text = "due".to_string();
        pipeline
            .run(window(Channel::Mic, 30_000, "auto", speech_window()))
            .expect("second");
        let detections = &pipeline.decoder.detections;
        assert_eq!(detections.len(), 2);
        assert!(detections[1] >= detections[0] * 2);
        assert!(detections[1] <= CONTEXT_SAMPLES);
        assert_eq!(languages_of(&pipeline.decoder), ["auto", "auto"]);
    }

    #[test]
    fn a_doubtful_first_window_does_not_lock_the_language() {
        let mut pipeline = Pipeline::new(ScriptedDecoder::saying("Harborline update"));
        pipeline.decoder.detected = Some("en".to_string());
        pipeline.decoder.probability = 0.3;
        let first = pipeline
            .run(window(Channel::Mic, 0, "auto", long_speech_window()))
            .expect("first");
        pipeline.decoder.text = "ciao a tutti da Northwind".to_string();
        pipeline.decoder.detected = Some("it".to_string());
        pipeline.decoder.probability = 0.92;
        let second = pipeline
            .run(window(Channel::Mic, 30_000, "auto", long_speech_window()))
            .expect("second");
        assert_eq!(first.language, None);
        assert_eq!(second.language.as_deref(), Some("it"));
    }

    #[test]
    fn two_sure_windows_in_another_language_move_the_lock() {
        let mut pipeline = Pipeline::new(ScriptedDecoder::saying("primo"));
        pipeline
            .run(window(Channel::Mic, 0, "auto", long_speech_window()))
            .expect("italian");
        pipeline.decoder.detected = Some("en".to_string());
        let mut last = None;
        for index in 1..3 {
            pipeline.decoder.text = format!("english line {index}");
            last = pipeline
                .run(window(
                    Channel::Mic,
                    index * 30_000,
                    "auto",
                    long_speech_window(),
                ))
                .expect("english")
                .language;
        }
        assert_eq!(last.as_deref(), Some("en"));
    }

    #[test]
    fn each_channel_keeps_its_own_language() {
        let mut pipeline = Pipeline::new(ScriptedDecoder::saying("ciao da Acme"));
        let mine = pipeline
            .run(window(Channel::Mic, 0, "auto", long_speech_window()))
            .expect("mic");
        pipeline.decoder.text = "hello from Cascadia".to_string();
        pipeline.decoder.detected = Some("en".to_string());
        let theirs = pipeline
            .run(window(Channel::System, 0, "auto", long_speech_window()))
            .expect("call");
        assert_eq!(mine.language.as_deref(), Some("it"));
        assert_eq!(theirs.language.as_deref(), Some("en"));
    }

    #[test]
    fn a_hallucinated_line_on_noise_does_not_lock_english() {
        let mut pipeline = Pipeline::new(ScriptedDecoder::saying("Thank you."));
        pipeline.decoder.detected = Some("en".to_string());
        pipeline.decoder.probability = 0.99;
        let first = pipeline
            .run(window(Channel::Mic, 0, "auto", long_speech_window()))
            .expect("first");
        assert!(first.utterances.is_empty());
        assert_eq!(first.language, None);
    }

    #[test]
    fn a_window_the_model_doubts_does_not_lock_even_when_sure_of_the_language() {
        let mut pipeline =
            Pipeline::new(ScriptedDecoder::saying("some long noisy line here today"));
        pipeline.decoder.detected = Some("en".to_string());
        pipeline.decoder.probability = 0.99;
        pipeline.decoder.no_speech = 0.9;
        let output = pipeline
            .run(window(Channel::Mic, 0, "auto", long_speech_window()))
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
    fn an_explicit_language_skips_detection() {
        let mut pipeline = Pipeline::new(ScriptedDecoder::saying("hello"));
        pipeline
            .run(window(Channel::Mic, 0, "en", speech_window()))
            .expect("run");
        assert_eq!(pipeline.decoder.calls[0].1, "en");
        assert!(pipeline.decoder.detections.is_empty());
    }

    #[test]
    fn a_new_meeting_forgets_the_locked_language() {
        let mut pipeline = Pipeline::new(ScriptedDecoder::saying("uno"));
        pipeline
            .run(window(Channel::Mic, 0, "auto", long_speech_window()))
            .expect("first");
        pipeline.decoder.text = "new meeting".to_string();
        pipeline.decoder.detected = Some("en".to_string());
        pipeline.decoder.probability = 0.6;
        pipeline
            .run(window(Channel::Mic, 0, "auto", long_speech_window()))
            .expect("second");
        let last = pipeline.decoder.calls.last().expect("a call");
        assert_eq!(last.1, "en");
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
