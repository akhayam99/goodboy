use std::sync::atomic::Ordering;

use super::listen_tests::{listen, listen_rig, now, states_of as listen_states_of, wait};
use super::rig::{begin, begin_quiet, states_of};
use crate::voice::error::VoiceError;
use crate::voice::types::{ListenState, MicState, MAX_CAPTURE_SECONDS, MAX_HOLD_MS};

fn pass_a_second() {
    wait(1_000);
    assert!(now() < 60_000, "the microphone is still open");
}

#[test]
fn a_hold_nobody_ends_closes_the_microphone_and_sends_nothing() {
    let rig = listen_rig();
    let id = begin(&rig, "main").unwrap();
    let started_at = now();
    rig.mic.say(1.0);
    rig.captures.watch_hold(&id, pass_a_second);
    assert_eq!(now() - started_at, MAX_HOLD_MS);
    assert!(rig.mic.is_stopped());
    assert!(!rig.captures.is_holding());
    assert!(rig.speech.heard.lock().unwrap().is_empty());
    assert_eq!(
        states_of(&rig, "main"),
        vec![MicState::Listening, MicState::Ready]
    );
    let transcripts = rig.events.transcripts.lock().unwrap();
    assert_eq!(transcripts.len(), 1);
    let payload = &transcripts[0].1;
    assert_eq!(payload.capture_id, id);
    assert!(payload.is_final);
    assert_eq!(payload.committed, "");
    assert!(payload.error.is_some());
}

#[test]
fn an_early_microphone_nobody_ends_closes_without_a_word() {
    let rig = listen_rig();
    let id = begin_quiet(&rig, "main").unwrap();
    rig.captures.watch_hold(&id, pass_a_second);
    assert!(rig.mic.is_stopped());
    assert!(states_of(&rig, "main").is_empty());
    assert!(rig.events.transcripts.lock().unwrap().is_empty());
}

#[test]
fn the_limit_of_the_page_comes_first() {
    let rig = listen_rig();
    let id = begin(&rig, "main").unwrap();
    rig.mic.say(1.0);
    wait(MAX_CAPTURE_SECONDS as i64 * 1_000 + 2_000);
    assert!(rig.captures.check_hold(&id));
    rig.captures.stop(&id).unwrap().run();
    assert!(!rig.captures.check_hold(&id));
    let transcripts = rig.events.transcripts.lock().unwrap();
    assert_eq!(transcripts.len(), 1);
    assert_eq!(transcripts[0].1.committed, "apri il calendario");
}

#[test]
fn a_watch_of_an_ended_hold_leaves_the_next_one_alone() {
    let rig = listen_rig();
    let first = begin(&rig, "main").unwrap();
    rig.captures.cancel(&first);
    wait(MAX_HOLD_MS);
    let second = begin(&rig, "main").unwrap();
    assert!(!rig.captures.check_hold(&first));
    assert!(rig.captures.check_hold(&second));
    assert!(rig.captures.is_holding());
}

#[test]
fn open_listening_outlives_the_limit_of_a_hold() {
    let rig = listen_rig();
    let listening = listen(&rig, "main").unwrap();
    wait(MAX_HOLD_MS + 5_000);
    assert!(!rig.captures.check_hold(&listening));
    assert!(rig.captures.listen_step(&listening));
    assert_eq!(rig.mic.live.load(Ordering::SeqCst), 1);
    assert_eq!(
        listen_states_of(&rig, "main"),
        vec![(ListenState::Listening, None)]
    );
}

#[test]
fn a_stop_after_the_limit_finds_no_hold() {
    let rig = listen_rig();
    let id = begin(&rig, "main").unwrap();
    wait(MAX_HOLD_MS);
    assert!(!rig.captures.check_hold(&id));
    assert_eq!(
        rig.captures.stop(&id).err(),
        Some(VoiceError::UnknownCapture)
    );
}
