use rusqlite::types::Value;

use super::tests::{Fixture, HARBORLINE};
use crate::meeting_recorder::capture::Channel;
use crate::meeting_recorder::transcript::{Segment, TranscriptStore};

const BOOKED: &str = "let us book the Harborline review for Monday";

fn segment(channel: Channel, start_ms: u64, text: &str) -> Segment {
    Segment {
        channel,
        start_ms,
        end_ms: start_ms + 3_000,
        text: text.to_string(),
    }
}

fn texts(store: &impl TranscriptStore, meeting: &str) -> Vec<String> {
    store
        .segments(meeting)
        .unwrap()
        .into_iter()
        .map(|segment| segment.text)
        .collect()
}

fn rows_by_text(fixture: &Fixture, capture: &str) -> Vec<(String, String, i64)> {
    fixture
        .rows(
            "SELECT text, id, seq FROM meeting_segments WHERE capture_id = ?1 ORDER BY seq",
            &[capture],
        )
        .into_iter()
        .map(|row| match (&row[0], &row[1], &row[2]) {
            (Value::Text(text), Value::Text(id), Value::Integer(seq)) => {
                (text.clone(), id.clone(), *seq)
            }
            other => panic!("unexpected row {other:?}"),
        })
        .collect()
}

#[test]
fn a_call_window_that_lands_second_removes_the_mic_echo_and_keeps_other_ids_and_seqs() {
    let fixture = Fixture::new();
    let store = fixture.store();
    let id = store.open(HARBORLINE, 1).unwrap();
    store
        .append(
            &id,
            vec![
                segment(Channel::Mic, 10_100, BOOKED),
                segment(Channel::Mic, 40_000, "my own question about Cascadia"),
            ],
        )
        .unwrap();
    let before = rows_by_text(&fixture, &id);
    store
        .append(
            &id,
            vec![
                segment(
                    Channel::System,
                    10_000,
                    "Let us book the Harborline review for Monday.",
                ),
                segment(Channel::System, 20_000, "next topic is payments-api"),
            ],
        )
        .unwrap();
    assert_eq!(
        texts(&store, HARBORLINE),
        [
            "Let us book the Harborline review for Monday.",
            "next topic is payments-api",
            "my own question about Cascadia"
        ]
    );
    let own_before = before
        .iter()
        .find(|(text, _, _)| text.starts_with("my own"))
        .unwrap();
    assert!(rows_by_text(&fixture, &id).contains(own_before));
}

#[test]
fn a_deleted_top_seq_is_not_given_to_another_line() {
    let fixture = Fixture::new();
    let store = fixture.store();
    let id = store.open(HARBORLINE, 1).unwrap();
    store
        .append(
            &id,
            vec![
                segment(Channel::Mic, 1_000, "my own question about Cascadia"),
                segment(Channel::Mic, 10_100, BOOKED),
            ],
        )
        .unwrap();
    let echo_seq = rows_by_text(&fixture, &id)
        .into_iter()
        .find(|(text, _, _)| text == BOOKED)
        .map(|(_, _, seq)| seq)
        .unwrap();
    store
        .append(&id, vec![segment(Channel::System, 10_000, BOOKED)])
        .unwrap();
    let after = rows_by_text(&fixture, &id);
    assert_eq!(after.len(), 2);
    assert!(after.iter().all(|(_, _, seq)| *seq != echo_seq));
}

#[test]
fn a_mic_window_that_lands_second_is_not_written_when_the_call_said_it_first() {
    let fixture = Fixture::new();
    let store = fixture.store();
    let id = store.open(HARBORLINE, 1).unwrap();
    store
        .append(&id, vec![segment(Channel::System, 10_000, BOOKED)])
        .unwrap();
    store
        .append(
            &id,
            vec![
                segment(Channel::Mic, 10_200, BOOKED),
                segment(Channel::Mic, 25_000, "one more thing for Northwind"),
            ],
        )
        .unwrap();
    assert_eq!(
        texts(&store, HARBORLINE),
        [BOOKED, "one more thing for Northwind"]
    );
}

#[test]
fn a_short_owner_reply_is_kept_whatever_the_write_order() {
    let fixture = Fixture::new();
    let store = fixture.store();
    let id = store.open(HARBORLINE, 1).unwrap();
    store
        .append(&id, vec![segment(Channel::Mic, 10_000, "okay")])
        .unwrap();
    store
        .append(&id, vec![segment(Channel::System, 10_100, "okay")])
        .unwrap();
    store
        .append(&id, vec![segment(Channel::Mic, 10_200, "okay")])
        .unwrap();
    assert_eq!(texts(&store, HARBORLINE), ["okay", "okay", "okay"]);
}

#[test]
fn the_same_words_in_another_capture_are_not_compared() {
    let fixture = Fixture::new();
    let store = fixture.store();
    let first = store.open(HARBORLINE, 1).unwrap();
    let second = store.open(HARBORLINE, 2).unwrap();
    store
        .append(&first, vec![segment(Channel::System, 10_000, BOOKED)])
        .unwrap();
    store
        .append(&second, vec![segment(Channel::Mic, 10_000, BOOKED)])
        .unwrap();
    assert_eq!(store.count(HARBORLINE), Ok(2));
}
