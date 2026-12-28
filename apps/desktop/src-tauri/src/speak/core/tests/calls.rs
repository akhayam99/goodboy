use super::*;

fn note(kind: NoteKind) -> ReplyNote {
    ReplyNote {
        kind,
        is_recording: false,
        is_question: false,
        app: Some(DICTATE.to_string()),
        is_on_speakers: false,
    }
}

fn told(reply_id: &str, kind: NoteKind) -> (String, ReplyNote) {
    (reply_id.to_string(), note(kind))
}

impl Rig {
    fn set(&self, change: impl FnOnce(&mut World)) {
        change(&mut self.world.lock().expect("world"));
    }

    fn notes(&self) -> Vec<(String, ReplyNote)> {
        self.world.lock().expect("world").notes.clone()
    }

    fn say(&mut self, window_label: &str, reply_id: &str) {
        self.speak(window_label, reply_id);
        let load_id = match self.requests().last() {
            Some(Request::Load { id, .. }) => Some(*id),
            _ => None,
        };
        if let Some(id) = load_id {
            self.hear(1, Response::Loaded { id }, Vec::new());
        }
        let line = match self.requests().last() {
            Some(Request::Say { id, .. }) => *id,
            other => panic!("expected a say, got {other:?}"),
        };
        self.audio(1, line, 25);
        self.pull(Duration::ZERO);
    }

    fn ask(&mut self, window_label: &str, reply_id: &str) {
        self.remote.speak(Said {
            is_ask: true,
            ..said(window_label, reply_id)
        });
        self.pump();
    }

    fn last_state(&self) -> Option<(String, ReplyState)> {
        self.states().last().cloned()
    }

    fn watch(&mut self) {
        self.now += WATCH;
        self.tick();
    }

    fn pass(&mut self, time: Duration) {
        let until = self.now + time;
        while self.now < until {
            self.now += CALL_CHECK;
            self.tick();
        }
    }
}

#[test]
fn a_call_with_the_switch_off_says_why_once_and_names_the_app() {
    let mut rig = rig();
    rig.set(|world| world.is_mic_taken = true);
    rig.speak("main", "r1");
    rig.speak("main", "r2");
    assert_eq!(rig.last_state(), Some(state("r2", ReplyState::Stopped)));
    assert_eq!(rig.notes(), vec![told("r1", NoteKind::Silent)]);
}

#[test]
fn a_call_with_the_switch_on_speaks_and_tells_it_on_the_first_answer_only() {
    let mut rig = rig();
    rig.set(|world| {
        world.is_mic_taken = true;
        world.is_allowed_in_calls = true;
    });
    rig.say("main", "r1");
    assert_eq!(rig.last_state(), Some(state("r1", ReplyState::Speaking)));
    rig.say("main", "r2");
    assert_eq!(rig.last_state(), Some(state("r2", ReplyState::Speaking)));
    assert_eq!(rig.notes(), vec![told("r1", NoteKind::Heard)]);
    assert_eq!(rig.silence.last(), None);
}

#[test]
fn the_note_says_when_the_sound_leaves_from_the_speakers_of_the_mac() {
    let mut rig = rig();
    rig.set(|world| {
        world.is_mic_taken = true;
        world.is_allowed_in_calls = true;
        world.is_on_speakers = true;
    });
    rig.say("main", "r1");
    let heard = ReplyNote {
        is_on_speakers: true,
        ..note(NoteKind::Heard)
    };
    assert_eq!(rig.notes(), vec![("r1".to_string(), heard)]);
}

#[test]
fn a_call_that_starts_mid_answer_cuts_it_with_the_switch_off_and_says_why() {
    let mut rig = rig();
    rig.say("main", "r1");
    rig.set(|world| world.is_mic_taken = true);
    rig.watch();
    assert_eq!(rig.last_state(), Some(state("r1", ReplyState::Stopped)));
    assert_eq!(rig.pull(Duration::ZERO), vec![0.0; PULL]);
    assert_eq!(rig.notes(), vec![told("r1", NoteKind::Cut)]);
}

#[test]
fn a_call_that_starts_mid_answer_goes_on_with_the_switch_on_and_tells_it_once() {
    let mut rig = rig();
    rig.set(|world| world.is_allowed_in_calls = true);
    rig.say("main", "r1");
    assert_eq!(rig.notes(), Vec::new());
    rig.set(|world| world.is_mic_taken = true);
    rig.watch();
    rig.watch();
    assert_eq!(rig.last_state(), Some(state("r1", ReplyState::Speaking)));
    assert_eq!(rig.pull(Duration::ZERO), vec![0.5; PULL]);
    assert_eq!(rig.notes(), vec![told("r1", NoteKind::Heard)]);
}

#[test]
fn turning_the_switch_off_in_any_window_ends_an_answer_and_does_not_explain_the_switch() {
    let mut rig = rig();
    rig.set(|world| {
        world.is_mic_taken = true;
        world.is_allowed_in_calls = true;
    });
    rig.say("main", "r1");
    rig.set(|world| world.is_allowed_in_calls = false);
    rig.watch();
    assert_eq!(rig.last_state(), Some(state("r1", ReplyState::Stopped)));
    assert_eq!(rig.notes(), vec![told("r1", NoteKind::Heard)]);
    rig.speak("main", "r2");
    assert_eq!(rig.last_state(), Some(state("r2", ReplyState::Stopped)));
    assert_eq!(rig.notes().len(), 1);
}

#[test]
fn turning_the_switch_on_after_a_silent_answer_reads_it_and_tells_who_hears() {
    let mut rig = rig();
    rig.set(|world| world.is_mic_taken = true);
    rig.speak("main", "r1");
    rig.set(|world| world.is_allowed_in_calls = true);
    rig.say("main", "r2");
    assert_eq!(
        rig.notes(),
        vec![told("r1", NoteKind::Silent), told("r2", NoteKind::Heard)]
    );
}

#[test]
fn a_recording_keeps_the_answer_silent_whatever_the_switch_says() {
    for is_allowed in [false, true] {
        let mut rig = rig();
        rig.set(|world| {
            world.is_recording = true;
            world.is_mic_taken = true;
            world.is_allowed_in_calls = is_allowed;
        });
        rig.speak("main", "r1");
        rig.speak("main", "r2");
        let silent = ReplyNote {
            is_recording: true,
            app: None,
            ..note(NoteKind::Silent)
        };
        assert_eq!(rig.last_state(), Some(state("r2", ReplyState::Stopped)));
        assert!(rig.requests().is_empty());
        assert_eq!(rig.notes(), vec![("r1".to_string(), silent)]);
        assert_eq!(rig.silence.last().map(|last| last.is_recording), Some(true));
    }
}

#[test]
fn a_recording_that_starts_mid_answer_cuts_it_also_with_the_switch_on() {
    let mut rig = rig();
    rig.set(|world| world.is_allowed_in_calls = true);
    rig.say("main", "r1");
    rig.set(|world| world.is_recording = true);
    rig.watch();
    let cut = ReplyNote {
        is_recording: true,
        app: None,
        ..note(NoteKind::Cut)
    };
    assert_eq!(rig.last_state(), Some(state("r1", ReplyState::Stopped)));
    assert_eq!(rig.notes(), vec![("r1".to_string(), cut)]);
}

#[test]
fn a_held_key_keeps_the_answer_silent_whatever_the_switch_says_and_tells_nothing() {
    for is_allowed in [false, true] {
        let mut rig = rig();
        rig.set(|world| {
            world.is_mic_held = true;
            world.is_allowed_in_calls = is_allowed;
        });
        rig.speak("main", "r1");
        assert_eq!(rig.last_state(), Some(state("r1", ReplyState::Stopped)));
        assert_eq!(rig.notes(), Vec::new());
    }
}

#[test]
fn a_mic_nobody_can_read_follows_the_switch_and_claims_nothing() {
    let mut rig = rig();
    rig.set(|world| world.is_mic_unclear = true);
    rig.speak("main", "r1");
    assert_eq!(rig.last_state(), Some(state("r1", ReplyState::Stopped)));
    rig.set(|world| world.is_allowed_in_calls = true);
    rig.say("main", "r2");
    assert_eq!(rig.last_state(), Some(state("r2", ReplyState::Speaking)));
    assert_eq!(rig.notes(), Vec::new());
}

#[test]
fn a_second_window_in_the_same_call_follows_the_same_switch_and_is_not_told_again() {
    let mut rig = rig();
    rig.set(|world| world.is_mic_taken = true);
    rig.speak("main", "r1");
    rig.speak("second", "r2");
    rig.set(|world| world.is_allowed_in_calls = true);
    rig.say("second", "r3");
    rig.say("main", "r4");
    assert_eq!(
        rig.notes(),
        vec![told("r1", NoteKind::Silent), told("r3", NoteKind::Heard)]
    );
}

#[test]
fn a_new_call_in_the_same_app_is_told_again_and_a_short_mute_is_not_a_new_call() {
    let mut rig = rig();
    rig.set(|world| world.is_mic_taken = true);
    rig.speak("main", "r1");
    rig.set(|world| world.is_mic_taken = false);
    rig.pass(CALL_CHECK * 2);
    rig.set(|world| world.is_mic_taken = true);
    rig.speak("main", "r2");
    assert_eq!(rig.notes().len(), 1);
    rig.set(|world| world.is_mic_taken = false);
    rig.pass(CALL_GONE + CALL_CHECK);
    rig.set(|world| world.is_mic_taken = true);
    rig.speak("main", "r3");
    assert_eq!(rig.notes().len(), 2);
}

#[test]
fn a_long_call_is_told_once_and_nothing_is_watched_after_it_ends() {
    let mut rig = rig();
    rig.set(|world| world.is_mic_taken = true);
    rig.speak("main", "r1");
    assert_eq!(rig.core.wait(rig.now), Some(CALL_CHECK));
    rig.pass(CALL_GONE * 30);
    rig.speak("main", "r2");
    assert_eq!(rig.notes().len(), 1);
    rig.set(|world| world.is_mic_taken = false);
    rig.pass(CALL_GONE + CALL_CHECK * 2);
    assert_eq!(rig.core.wait(rig.now), None);
}

fn heard_on(is_on_speakers: bool) -> ReplyNote {
    ReplyNote {
        is_on_speakers,
        ..note(NoteKind::Heard)
    }
}

fn question(kind: NoteKind) -> ReplyNote {
    ReplyNote {
        is_question: true,
        ..note(kind)
    }
}

#[test]
fn a_sound_that_moves_mid_answer_is_told_again_and_only_then() {
    let mut rig = rig();
    rig.set(|world| {
        world.is_mic_taken = true;
        world.is_allowed_in_calls = true;
    });
    rig.say("main", "r1");
    rig.watch();
    rig.set(|world| world.is_on_speakers = true);
    rig.watch();
    rig.watch();
    assert_eq!(rig.last_state(), Some(state("r1", ReplyState::Speaking)));
    assert_eq!(
        rig.notes(),
        vec![
            ("r1".to_string(), heard_on(false)),
            ("r1".to_string(), heard_on(true)),
        ]
    );
}

#[test]
fn a_sound_that_moved_between_two_answers_is_told_on_the_second() {
    let mut rig = rig();
    rig.set(|world| {
        world.is_mic_taken = true;
        world.is_allowed_in_calls = true;
    });
    rig.say("main", "r1");
    rig.set(|world| world.is_on_speakers = true);
    rig.say("main", "r2");
    rig.say("main", "r3");
    assert_eq!(
        rig.notes(),
        vec![
            ("r1".to_string(), heard_on(false)),
            ("r2".to_string(), heard_on(true)),
        ]
    );
}

#[test]
fn a_question_stays_silent_in_a_call_while_the_mic_listens_and_says_why_once() {
    let mut rig = rig();
    rig.set(|world| {
        world.is_mic_taken = true;
        world.is_allowed_in_calls = true;
        world.is_listening = true;
    });
    rig.ask("main", "r1");
    rig.ask("main", "r2");
    assert_eq!(rig.last_state(), Some(state("r2", ReplyState::Stopped)));
    assert!(rig.requests().is_empty());
    assert_eq!(
        rig.notes(),
        vec![("r1".to_string(), question(NoteKind::Silent))]
    );
    rig.say("main", "r3");
    assert_eq!(rig.last_state(), Some(state("r3", ReplyState::Speaking)));
}

#[test]
fn a_question_stays_silent_while_the_mic_listens_and_nobody_can_tell_if_there_is_a_call() {
    let mut rig = rig();
    rig.set(|world| {
        world.is_mic_unclear = true;
        world.is_allowed_in_calls = true;
        world.is_listening = true;
    });
    rig.ask("main", "r1");
    assert_eq!(rig.last_state(), Some(state("r1", ReplyState::Stopped)));
    assert!(rig.requests().is_empty());
    assert_eq!(rig.notes(), Vec::new());
}

#[test]
fn a_question_is_read_when_nobody_else_can_answer_it() {
    for (is_mic_taken, is_listening) in [(true, false), (false, true)] {
        let mut rig = rig();
        rig.set(|world| {
            world.is_mic_taken = is_mic_taken;
            world.is_allowed_in_calls = true;
            world.is_listening = is_listening;
        });
        rig.ask("main", "r1");
        assert!(!rig.requests().is_empty());
    }
}

#[test]
fn an_app_that_lets_go_of_the_mic_for_a_moment_is_still_a_call() {
    let mut rig = rig();
    rig.set(|world| world.is_mic_taken = true);
    rig.speak("main", "r1");
    rig.set(|world| world.is_mic_taken = false);
    rig.pass(CALL_CHECK * 3);
    rig.speak("main", "r2");
    assert_eq!(rig.last_state(), Some(state("r2", ReplyState::Stopped)));
    assert!(rig.requests().is_empty());
    rig.pass(CALL_GONE);
    rig.say("main", "r3");
    assert_eq!(rig.last_state(), Some(state("r3", ReplyState::Speaking)));
}

#[test]
fn an_answer_right_after_a_call_never_claims_that_people_hear_it() {
    let mut rig = rig();
    rig.set(|world| {
        world.is_mic_taken = true;
        world.is_allowed_in_calls = true;
        world.is_listening = true;
    });
    rig.ask("main", "r1");
    rig.set(|world| world.is_mic_taken = false);
    rig.say("main", "r2");
    assert_eq!(rig.last_state(), Some(state("r2", ReplyState::Speaking)));
    assert_eq!(
        rig.notes(),
        vec![("r1".to_string(), question(NoteKind::Silent))]
    );
}

#[test]
fn a_recording_that_ended_keeps_nothing_silent() {
    let mut rig = rig();
    rig.set(|world| world.is_recording = true);
    rig.speak("main", "r1");
    rig.set(|world| world.is_recording = false);
    rig.say("main", "r2");
    assert_eq!(rig.last_state(), Some(state("r2", ReplyState::Speaking)));
}
