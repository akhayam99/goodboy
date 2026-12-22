use std::io::{self, Read, Write};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::mpsc::{self, Receiver, Sender};
use std::sync::{Arc, Mutex};

use crate::protocol::{
    read_request, write_response, FailureReason, Request, Response, PIECE_SAMPLES, SAMPLE_RATE,
};
use crate::speak::{speak, Engine, SpeakError};

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Failure {
    pub reason: FailureReason,
    pub message: String,
}

impl Failure {
    pub fn new(reason: FailureReason, message: &str) -> Self {
        Self {
            reason,
            message: message.to_string(),
        }
    }
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Paths {
    pub model: String,
    pub tokenizer: String,
    pub voice: String,
}

enum Job {
    Load {
        id: u64,
        paths: Paths,
    },
    Say {
        id: u64,
        language: String,
        text: String,
        should_stop: Arc<AtomicBool>,
    },
    Shutdown {
        id: u64,
    },
    Broken {
        message: String,
    },
}

struct Line {
    id: u64,
    language: String,
    text: String,
}

struct Running {
    id: u64,
    should_stop: Arc<AtomicBool>,
}

type Shared<W> = Arc<Mutex<W>>;

fn send<W: Write>(output: &Shared<W>, response: &Response, samples: &[f32]) -> io::Result<()> {
    let mut output = output
        .lock()
        .map_err(|_| io::Error::other("the output is poisoned"))?;
    write_response(&mut *output, response, samples)
}

fn hush(latest: &Option<Running>) {
    if let Some(running) = latest {
        running.should_stop.store(true, Ordering::Relaxed);
    }
}

fn listen<W: Write>(mut input: impl Read, output: Shared<W>, jobs: Sender<Job>) {
    let mut latest: Option<Running> = None;
    loop {
        let job = match read_request(&mut input) {
            Ok(Some(Request::Ping { id })) => {
                if send(&output, &Response::Pong { id }, &[]).is_err() {
                    hush(&latest);
                    return;
                }
                continue;
            }
            Ok(Some(Request::Stop { id })) => {
                if let Some(running) = latest.as_ref().filter(|running| running.id == id) {
                    running.should_stop.store(true, Ordering::Relaxed);
                }
                continue;
            }
            Ok(Some(Request::Say { id, language, text })) => {
                hush(&latest);
                let should_stop = Arc::new(AtomicBool::new(false));
                latest = Some(Running {
                    id,
                    should_stop: Arc::clone(&should_stop),
                });
                Job::Say {
                    id,
                    language,
                    text,
                    should_stop,
                }
            }
            Ok(Some(Request::Load {
                id,
                model_path,
                tokenizer_path,
                voice_path,
            })) => Job::Load {
                id,
                paths: Paths {
                    model: model_path,
                    tokenizer: tokenizer_path,
                    voice: voice_path,
                },
            },
            Ok(Some(Request::Shutdown { id })) => {
                hush(&latest);
                Job::Shutdown { id }
            }
            Ok(None) => {
                hush(&latest);
                return;
            }
            Err(error) => {
                hush(&latest);
                Job::Broken {
                    message: error.to_string(),
                }
            }
        };
        let is_last = matches!(job, Job::Shutdown { .. } | Job::Broken { .. });
        if jobs.send(job).is_err() || is_last {
            return;
        }
    }
}

fn failed(id: u64, failure: Failure) -> Response {
    Response::Failed {
        id,
        reason: failure.reason,
        message: failure.message,
    }
}

fn say<E: Engine, W: Write + Send>(
    engine: &E,
    output: &Shared<W>,
    line: &Line,
    should_stop: &AtomicBool,
) -> io::Result<()> {
    let id = line.id;
    let spoken = speak(
        engine,
        &line.text,
        &line.language,
        should_stop,
        &mut |sequence, samples: &[f32]| {
            let header = Response::Audio {
                id,
                sequence,
                sample_count: samples.len() as u32,
            };
            send(output, &header, samples)
        },
    );
    let response = match spoken {
        Ok(outcome) => Response::Done {
            id,
            pieces: outcome.pieces,
            duration_ms: u64::from(outcome.pieces) * u64::from(PIECE_SAMPLES) * 1_000
                / u64::from(SAMPLE_RATE),
            reason: outcome.reason,
        },
        Err(SpeakError::Model(message)) => failed(id, Failure::new(FailureReason::Speak, &message)),
        Err(SpeakError::Output(error)) => return Err(error),
    };
    send(output, &response, &[])
}

fn work<E: Engine, W: Write + Send>(
    jobs: Receiver<Job>,
    output: &Shared<W>,
    mut load: impl FnMut(&Paths) -> Result<E, Failure>,
) -> io::Result<()> {
    let mut engine: Option<E> = None;
    for job in jobs {
        match job {
            Job::Load { id, paths } => {
                let response = match load(&paths) {
                    Ok(loaded) => {
                        engine = Some(loaded);
                        Response::Loaded { id }
                    }
                    Err(failure) => failed(id, failure),
                };
                send(output, &response, &[])?;
            }
            Job::Say {
                id,
                language,
                text,
                should_stop,
            } => match &engine {
                Some(engine) => {
                    let line = Line { id, language, text };
                    say(engine, output, &line, &should_stop)?
                }
                None => {
                    let refusal = Failure::new(FailureReason::NotLoaded, "no voice is loaded");
                    send(output, &failed(id, refusal), &[])?;
                }
            },
            Job::Shutdown { id } => {
                return send(output, &Response::Pong { id }, &[]);
            }
            Job::Broken { message } => {
                let refusal = Failure::new(FailureReason::BadRequest, &message);
                send(output, &failed(0, refusal), &[])?;
                return Err(io::Error::new(io::ErrorKind::InvalidData, message));
            }
        }
    }
    Ok(())
}

pub fn serve<E: Engine, W: Write + Send + 'static>(
    input: impl Read + Send + 'static,
    output: W,
    load: impl FnMut(&Paths) -> Result<E, Failure>,
) -> io::Result<()> {
    let output = Arc::new(Mutex::new(output));
    let (jobs, queue) = mpsc::channel();
    let listener = Arc::clone(&output);
    std::thread::spawn(move || listen(input, listener, jobs));
    work(queue, &output, load)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::fake::FakeEngine;
    use crate::protocol::{read_response, write_request, DoneReason};
    use std::io::{pipe, PipeReader, PipeWriter};
    use std::sync::mpsc::Sender;
    use std::thread::JoinHandle;

    const LINE: &str = "Ho fatto il rebase su main, nessun conflitto.";

    struct Helper {
        requests: PipeWriter,
        responses: PipeReader,
        gate: Sender<()>,
        served: JoinHandle<io::Result<()>>,
    }

    impl Helper {
        fn start(ends: &'static [usize]) -> Self {
            let (input, requests) = pipe().expect("pipe");
            let (responses, output) = pipe().expect("pipe");
            let (gate, steps) = mpsc::channel();
            let mut steps = Some(steps);
            let served = std::thread::spawn(move || {
                serve(input, output, move |paths: &Paths| {
                    if paths.model != "model" {
                        return Err(Failure::new(FailureReason::BadModel, "no such model"));
                    }
                    let steps = steps.take().expect("one load");
                    Ok(FakeEngine::gated(ends, steps))
                })
            });
            Self {
                requests,
                responses,
                gate,
                served,
            }
        }

        fn ask(&mut self, request: Request) {
            write_request(&mut self.requests, &request).expect("write");
        }

        fn load(&mut self) {
            self.ask(Request::Load {
                id: 1,
                model_path: "model".to_string(),
                tokenizer_path: "tokenizer".to_string(),
                voice_path: "voice".to_string(),
            });
            assert_eq!(self.next(), Response::Loaded { id: 1 });
        }

        fn say(&mut self, id: u64) {
            self.ask(Request::Say {
                id,
                language: "it".to_string(),
                text: LINE.to_string(),
            });
        }

        fn step(&self, count: usize) {
            for _ in 0..count {
                self.gate.send(()).expect("a step");
            }
        }

        fn next(&mut self) -> Response {
            read_response(&mut self.responses)
                .expect("read")
                .expect("a frame")
                .0
        }

        fn audio(&mut self, id: u64, sequence: u32) {
            let expected = Response::Audio {
                id,
                sequence,
                sample_count: 4,
            };
            assert_eq!(self.next(), expected);
        }

        fn end(self) -> io::Result<()> {
            drop(self.requests);
            drop(self.gate);
            self.served.join().expect("the helper thread")
        }
    }

    #[test]
    fn a_line_is_spoken_piece_by_piece_and_then_done() {
        let mut helper = Helper::start(&[30]);
        helper.load();
        helper.say(2);
        helper.step(34);
        for sequence in 0..33 {
            helper.audio(2, sequence);
        }
        let done = Response::Done {
            id: 2,
            pieces: 33,
            duration_ms: 2_640,
            reason: DoneReason::Finished,
        };
        assert_eq!(helper.next(), done);
        assert!(helper.end().is_ok());
    }

    #[test]
    fn a_stop_is_heard_while_sound_is_made() {
        let mut helper = Helper::start(&[30]);
        helper.load();
        helper.say(2);
        helper.step(3);
        for sequence in 0..3 {
            helper.audio(2, sequence);
        }
        helper.ask(Request::Stop { id: 2 });
        helper.ask(Request::Ping { id: 9 });
        assert_eq!(helper.next(), Response::Pong { id: 9 });
        helper.step(1);
        let done = Response::Done {
            id: 2,
            pieces: 3,
            duration_ms: 240,
            reason: DoneReason::Stopped,
        };
        assert_eq!(helper.next(), done);
        assert!(helper.end().is_ok());
    }

    #[test]
    fn a_stop_for_another_line_changes_nothing() {
        let mut helper = Helper::start(&[30]);
        helper.load();
        helper.say(2);
        helper.ask(Request::Stop { id: 5 });
        helper.ask(Request::Ping { id: 9 });
        assert_eq!(helper.next(), Response::Pong { id: 9 });
        helper.step(34);
        for sequence in 0..33 {
            helper.audio(2, sequence);
        }
        assert!(matches!(
            helper.next(),
            Response::Done {
                reason: DoneReason::Finished,
                ..
            }
        ));
        assert!(helper.end().is_ok());
    }

    #[test]
    fn a_new_line_stops_the_one_that_is_running() {
        let mut helper = Helper::start(&[30]);
        helper.load();
        helper.say(2);
        helper.step(2);
        helper.audio(2, 0);
        helper.audio(2, 1);
        helper.say(3);
        helper.ask(Request::Ping { id: 9 });
        assert_eq!(helper.next(), Response::Pong { id: 9 });
        helper.step(1);
        let stopped = Response::Done {
            id: 2,
            pieces: 2,
            duration_ms: 160,
            reason: DoneReason::Stopped,
        };
        assert_eq!(helper.next(), stopped);
        helper.step(34);
        for sequence in 0..33 {
            helper.audio(3, sequence);
        }
        assert!(matches!(
            helper.next(),
            Response::Done {
                id: 3,
                reason: DoneReason::Finished,
                ..
            }
        ));
        assert!(helper.end().is_ok());
    }

    #[test]
    fn a_line_before_any_voice_is_refused() {
        let mut helper = Helper::start(&[30]);
        helper.say(2);
        assert!(matches!(
            helper.next(),
            Response::Failed {
                id: 2,
                reason: FailureReason::NotLoaded,
                ..
            }
        ));
        assert!(helper.end().is_ok());
    }

    #[test]
    fn a_model_that_does_not_load_is_reported_and_the_helper_stays_up() {
        let mut helper = Helper::start(&[30]);
        helper.ask(Request::Load {
            id: 1,
            model_path: "missing".to_string(),
            tokenizer_path: "tokenizer".to_string(),
            voice_path: "voice".to_string(),
        });
        assert!(matches!(
            helper.next(),
            Response::Failed {
                id: 1,
                reason: FailureReason::BadModel,
                ..
            }
        ));
        helper.ask(Request::Ping { id: 2 });
        assert_eq!(helper.next(), Response::Pong { id: 2 });
        assert!(helper.end().is_ok());
    }

    #[test]
    fn a_load_that_fails_keeps_the_voice_that_was_loaded() {
        let mut helper = Helper::start(&[30]);
        helper.load();
        helper.ask(Request::Load {
            id: 5,
            model_path: "missing".to_string(),
            tokenizer_path: "tokenizer".to_string(),
            voice_path: "voice".to_string(),
        });
        assert!(matches!(helper.next(), Response::Failed { id: 5, .. }));
        helper.say(6);
        helper.step(34);
        helper.audio(6, 0);
        assert!(helper.end().is_ok());
    }

    #[test]
    fn the_helper_ends_when_its_input_closes_even_while_speaking() {
        let mut helper = Helper::start(&[30]);
        helper.load();
        helper.say(2);
        helper.step(1);
        helper.audio(2, 0);
        let Helper {
            requests,
            mut responses,
            gate,
            served,
        } = helper;
        drop(requests);
        std::thread::sleep(std::time::Duration::from_millis(200));
        gate.send(()).expect("a step");
        let (done, _) = read_response(&mut responses).expect("read").expect("done");
        assert!(matches!(
            done,
            Response::Done {
                reason: DoneReason::Stopped,
                ..
            }
        ));
        assert!(served.join().expect("the helper thread").is_ok());
    }

    #[test]
    fn a_shutdown_is_answered_and_ends_the_helper() {
        let mut helper = Helper::start(&[30]);
        helper.ask(Request::Shutdown { id: 4 });
        assert_eq!(helper.next(), Response::Pong { id: 4 });
        assert!(helper.served.join().expect("the helper thread").is_ok());
    }

    #[test]
    fn a_broken_frame_is_refused_and_ends_the_helper() {
        let mut helper = Helper::start(&[30]);
        helper
            .requests
            .write_all(&[3, 0, 0, 0, b'{', b'}', b'x'])
            .expect("write");
        assert!(matches!(
            helper.next(),
            Response::Failed {
                id: 0,
                reason: FailureReason::BadRequest,
                ..
            }
        ));
        assert!(helper.served.join().expect("the helper thread").is_err());
    }
}
