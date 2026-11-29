use std::rc::Rc;

use super::cluster::Turn;
use super::session::{Embedder, Session};
use crate::protocol::{SpeakerTurn, Utterance};

const SAMPLES_PER_MS: u64 = 16;

pub struct Listener {
    embedder: Rc<dyn Embedder>,
    session: Session<Rc<dyn Embedder>>,
    last_start_ms: Option<u64>,
    is_split: bool,
    first_error: Option<String>,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum ListenerFault {
    Embed(String),
}

impl Listener {
    pub fn new(embedder: Rc<dyn Embedder>) -> Self {
        Listener {
            session: Session::new(Rc::clone(&embedder)),
            embedder,
            last_start_ms: None,
            is_split: false,
            first_error: None,
        }
    }

    pub fn hear(&mut self, window_start_ms: u64, samples: &[f32], utterances: &[Utterance]) {
        let is_new_run = self
            .last_start_ms
            .is_some_and(|last| window_start_ms <= last);
        if is_new_run {
            self.session = Session::new(Rc::clone(&self.embedder));
            self.is_split = true;
        }
        self.last_start_ms = Some(window_start_ms);
        if self.is_split {
            return;
        }
        for utterance in utterances {
            let from = (utterance.start_ms * SAMPLES_PER_MS) as usize;
            let to = ((utterance.end_ms * SAMPLES_PER_MS) as usize).min(samples.len());
            if to <= from {
                continue;
            }
            let at = window_start_ms + utterance.start_ms;
            if let Err(error) = self.session.hear(at, &samples[from..to]) {
                self.first_error.get_or_insert(format!("{error:?}"));
            }
        }
    }

    pub fn turns(&mut self) -> Result<Vec<SpeakerTurn>, ListenerFault> {
        let was_split = self.is_split;
        let error = self.first_error.take();
        let is_empty = self.session.is_empty();
        let finished =
            std::mem::replace(&mut self.session, Session::new(Rc::clone(&self.embedder)));
        self.last_start_ms = None;
        self.is_split = false;
        if was_split {
            return Ok(Vec::new());
        }
        if let (true, Some(message)) = (is_empty, error) {
            return Err(ListenerFault::Embed(message));
        }
        Ok(finished
            .finish()
            .map(|turns| turns.into_iter().map(wire_turn).collect())
            .unwrap_or_default())
    }
}

fn wire_turn(turn: Turn) -> SpeakerTurn {
    SpeakerTurn {
        start_ms: turn.start_ms,
        end_ms: turn.end_ms,
        speaker: turn.speaker,
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::diarize::session::EmbedError;

    struct ByFirstSample;

    impl Embedder for ByFirstSample {
        fn embed(&self, samples: &[f32]) -> Result<Vec<f32>, EmbedError> {
            let level = samples.first().copied().unwrap_or(0.0);
            Ok(vec![level, 1.0 - level, 0.0])
        }
    }

    struct Broken;

    impl Embedder for Broken {
        fn embed(&self, _: &[f32]) -> Result<Vec<f32>, EmbedError> {
            Err(EmbedError("refused".to_string()))
        }
    }

    fn said(start_ms: u64, end_ms: u64) -> Utterance {
        Utterance {
            start_ms,
            end_ms,
            text: "hello from Harborline".to_string(),
        }
    }

    fn window_of(level: f32) -> Vec<f32> {
        vec![level; 16_000 * 20]
    }

    fn listener() -> Listener {
        Listener::new(Rc::new(ByFirstSample))
    }

    fn four_windows(listener: &mut Listener) {
        for (index, level) in [1.0, 0.0, 1.0, 0.0].into_iter().enumerate() {
            listener.hear(index as u64 * 20_000, &window_of(level), &[said(0, 20_000)]);
        }
    }

    #[test]
    fn a_call_of_two_voices_comes_back_as_turns_in_window_time() {
        let mut listener = listener();
        four_windows(&mut listener);
        let turns = listener.turns().unwrap();
        assert_eq!(turns.len(), 4);
        assert_eq!(turns[1].start_ms, 20_000);
        assert_eq!(turns[0].speaker, 0);
        assert_eq!(turns[1].speaker, 1);
    }

    #[test]
    fn asking_for_turns_starts_the_next_call_clean() {
        let mut listener = listener();
        four_windows(&mut listener);
        listener.turns().unwrap();
        assert!(listener.turns().unwrap().is_empty());
        four_windows(&mut listener);
        assert_eq!(listener.turns().unwrap().len(), 4);
    }

    #[test]
    fn a_run_that_restarts_its_clock_gives_no_turns_so_no_wrong_labels() {
        let mut listener = listener();
        four_windows(&mut listener);
        listener.hear(0, &window_of(1.0), &[said(0, 20_000)]);
        listener.hear(20_000, &window_of(0.0), &[said(0, 20_000)]);
        assert!(listener.turns().unwrap().is_empty());
    }

    #[test]
    fn a_blip_of_speech_is_left_out_and_a_short_call_has_no_turns() {
        let mut listener = listener();
        listener.hear(0, &window_of(1.0), &[said(0, 500)]);
        assert!(listener.turns().unwrap().is_empty());
    }

    #[test]
    fn an_utterance_past_the_end_of_the_window_is_clipped() {
        let mut listener = listener();
        listener.hear(0, &window_of(1.0), &[said(15_000, 40_000)]);
        listener.hear(20_000, &window_of(0.0), &[said(40_000, 50_000)]);
        assert!(listener.turns().unwrap().is_empty());
    }

    #[test]
    fn an_embedder_that_always_fails_is_reported_and_not_hidden() {
        let mut listener = Listener::new(Rc::new(Broken));
        listener.hear(0, &window_of(1.0), &[said(0, 20_000)]);
        assert!(matches!(listener.turns(), Err(ListenerFault::Embed(_))));
        assert!(listener.turns().unwrap().is_empty());
    }
}
