use rusqlite::types::Value;

use super::{LineRemoval, RemoveOutcome, RemovedLines};
use crate::meeting_recorder::capture_move::MoveRequest;
use crate::meeting_recorder::store::tests::{Fixture, HARBORLINE, NORTHWIND};
use crate::meeting_recorder::transcript::TranscriptStore;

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

fn line(fixture: &Fixture, id: &str, capture_id: &str, seq: i64, text: &str) {
    fixture
        .conn()
        .execute(
            "INSERT INTO meeting_segments
               (id, capture_id, seq, channel, start_ms, end_ms, text, confidence, speaker_key,
                created_at, updated_at)
             VALUES (?1, ?2, ?3, 'call', ?4, ?5, ?6, 0.5, 'A', 7, 8)",
            rusqlite::params![id, capture_id, seq, seq * 1_000, seq * 1_000 + 900, text],
        )
        .unwrap();
}

fn saved_call(fixture: &Fixture) {
    capture(fixture, "cap-1", HARBORLINE, 10_000, "stopped");
    line(fixture, "seg-1", "cap-1", 1, "Ship notify-relay on Friday");
    line(
        fixture,
        "seg-2",
        "cap-1",
        2,
        "Did you see the match last night",
    );
    line(fixture, "seg-3", "cap-1", 3, "Agreed, payments-api waits");
}

fn request(meeting: &str, ids: &[&str]) -> LineRemoval {
    LineRemoval {
        meeting_id: meeting.to_string(),
        line_ids: ids.iter().map(|id| (*id).to_string()).collect(),
    }
}

fn ids_of(fixture: &Fixture, meeting: &str) -> Vec<String> {
    fixture
        .rows(
            "SELECT s.id FROM meeting_segments s
             JOIN meeting_captures c ON c.id = s.capture_id
             WHERE c.meeting_id = ?1 ORDER BY c.started_at, s.seq",
            &[meeting],
        )
        .into_iter()
        .map(|row| match &row[0] {
            Value::Text(id) => id.clone(),
            _ => String::new(),
        })
        .collect()
}

fn found_lines(fixture: &Fixture) -> usize {
    fixture
        .rows(
            "SELECT rowid FROM meeting_search WHERE meeting_search MATCH 'match'",
            &[],
        )
        .len()
}

fn remove(fixture: &Fixture, meeting: &str, ids: &[&str]) -> RemovedLines {
    match fixture
        .store()
        .remove_lines(&request(meeting, ids))
        .unwrap()
    {
        RemoveOutcome::Removed { removed } => removed,
        other => panic!("nothing was removed: {other:?}"),
    }
}

#[test]
fn one_line_leaves_its_meeting_and_the_others_keep_their_order() {
    let fixture = Fixture::new();
    saved_call(&fixture);
    let removed = remove(&fixture, HARBORLINE, &["seg-2"]);
    assert_eq!(removed.lines.len(), 1);
    assert_eq!(removed.lines[0].text, "Did you see the match last night");
    assert_eq!(ids_of(&fixture, HARBORLINE), ["seg-1", "seg-3"]);
}

#[test]
fn a_run_of_lines_leaves_in_one_write() {
    let fixture = Fixture::new();
    saved_call(&fixture);
    let removed = remove(&fixture, HARBORLINE, &["seg-1", "seg-2", "seg-2"]);
    assert_eq!(removed.lines.len(), 2);
    assert_eq!(ids_of(&fixture, HARBORLINE), ["seg-3"]);
}

#[test]
fn no_line_leaves_while_the_meeting_is_still_transcribed() {
    let fixture = Fixture::new();
    saved_call(&fixture);
    capture(&fixture, "cap-2", HARBORLINE, 90_000, "paused");
    assert_eq!(
        fixture
            .store()
            .remove_lines(&request(HARBORLINE, &["seg-2"])),
        Ok(RemoveOutcome::Busy)
    );
    assert_eq!(ids_of(&fixture, HARBORLINE).len(), 3);
}

#[test]
fn a_line_of_another_meeting_is_never_removed() {
    let fixture = Fixture::new();
    saved_call(&fixture);
    capture(&fixture, "cap-n", NORTHWIND, 10_000, "stopped");
    line(&fixture, "seg-n", "cap-n", 1, "Northwind review notes");
    assert_eq!(
        fixture
            .store()
            .remove_lines(&request(HARBORLINE, &["seg-n"])),
        Ok(RemoveOutcome::Missing)
    );
    assert_eq!(ids_of(&fixture, NORTHWIND), ["seg-n"]);
}

#[test]
fn a_line_another_window_already_removed_is_missing() {
    let fixture = Fixture::new();
    saved_call(&fixture);
    remove(&fixture, HARBORLINE, &["seg-2"]);
    assert_eq!(
        fixture
            .store()
            .remove_lines(&request(HARBORLINE, &["seg-2"])),
        Ok(RemoveOutcome::Missing)
    );
    assert_eq!(
        fixture.store().remove_lines(&request(HARBORLINE, &[])),
        Ok(RemoveOutcome::Missing)
    );
}

#[test]
fn the_last_line_leaves_a_transcript_with_no_lines_and_its_recording() {
    let fixture = Fixture::new();
    saved_call(&fixture);
    remove(&fixture, HARBORLINE, &["seg-1", "seg-2", "seg-3"]);
    assert!(ids_of(&fixture, HARBORLINE).is_empty());
    assert_eq!(
        fixture
            .rows(
                "SELECT id FROM meeting_captures WHERE meeting_id = ?1",
                &[HARBORLINE]
            )
            .len(),
        1
    );
}

#[test]
fn undo_puts_the_line_back_in_its_place_with_every_column() {
    let fixture = Fixture::new();
    saved_call(&fixture);
    let before = fixture.rows("SELECT * FROM meeting_segments ORDER BY id", &[]);
    assert_eq!(found_lines(&fixture), 1);
    let removed = remove(&fixture, HARBORLINE, &["seg-2"]);
    assert_eq!(found_lines(&fixture), 0);
    assert_eq!(fixture.store().restore_lines(&removed), Ok(true));
    assert_eq!(found_lines(&fixture), 1);
    assert_eq!(
        fixture.rows("SELECT * FROM meeting_segments ORDER BY id", &[]),
        before
    );
    assert_eq!(ids_of(&fixture, HARBORLINE), ["seg-1", "seg-2", "seg-3"]);
}

#[test]
fn two_removals_undo_in_any_order() {
    let fixture = Fixture::new();
    saved_call(&fixture);
    let first = remove(&fixture, HARBORLINE, &["seg-2"]);
    let second = remove(&fixture, HARBORLINE, &["seg-3"]);
    assert_eq!(fixture.store().restore_lines(&first), Ok(true));
    assert_eq!(ids_of(&fixture, HARBORLINE), ["seg-1", "seg-2"]);
    assert_eq!(fixture.store().restore_lines(&second), Ok(true));
    assert_eq!(ids_of(&fixture, HARBORLINE), ["seg-1", "seg-2", "seg-3"]);
}

#[test]
fn undo_brings_nothing_back_after_every_transcript_was_deleted() {
    let fixture = Fixture::new();
    saved_call(&fixture);
    let removed = remove(&fixture, HARBORLINE, &["seg-2"]);
    fixture
        .conn()
        .execute(
            "INSERT INTO settings (key, value, updated_at)
             VALUES ('meetings.transcripts_purge_mark', '42', 1)",
            [],
        )
        .unwrap();
    assert_eq!(fixture.store().restore_lines(&removed), Ok(false));
    assert_eq!(ids_of(&fixture, HARBORLINE), ["seg-1", "seg-3"]);
}

#[test]
fn undo_brings_nothing_back_once_the_recording_moved_to_another_meeting() {
    let fixture = Fixture::new();
    saved_call(&fixture);
    let removed = remove(&fixture, HARBORLINE, &["seg-2"]);
    fixture
        .store()
        .move_captures(&MoveRequest {
            from_meeting_id: HARBORLINE.to_string(),
            to_meeting_id: NORTHWIND.to_string(),
        })
        .unwrap();
    assert_eq!(fixture.store().restore_lines(&removed), Ok(false));
    assert_eq!(ids_of(&fixture, NORTHWIND), ["seg-1", "seg-3"]);
}

#[test]
fn undo_brings_nothing_back_once_an_earlier_recording_joined_and_moved_the_times() {
    let fixture = Fixture::new();
    saved_call(&fixture);
    capture(&fixture, "cap-early", NORTHWIND, 1_000, "stopped");
    line(&fixture, "seg-early", "cap-early", 1, "Acme opens the call");
    let removed = remove(&fixture, HARBORLINE, &["seg-2"]);
    fixture
        .store()
        .move_captures(&MoveRequest {
            from_meeting_id: NORTHWIND.to_string(),
            to_meeting_id: HARBORLINE.to_string(),
        })
        .unwrap();
    assert_eq!(fixture.store().restore_lines(&removed), Ok(false));
    assert_eq!(
        ids_of(&fixture, HARBORLINE),
        ["seg-early", "seg-1", "seg-3"]
    );
}

#[test]
fn undo_never_writes_a_line_twice_and_keeps_the_rest_out() {
    let fixture = Fixture::new();
    saved_call(&fixture);
    let removed = remove(&fixture, HARBORLINE, &["seg-1", "seg-2"]);
    line(
        &fixture,
        "seg-2",
        "cap-1",
        2,
        "Did you see the match last night",
    );
    assert_eq!(fixture.store().restore_lines(&removed), Ok(false));
    assert_eq!(ids_of(&fixture, HARBORLINE), ["seg-2", "seg-3"]);
}
