use rusqlite::types::Value;

use super::{KeyRemap, MoveRequest};
use crate::meeting_recorder::store::tests::{Fixture, HARBORLINE, NORTHWIND};
use crate::meeting_recorder::transcript::{StoreError, TranscriptStore};

fn request(from: &str, to: &str) -> MoveRequest {
    MoveRequest {
        from_meeting_id: from.to_string(),
        to_meeting_id: to.to_string(),
    }
}

fn capture(fixture: &Fixture, id: &str, meeting: &str, started_at: i64, state: &str) {
    fixture
        .conn()
        .execute(
            "INSERT INTO meeting_captures (id, meeting_id, state, started_at, created_at, updated_at)
             VALUES (?1, ?2, ?3, ?4, ?4, ?4)",
            rusqlite::params![id, meeting, state, started_at],
        )
        .unwrap();
}

fn line(fixture: &Fixture, capture_id: &str, seq: i64, start_ms: i64, key: Option<&str>) {
    fixture
        .conn()
        .execute(
            "INSERT INTO meeting_segments
               (id, capture_id, seq, channel, start_ms, end_ms, text, speaker_key, created_at, updated_at)
             VALUES (?1, ?2, ?3, 'call', ?4, ?5, 'line', ?6, 1, 1)",
            rusqlite::params![
                format!("{capture_id}-{seq}"),
                capture_id,
                seq,
                start_ms,
                start_ms + 1_000,
                key
            ],
        )
        .unwrap();
}

fn name(fixture: &Fixture, meeting: &str, key: &str, who: &str) {
    fixture
        .conn()
        .execute(
            "INSERT INTO meeting_speakers (id, meeting_id, speaker_key, name, created_at, updated_at)
             VALUES (?1, ?2, ?3, ?4, 1, 1)",
            rusqlite::params![format!("{meeting}-{key}"), meeting, key, who],
        )
        .unwrap();
}

fn lines_of(fixture: &Fixture, meeting: &str) -> Vec<(String, i64, Option<String>)> {
    fixture
        .rows(
            "SELECT s.capture_id, s.start_ms, s.speaker_key FROM meeting_segments s
             JOIN meeting_captures c ON c.id = s.capture_id
             WHERE c.meeting_id = ?1 ORDER BY c.started_at, s.seq",
            &[meeting],
        )
        .into_iter()
        .map(|row| {
            let text = |value: &Value| match value {
                Value::Text(text) => Some(text.clone()),
                _ => None,
            };
            let start = match &row[1] {
                Value::Integer(value) => *value,
                _ => -1,
            };
            (text(&row[0]).unwrap(), start, text(&row[2]))
        })
        .collect()
}

fn two_calls(fixture: &Fixture) {
    capture(fixture, "cap-first", HARBORLINE, 10_000, "stopped");
    line(fixture, "cap-first", 0, 0, None);
    line(fixture, "cap-first", 1, 60_000, None);
    capture(fixture, "cap-back", NORTHWIND, 400_000, "stopped");
    line(fixture, "cap-back", 0, 0, None);
    line(fixture, "cap-back", 1, 30_000, None);
}

#[test]
fn a_newer_call_joins_an_older_one_with_its_time_range_and_the_gap_kept() {
    let fixture = Fixture::new();
    two_calls(&fixture);
    let receipt = fixture
        .store()
        .move_captures(&request(NORTHWIND, HARBORLINE))
        .unwrap();
    assert_eq!(receipt.target_shift_ms, 0);
    assert_eq!(receipt.moved[0].shift_ms, 390_000);
    assert_eq!(
        lines_of(&fixture, HARBORLINE)
            .iter()
            .map(|(capture, start, _)| (capture.as_str(), *start))
            .collect::<Vec<_>>(),
        [
            ("cap-first", 0),
            ("cap-first", 60_000),
            ("cap-back", 390_000),
            ("cap-back", 420_000)
        ]
    );
    assert!(lines_of(&fixture, NORTHWIND).is_empty());
}

#[test]
fn an_older_call_moved_into_a_newer_one_pushes_the_newer_lines_later() {
    let fixture = Fixture::new();
    two_calls(&fixture);
    let receipt = fixture
        .store()
        .move_captures(&request(HARBORLINE, NORTHWIND))
        .unwrap();
    assert_eq!(receipt.moved[0].shift_ms, 0);
    assert_eq!(receipt.target_shift_ms, 390_000);
    assert_eq!(
        lines_of(&fixture, NORTHWIND)
            .iter()
            .map(|(_, start, _)| *start)
            .collect::<Vec<_>>(),
        [0, 60_000, 390_000, 420_000]
    );
}

#[test]
fn undo_puts_every_capture_and_every_offset_back() {
    let fixture = Fixture::new();
    two_calls(&fixture);
    let before = (
        lines_of(&fixture, HARBORLINE),
        lines_of(&fixture, NORTHWIND),
    );
    let store = fixture.store();
    let receipt = store
        .move_captures(&request(HARBORLINE, NORTHWIND))
        .unwrap();
    store.undo_move(&receipt).unwrap();
    assert_eq!(
        (
            lines_of(&fixture, HARBORLINE),
            lines_of(&fixture, NORTHWIND)
        ),
        before
    );
}

#[test]
fn a_live_capture_on_either_side_blocks_the_move() {
    let fixture = Fixture::new();
    capture(&fixture, "cap-live", HARBORLINE, 1, "recording");
    capture(&fixture, "cap-old", NORTHWIND, 2, "stopped");
    let store = fixture.store();
    assert_eq!(
        store.move_captures(&request(NORTHWIND, HARBORLINE)),
        Err(StoreError::Refused("capture_live"))
    );
    assert_eq!(
        store.move_captures(&request(HARBORLINE, NORTHWIND)),
        Err(StoreError::Refused("capture_live"))
    );
}

#[test]
fn a_move_needs_two_meetings_that_exist_and_something_to_move() {
    let fixture = Fixture::new();
    let store = fixture.store();
    assert_eq!(
        store.move_captures(&request(HARBORLINE, HARBORLINE)),
        Err(StoreError::Refused("same_meeting"))
    );
    assert_eq!(
        store.move_captures(&request(HARBORLINE, "mtg-acme")),
        Err(StoreError::MeetingGone)
    );
    assert_eq!(
        store.move_captures(&request(HARBORLINE, NORTHWIND)),
        Err(StoreError::Refused("nothing_to_move"))
    );
}

#[test]
fn a_speaker_key_that_means_someone_else_in_the_target_is_renamed_and_kept_apart() {
    let fixture = Fixture::new();
    two_calls(&fixture);
    line(&fixture, "cap-first", 2, 90_000, Some("1"));
    line(&fixture, "cap-back", 2, 40_000, Some("1"));
    line(&fixture, "cap-back", 3, 50_000, Some("2"));
    name(&fixture, HARBORLINE, "1", "Maya");
    name(&fixture, NORTHWIND, "1", "Jonas");
    let store = fixture.store();
    let receipt = store
        .move_captures(&request(NORTHWIND, HARBORLINE))
        .unwrap();
    assert_eq!(
        receipt.remapped,
        [KeyRemap {
            from_key: "1".to_string(),
            to_key: "1b".to_string()
        }]
    );
    assert_eq!(receipt.kept_keys, ["2"]);
    let keys: Vec<Option<String>> = lines_of(&fixture, HARBORLINE)
        .into_iter()
        .map(|(_, _, key)| key)
        .collect();
    assert!(keys.contains(&Some("1b".to_string())));
    assert!(keys.contains(&Some("2".to_string())));
    store.undo_move(&receipt).unwrap();
    let back: Vec<Option<String>> = lines_of(&fixture, NORTHWIND)
        .into_iter()
        .map(|(_, _, key)| key)
        .collect();
    assert!(back.contains(&Some("1".to_string())));
    assert!(!back.contains(&Some("1b".to_string())));
}

#[test]
fn the_same_named_person_keeps_one_key_across_both_calls() {
    let fixture = Fixture::new();
    two_calls(&fixture);
    line(&fixture, "cap-first", 2, 90_000, Some("1"));
    line(&fixture, "cap-back", 2, 40_000, Some("1"));
    name(&fixture, HARBORLINE, "1", "Maya");
    name(&fixture, NORTHWIND, "1", "Maya");
    let receipt = fixture
        .store()
        .move_captures(&request(NORTHWIND, HARBORLINE))
        .unwrap();
    assert!(receipt.remapped.is_empty());
    assert_eq!(receipt.kept_keys, ["1"]);
}

#[test]
fn an_undo_refuses_once_a_capture_moved_again() {
    let fixture = Fixture::new();
    two_calls(&fixture);
    let store = fixture.store();
    let receipt = store
        .move_captures(&request(NORTHWIND, HARBORLINE))
        .unwrap();
    fixture
        .conn()
        .execute(
            "UPDATE meeting_captures SET meeting_id = ?1 WHERE id = 'cap-back'",
            [NORTHWIND],
        )
        .unwrap();
    assert_eq!(
        store.undo_move(&receipt),
        Err(StoreError::Refused("capture_moved_again"))
    );
}

#[test]
fn an_undo_shifts_back_a_capture_recorded_into_the_target_after_the_merge() {
    let fixture = Fixture::new();
    two_calls(&fixture);
    let store = fixture.store();
    let receipt = store
        .move_captures(&request(HARBORLINE, NORTHWIND))
        .unwrap();
    assert_eq!(receipt.target_shift_ms, 390_000);
    capture(&fixture, "cap-after", NORTHWIND, 900_000, "stopped");
    line(&fixture, "cap-after", 0, 890_000, None);
    store.undo_move(&receipt).unwrap();
    let after: Vec<i64> = lines_of(&fixture, NORTHWIND)
        .into_iter()
        .filter(|(capture, _, _)| capture == "cap-after")
        .map(|(_, start, _)| start)
        .collect();
    assert_eq!(after, [500_000]);
}

#[test]
fn an_undo_refuses_while_the_target_records() {
    let fixture = Fixture::new();
    two_calls(&fixture);
    let store = fixture.store();
    let receipt = store
        .move_captures(&request(NORTHWIND, HARBORLINE))
        .unwrap();
    capture(&fixture, "cap-live", HARBORLINE, 900_000, "recording");
    assert_eq!(
        store.undo_move(&receipt),
        Err(StoreError::Refused("capture_live"))
    );
}
