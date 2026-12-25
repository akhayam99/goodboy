use std::sync::atomic::Ordering;

use super::gate::REPLY_TAIL_MS;
use super::listen_tests::{listen, listen_rig, wait};
use super::rig::{begin, begin_quiet, rig, Rig};
use crate::meeting_recorder::capture::SAMPLE_RATE;
use crate::voice::endpoint::test_support::{silence, tone};

const CHUNK_MS: usize = 20;

fn hear_under(rig: &Rig, samples: Vec<f32>, quiet_at_ms: i64) {
    let chunk = SAMPLE_RATE as usize * CHUNK_MS / 1_000;
    for (index, part) in samples.chunks(chunk).enumerate() {
        let now = ((index + 1) * CHUNK_MS) as i64;
        *rig.reply.quiet_in_ms.lock().unwrap() = Some(quiet_at_ms - now);
        wait(CHUNK_MS as i64);
        rig.mic.feed(part.to_vec());
    }
}

fn is_final_over_reply(rig: &Rig) -> Vec<bool> {
    rig.events
        .transcripts
        .lock()
        .unwrap()
        .iter()
        .filter(|(_, payload)| payload.is_final)
        .map(|(_, payload)| payload.is_over_reply)
        .collect()
}

#[test]
fn a_press_ends_the_reply_of_any_window_before_the_mic_opens() {
    let rig = rig();
    let id = begin_quiet(&rig, "main").unwrap();
    assert_eq!(rig.reply.hushes.load(Ordering::SeqCst), 1);
    rig.captures.cancel(&id);
}

#[test]
fn a_hold_keeps_nothing_before_the_reply_is_out_of_the_room() {
    let rig = rig();
    let id = begin_quiet(&rig, "main").unwrap();
    hear_under(&rig, tone(1.0, 0.3), 100);
    rig.captures.keep(&id).unwrap();
    rig.captures.stop(&id).unwrap().run();
    let kept_ms = 1_000 - 100 - REPLY_TAIL_MS as usize;
    assert_eq!(
        rig.speech.heard.lock().unwrap()[0].0,
        kept_ms * SAMPLE_RATE as usize / 1_000
    );
}

#[test]
fn a_hold_long_after_a_reply_keeps_every_sample() {
    let rig = rig();
    let id = begin(&rig, "main").unwrap();
    hear_under(&rig, tone(1.0, 0.3), -5_000);
    rig.captures.stop(&id).unwrap().run();
    assert_eq!(rig.speech.heard.lock().unwrap()[0].0, SAMPLE_RATE as usize);
    assert_eq!(is_final_over_reply(&rig), vec![false]);
}

#[test]
fn a_hold_that_talks_over_the_reply_is_marked_and_one_that_waits_is_not() {
    let rig = rig();
    let over = begin(&rig, "main").unwrap();
    hear_under(&rig, [tone(1.5, 0.3), silence(0.5)].concat(), 100);
    rig.captures.stop(&over).unwrap().run();
    let after = begin(&rig, "main").unwrap();
    hear_under(&rig, [silence(0.8), tone(1.0, 0.3)].concat(), 100);
    rig.captures.stop(&after).unwrap().run();
    assert_eq!(is_final_over_reply(&rig), vec![true, false]);
}

#[test]
fn open_listening_never_hears_the_reply_and_marks_speech_that_ran_over_it() {
    let rig = listen_rig();
    let id = listen(&rig, "main").unwrap();
    hear_under(&rig, [tone(1.5, 0.3), silence(1.2)].concat(), 5_000);
    assert!(rig.captures.listen_step(&id));
    assert!(rig.events.transcripts.lock().unwrap().is_empty());
    hear_under(&rig, [tone(1.5, 0.3), silence(1.2)].concat(), 100);
    assert!(rig.captures.listen_step(&id));
    hear_under(
        &rig,
        [silence(1.0), tone(1.5, 0.3), silence(1.2)].concat(),
        -5_000,
    );
    assert!(rig.captures.listen_step(&id));
    assert_eq!(is_final_over_reply(&rig), vec![true, false]);
}

#[test]
fn the_start_and_the_return_of_open_listening_end_a_reply_of_another_window() {
    let rig = listen_rig();
    let id = listen(&rig, "main").unwrap();
    assert_eq!(rig.reply.hushes.load(Ordering::SeqCst), 1);
    rig.captures.listen_pause(&id, "main").unwrap();
    rig.captures.listen_resume(&id, "main").unwrap();
    assert_eq!(rig.reply.hushes.load(Ordering::SeqCst), 2);
}
