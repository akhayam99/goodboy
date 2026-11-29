use std::io::{self, Read, Write};
use std::path::Path;

use crate::pipeline::{Decoder, Output, Pipeline, Window};
use crate::protocol::{read_request, write_response, FailureReason, Request, Response};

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
}

pub struct PipelineBackend<D: Decoder, Load: Fn(&str) -> Result<D, Failure>> {
    load: Load,
    pipeline: Option<Pipeline<D>>,
}

impl<D: Decoder, Load: Fn(&str) -> Result<D, Failure>> PipelineBackend<D, Load> {
    pub fn new(load: Load) -> Self {
        PipelineBackend {
            load,
            pipeline: None,
        }
    }
}

impl<D: Decoder, Load: Fn(&str) -> Result<D, Failure>> Backend for PipelineBackend<D, Load> {
    fn load(&mut self, model_path: &str) -> Result<String, Failure> {
        self.pipeline = None;
        let decoder = (self.load)(model_path)?;
        self.pipeline = Some(Pipeline::new(decoder));
        let name = Path::new(model_path)
            .file_name()
            .map_or_else(String::new, |name| name.to_string_lossy().into_owned());
        Ok(name)
    }

    fn transcribe(&mut self, window: Window) -> Result<Output, Failure> {
        let Some(pipeline) = self.pipeline.as_mut() else {
            return Err(Failure::new(
                FailureReason::NotLoaded,
                "no model is loaded yet",
            ));
        };
        pipeline
            .run(window)
            .map_err(|message| Failure::new(FailureReason::Decode, &message))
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
