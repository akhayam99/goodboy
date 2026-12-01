use rusqlite::types::Value;

use super::tests::{Fixture, HARBORLINE};
use crate::meeting_recorder::capture::Channel;
use crate::meeting_recorder::transcript::{Segment, TranscriptStore};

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

fn ids_by_text(fixture: &Fixture, capture: &str) -> Vec<(String, String)> {
    fixture
        .rows(
            "SELECT text, id FROM meeting_segments WHERE capture_id = ?1 ORDER BY seq",
            &[capture],
        )
        .into_iter()
        .map(|row| match (&row[0], &row[1]) {
            (Value::Text(text), Value::Text(id)) => (text.clone(), id.clone()),
            other => panic!("unexpected row {other:?}"),
        })
        .collect()
}

#[test]
fn a_call_window_that_lands_second_removes_the_mic_echo_and_keeps_other_ids() {
    let fixture = Fixture::new();
    let store = fixture.store();
    let id = store.open(HARBORLINE, 1).unwrap();
    store
        .append(
            &id,
            vec![
                segment(Channel::Mic, 10_100, "thanks everyone see you tomorrow"),
                segment(Channel::Mic, 40_000, "my own question about Cascadia"),
            ],
        )
        .unwrap();
    let before = ids_by_text(&fixture, &id);
    store
        .append(
            &id,
            vec![
                segment(
                    Channel::System,
                    10_000,
                    "Thanks everyone, see you tomorrow.",
                ),
                segment(Channel::System, 20_000, "next topic is payments-api"),
            ],
        )
        .unwrap();
    assert_eq!(
        texts(&store, HARBORLINE),
        [
            "Thanks everyone, see you tomorrow.",
            "next topic is payments-api",
            "my own question about Cascadia"
        ]
    );
    let own_before = before
        .iter()
        .find(|(text, _)| text.starts_with("my own"))
        .unwrap();
    assert!(ids_by_text(&fixture, &id).contains(own_before));
}

#[test]
fn a_mic_window_that_lands_second_is_not_written_when_the_call_said_it_first() {
    let fixture = Fixture::new();
    let store = fixture.store();
    let id = store.open(HARBORLINE, 1).unwrap();
    store
        .append(
            &id,
            vec![segment(Channel::System, 10_000, "see you all tomorrow")],
        )
        .unwrap();
    store
        .append(
            &id,
            vec![
                segment(Channel::Mic, 10_200, "see you all tomorrow"),
                segment(Channel::Mic, 25_000, "one more thing for Northwind"),
            ],
        )
        .unwrap();
    assert_eq!(
        texts(&store, HARBORLINE),
        ["see you all tomorrow", "one more thing for Northwind"]
    );
}

#[test]
fn the_same_words_in_another_capture_are_not_compared() {
    let fixture = Fixture::new();
    let store = fixture.store();
    let first = store.open(HARBORLINE, 1).unwrap();
    let second = store.open(HARBORLINE, 2).unwrap();
    store
        .append(
            &first,
            vec![segment(Channel::System, 10_000, "see you all tomorrow")],
        )
        .unwrap();
    store
        .append(
            &second,
            vec![segment(Channel::Mic, 10_000, "see you all tomorrow")],
        )
        .unwrap();
    assert_eq!(store.count(HARBORLINE), Ok(2));
}
