use std::sync::atomic::Ordering;
use std::sync::{Arc, Mutex};

use super::listen::ListenParams;
use super::listen_tests::{
    count_of, hear, listen, listen_rig, live_mics, now, states_of, wait, NOW,
};
use super::rig::{begin, rig_with, Hook};
use crate::voice::endpoint::test_support::{silence, tone};
use crate::voice::error::VoiceError;
use crate::voice::types::{ListenState, ListenStop};

static RACE: Mutex<Option<Hook>> = Mutex::new(None);

fn racing_now() -> i64 {
    let armed = RACE.lock().unwrap().take();
    if let Some(hook) = armed {
        hook();
    }
    now()
}

fn main_params() -> ListenParams<'static> {
    ListenParams {
        window_label: "main",
        language: "it",
        vocabulary: Vec::new(),
        words: Default::default(),
        offered: Vec::new(),
        settled: None,
    }
}

#[test]
fn a_meeting_that_starts_while_listening_ends_it_and_drops_what_waits() {
    let rig = listen_rig();
    let id = listen(&rig, "main").unwrap();
    hear(&rig, [silence(1.0), tone(1.5, 0.3), silence(1.2)].concat());
    rig.is_meeting.store(true, Ordering::SeqCst);
    assert!(!rig.captures.listen_step(&id));
    assert_eq!(count_of(&rig), 0);
    assert!(rig.speech.heard.lock().unwrap().is_empty());
    assert!(rig.mic.is_stopped());
    assert_eq!(
        states_of(&rig, "main").last(),
        Some(&(ListenState::Stopped, Some(ListenStop::Meeting)))
    );
    assert!(begin(&rig, "main").is_ok());
}

#[test]
fn a_meeting_that_starts_while_paused_ends_listening_too() {
    let rig = listen_rig();
    let id = listen(&rig, "main").unwrap();
    rig.captures.listen_pause(&id, "main").unwrap();
    rig.is_meeting.store(true, Ordering::SeqCst);
    assert!(!rig.captures.listen_step(&id));
    assert_eq!(
        states_of(&rig, "main").last(),
        Some(&(ListenState::Stopped, Some(ListenStop::Meeting)))
    );
}

#[test]
fn the_stop_reason_of_a_meeting_reads_as_one_word() {
    assert_eq!(
        serde_json::to_string(&ListenStop::Meeting).unwrap_or_default(),
        "\"meeting\""
    );
}

#[test]
fn two_starts_of_one_window_that_race_share_the_one_listening() {
    NOW.with(|clock| clock.set(1_000));
    let rig = rig_with(racing_now);
    let nested: Arc<Mutex<Option<String>>> = Arc::new(Mutex::new(None));
    let captures = Arc::clone(&rig.captures);
    let seen = Arc::clone(&nested);
    *RACE.lock().unwrap() = Some(Box::new(move || {
        let started = captures.listen_start(main_params()).unwrap();
        *seen.lock().unwrap() = Some(started.listen_id);
    }));
    let outer = rig.captures.listen_start(main_params()).unwrap();
    assert_eq!(
        Some(outer.listen_id.clone()),
        nested.lock().unwrap().clone()
    );
    assert!(!outer.is_new);
    assert_eq!(live_mics(&rig), 1);
    rig.captures.listen_stop(&outer.listen_id, "main").unwrap();
    assert_eq!(live_mics(&rig), 0);
}

#[test]
fn the_minute_does_not_run_while_goodboy_works_and_starts_from_zero_after() {
    let rig = listen_rig();
    let id = listen(&rig, "main").unwrap();
    wait(30_000);
    rig.captures.listen_wait(&id, "main", true).unwrap();
    wait(120_000);
    assert!(rig.captures.listen_step(&id));
    rig.captures.listen_wait(&id, "main", false).unwrap();
    wait(59_000);
    assert!(rig.captures.listen_step(&id));
    wait(2_000);
    assert!(!rig.captures.listen_step(&id));
    assert_eq!(
        states_of(&rig, "main").last(),
        Some(&(ListenState::Stopped, Some(ListenStop::Quiet)))
    );
}

#[test]
fn a_wait_past_five_minutes_no_longer_counts() {
    let rig = listen_rig();
    let id = listen(&rig, "main").unwrap();
    rig.captures.listen_wait(&id, "main", true).unwrap();
    wait(299_000);
    assert!(rig.captures.listen_step(&id));
    wait(2_000);
    assert!(rig.captures.listen_step(&id));
    wait(59_000);
    assert!(!rig.captures.listen_step(&id));
    assert_eq!(
        states_of(&rig, "main").last(),
        Some(&(ListenState::Stopped, Some(ListenStop::Quiet)))
    );
}

#[test]
fn saying_waiting_again_and_again_does_not_stretch_the_five_minutes() {
    let rig = listen_rig();
    let id = listen(&rig, "main").unwrap();
    rig.captures.listen_wait(&id, "main", true).unwrap();
    wait(200_000);
    assert!(rig.captures.listen_step(&id));
    rig.captures.listen_wait(&id, "main", false).unwrap();
    rig.captures.listen_wait(&id, "main", true).unwrap();
    wait(101_000);
    assert!(!rig.captures.listen_step(&id));
}

#[test]
fn words_give_the_wait_its_five_minutes_back() {
    let rig = listen_rig();
    let id = listen(&rig, "main").unwrap();
    rig.captures.listen_wait(&id, "main", true).unwrap();
    wait(280_000);
    assert!(rig.captures.listen_step(&id));
    hear(&rig, [silence(1.0), tone(1.5, 0.3), silence(1.2)].concat());
    assert!(rig.captures.listen_step(&id));
    assert_eq!(count_of(&rig), 1);
    wait(120_000);
    assert!(rig.captures.listen_step(&id));
}

#[test]
fn only_the_window_that_listens_can_say_it_waits() {
    let rig = listen_rig();
    let id = listen(&rig, "main").unwrap();
    assert_eq!(
        rig.captures.listen_wait(&id, "win-2", true),
        Err(VoiceError::WrongWindow)
    );
    assert_eq!(
        rig.captures.listen_wait("voice-listen-99", "main", true),
        Err(VoiceError::UnknownCapture)
    );
}

#[test]
fn a_key_press_keeps_the_half_said_phrase_back_and_a_stop_drops_it() {
    let rig = listen_rig();
    let id = listen(&rig, "main").unwrap();
    hear(&rig, [silence(1.0), tone(1.5, 0.3)].concat());
    let held = begin(&rig, "main").unwrap();
    wait(100);
    assert!(rig.captures.listen_step(&id));
    assert_eq!(count_of(&rig), 0);
    rig.captures.listen_stop(&id, "main").unwrap();
    rig.captures.cancel(&held);
    assert!(!rig.captures.listen_step(&id));
    assert_eq!(count_of(&rig), 0);
    assert!(rig.speech.heard.lock().unwrap().is_empty());
}

#[test]
fn a_real_hold_sends_the_words_said_before_it() {
    let rig = listen_rig();
    let id = listen(&rig, "main").unwrap();
    hear(&rig, [silence(1.0), tone(1.5, 0.3)].concat());
    let held = begin(&rig, "main").unwrap();
    wait(400);
    assert!(rig.captures.listen_step(&id));
    assert_eq!(count_of(&rig), 1);
    rig.mic.say(1.0);
    rig.captures.stop(&held).unwrap().run();
    assert_eq!(count_of(&rig), 2);
}

#[test]
fn a_hold_that_ends_early_still_sends_the_words_said_before_it() {
    let rig = listen_rig();
    let id = listen(&rig, "main").unwrap();
    hear(&rig, [silence(1.0), tone(1.5, 0.3)].concat());
    let held = begin(&rig, "main").unwrap();
    wait(100);
    rig.captures.cancel(&held);
    assert!(rig.captures.listen_step(&id));
    assert_eq!(count_of(&rig), 1);
}

#[test]
fn a_hold_in_another_window_takes_the_mic_from_a_paused_listening() {
    let rig = listen_rig();
    let id = listen(&rig, "main").unwrap();
    rig.captures.listen_pause(&id, "main").unwrap();
    let held = begin(&rig, "win-2").unwrap();
    assert_eq!(
        states_of(&rig, "main").last(),
        Some(&(ListenState::Stopped, Some(ListenStop::Moved)))
    );
    assert!(!rig.captures.listen_step(&id));
    rig.mic.say(1.0);
    rig.captures.stop(&held).unwrap().run();
    assert_eq!(count_of(&rig), 1);
    assert_eq!(live_mics(&rig), 0);
}

#[test]
fn releasing_a_window_closes_its_hold_and_its_listening_and_a_start_after_it_lives() {
    let rig = listen_rig();
    let id = listen(&rig, "main").unwrap();
    begin(&rig, "main").unwrap();
    rig.captures.cancel_window("main");
    assert_eq!(live_mics(&rig), 0);
    assert!(!rig.captures.listen_step(&id));
    let next = listen(&rig, "main").unwrap();
    assert_ne!(next, id);
    assert_eq!(live_mics(&rig), 1);
    assert!(rig.captures.listen_step(&next));
}

#[test]
fn releasing_one_window_leaves_the_other_listening() {
    let rig = listen_rig();
    let id = listen(&rig, "main").unwrap();
    rig.captures.cancel_window("win-2");
    assert!(rig.captures.listen_step(&id));
    assert_eq!(live_mics(&rig), 1);
}
