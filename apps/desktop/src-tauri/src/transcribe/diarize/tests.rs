use std::sync::Mutex;

use super::{
    align, match_speakers, speaker_key_of, DiarizeError, Diarizer, Heard, MatchParams, Outcome,
    SpeakerTurn,
};
use crate::transcribe::speaker_store::tests::{Fixture, CAPTURE};
use crate::transcribe::speaker_store::{
    Applied, CallLine, Piece, RoomSpan, SpeakerStore, StoreError,
};

fn line(id: &str, span: (u64, u64), text: &str) -> CallLine {
    CallLine {
        id: id.to_string(),
        start_ms: span.0,
        end_ms: span.1,
        text: text.to_string(),
    }
}

fn turn(span: (u64, u64), speaker: u8) -> SpeakerTurn {
    SpeakerTurn {
        start_ms: span.0,
        end_ms: span.1,
        speaker,
    }
}

fn keys(pieces: &[crate::transcribe::speaker_store::Piece]) -> Vec<Option<&str>> {
    pieces
        .iter()
        .map(|piece| piece.speaker_key.as_deref())
        .collect()
}

fn two_speaker_lines() -> Vec<CallLine> {
    vec![
        line("l0", (0, 4_000), "Let us start with the migration"),
        line("l1", (31_000, 38_000), "Northwind can take the cutover"),
        line("l2", (58_000, 64_000), "fine then I will write it up"),
    ]
}

fn two_speaker_turns() -> Vec<SpeakerTurn> {
    vec![
        turn((0, 30_000), 0),
        turn((30_000, 60_000), 1),
        turn((60_000, 90_000), 0),
    ]
}

#[test]
fn the_two_speaker_fixture_labels_by_turn_and_splits_at_the_turn() {
    let pieces = align(&two_speaker_lines(), &two_speaker_turns());
    assert_eq!(keys(&pieces), [Some("A"), Some("B"), Some("B"), Some("A")]);
    assert_eq!(pieces[2].text, "fine then");
    assert_eq!(pieces[3].text, "I will write it up");
    assert_eq!(pieces[2].id, "l2");
    assert_eq!(pieces[3].id, "l2.1");
    assert_eq!((pieces[2].start_ms, pieces[2].end_ms), (58_000, 60_000));
    assert_eq!((pieces[3].start_ms, pieces[3].end_ms), (60_000, 64_000));
}

#[test]
fn a_line_that_dips_into_another_turn_for_less_than_the_minimum_takes_the_majority() {
    let lines = vec![line(
        "l0",
        (0, 10_000),
        "we should ship the payments-api change on friday morning",
    )];
    let turns = vec![turn((0, 9_000), 0), turn((9_000, 20_000), 1)];
    let pieces = align(&lines, &turns);
    assert_eq!(keys(&pieces), [Some("A")]);
    assert_eq!(pieces[0].text, lines[0].text);
}

#[test]
fn a_short_line_across_two_turns_is_not_split() {
    let lines = vec![line("l0", (0, 6_000), "yes ok")];
    let turns = vec![turn((0, 2_000), 0), turn((2_000, 6_000), 1)];
    let pieces = align(&lines, &turns);
    assert_eq!(keys(&pieces), [Some("B")]);
}

#[test]
fn a_line_in_a_gap_takes_the_nearest_turn_only_when_it_is_close() {
    let near = vec![line("l0", (31_000, 33_000), "close to a turn")];
    let far = vec![line("l1", (50_000, 52_000), "far from every turn")];
    let turns = vec![turn((0, 30_000), 0)];
    assert_eq!(keys(&align(&near, &turns)), [Some("A")]);
    assert_eq!(keys(&align(&far, &turns)), [None]);
}

#[test]
fn a_line_with_no_turns_at_all_stays_unlabelled() {
    let pieces = align(&two_speaker_lines(), &[]);
    assert_eq!(keys(&pieces), [None, None, None]);
}

#[test]
fn speaker_keys_are_letters_in_order() {
    assert_eq!(speaker_key_of(0), "A");
    assert_eq!(speaker_key_of(1), "B");
    assert_eq!(speaker_key_of(7), "H");
}

struct Fixed(Vec<SpeakerTurn>);

impl Diarizer for Fixed {
    fn turns(&self, _capture_id: &str) -> Result<Heard, DiarizeError> {
        Ok(Heard {
            turns: self.0.clone(),
            room: Vec::new(),
        })
    }
}

struct UnavailableDiarizer;

impl Diarizer for UnavailableDiarizer {
    fn turns(&self, _capture_id: &str) -> Result<Heard, DiarizeError> {
        Err(DiarizeError::Unavailable)
    }
}

struct Failing;

impl Diarizer for Failing {
    fn turns(&self, _capture_id: &str) -> Result<Heard, DiarizeError> {
        Err(DiarizeError::Failed("the voice model stopped".to_string()))
    }
}

struct DeletesMeeting<'a> {
    fixture: &'a Fixture,
    ran: Mutex<bool>,
}

impl Diarizer for DeletesMeeting<'_> {
    fn turns(&self, _capture_id: &str) -> Result<Heard, DiarizeError> {
        self.fixture.delete_meeting();
        *self.ran.lock().unwrap() = true;
        Ok(Heard {
            turns: two_speaker_turns(),
            room: Vec::new(),
        })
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
    fixture.add(
        3,
        "l2",
        "call",
        (58_000, 64_000),
        "fine then I will write it up",
    );
    fixture
}

fn run(fixture: &Fixture, diarizer: &dyn Diarizer) -> Outcome {
    let store = fixture.store();
    match_speakers(MatchParams {
        capture_id: CAPTURE,
        diarizer,
        store: &store,
    })
}

fn keys_in(fixture: &Fixture) -> Vec<Option<String>> {
    fixture.rows().into_iter().map(|row| row.2).collect()
}

#[test]
fn a_run_labels_the_call_and_never_the_microphone() {
    let fixture = seeded();
    let outcome = run(&fixture, &Fixed(two_speaker_turns()));
    assert_eq!(outcome, Outcome::Matched { speakers: 2 });
    let rows = fixture.rows();
    assert_eq!(rows.len(), 5);
    assert_eq!(rows[0].2, None);
    let texts: Vec<&str> = rows.iter().map(|row| row.3.as_str()).collect();
    assert_eq!(texts[3], "fine then");
    assert_eq!(texts[4], "I will write it up");
}

#[test]
fn a_run_that_fails_keeps_you_and_call() {
    let fixture = seeded();
    let before = fixture.rows();
    let outcome = run(&fixture, &Failing);
    assert_eq!(
        outcome,
        Outcome::Kept(DiarizeError::Failed("the voice model stopped".to_string()))
    );
    assert_eq!(fixture.rows(), before);
    assert!(keys_in(&fixture).iter().all(Option::is_none));
}

#[test]
fn an_engine_that_is_not_there_keeps_you_and_call() {
    let fixture = seeded();
    let outcome = run(&fixture, &UnavailableDiarizer);
    assert_eq!(outcome, Outcome::Kept(DiarizeError::Unavailable));
    assert!(keys_in(&fixture).iter().all(Option::is_none));
}

#[test]
fn a_run_that_finishes_after_the_meeting_was_deleted_is_dropped() {
    let fixture = seeded();
    let diarizer = DeletesMeeting {
        fixture: &fixture,
        ran: Mutex::new(false),
    };
    let outcome = run(&fixture, &diarizer);
    assert!(*diarizer.ran.lock().unwrap());
    assert_eq!(outcome, Outcome::Dropped);
    assert_eq!(fixture.rows().len(), 0);
}

#[test]
fn a_capture_that_is_still_recording_is_not_matched() {
    let fixture = seeded();
    fixture.set_state("recording");
    assert_eq!(run(&fixture, &Fixed(two_speaker_turns())), Outcome::Dropped);
    assert!(keys_in(&fixture).iter().all(Option::is_none));
}

#[test]
fn turns_on_another_clock_than_the_transcript_are_not_applied() {
    let fixture = Fixture::new();
    fixture.add(
        0,
        "l0",
        "call",
        (120_000, 124_000),
        "Let us start with the migration",
    );
    fixture.add(
        1,
        "l1",
        "call",
        (151_000, 158_000),
        "Northwind can take the cutover",
    );
    let before = fixture.rows();
    let outcome = run(&fixture, &Fixed(two_speaker_turns()));
    assert!(matches!(outcome, Outcome::Kept(DiarizeError::Failed(_))));
    assert_eq!(fixture.rows(), before);
}

#[test]
fn turns_that_start_after_the_first_line_are_applied_to_the_lines_they_cover() {
    let fixture = Fixture::new();
    fixture.add(
        0,
        "l0",
        "call",
        (0, 4_000),
        "Let us start with the migration",
    );
    fixture.add(
        1,
        "l1",
        "call",
        (31_000, 38_000),
        "Northwind can take the cutover",
    );
    let turns = vec![turn((30_000, 60_000), 0), turn((60_000, 90_000), 1)];
    let outcome = run(&fixture, &Fixed(turns));
    assert!(matches!(outcome, Outcome::Matched { .. }));
    let keys = keys_in(&fixture);
    assert_eq!(keys[0], None);
    assert_eq!(keys[1].as_deref(), Some("A"));
}

struct WithRoom {
    turns: Vec<SpeakerTurn>,
    room: Vec<SpeakerTurn>,
}

impl Diarizer for WithRoom {
    fn turns(&self, _capture_id: &str) -> Result<Heard, DiarizeError> {
        Ok(Heard {
            turns: self.turns.clone(),
            room: self.room.clone(),
        })
    }
}

#[test]
fn a_voice_on_the_mic_that_is_not_the_owner_is_room_and_the_call_keeps_its_letters() {
    let fixture = seeded();
    let diarizer = WithRoom {
        turns: two_speaker_turns(),
        room: vec![turn((0, 3_000), 0)],
    };
    let outcome = run(&fixture, &diarizer);
    assert_eq!(outcome, Outcome::Matched { speakers: 2 });
    let keys = keys_in(&fixture);
    assert_eq!(keys[0].as_deref(), Some("room"));
    assert_eq!(keys[1].as_deref(), Some("A"));
    assert_eq!(keys[2].as_deref(), Some("B"));
}

#[test]
fn room_alone_is_applied_when_the_call_has_one_voice() {
    let fixture = seeded();
    let diarizer = WithRoom {
        turns: Vec::new(),
        room: vec![turn((0, 3_000), 0)],
    };
    let outcome = run(&fixture, &diarizer);
    assert_eq!(outcome, Outcome::Matched { speakers: 0 });
    let keys = keys_in(&fixture);
    assert_eq!(keys[0].as_deref(), Some("room"));
    assert_eq!(keys[1], None);
    assert_eq!(keys[2], None);
}

#[test]
fn no_turns_and_no_room_is_too_short_and_writes_nothing() {
    let fixture = seeded();
    let before = fixture.rows();
    let outcome = run(
        &fixture,
        &WithRoom {
            turns: Vec::new(),
            room: Vec::new(),
        },
    );
    assert_eq!(outcome, Outcome::Kept(DiarizeError::TooShort));
    assert_eq!(fixture.rows(), before);
}

#[test]
fn a_meeting_deleted_while_the_room_is_applied_is_dropped() {
    let fixture = seeded();
    fixture.set_state("recording");
    let diarizer = WithRoom {
        turns: Vec::new(),
        room: vec![turn((0, 3_000), 0)],
    };
    assert_eq!(run(&fixture, &diarizer), Outcome::Dropped);
}

#[test]
fn a_mic_only_capture_still_gets_room() {
    let fixture = Fixture::new();
    fixture.add(0, "m0", "mic", (0, 4_000), "Is ledger-core ready");
    fixture.add(
        1,
        "m1",
        "mic",
        (5_000, 9_000),
        "Acme asked about the invoice",
    );
    let diarizer = WithRoom {
        turns: Vec::new(),
        room: vec![turn((5_000, 9_000), 0)],
    };
    assert_eq!(run(&fixture, &diarizer), Outcome::Matched { speakers: 0 });
    let keys = keys_in(&fixture);
    assert_eq!(keys[0], None);
    assert_eq!(keys[1].as_deref(), Some("room"));
}

#[test]
fn a_mic_only_capture_with_turns_and_no_room_stays_as_it_is() {
    let fixture = Fixture::new();
    fixture.add(0, "m0", "mic", (0, 4_000), "Is ledger-core ready");
    let before = fixture.rows();
    let outcome = run(&fixture, &Fixed(two_speaker_turns()));
    assert_eq!(outcome, Outcome::Kept(DiarizeError::TooShort));
    assert_eq!(fixture.rows(), before);
}

struct BrokenStore;

impl SpeakerStore for BrokenStore {
    fn call_lines(&self, _capture_id: &str) -> Result<Option<Vec<CallLine>>, StoreError> {
        Ok(Some(two_speaker_lines()))
    }

    fn apply(
        &self,
        _capture_id: &str,
        _pieces: &[Piece],
        _room: &[RoomSpan],
    ) -> Result<Applied, StoreError> {
        Err(StoreError("disk full".to_string()))
    }
}

#[test]
fn one_failed_write_gives_back_the_error_and_no_matched_outcome() {
    let diarizer = WithRoom {
        turns: two_speaker_turns(),
        room: vec![turn((0, 3_000), 0)],
    };
    let outcome = match_speakers(MatchParams {
        capture_id: CAPTURE,
        diarizer: &diarizer,
        store: &BrokenStore,
    });
    assert_eq!(outcome, Outcome::StoreFailed("disk full".to_string()));
}

#[test]
fn a_capture_with_no_call_lines_is_kept_as_it_is() {
    let fixture = Fixture::new();
    fixture.add(0, "m0", "mic", (0, 2_000), "Only me");
    let outcome = run(&fixture, &Fixed(two_speaker_turns()));
    assert_eq!(outcome, Outcome::Kept(DiarizeError::TooShort));
}
