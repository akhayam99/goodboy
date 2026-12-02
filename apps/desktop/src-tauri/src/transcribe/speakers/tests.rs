use std::sync::mpsc::{channel, Receiver, Sender};
use std::sync::{Arc, Mutex};
use std::time::Duration;

use super::{CallTurns, CallTurnsParams, SpeakersEvents};
use crate::meeting_recorder::engine::fake::{Behavior, FakeEngine};
use crate::meeting_recorder::engine::TranscriptionEngine;
use crate::transcribe::diarize::{DiarizeError, Diarizer, Heard, Outcome, SpeakerTurn};
use crate::transcribe::speaker_store::tests::{Fixture, CAPTURE};

struct Told(Mutex<Sender<(String, usize)>>);

impl SpeakersEvents for Told {
    fn matched(&self, capture_id: &str, speakers: usize) {
        let _ = self
            .0
            .lock()
            .expect("lock")
            .send((capture_id.to_string(), speakers));
    }
}

struct Scripted(Result<Vec<SpeakerTurn>, DiarizeError>);

impl Diarizer for Scripted {
    fn turns(&self, _capture_id: &str) -> Result<Heard, DiarizeError> {
        self.0.clone().map(|turns| Heard {
            turns,
            room: Vec::new(),
        })
    }
}

fn turn(span: (u64, u64), speaker: u8) -> SpeakerTurn {
    SpeakerTurn {
        start_ms: span.0,
        end_ms: span.1,
        speaker,
    }
}

fn seeded() -> Fixture {
    let fixture = Fixture::new();
    fixture.add(0, "m0", "mic", (1_000, 3_000), "Is ledger-core ready");
    fixture.add(
        1,
        "l0",
        "call",
        (0, 4_000),
        "Let us start with the migration",
    );
    fixture.add(
        2,
        "l1",
        "call",
        (31_000, 38_000),
        "Northwind can take the cutover",
    );
    fixture
}

struct Rig {
    calls: CallTurns,
    engine: Arc<FakeEngine>,
    heard: Receiver<(String, usize)>,
}

fn rig(fixture: &Fixture, answer: Result<Vec<SpeakerTurn>, DiarizeError>) -> Rig {
    let (sender, heard) = channel();
    let engine = Arc::new(FakeEngine::new(Behavior::Echo));
    let calls = CallTurns::new(CallTurnsParams {
        engine: engine.clone(),
        diarizer: Arc::new(Scripted(answer)),
        store: Arc::new(fixture.store()),
        events: Arc::new(Told(Mutex::new(sender))),
    });
    Rig {
        calls,
        engine,
        heard,
    }
}

fn two_turns() -> Vec<SpeakerTurn> {
    vec![turn((0, 30_000), 0), turn((30_000, 60_000), 1)]
}

fn labels(fixture: &Fixture) -> Vec<Option<String>> {
    fixture.rows().into_iter().map(|row| row.2).collect()
}

#[test]
fn a_call_that_ends_is_labelled_in_the_background_and_the_page_is_told() {
    let fixture = seeded();
    let rig = rig(&fixture, Ok(two_turns()));
    rig.calls.call_ended(CAPTURE);
    let (capture, speakers) = rig
        .heard
        .recv_timeout(Duration::from_secs(10))
        .expect("the page is told");
    assert_eq!((capture.as_str(), speakers), (CAPTURE, 2));
    let keys = labels(&fixture);
    assert_eq!(keys[0], None);
    assert_eq!(keys[1].as_deref(), Some("A"));
    assert_eq!(keys[2].as_deref(), Some("B"));
}

#[test]
fn the_engine_underneath_hears_about_the_end_of_the_call_too() {
    let fixture = seeded();
    let rig = rig(&fixture, Ok(two_turns()));
    rig.calls.call_ended(CAPTURE);
    rig.heard
        .recv_timeout(Duration::from_secs(10))
        .expect("done");
    assert_eq!(rig.engine.ended(), vec![CAPTURE.to_string()]);
}

#[test]
fn a_failed_run_keeps_you_and_call_and_tells_nobody() {
    let fixture = seeded();
    let before = fixture.rows();
    let rig = rig(&fixture, Err(DiarizeError::Failed("stopped".to_string())));
    let outcome = rig.calls.finish_now(CAPTURE);
    assert_eq!(
        outcome,
        Outcome::Kept(DiarizeError::Failed("stopped".to_string()))
    );
    assert_eq!(fixture.rows(), before);
    assert!(rig.heard.try_recv().is_err());
}

#[test]
fn a_call_too_short_for_voices_stays_call() {
    let fixture = seeded();
    let rig = rig(&fixture, Err(DiarizeError::TooShort));
    assert_eq!(
        rig.calls.finish_now(CAPTURE),
        Outcome::Kept(DiarizeError::TooShort)
    );
    assert!(labels(&fixture).iter().all(Option::is_none));
}

#[test]
fn a_meeting_deleted_before_the_run_ended_is_dropped_without_a_word() {
    let fixture = seeded();
    fixture.delete_meeting();
    let rig = rig(&fixture, Ok(two_turns()));
    assert_eq!(rig.calls.finish_now(CAPTURE), Outcome::Dropped);
    assert!(rig.heard.try_recv().is_err());
}

#[test]
fn a_capture_the_store_has_never_heard_of_is_dropped() {
    let fixture = seeded();
    let rig = rig(&fixture, Ok(two_turns()));
    assert_eq!(
        rig.calls.finish_now("harborline-standup-2026-11-30"),
        Outcome::Dropped
    );
}

#[test]
fn the_wrapper_delegates_readiness_and_windows_to_the_engine() {
    let fixture = seeded();
    let rig = rig(&fixture, Ok(two_turns()));
    assert!(rig.calls.is_ready());
    let window = crate::meeting_recorder::engine::AudioWindow {
        channel: crate::meeting_recorder::capture::Channel::System,
        start_ms: 0,
        samples: vec![0.1; 160],
    };
    assert!(rig.calls.transcribe(&window).is_ok());
    assert_eq!(rig.engine.calls(), 1);
}
