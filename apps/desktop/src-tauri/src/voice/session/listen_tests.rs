use std::cell::Cell;
use std::sync::atomic::Ordering;

use super::listen::ListenParams;
use super::rig::{begin, rig_with, Rig};
use crate::meeting_recorder::capture::{CaptureFault, SAMPLE_RATE};
use crate::voice::endpoint::test_support::{hiss, silence, tone};
use crate::voice::error::VoiceError;
use crate::voice::types::{ListenState, ListenStop, MicState, Spoken};

thread_local! {
    static NOW: Cell<i64> = const { Cell::new(1_000) };
}

fn now() -> i64 {
    NOW.with(Cell::get)
}

fn listen_rig() -> Rig {
    NOW.with(|clock| clock.set(1_000));
    rig_with(now)
}

fn hear(rig: &Rig, samples: Vec<f32>) {
    for chunk in samples.chunks(SAMPLE_RATE as usize / 4) {
        rig.mic.feed(chunk.to_vec());
        let ms = chunk.len() as i64 * 1_000 / i64::from(SAMPLE_RATE);
        NOW.with(|clock| clock.set(clock.get() + ms));
    }
}

fn wait(ms: i64) {
    NOW.with(|clock| clock.set(clock.get() + ms));
}

fn listen(rig: &Rig, window_label: &str) -> Result<String, VoiceError> {
    rig.captures
        .listen_start(ListenParams {
            window_label,
            language: "it",
            vocabulary: vec!["ledger-core".to_string()],
            offered: vec!["it".to_string()],
            settled: None,
        })
        .map(|started| started.listen_id)
}

fn phrase_of(rig: &Rig, number: usize) -> (String, String, i64, i64) {
    let transcripts = rig.events.transcripts.lock().unwrap();
    let (label, payload) = &transcripts[number];
    let phrase = payload.phrase.clone().unwrap();
    (
        label.clone(),
        payload.committed.clone(),
        phrase.started_at_ms,
        phrase.ended_at_ms,
    )
}

fn count_of(rig: &Rig) -> usize {
    rig.events.transcripts.lock().unwrap().len()
}

fn states_of(rig: &Rig, window_label: &str) -> Vec<(ListenState, Option<ListenStop>)> {
    rig.events
        .listens
        .lock()
        .unwrap()
        .iter()
        .filter(|(label, _)| label == window_label)
        .map(|(_, payload)| (payload.state, payload.reason))
        .collect()
}

#[test]
fn a_phrase_ends_after_the_silence_and_goes_out_with_its_id_and_times() {
    let rig = listen_rig();
    let id = listen(&rig, "main").unwrap();
    hear(&rig, [silence(1.0), tone(1.5, 0.3), silence(0.4)].concat());
    assert!(rig.captures.listen_step(&id));
    assert_eq!(count_of(&rig), 0);
    hear(&rig, silence(0.6));
    assert!(rig.captures.listen_step(&id));
    assert_eq!(count_of(&rig), 1);
    let (label, text, started, ended) = phrase_of(&rig, 0);
    assert_eq!(label, "main");
    assert_eq!(text, "apri il calendario");
    assert!(ended > started);
    let transcripts = rig.events.transcripts.lock().unwrap();
    let payload = &transcripts[0].1;
    assert_eq!(payload.capture_id, id);
    assert!(payload.is_final);
    assert!(payload
        .phrase
        .as_ref()
        .unwrap()
        .id
        .starts_with("voice-phrase-"));
    assert_eq!(
        states_of(&rig, "main"),
        vec![(ListenState::Listening, None)]
    );
}

#[test]
fn a_short_pause_inside_a_phrase_does_not_split_it() {
    let rig = listen_rig();
    let id = listen(&rig, "main").unwrap();
    hear(
        &rig,
        [
            silence(1.0),
            tone(1.0, 0.3),
            silence(0.5),
            tone(1.0, 0.3),
            silence(1.2),
        ]
        .concat(),
    );
    assert!(rig.captures.listen_step(&id));
    assert_eq!(count_of(&rig), 1);
}

#[test]
fn two_phrases_in_a_row_come_out_one_each_in_order_and_the_mic_never_closed() {
    let rig = listen_rig();
    let id = listen(&rig, "main").unwrap();
    hear(
        &rig,
        [
            silence(1.0),
            tone(1.0, 0.3),
            silence(1.2),
            tone(1.5, 0.3),
            silence(1.2),
        ]
        .concat(),
    );
    assert!(rig.captures.listen_step(&id));
    assert_eq!(count_of(&rig), 2);
    let first = phrase_of(&rig, 0);
    let second = phrase_of(&rig, 1);
    assert!(second.2 > first.2);
    let transcripts = rig.events.transcripts.lock().unwrap();
    assert_ne!(
        transcripts[0].1.phrase.as_ref().unwrap().id,
        transcripts[1].1.phrase.as_ref().unwrap().id
    );
    assert_eq!(rig.mic.opened.load(Ordering::SeqCst), 1);
    assert!(!rig.mic.is_stopped());
}

#[test]
fn nonstop_speech_is_forced_out_at_thirty_seconds_without_losing_audio() {
    let rig = listen_rig();
    let id = listen(&rig, "main").unwrap();
    hear(&rig, [silence(0.5), tone(40.0, 0.3), silence(1.2)].concat());
    assert!(rig.captures.listen_step(&id));
    assert_eq!(count_of(&rig), 2);
    let heard: usize = rig
        .speech
        .heard
        .lock()
        .unwrap()
        .iter()
        .map(|(samples, _)| *samples)
        .sum();
    assert!(heard >= 40 * SAMPLE_RATE as usize);
    assert_eq!(phrase_of(&rig, 0).3, phrase_of(&rig, 1).2);
}

#[test]
fn noise_and_a_steady_fan_are_not_phrases_and_never_reach_the_engine() {
    let rig = listen_rig();
    let id = listen(&rig, "main").unwrap();
    hear(
        &rig,
        [hiss(10.0, 0.02), silence(1.5), tone(0.1, 0.5), silence(1.5)].concat(),
    );
    assert!(rig.captures.listen_step(&id));
    assert_eq!(count_of(&rig), 0);
    assert!(rig.speech.heard.lock().unwrap().is_empty());
}

#[test]
fn a_phrase_the_engine_hears_as_nothing_sends_nothing() {
    let rig = listen_rig();
    *rig.speech.reply.lock().unwrap() = Ok(Spoken {
        text: String::new(),
        language: None,
        settled: None,
    });
    let id = listen(&rig, "main").unwrap();
    hear(&rig, [silence(1.0), tone(1.0, 0.3), silence(1.2)].concat());
    assert!(rig.captures.listen_step(&id));
    assert_eq!(rig.speech.heard.lock().unwrap().len(), 1);
    assert_eq!(count_of(&rig), 0);
}

#[test]
fn a_silent_minute_switches_it_off_and_says_quiet() {
    let rig = listen_rig();
    let id = listen(&rig, "main").unwrap();
    hear(&rig, silence(59.0));
    assert!(rig.captures.listen_step(&id));
    hear(&rig, silence(2.0));
    assert!(!rig.captures.listen_step(&id));
    assert!(rig.mic.is_stopped());
    assert_eq!(
        states_of(&rig, "main").last(),
        Some(&(ListenState::Stopped, Some(ListenStop::Quiet)))
    );
}

#[test]
fn a_phrase_in_progress_keeps_the_minute_from_running_out() {
    let rig = listen_rig();
    let id = listen(&rig, "main").unwrap();
    hear(&rig, silence(50.0));
    hear(&rig, tone(20.0, 0.3));
    assert!(rig.captures.listen_step(&id));
    hear(&rig, silence(0.5));
    assert!(rig.captures.listen_step(&id));
}

#[test]
fn a_pause_closes_the_mic_and_a_resume_opens_it_again() {
    let rig = listen_rig();
    let id = listen(&rig, "main").unwrap();
    rig.captures.listen_pause(&id, "main").unwrap();
    assert!(rig.mic.is_stopped());
    rig.captures.listen_resume(&id, "main").unwrap();
    assert!(!rig.mic.is_stopped());
    assert_eq!(rig.mic.opened.load(Ordering::SeqCst), 2);
    assert_eq!(
        states_of(&rig, "main"),
        vec![
            (ListenState::Listening, None),
            (ListenState::Paused, None),
            (ListenState::Listening, None)
        ]
    );
}

#[test]
fn a_pause_in_the_middle_of_a_phrase_sends_what_was_said_whole() {
    let rig = listen_rig();
    let id = listen(&rig, "main").unwrap();
    hear(&rig, [silence(1.0), tone(1.5, 0.3)].concat());
    rig.captures.listen_pause(&id, "main").unwrap();
    assert!(rig.captures.listen_step(&id));
    assert_eq!(count_of(&rig), 1);
    rig.captures.listen_resume(&id, "main").unwrap();
    hear(&rig, [silence(0.5), tone(1.0, 0.3), silence(1.2)].concat());
    assert!(rig.captures.listen_step(&id));
    assert_eq!(count_of(&rig), 2);
}

#[test]
fn the_minute_keeps_counting_while_paused() {
    let rig = listen_rig();
    let id = listen(&rig, "main").unwrap();
    rig.captures.listen_pause(&id, "main").unwrap();
    wait(30_000);
    assert!(rig.captures.listen_step(&id));
    wait(31_000);
    assert!(!rig.captures.listen_step(&id));
    assert_eq!(
        states_of(&rig, "main").last(),
        Some(&(ListenState::Stopped, Some(ListenStop::Quiet)))
    );
}

#[test]
fn a_second_window_takes_the_mic_and_the_first_hears_it_was_moved() {
    let rig = listen_rig();
    let first = listen(&rig, "main").unwrap();
    let second = listen(&rig, "win-2").unwrap();
    assert_ne!(first, second);
    assert_eq!(rig.mic.opened.load(Ordering::SeqCst), 2);
    assert_eq!(
        states_of(&rig, "main"),
        vec![
            (ListenState::Listening, None),
            (ListenState::Stopped, Some(ListenStop::Moved))
        ]
    );
    assert_eq!(
        states_of(&rig, "win-2"),
        vec![(ListenState::Listening, None)]
    );
    assert!(!rig.captures.listen_step(&first));
    hear(&rig, [silence(1.0), tone(1.0, 0.3), silence(1.2)].concat());
    assert!(rig.captures.listen_step(&second));
    assert_eq!(phrase_of(&rig, 0).0, "win-2");
}

#[test]
fn a_window_can_only_drive_its_own_listening() {
    let rig = listen_rig();
    let id = listen(&rig, "main").unwrap();
    assert_eq!(
        rig.captures.listen_pause(&id, "win-2"),
        Err(VoiceError::WrongWindow)
    );
    assert_eq!(
        rig.captures.listen_stop(&id, "win-2"),
        Err(VoiceError::WrongWindow)
    );
    assert_eq!(
        rig.captures.listen_resume("voice-listen-99", "main"),
        Err(VoiceError::UnknownCapture)
    );
}

#[test]
fn a_second_start_from_the_same_window_returns_the_live_listening() {
    let rig = listen_rig();
    let first = listen(&rig, "main").unwrap();
    let again = rig
        .captures
        .listen_start(ListenParams {
            window_label: "main",
            language: "it",
            vocabulary: Vec::new(),
            offered: Vec::new(),
            settled: None,
        })
        .unwrap();
    assert_eq!(again.listen_id, first);
    assert!(!again.is_new);
    assert_eq!(rig.mic.opened.load(Ordering::SeqCst), 1);
}

#[test]
fn a_meeting_being_recorded_refuses_listening_but_the_hold_still_works() {
    let rig = listen_rig();
    rig.is_meeting.store(true, Ordering::SeqCst);
    assert_eq!(listen(&rig, "main"), Err(VoiceError::MeetingRecording));
    assert_eq!(rig.mic.opened.load(Ordering::SeqCst), 0);
    let id = begin(&rig, "main").unwrap();
    rig.mic.say(1.0);
    rig.captures.stop(&id).unwrap().run();
    assert_eq!(count_of(&rig), 1);
}

#[test]
fn a_lost_device_switches_it_off_and_says_so() {
    let rig = listen_rig();
    let id = listen(&rig, "main").unwrap();
    rig.mic
        .lose(CaptureFault::DeviceLost("unplugged".to_string()));
    assert!(!rig.captures.listen_step(&id));
    assert!(rig.mic.is_stopped());
    assert_eq!(
        states_of(&rig, "main").last(),
        Some(&(ListenState::Stopped, Some(ListenStop::DeviceLost)))
    );
}

#[test]
fn a_blocked_mic_is_a_typed_fault_with_its_reason() {
    let rig = listen_rig();
    rig.mic.fail_with(CaptureFault::Denied);
    assert_eq!(listen(&rig, "main"), Err(VoiceError::Denied));
    assert_eq!(
        states_of(&rig, "main"),
        vec![(ListenState::Stopped, Some(ListenStop::Blocked))]
    );
    assert!(listen(&rig, "main").is_ok());
}

#[test]
fn a_stop_closes_the_mic_and_drops_what_was_waiting() {
    let rig = listen_rig();
    let id = listen(&rig, "main").unwrap();
    hear(&rig, [silence(1.0), tone(1.0, 0.3), silence(1.2)].concat());
    rig.captures.listen_stop(&id, "main").unwrap();
    assert!(rig.mic.is_stopped());
    assert!(!rig.captures.listen_step(&id));
    assert_eq!(count_of(&rig), 0);
    assert_eq!(
        states_of(&rig, "main").last(),
        Some(&(ListenState::Stopped, Some(ListenStop::Stopped)))
    );
}

#[test]
fn a_stop_in_the_middle_of_a_transcription_drops_its_answer() {
    let rig = listen_rig();
    let id = listen(&rig, "main").unwrap();
    hear(&rig, [silence(1.0), tone(1.0, 0.3), silence(1.2)].concat());
    let captures = std::sync::Arc::clone(&rig.captures);
    let stopping = id.clone();
    *rig.speech.on_transcribe.lock().unwrap() = Some(Box::new(move || {
        captures.listen_stop(&stopping, "main").unwrap();
    }));
    assert!(!rig.captures.listen_step(&id));
    assert_eq!(count_of(&rig), 0);
    assert_eq!(
        states_of(&rig, "main").last(),
        Some(&(ListenState::Stopped, Some(ListenStop::Stopped)))
    );
}

#[test]
fn a_hold_in_the_same_window_takes_the_mic_and_hands_it_back() {
    let rig = listen_rig();
    let id = listen(&rig, "main").unwrap();
    let held = begin(&rig, "main").unwrap();
    assert_eq!(
        states_of(&rig, "main"),
        vec![(ListenState::Listening, None), (ListenState::Paused, None)]
    );
    rig.mic.say(1.0);
    rig.captures.stop(&held).unwrap().run();
    assert_eq!(
        states_of(&rig, "main").last(),
        Some(&(ListenState::Listening, None))
    );
    assert!(!rig.mic.is_stopped());
    assert!(rig.captures.listen_step(&id));
    assert_eq!(
        super::lock(&rig.events.states)
            .iter()
            .filter(|(_, state)| *state == MicState::Listening)
            .count(),
        1
    );
}

#[test]
fn a_hold_in_another_window_is_busy_while_listening() {
    let rig = listen_rig();
    listen(&rig, "main").unwrap();
    assert_eq!(begin(&rig, "win-2"), Err(VoiceError::BusyInOtherWindow));
}

#[test]
fn a_listening_start_while_holding_is_refused() {
    let rig = listen_rig();
    begin(&rig, "main").unwrap();
    assert_eq!(listen(&rig, "main"), Err(VoiceError::Holding));
    assert_eq!(listen(&rig, "win-2"), Err(VoiceError::BusyInOtherWindow));
}

#[test]
fn closing_the_window_switches_listening_off() {
    let rig = listen_rig();
    let id = listen(&rig, "main").unwrap();
    rig.captures.cancel_window("main");
    assert!(rig.mic.is_stopped());
    assert!(!rig.captures.listen_step(&id));
}
