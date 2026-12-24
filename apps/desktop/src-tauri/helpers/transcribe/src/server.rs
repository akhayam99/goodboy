use std::io::{self, Read, Write};
use std::path::Path;
use std::rc::Rc;

use crate::command::{CommandAnswer, CommandJob};
use crate::diarize::listener::{Heard, Listener, ListenerFault};
use crate::diarize::session::Embedder;
use crate::pipeline::{Decoder, Output, Pipeline, Window};
use crate::protocol::{read_request, write_response, Channel, FailureReason, Request, Response};

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Failure {
    pub reason: FailureReason,
    pub message: String,
}

impl Failure {
    pub fn new(reason: FailureReason, message: &str) -> Self {
        Failure {
            reason,
            message: message.to_string(),
        }
    }
}

pub trait Backend {
    fn load(&mut self, model_path: &str) -> Result<String, Failure>;

    fn transcribe(&mut self, window: Window) -> Result<Output, Failure>;

    fn command(&mut self, job: CommandJob) -> Result<CommandAnswer, Failure>;

    fn load_speaker(&mut self, model_path: &str, can_hear_room: bool) -> Result<String, Failure>;

    fn turns(&mut self) -> Result<Heard, Failure>;
}

pub type SpeakerLoader = Box<dyn Fn(&str) -> Result<Rc<dyn Embedder>, Failure>>;

pub struct PipelineBackend<D: Decoder, Load: Fn(&str) -> Result<D, Failure>> {
    load: Load,
    pipeline: Option<Pipeline<D>>,
    load_embedder: Option<SpeakerLoader>,
    listener: Option<Listener>,
}

impl<D: Decoder, Load: Fn(&str) -> Result<D, Failure>> PipelineBackend<D, Load> {
    pub fn new(load: Load) -> Self {
        PipelineBackend {
            load,
            pipeline: None,
            load_embedder: None,
            listener: None,
        }
    }

    pub fn with_speaker(mut self, loader: SpeakerLoader) -> Self {
        self.load_embedder = Some(loader);
        self
    }
}

fn name_of(model_path: &str) -> String {
    Path::new(model_path)
        .file_name()
        .map_or_else(String::new, |name| name.to_string_lossy().into_owned())
}

impl<D: Decoder, Load: Fn(&str) -> Result<D, Failure>> Backend for PipelineBackend<D, Load> {
    fn load(&mut self, model_path: &str) -> Result<String, Failure> {
        self.pipeline = None;
        let decoder = (self.load)(model_path)?;
        self.pipeline = Some(Pipeline::new(decoder));
        Ok(name_of(model_path))
    }

    fn transcribe(&mut self, window: Window) -> Result<Output, Failure> {
        let Some(pipeline) = self.pipeline.as_mut() else {
            return Err(Failure::new(
                FailureReason::NotLoaded,
                "no model is loaded yet",
            ));
        };
        let channel = window.channel;
        let is_heard = self
            .listener
            .as_ref()
            .is_some_and(|listener| channel == Channel::System || listener.is_hearing_mic());
        let heard = is_heard.then(|| (window.start_ms, window.samples.clone()));
        let output = pipeline
            .run(window)
            .map_err(|message| Failure::new(FailureReason::Decode, &message))?;
        if let (Some(listener), Some((start_ms, samples))) = (self.listener.as_mut(), heard) {
            match channel {
                Channel::System => listener.hear(start_ms, &samples, &output.utterances),
                Channel::Mic => listener.hear_mic(start_ms, &samples, &output.utterances),
            }
        }
        Ok(output)
    }

    fn command(&mut self, job: CommandJob) -> Result<CommandAnswer, Failure> {
        let Some(pipeline) = self.pipeline.as_mut() else {
            return Err(Failure::new(
                FailureReason::NotLoaded,
                "no model is loaded yet",
            ));
        };
        pipeline
            .run_command(&job)
            .map_err(|message| Failure::new(FailureReason::Decode, &message))
    }

    fn load_speaker(&mut self, model_path: &str, can_hear_room: bool) -> Result<String, Failure> {
        self.listener = None;
        let Some(loader) = self.load_embedder.as_ref() else {
            return Err(Failure::new(
                FailureReason::Unsupported,
                "this helper was built without the speaker model",
            ));
        };
        let embedder = loader(model_path)?;
        self.listener = Some(Listener::new(embedder, can_hear_room));
        Ok(name_of(model_path))
    }

    fn turns(&mut self) -> Result<Heard, Failure> {
        let Some(listener) = self.listener.as_mut() else {
            return Err(Failure::new(
                FailureReason::NotLoaded,
                "no speaker model is loaded yet",
            ));
        };
        listener.turns().map_err(|fault| match fault {
            ListenerFault::Embed(message) => Failure::new(FailureReason::Decode, &message),
        })
    }
}

fn failed(id: u64, failure: Failure) -> Response {
    Response::Failed {
        id,
        reason: failure.reason,
        message: failure.message,
    }
}

fn answer(request: Request, samples: Vec<f32>, backend: &mut impl Backend) -> Response {
    match request {
        Request::Load { id, model_path } => match backend.load(&model_path) {
            Ok(model) => Response::Loaded { id, model },
            Err(failure) => failed(id, failure),
        },
        Request::Transcribe {
            id,
            channel,
            start_ms,
            language,
            ..
        } => {
            let window = Window {
                channel,
                start_ms,
                language,
                samples,
            };
            match backend.transcribe(window) {
                Ok(output) => Response::Utterances {
                    id,
                    language: output.language,
                    utterances: output.utterances,
                },
                Err(failure) => failed(id, failure),
            }
        }
        Request::Command {
            id,
            language,
            vocabulary,
            words,
            offered,
            settled,
            is_partial,
            ..
        } => {
            let job = CommandJob {
                language,
                vocabulary,
                words,
                offered,
                settled,
                is_partial,
                samples,
            };
            match backend.command(job) {
                Ok(CommandAnswer {
                    text,
                    language,
                    probability,
                    settled,
                }) => Response::CommandText {
                    id,
                    text,
                    language,
                    language_probability: probability,
                    settled,
                },
                Err(failure) => failed(id, failure),
            }
        }
        Request::LoadSpeaker {
            id,
            model_path,
            can_hear_room,
        } => match backend.load_speaker(&model_path, can_hear_room) {
            Ok(model) => Response::SpeakerLoaded { id, model },
            Err(failure) => failed(id, failure),
        },
        Request::Turns { id } => match backend.turns() {
            Ok(Heard { turns, room }) => Response::Turns { id, turns, room },
            Err(failure) => failed(id, failure),
        },
        Request::Ping { id } | Request::Shutdown { id } => Response::Pong { id },
    }
}

pub fn serve(
    mut input: impl Read,
    mut output: impl Write,
    backend: &mut impl Backend,
) -> io::Result<()> {
    loop {
        let (request, samples) = match read_request(&mut input) {
            Ok(Some(frame)) => frame,
            Ok(None) => return Ok(()),
            Err(error) => {
                let refusal = Failure::new(FailureReason::BadRequest, &error.to_string());
                write_response(&mut output, &failed(0, refusal))?;
                return Err(error);
            }
        };
        let is_shutdown = matches!(request, Request::Shutdown { .. });
        write_response(&mut output, &answer(request, samples, backend))?;
        if is_shutdown {
            return Ok(());
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::pipeline::fake::ScriptedDecoder;
    use crate::protocol::{read_response, write_request, Channel};
    use crate::vad::test_support::{silence, tone};

    fn speech() -> Vec<f32> {
        [silence(1.0), tone(2.0, 0.3), silence(1.0)]
            .into_iter()
            .flatten()
            .collect()
    }

    fn transcribe_request(id: u64, samples: &[f32]) -> Request {
        Request::Transcribe {
            id,
            channel: Channel::Mic,
            start_ms: 0,
            language: "en".to_string(),
            sample_count: samples.len() as u32,
        }
    }

    fn run(requests: &[(Request, Vec<f32>)], backend: &mut impl Backend) -> Vec<Response> {
        let mut input = Vec::new();
        for (request, samples) in requests {
            write_request(&mut input, request, samples).expect("write");
        }
        let mut output = Vec::new();
        serve(input.as_slice(), &mut output, backend).expect("serve");
        let mut reader = output.as_slice();
        let mut responses = Vec::new();
        while let Some(response) = read_response(&mut reader).expect("read") {
            responses.push(response);
        }
        responses
    }

    fn fake_backend() -> impl Backend {
        PipelineBackend::new(|_: &str| Ok(ScriptedDecoder::saying("hello from Northwind")))
    }

    #[test]
    fn a_window_before_a_load_is_refused() {
        let samples = speech();
        let responses = run(
            &[(transcribe_request(1, &samples), samples)],
            &mut fake_backend(),
        );
        assert!(matches!(
            responses[0],
            Response::Failed {
                id: 1,
                reason: FailureReason::NotLoaded,
                ..
            }
        ));
    }

    #[test]
    fn a_load_then_a_window_answers_with_utterances() {
        let samples = speech();
        let responses = run(
            &[
                (
                    Request::Load {
                        id: 1,
                        model_path: "/models/ggml-test.bin".to_string(),
                    },
                    Vec::new(),
                ),
                (transcribe_request(2, &samples), samples),
                (Request::Ping { id: 3 }, Vec::new()),
            ],
            &mut fake_backend(),
        );
        assert_eq!(
            responses[0],
            Response::Loaded {
                id: 1,
                model: "ggml-test.bin".to_string()
            }
        );
        match &responses[1] {
            Response::Utterances { id, utterances, .. } => {
                assert_eq!(*id, 2);
                assert_eq!(utterances.len(), 1);
                assert_eq!(utterances[0].text, "hello from Northwind");
            }
            other => panic!("unexpected {other:?}"),
        }
        assert_eq!(responses[2], Response::Pong { id: 3 });
    }

    #[test]
    fn a_bad_model_is_reported_with_its_reason() {
        let mut backend = PipelineBackend::new(|_: &str| -> Result<ScriptedDecoder, Failure> {
            Err(Failure::new(
                FailureReason::BadModel,
                "the model is truncated",
            ))
        });
        let responses = run(
            &[(
                Request::Load {
                    id: 9,
                    model_path: "/models/x.bin".to_string(),
                },
                Vec::new(),
            )],
            &mut backend,
        );
        assert_eq!(
            responses[0],
            Response::Failed {
                id: 9,
                reason: FailureReason::BadModel,
                message: "the model is truncated".to_string()
            }
        );
    }

    #[test]
    fn a_failed_reload_leaves_no_stale_model() {
        let mut backend = PipelineBackend::new(|path: &str| {
            if path.ends_with("good.bin") {
                return Ok(ScriptedDecoder::saying("fine"));
            }
            Err(Failure::new(FailureReason::BadModel, "bad"))
        });
        let samples = speech();
        let responses = run(
            &[
                (
                    Request::Load {
                        id: 1,
                        model_path: "/m/good.bin".to_string(),
                    },
                    Vec::new(),
                ),
                (
                    Request::Load {
                        id: 2,
                        model_path: "/m/bad.bin".to_string(),
                    },
                    Vec::new(),
                ),
                (transcribe_request(3, &samples), samples),
            ],
            &mut backend,
        );
        assert!(matches!(
            responses[2],
            Response::Failed {
                reason: FailureReason::NotLoaded,
                ..
            }
        ));
    }

    struct ByPeak;

    impl Embedder for ByPeak {
        fn embed(&self, samples: &[f32]) -> Result<Vec<f32>, crate::diarize::session::EmbedError> {
            let peak = samples
                .iter()
                .fold(0.0_f32, |top, value| top.max(value.abs()));
            if peak > 0.2 {
                return Ok(vec![1.0, 0.0]);
            }
            Ok(vec![0.0, 1.0])
        }
    }

    struct Numbered {
        said: usize,
    }

    impl Decoder for Numbered {
        fn decode(&mut self, samples: &[f32], _: &str) -> Result<crate::pipeline::Decoded, String> {
            self.said += 1;
            Ok(crate::pipeline::Decoded {
                segments: vec![crate::pipeline::DecodedSegment {
                    start_ms: 0,
                    end_ms: samples.len() as u64 / 16,
                    text: format!("line number {} from Harborline", self.said),
                    no_speech: 0.0,
                    log_probability: 0.0,
                }],
            })
        }
    }

    fn speaker_backend() -> impl Backend {
        PipelineBackend::new(|_: &str| Ok(Numbered { said: 0 }))
            .with_speaker(Box::new(|_: &str| Ok(Rc::new(ByPeak) as Rc<dyn Embedder>)))
    }

    fn call_window(id: u64, channel: Channel, start_ms: u64, level: f32) -> (Request, Vec<f32>) {
        let samples: Vec<f32> = [silence(1.0), tone(3.0, level), silence(1.0)]
            .into_iter()
            .flatten()
            .collect();
        let request = Request::Transcribe {
            id,
            channel,
            start_ms,
            language: "en".to_string(),
            sample_count: samples.len() as u32,
        };
        (request, samples)
    }

    fn load_both() -> Vec<(Request, Vec<f32>)> {
        load_both_with(true)
    }

    fn load_both_with(can_hear_room: bool) -> Vec<(Request, Vec<f32>)> {
        vec![
            (
                Request::Load {
                    id: 1,
                    model_path: "/m/ggml.bin".to_string(),
                },
                Vec::new(),
            ),
            (
                Request::LoadSpeaker {
                    id: 2,
                    model_path: "/m/voxceleb_resnet34.onnx".to_string(),
                    can_hear_room,
                },
                Vec::new(),
            ),
        ]
    }

    #[test]
    fn system_windows_are_heard_and_the_turns_come_back_on_request() {
        let mut requests = load_both();
        for (index, level) in [0.5, 0.1, 0.5, 0.1, 0.5].into_iter().enumerate() {
            requests.push(call_window(
                10 + index as u64,
                Channel::System,
                index as u64 * 20_000,
                level,
            ));
        }
        requests.push((Request::Turns { id: 99 }, Vec::new()));
        let responses = run(&requests, &mut speaker_backend());
        assert_eq!(
            responses[1],
            Response::SpeakerLoaded {
                id: 2,
                model: "voxceleb_resnet34.onnx".to_string()
            }
        );
        match responses.last() {
            Some(Response::Turns {
                id: 99,
                turns,
                room,
            }) => {
                let speakers: Vec<u8> = turns.iter().map(|turn| turn.speaker).collect();
                assert_eq!(speakers, [0, 1, 0, 1, 0]);
                assert!(room.is_empty());
            }
            other => panic!("unexpected {other:?}"),
        }
    }

    #[test]
    fn a_mic_with_one_voice_gives_no_turns_and_no_room() {
        let mut requests = load_both();
        for index in 0..5_u64 {
            requests.push(call_window(10 + index, Channel::Mic, index * 20_000, 0.5));
        }
        requests.push((Request::Turns { id: 99 }, Vec::new()));
        let responses = run(&requests, &mut speaker_backend());
        assert_eq!(
            responses.last(),
            Some(&Response::Turns {
                id: 99,
                turns: Vec::new(),
                room: Vec::new()
            })
        );
    }

    #[test]
    fn a_voice_on_the_mic_that_is_not_the_owner_comes_back_as_room() {
        let mut requests = load_both();
        let levels = [0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.1, 0.1];
        for (index, level) in levels.into_iter().enumerate() {
            requests.push(call_window(
                10 + index as u64,
                Channel::Mic,
                index as u64 * 20_000,
                level,
            ));
        }
        requests.push((Request::Turns { id: 99 }, Vec::new()));
        let responses = run(&requests, &mut speaker_backend());
        match responses.last() {
            Some(Response::Turns { turns, room, .. }) => {
                assert!(turns.is_empty());
                assert_eq!(room.len(), 2);
                assert!(room.iter().all(|turn| turn.start_ms >= 160_000));
            }
            other => panic!("unexpected {other:?}"),
        }
    }

    #[test]
    fn a_paused_mic_arrives_as_silence_and_is_never_heard_as_room() {
        let mut requests = load_both_with(true);
        let levels = [0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.0, 0.0, 0.0, 0.0];
        for (index, level) in levels.into_iter().enumerate() {
            requests.push(call_window(
                10 + index as u64,
                Channel::Mic,
                index as u64 * 20_000,
                level,
            ));
        }
        requests.push((Request::Turns { id: 99 }, Vec::new()));
        let responses = run(&requests, &mut speaker_backend());
        assert_eq!(
            responses.last(),
            Some(&Response::Turns {
                id: 99,
                turns: Vec::new(),
                room: Vec::new()
            })
        );
    }

    #[test]
    fn a_voice_on_the_mic_is_not_heard_unless_the_app_asked_for_the_room() {
        let mut requests = load_both_with(false);
        let levels = [0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.1, 0.1];
        for (index, level) in levels.into_iter().enumerate() {
            requests.push(call_window(
                10 + index as u64,
                Channel::Mic,
                index as u64 * 20_000,
                level,
            ));
        }
        requests.push((Request::Turns { id: 99 }, Vec::new()));
        let responses = run(&requests, &mut speaker_backend());
        assert_eq!(
            responses.last(),
            Some(&Response::Turns {
                id: 99,
                turns: Vec::new(),
                room: Vec::new()
            })
        );
    }

    #[test]
    fn turns_before_a_speaker_load_are_refused() {
        let responses = run(
            &[(Request::Turns { id: 1 }, Vec::new())],
            &mut speaker_backend(),
        );
        assert!(matches!(
            responses[0],
            Response::Failed {
                reason: FailureReason::NotLoaded,
                ..
            }
        ));
    }

    #[test]
    fn a_helper_without_the_speaker_model_says_unsupported() {
        let responses = run(
            &[(
                Request::LoadSpeaker {
                    id: 1,
                    model_path: "/m/x.onnx".to_string(),
                    can_hear_room: false,
                },
                Vec::new(),
            )],
            &mut fake_backend(),
        );
        assert!(matches!(
            responses[0],
            Response::Failed {
                reason: FailureReason::Unsupported,
                ..
            }
        ));
    }

    #[test]
    fn a_failed_speaker_load_leaves_the_engine_working_and_the_speakers_off() {
        let mut backend =
            PipelineBackend::new(|_: &str| Ok(ScriptedDecoder::saying("hello from Northwind")))
                .with_speaker(Box::new(|_: &str| {
                    Err(Failure::new(FailureReason::BadModel, "not an onnx file"))
                }));
        let samples = speech();
        let mut requests = load_both();
        requests.push((transcribe_request(3, &samples), samples));
        requests.push((Request::Turns { id: 4 }, Vec::new()));
        let responses = run(&requests, &mut backend);
        assert!(matches!(
            responses[1],
            Response::Failed {
                reason: FailureReason::BadModel,
                ..
            }
        ));
        assert!(matches!(responses[2], Response::Utterances { .. }));
        assert!(matches!(
            responses[3],
            Response::Failed {
                reason: FailureReason::NotLoaded,
                ..
            }
        ));
    }

    fn command_request(id: u64, language: &str, samples: &[f32]) -> Request {
        Request::Command {
            id,
            language: language.to_string(),
            sample_count: samples.len() as u32,
            vocabulary: vec!["ledger-core".to_string()],
            words: std::collections::BTreeMap::new(),
            offered: Vec::new(),
            settled: None,
            is_partial: false,
        }
    }

    fn spoken() -> Vec<f32> {
        [silence(0.2), tone(1.0, 0.3), silence(0.2)]
            .into_iter()
            .flatten()
            .collect()
    }

    #[test]
    fn a_command_before_a_load_is_refused() {
        let samples = spoken();
        let responses = run(
            &[(command_request(1, "en", &samples), samples)],
            &mut fake_backend(),
        );
        assert!(matches!(
            responses[0],
            Response::Failed {
                id: 1,
                reason: FailureReason::NotLoaded,
                ..
            }
        ));
    }

    #[test]
    fn a_command_answers_with_its_text_and_id_and_repeats_are_not_dropped() {
        let samples = spoken();
        let mut requests = vec![(
            Request::Load {
                id: 1,
                model_path: "/models/ggml-test.bin".to_string(),
            },
            Vec::new(),
        )];
        for id in [2, 3] {
            requests.push((command_request(id, "it", &samples), samples.clone()));
        }
        let responses = run(&requests, &mut fake_backend());
        for (index, id) in [(1, 2_u64), (2, 3_u64)] {
            assert_eq!(
                responses[index],
                Response::CommandText {
                    id,
                    text: "hello from Northwind".to_string(),
                    language: Some("it".to_string()),
                    language_probability: 1.0,
                    settled: None,
                }
            );
        }
    }

    #[test]
    fn a_command_over_silence_answers_empty_text() {
        let samples = silence(1.0);
        let responses = run(
            &[
                (
                    Request::Load {
                        id: 1,
                        model_path: "/m/x.bin".to_string(),
                    },
                    Vec::new(),
                ),
                (command_request(2, "auto", &samples), samples),
            ],
            &mut fake_backend(),
        );
        assert_eq!(
            responses[1],
            Response::CommandText {
                id: 2,
                text: String::new(),
                language: None,
                language_probability: 0.0,
                settled: None,
            }
        );
    }

    #[test]
    fn a_shutdown_answers_and_ends_the_loop() {
        let responses = run(
            &[
                (Request::Shutdown { id: 1 }, Vec::new()),
                (Request::Ping { id: 2 }, Vec::new()),
            ],
            &mut fake_backend(),
        );
        assert_eq!(responses, vec![Response::Pong { id: 1 }]);
    }

    #[test]
    fn garbage_gets_a_bad_request_answer_and_an_error() {
        let mut input = 5_u32.to_le_bytes().to_vec();
        input.extend_from_slice(b"nope!");
        let mut output = Vec::new();
        let result = serve(input.as_slice(), &mut output, &mut fake_backend());
        assert!(result.is_err());
        let response = read_response(&mut output.as_slice())
            .expect("read")
            .expect("a response");
        assert!(matches!(
            response,
            Response::Failed {
                reason: FailureReason::BadRequest,
                ..
            }
        ));
    }
}
