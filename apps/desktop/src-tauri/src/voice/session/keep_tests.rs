use std::sync::atomic::Ordering;

use super::listen_tests::{
    count_of, hear, listen, listen_rig, states_of as listen_states_of, wait,
};
use super::rig::{begin, begin_beside, begin_quiet, rig, states_of, Rig};
use crate::meeting_recorder::capture::{CaptureFault, SAMPLE_RATE};
use crate::voice::endpoint::test_support::{silence, tone};
use crate::voice::error::VoiceError;
use crate::voice::types::{ListenState, MicState, Readiness};

fn begin_beside_listening(rig: &Rig) -> String {
    let sink = rig.mic.sink.lock().unwrap().clone();
    let held = begin_quiet(rig, "main").unwrap();
    *rig.mic.sink.lock().unwrap() = sink;
    held
}

#[test]
fn a_kept_hold_has_the_sound_from_the_first_moment() {
    let rig = rig();
    let id = begin_quiet(&rig, "main").unwrap();
    rig.mic.say(0.5);
    rig.captures.keep(&id).unwrap();
    rig.mic.say(1.0);
    rig.captures.stop(&id).unwrap().run();
    assert_eq!(
        rig.speech.heard.lock().unwrap()[0].0,
        SAMPLE_RATE as usize * 3 / 2
    );
    assert_eq!(
        states_of(&rig, "main"),
        vec![MicState::Listening, MicState::Working, MicState::Ready]
    );
}

#[test]
fn a_quiet_start_that_is_thrown_away_told_the_window_nothing() {
    let rig = rig();
    let id = begin_quiet(&rig, "main").unwrap();
    rig.mic.say(0.3);
    rig.captures.cancel(&id);
    assert!(rig.mic.is_stopped());
    assert!(states_of(&rig, "main").is_empty());
    assert!(rig.events.levels.lock().unwrap().is_empty());
    assert!(rig.events.transcripts.lock().unwrap().is_empty());
    assert!(rig.speech.heard.lock().unwrap().is_empty());
}

#[test]
fn the_level_moves_once_the_hold_is_kept() {
    let rig = rig();
    let id = begin_quiet(&rig, "main").unwrap();
    rig.mic.say(0.1);
    rig.captures.keep(&id).unwrap();
    assert!(rig.events.levels.lock().unwrap().is_empty());
    rig.mic.say(0.1);
    assert_eq!(rig.events.levels.lock().unwrap().len(), 1);
}

#[test]
fn a_quiet_start_leaves_the_phrase_before_it_to_finish() {
    let rig = rig();
    let first = begin(&rig, "main").unwrap();
    rig.mic.say(1.0);
    let pending = rig.captures.stop(&first).unwrap();
    let second = begin_quiet(&rig, "main").unwrap();
    pending.run();
    rig.captures.cancel(&second);
    let transcripts = rig.events.transcripts.lock().unwrap();
    assert_eq!(transcripts.len(), 1);
    assert_eq!(transcripts[0].1.capture_id, first);
}

#[test]
fn a_kept_hold_replaces_the_phrase_before_it() {
    let rig = rig();
    let first = begin(&rig, "main").unwrap();
    rig.mic.say(1.0);
    let pending = rig.captures.stop(&first).unwrap();
    let second = begin_quiet(&rig, "main").unwrap();
    rig.captures.keep(&second).unwrap();
    pending.run();
    assert!(rig.events.transcripts.lock().unwrap().is_empty());
}

#[test]
fn a_kept_hold_leaves_an_awaited_phrase_to_finish_and_stays_listening() {
    let rig = rig();
    let first = begin(&rig, "main").unwrap();
    rig.mic.say(1.0);
    let pending = rig.captures.stop(&first).unwrap();
    let second = begin_quiet(&rig, "main").unwrap();
    rig.captures
        .keep_beside(&second, vec![first.clone()])
        .unwrap();
    pending.run();
    rig.mic.say(1.0);
    rig.captures.stop(&second).unwrap().run();
    let transcripts = rig.events.transcripts.lock().unwrap();
    let ids: Vec<&str> = transcripts
        .iter()
        .map(|(_, payload)| payload.capture_id.as_str())
        .collect();
    assert_eq!(ids, [first.as_str(), second.as_str()]);
    assert_eq!(
        states_of(&rig, "main"),
        [
            MicState::Listening,
            MicState::Working,
            MicState::Listening,
            MicState::Working,
            MicState::Ready
        ]
    );
}

#[test]
fn a_hold_whose_early_start_failed_leaves_an_awaited_phrase_to_finish() {
    let rig = rig();
    let first = begin(&rig, "main").unwrap();
    rig.mic.say(1.0);
    let pending = rig.captures.stop(&first).unwrap();
    let second = begin_beside(&rig, "main", vec![first.clone()]).unwrap();
    pending.run();
    rig.mic.say(1.0);
    rig.captures.stop(&second).unwrap().run();
    let transcripts = rig.events.transcripts.lock().unwrap();
    let ids: Vec<&str> = transcripts
        .iter()
        .map(|(_, payload)| payload.capture_id.as_str())
        .collect();
    assert_eq!(ids, [first.as_str(), second.as_str()]);
}

#[test]
fn a_quiet_start_that_fails_tells_only_its_caller() {
    let rig = rig();
    rig.mic.fail_with(CaptureFault::Denied);
    assert_eq!(begin_quiet(&rig, "main"), Err(VoiceError::Denied));
    *rig.speech.readiness.lock().unwrap() = Readiness::Downloading;
    assert_eq!(begin_quiet(&rig, "main"), Err(VoiceError::ModelDownloading));
    assert!(states_of(&rig, "main").is_empty());
}

#[test]
fn a_keep_names_a_live_capture() {
    let rig = rig();
    let id = begin_quiet(&rig, "main").unwrap();
    rig.captures.cancel(&id);
    assert_eq!(rig.captures.keep(&id), Err(VoiceError::UnknownCapture));
}

#[test]
fn open_listening_goes_on_under_a_quiet_start_that_is_thrown_away() {
    let rig = listen_rig();
    let listening = listen(&rig, "main").unwrap();
    hear(&rig, [silence(1.0), tone(1.0, 0.3)].concat());
    let held = begin_beside_listening(&rig);
    hear(&rig, tone(0.25, 0.3));
    rig.captures.cancel(&held);
    hear(&rig, [tone(0.5, 0.3), silence(1.0)].concat());
    assert!(rig.captures.listen_step(&listening));
    assert_eq!(count_of(&rig), 1);
    assert_eq!(
        listen_states_of(&rig, "main"),
        vec![(ListenState::Listening, None)]
    );
}

#[test]
fn open_listening_gives_way_when_the_hold_is_kept_and_comes_back_after() {
    let rig = listen_rig();
    listen(&rig, "main").unwrap();
    let held = begin_quiet(&rig, "main").unwrap();
    assert_eq!(rig.mic.live.load(Ordering::SeqCst), 2);
    rig.captures.keep(&held).unwrap();
    assert_eq!(rig.mic.live.load(Ordering::SeqCst), 1);
    rig.captures.cancel(&held);
    assert_eq!(
        listen_states_of(&rig, "main"),
        vec![
            (ListenState::Listening, None),
            (ListenState::Paused, None),
            (ListenState::Listening, None)
        ]
    );
}

#[test]
fn words_said_into_the_hold_are_not_heard_a_second_time_by_open_listening() {
    let rig = listen_rig();
    let listening = listen(&rig, "main").unwrap();
    hear(&rig, silence(1.0));
    let held = begin_beside_listening(&rig);
    hear(&rig, tone(0.5, 0.3));
    rig.captures.keep(&held).unwrap();
    wait(1_000);
    assert!(rig.captures.listen_step(&listening));
    assert!(rig.speech.heard.lock().unwrap().is_empty());
}

#[test]
fn a_phrase_open_before_the_hold_keeps_only_what_came_before_it() {
    let rig = listen_rig();
    let listening = listen(&rig, "main").unwrap();
    hear(&rig, [silence(1.0), tone(1.0, 0.3)].concat());
    let held = begin_beside_listening(&rig);
    hear(&rig, tone(0.5, 0.3));
    rig.captures.keep(&held).unwrap();
    wait(1_000);
    assert!(rig.captures.listen_step(&listening));
    let heard = rig.speech.heard.lock().unwrap();
    assert_eq!(heard.len(), 1);
    assert!(heard[0].0 >= SAMPLE_RATE as usize);
    assert!(heard[0].0 < SAMPLE_RATE as usize * 3 / 2);
}

#[test]
fn a_hold_in_another_window_is_refused_when_it_is_kept_and_frees_the_mic() {
    let rig = listen_rig();
    listen(&rig, "main").unwrap();
    let held = begin_quiet(&rig, "win-2").unwrap();
    assert_eq!(rig.captures.keep(&held), Err(VoiceError::BusyInOtherWindow));
    assert_eq!(rig.mic.live.load(Ordering::SeqCst), 1);
    assert_eq!(
        rig.captures.stop(&held).err(),
        Some(VoiceError::UnknownCapture)
    );
}
