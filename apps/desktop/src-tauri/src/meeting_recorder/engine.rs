use super::capture::Channel;

#[derive(Debug, Clone, PartialEq)]
pub(crate) struct AudioWindow {
    pub channel: Channel,
    pub start_ms: u64,
    pub samples: Vec<f32>,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub(crate) struct Utterance {
    pub start_ms: u64,
    pub end_ms: u64,
    pub text: String,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub(crate) enum EngineError {
    NotReady,
    #[cfg_attr(not(test), allow(dead_code))]
    Failed(String),
}

pub(crate) trait TranscriptionEngine: Send + Sync {
    fn is_ready(&self) -> bool;

    fn transcribe(&self, window: &AudioWindow) -> Result<Vec<Utterance>, EngineError>;

    fn call_ended(&self, _meeting_key: &str) {}

    fn take_language(&self) -> Option<String> {
        None
    }
}

pub(crate) struct UnavailableEngine;

impl TranscriptionEngine for UnavailableEngine {
    fn is_ready(&self) -> bool {
        false
    }

    fn transcribe(&self, _window: &AudioWindow) -> Result<Vec<Utterance>, EngineError> {
        Err(EngineError::NotReady)
    }
}

#[cfg(test)]
pub(crate) mod fake {
    use std::sync::atomic::{AtomicUsize, Ordering};
    use std::sync::Mutex;

    use super::{AudioWindow, EngineError, TranscriptionEngine, Utterance};
    use crate::meeting_recorder::capture::Channel;

    #[derive(Debug, Clone, Copy, PartialEq, Eq)]
    pub(crate) enum Behavior {
        Echo,
        Fail,
        Panic,
    }

    pub(crate) struct FakeEngine {
        behavior: Mutex<Behavior>,
        is_ready: bool,
        calls: AtomicUsize,
        ended: Mutex<Vec<String>>,
        language: Mutex<Option<String>>,
        said: Mutex<Vec<(Channel, String)>>,
        windows: Mutex<Vec<AudioWindow>>,
    }

    impl FakeEngine {
        pub(crate) fn new(behavior: Behavior) -> Self {
            FakeEngine {
                behavior: Mutex::new(behavior),
                is_ready: true,
                calls: AtomicUsize::new(0),
                ended: Mutex::new(Vec::new()),
                language: Mutex::new(None),
                said: Mutex::new(Vec::new()),
                windows: Mutex::new(Vec::new()),
            }
        }

        pub(crate) fn not_ready() -> Self {
            FakeEngine {
                behavior: Mutex::new(Behavior::Echo),
                is_ready: false,
                calls: AtomicUsize::new(0),
                ended: Mutex::new(Vec::new()),
                language: Mutex::new(None),
                said: Mutex::new(Vec::new()),
                windows: Mutex::new(Vec::new()),
            }
        }

        pub(crate) fn say(&self, channel: Channel, text: &str) {
            self.said
                .lock()
                .expect("lock")
                .push((channel, text.to_string()));
        }

        pub(crate) fn hears(&self, language: &str) {
            *self.language.lock().expect("lock") = Some(language.to_string());
        }

        pub(crate) fn behave(&self, behavior: Behavior) {
            *self.behavior.lock().expect("lock") = behavior;
        }

        pub(crate) fn calls(&self) -> usize {
            self.calls.load(Ordering::SeqCst)
        }

        pub(crate) fn ended(&self) -> Vec<String> {
            self.ended.lock().expect("lock").clone()
        }

        pub(crate) fn windows_of(&self, channel: Channel) -> Vec<AudioWindow> {
            self.windows
                .lock()
                .expect("lock")
                .iter()
                .filter(|window| window.channel == channel)
                .cloned()
                .collect()
        }
    }

    impl TranscriptionEngine for FakeEngine {
        fn is_ready(&self) -> bool {
            self.is_ready
        }

        fn transcribe(&self, window: &AudioWindow) -> Result<Vec<Utterance>, EngineError> {
            self.calls.fetch_add(1, Ordering::SeqCst);
            self.windows.lock().expect("lock").push(window.clone());
            let behavior = *self.behavior.lock().expect("lock");
            let said = self
                .said
                .lock()
                .expect("lock")
                .iter()
                .find(|(channel, _)| *channel == window.channel)
                .map(|(_, text)| text.clone());
            if let (Behavior::Echo, Some(text)) = (behavior, said) {
                return Ok(vec![Utterance {
                    start_ms: 0,
                    end_ms: 1_000,
                    text,
                }]);
            }
            match behavior {
                Behavior::Echo => Ok(vec![Utterance {
                    start_ms: 0,
                    end_ms: 1_000,
                    text: match window.channel {
                        Channel::Mic => format!(
                            "{} words from {} samples",
                            window.start_ms,
                            window.samples.len()
                        ),
                        Channel::System => format!(
                            "{} voice over {} frames",
                            window.start_ms,
                            window.samples.len()
                        ),
                    },
                }]),
                Behavior::Fail => Err(EngineError::Failed(
                    "the model could not decode".to_string(),
                )),
                Behavior::Panic => panic!("the engine crashed"),
            }
        }

        fn take_language(&self) -> Option<String> {
            self.language.lock().expect("lock").take()
        }

        fn call_ended(&self, meeting_key: &str) {
            self.ended
                .lock()
                .expect("lock")
                .push(meeting_key.to_string());
        }
    }
}

#[cfg(test)]
mod tests {
    use super::{AudioWindow, EngineError, TranscriptionEngine, UnavailableEngine};
    use crate::meeting_recorder::capture::Channel;

    #[test]
    fn the_unavailable_engine_is_not_ready_and_refuses_a_window() {
        let engine = UnavailableEngine;
        assert!(!engine.is_ready());
        let window = AudioWindow {
            channel: Channel::Mic,
            start_ms: 0,
            samples: vec![0.1; 160],
        };
        assert_eq!(engine.transcribe(&window), Err(EngineError::NotReady));
    }
}
