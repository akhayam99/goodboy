use std::rc::Rc;

use super::cluster::Turn;
use super::owner::room_of;
use super::session::{Embedder, Session};
use crate::protocol::{SpeakerTurn, Utterance};

const SAMPLES_PER_MS: u64 = 16;

struct Track {
    session: Session<Rc<dyn Embedder>>,
    last_start_ms: Option<u64>,
    is_split: bool,
    first_error: Option<String>,
}

impl Track {
    fn new(embedder: &Rc<dyn Embedder>) -> Self {
        Track {
            session: Session::new(Rc::clone(embedder)),
            last_start_ms: None,
            is_split: false,
            first_error: None,
        }
    }

    fn hear(
        &mut self,
        embedder: &Rc<dyn Embedder>,
        window_start_ms: u64,
        samples: &[f32],
        utterances: &[Utterance],
    ) {
        let is_new_run = self
            .last_start_ms
            .is_some_and(|last| window_start_ms <= last);
        if is_new_run {
            self.session = Session::new(Rc::clone(embedder));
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

    fn take(&mut self, embedder: &Rc<dyn Embedder>) -> Taken {
        let taken = Taken {
            session: std::mem::replace(&mut self.session, Session::new(Rc::clone(embedder))),
            was_split: self.is_split,
            error: self.first_error.take(),
        };
        self.last_start_ms = None;
        self.is_split = false;
        taken
    }
}

struct Taken {
    session: Session<Rc<dyn Embedder>>,
    was_split: bool,
    error: Option<String>,
}

pub struct Listener {
    embedder: Rc<dyn Embedder>,
    call: Track,
    mic: Track,
    can_hear_room: bool,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum ListenerFault {
    Embed(String),
}

#[derive(Debug, Clone, PartialEq, Eq, Default)]
pub struct Heard {
    pub turns: Vec<SpeakerTurn>,
    pub room: Vec<SpeakerTurn>,
}

impl Listener {
    pub fn new(embedder: Rc<dyn Embedder>, can_hear_room: bool) -> Self {
        Listener {
            call: Track::new(&embedder),
            mic: Track::new(&embedder),
            embedder,
            can_hear_room,
        }
    }

    pub fn is_hearing_mic(&self) -> bool {
        self.can_hear_room
    }

    pub fn hear(&mut self, window_start_ms: u64, samples: &[f32], utterances: &[Utterance]) {
        self.call
            .hear(&self.embedder, window_start_ms, samples, utterances);
    }

    pub fn hear_mic(&mut self, window_start_ms: u64, samples: &[f32], utterances: &[Utterance]) {
        if !self.can_hear_room {
            return;
        }
        self.mic
            .hear(&self.embedder, window_start_ms, samples, utterances);
    }

    pub fn turns(&mut self) -> Result<Heard, ListenerFault> {
        let mic = self.mic.take(&self.embedder);
        let call = self.call.take(&self.embedder);
        let room: Vec<SpeakerTurn> = match mic.was_split {
            true => Vec::new(),
            false => room_of(&mic.session.spans())
                .into_iter()
                .map(wire_turn)
                .collect(),
        };
        if call.was_split {
            return Ok(Heard {
                turns: Vec::new(),
                room,
            });
        }
        if let (true, Some(message)) = (call.session.is_empty(), call.error) {
            return match room.is_empty() {
                true => Err(ListenerFault::Embed(message)),
                false => Ok(Heard {
                    turns: Vec::new(),
                    room,
                }),
            };
        }
        let turns = call
            .session
            .finish()
            .map(|turns| turns.into_iter().map(wire_turn).collect())
            .unwrap_or_default();
        Ok(Heard { turns, room })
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

    struct RefusesTheCallLevel;

    impl Embedder for RefusesTheCallLevel {
        fn embed(&self, samples: &[f32]) -> Result<Vec<f32>, EmbedError> {
            let level = samples.first().copied().unwrap_or(0.0);
            match level == 0.5 {
                true => Err(EmbedError("refused".to_string())),
                false => Ok(vec![level, 1.0 - level, 0.0]),
            }
        }
    }

    fn listener() -> Listener {
        Listener::new(Rc::new(ByFirstSample), true)
    }

    fn four_windows(listener: &mut Listener) {
        for (index, level) in [1.0, 0.0, 1.0, 0.0].into_iter().enumerate() {
            listener.hear(index as u64 * 20_000, &window_of(level), &[said(0, 20_000)]);
        }
    }

    fn mic_windows(listener: &mut Listener, levels: [f32; 4]) {
        for (index, level) in levels.into_iter().enumerate() {
            listener.hear_mic(index as u64 * 20_000, &window_of(level), &[said(0, 20_000)]);
        }
    }

    #[test]
    fn a_call_of_two_voices_comes_back_as_turns_in_window_time() {
        let mut listener = listener();
        four_windows(&mut listener);
        let heard = listener.turns().unwrap();
        assert_eq!(heard.turns.len(), 4);
        assert_eq!(heard.turns[1].start_ms, 20_000);
        assert_eq!(heard.turns[0].speaker, 0);
        assert_eq!(heard.turns[1].speaker, 1);
        assert!(heard.room.is_empty());
    }

    #[test]
    fn asking_for_turns_starts_the_next_call_clean() {
        let mut listener = listener();
        four_windows(&mut listener);
        listener.turns().unwrap();
        assert!(listener.turns().unwrap().turns.is_empty());
        four_windows(&mut listener);
        assert_eq!(listener.turns().unwrap().turns.len(), 4);
    }

    #[test]
    fn a_run_that_restarts_its_clock_gives_no_turns_so_no_wrong_labels() {
        let mut listener = listener();
        four_windows(&mut listener);
        listener.hear(0, &window_of(1.0), &[said(0, 20_000)]);
        listener.hear(20_000, &window_of(0.0), &[said(0, 20_000)]);
        assert!(listener.turns().unwrap().turns.is_empty());
    }

    #[test]
    fn a_blip_of_speech_is_left_out_and_a_short_call_has_no_turns() {
        let mut listener = listener();
        listener.hear(0, &window_of(1.0), &[said(0, 500)]);
        assert!(listener.turns().unwrap().turns.is_empty());
    }

    #[test]
    fn an_utterance_past_the_end_of_the_window_is_clipped() {
        let mut listener = listener();
        listener.hear(0, &window_of(1.0), &[said(15_000, 40_000)]);
        listener.hear(20_000, &window_of(0.0), &[said(40_000, 50_000)]);
        assert!(listener.turns().unwrap().turns.is_empty());
    }

    #[test]
    fn an_embedder_that_always_fails_is_reported_and_not_hidden() {
        let mut listener = Listener::new(Rc::new(Broken), true);
        listener.hear(0, &window_of(1.0), &[said(0, 20_000)]);
        assert!(matches!(listener.turns(), Err(ListenerFault::Embed(_))));
        assert!(listener.turns().unwrap().turns.is_empty());
    }

    #[test]
    fn a_voice_on_the_mic_that_is_not_the_owner_comes_back_as_room() {
        let mut listener = listener();
        four_windows(&mut listener);
        mic_windows(&mut listener, [1.0, 1.0, 0.0, 1.0]);
        let heard = listener.turns().unwrap();
        assert_eq!(heard.turns.len(), 4);
        assert_eq!(
            heard.room,
            vec![SpeakerTurn {
                start_ms: 40_000,
                end_ms: 60_000,
                speaker: 0
            }]
        );
    }

    #[test]
    fn a_mic_with_one_voice_has_no_room() {
        let mut listener = listener();
        four_windows(&mut listener);
        mic_windows(&mut listener, [1.0, 1.0, 1.0, 1.0]);
        assert!(listener.turns().unwrap().room.is_empty());
    }

    #[test]
    fn the_mic_is_read_once_and_the_next_call_starts_clean() {
        let mut listener = listener();
        four_windows(&mut listener);
        mic_windows(&mut listener, [1.0, 1.0, 0.0, 1.0]);
        assert_eq!(listener.turns().unwrap().room.len(), 1);
        four_windows(&mut listener);
        assert!(listener.turns().unwrap().room.is_empty());
    }

    #[test]
    fn a_mic_that_restarts_its_clock_gives_no_room() {
        let mut listener = listener();
        four_windows(&mut listener);
        mic_windows(&mut listener, [1.0, 1.0, 0.0, 1.0]);
        listener.hear_mic(0, &window_of(1.0), &[said(0, 20_000)]);
        let heard = listener.turns().unwrap();
        assert_eq!(heard.turns.len(), 4);
        assert!(heard.room.is_empty());
    }

    #[test]
    fn a_call_that_restarts_its_clock_keeps_the_room_it_heard() {
        let mut listener = listener();
        four_windows(&mut listener);
        listener.hear(0, &window_of(1.0), &[said(0, 20_000)]);
        mic_windows(&mut listener, [1.0, 1.0, 0.0, 1.0]);
        let heard = listener.turns().unwrap();
        assert!(heard.turns.is_empty());
        assert_eq!(heard.room.len(), 1);
    }

    #[test]
    fn a_call_embed_fault_keeps_the_room_it_heard() {
        let mut listener = Listener::new(Rc::new(RefusesTheCallLevel), true);
        listener.hear(0, &window_of(0.5), &[said(0, 20_000)]);
        mic_windows(&mut listener, [1.0, 1.0, 0.0, 1.0]);
        let heard = listener.turns().unwrap();
        assert!(heard.turns.is_empty());
        assert_eq!(heard.room.len(), 1);
    }

    #[test]
    fn a_call_embed_fault_with_no_room_is_still_reported() {
        let mut listener = Listener::new(Rc::new(RefusesTheCallLevel), true);
        listener.hear(0, &window_of(0.5), &[said(0, 20_000)]);
        assert!(matches!(listener.turns(), Err(ListenerFault::Embed(_))));
    }

    #[test]
    fn a_listener_that_cannot_hear_the_room_never_embeds_the_mic() {
        let mut listener = Listener::new(Rc::new(ByFirstSample), false);
        four_windows(&mut listener);
        mic_windows(&mut listener, [1.0, 1.0, 0.0, 1.0]);
        let heard = listener.turns().unwrap();
        assert_eq!(heard.turns.len(), 4);
        assert!(heard.room.is_empty());
        assert!(!listener.is_hearing_mic());
    }
}
