use std::path::PathBuf;
use std::sync::atomic::{AtomicUsize, Ordering};

use rusqlite::Connection;

use super::{Applied, Piece, RoomSpan, SpeakerStore, SqliteSpeakerStore, StoreError, ROOM_KEY};

static NEXT: AtomicUsize = AtomicUsize::new(0);

type Open = Box<dyn Fn() -> Result<Connection, StoreError> + Send + Sync>;

pub(crate) struct Fixture {
    dir: PathBuf,
}

pub(crate) const CAPTURE: &str = "cap-harborline";

impl Fixture {
    pub(crate) fn new() -> Self {
        let dir = std::env::temp_dir().join(format!(
            "goodboy-speakers-{}-{}",
            std::process::id(),
            NEXT.fetch_add(1, Ordering::SeqCst)
        ));
        std::fs::create_dir_all(&dir).unwrap();
        let fixture = Fixture { dir };
        let conn = fixture.conn();
        crate::test_support::apply_migrated_schema(&conn);
        conn.execute_batch(
            "INSERT INTO meetings (id, event_uid, occurrence_date, title_snapshot, start_at, end_at, created_at, updated_at)
             VALUES ('mtg-harborline', 'sync@harborline', 0, 'Harborline weekly sync', 0, 1, 1, 1);
             INSERT INTO meeting_captures (id, meeting_id, state, started_at, ended_at, created_at, updated_at)
             VALUES ('cap-harborline', 'mtg-harborline', 'stopped', 0, 90000, 1, 1);",
        )
        .unwrap();
        fixture
    }

    pub(crate) fn conn(&self) -> Connection {
        let conn = Connection::open(self.dir.join("data.db")).unwrap();
        conn.execute_batch("PRAGMA foreign_keys = ON;").unwrap();
        conn
    }

    pub(crate) fn store(&self) -> SqliteSpeakerStore<Open> {
        let path = self.dir.join("data.db");
        let open: Open = Box::new(move || {
            let conn = Connection::open(&path)?;
            conn.execute_batch("PRAGMA foreign_keys = ON;")?;
            Ok(conn)
        });
        SqliteSpeakerStore::new(open)
    }

    pub(crate) fn add(&self, seq: i64, id: &str, channel: &str, span: (i64, i64), text: &str) {
        self.conn()
            .execute(
                "INSERT INTO meeting_segments
                   (id, capture_id, seq, channel, start_ms, end_ms, text, created_at, updated_at)
                 VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, 1, 1)",
                rusqlite::params![id, CAPTURE, seq, channel, span.0, span.1, text],
            )
            .unwrap();
    }

    pub(crate) fn set_state(&self, state: &str) {
        self.conn()
            .execute(
                "UPDATE meeting_captures SET state = ?1 WHERE id = ?2",
                rusqlite::params![state, CAPTURE],
            )
            .unwrap();
    }

    pub(crate) fn delete_meeting(&self) {
        self.conn()
            .execute("DELETE FROM meetings WHERE id = 'mtg-harborline'", [])
            .unwrap();
    }

    pub(crate) fn rows(&self) -> Vec<(i64, String, Option<String>, String)> {
        let conn = self.conn();
        let mut statement = conn
            .prepare(
                "SELECT seq, id, speaker_key, text FROM meeting_segments
                 WHERE capture_id = ?1 ORDER BY seq",
            )
            .unwrap();
        statement
            .query_map([CAPTURE], |row| {
                Ok((row.get(0)?, row.get(1)?, row.get(2)?, row.get(3)?))
            })
            .unwrap()
            .map(|row| row.unwrap())
            .collect()
    }
}

impl Drop for Fixture {
    fn drop(&mut self) {
        let _ = std::fs::remove_dir_all(&self.dir);
    }
}

fn piece(line_id: &str, id: &str, key: Option<&str>, text: &str) -> Piece {
    Piece {
        line_id: line_id.to_string(),
        id: id.to_string(),
        start_ms: 0,
        end_ms: 1_000,
        text: text.to_string(),
        speaker_key: key.map(str::to_string),
    }
}

fn seeded() -> Fixture {
    let fixture = Fixture::new();
    fixture.add(0, "s0", "mic", (0, 2_000), "Is ledger-core ready");
    fixture.add(
        1,
        "s1",
        "call",
        (2_000, 6_000),
        "Northwind can take the cutover",
    );
    fixture.add(
        2,
        "s2",
        "call",
        (6_000, 9_000),
        "notify-relay needs the webhook",
    );
    fixture
}

#[test]
fn call_lines_are_the_call_channel_in_order() {
    let fixture = seeded();
    let lines = fixture.store().call_lines(CAPTURE).unwrap().unwrap();
    let ids: Vec<&str> = lines.iter().map(|line| line.id.as_str()).collect();
    assert_eq!(ids, ["s1", "s2"]);
    assert_eq!(lines[0].start_ms, 2_000);
}

fn arrived_out_of_time_order() -> Fixture {
    let fixture = Fixture::new();
    fixture.add(0, "s0", "mic", (0, 2_000), "Is ledger-core ready");
    fixture.add(
        1,
        "s2",
        "call",
        (6_000, 9_000),
        "notify-relay needs the webhook",
    );
    fixture.add(
        2,
        "s1",
        "call",
        (2_000, 6_000),
        "Northwind can take the cutover",
    );
    fixture
}

#[test]
fn call_lines_read_by_start_even_when_batches_arrived_out_of_order() {
    let fixture = arrived_out_of_time_order();
    let lines = fixture.store().call_lines(CAPTURE).unwrap().unwrap();
    let ids: Vec<&str> = lines.iter().map(|line| line.id.as_str()).collect();
    assert_eq!(ids, ["s1", "s2"]);
    assert_eq!(lines[0].start_ms, 2_000);
}

#[test]
fn a_split_on_out_of_order_lines_keeps_every_id_and_a_gapless_order() {
    let fixture = arrived_out_of_time_order();
    let pieces = [
        piece("s1", "s1", Some("A"), "Northwind can"),
        piece("s1", "s1.1", Some("B"), "take the cutover"),
        piece("s2", "s2", Some("B"), "notify-relay needs the webhook"),
    ];
    assert_eq!(
        fixture.store().apply(CAPTURE, &pieces, &[]),
        Ok(Applied::Done)
    );
    let rows = fixture.rows();
    let mut ids: Vec<&str> = rows.iter().map(|row| row.1.as_str()).collect();
    let order: Vec<i64> = rows.iter().map(|row| row.0).collect();
    ids.sort_unstable();
    assert_eq!(ids, ["s0", "s1", "s1.1", "s2"]);
    assert_eq!(order, [0, 1, 2, 3]);
}

#[test]
fn a_capture_that_is_still_recording_or_gone_has_no_lines() {
    let fixture = seeded();
    fixture.set_state("recording");
    assert_eq!(fixture.store().call_lines(CAPTURE), Ok(None));
    assert_eq!(fixture.store().call_lines("cap-acme"), Ok(None));
}

#[test]
fn applying_labels_sets_the_key_and_leaves_the_text_and_the_mic_alone() {
    let fixture = seeded();
    let pieces = [
        piece("s1", "s1", Some("A"), "Northwind can take the cutover"),
        piece("s2", "s2", Some("B"), "notify-relay needs the webhook"),
    ];
    assert_eq!(
        fixture.store().apply(CAPTURE, &pieces, &[]),
        Ok(Applied::Done)
    );
    let rows = fixture.rows();
    assert_eq!(rows[0].2, None);
    assert_eq!(rows[1].2.as_deref(), Some("A"));
    assert_eq!(rows[2].2.as_deref(), Some("B"));
    assert_eq!(rows[1].3, "Northwind can take the cutover");
}

#[test]
fn a_split_rewrites_the_capture_with_unique_ids_and_a_gapless_order() {
    let fixture = seeded();
    let pieces = [
        piece("s1", "s1", Some("A"), "Northwind can"),
        piece("s1", "s1.1", Some("B"), "take the cutover"),
        piece("s2", "s2", Some("B"), "notify-relay needs the webhook"),
    ];
    assert_eq!(
        fixture.store().apply(CAPTURE, &pieces, &[]),
        Ok(Applied::Done)
    );
    let rows = fixture.rows();
    let ids: Vec<&str> = rows.iter().map(|row| row.1.as_str()).collect();
    let order: Vec<i64> = rows.iter().map(|row| row.0).collect();
    assert_eq!(ids, ["s0", "s1", "s1.1", "s2"]);
    assert_eq!(order, [0, 1, 2, 3]);
    assert_eq!(rows[0].3, "Is ledger-core ready");
    assert_eq!(rows[2].2.as_deref(), Some("B"));
}

#[test]
fn applying_after_the_meeting_was_deleted_writes_nothing() {
    let fixture = seeded();
    fixture.delete_meeting();
    let pieces = [piece("s1", "s1", Some("A"), "x")];
    assert_eq!(
        fixture.store().apply(CAPTURE, &pieces, &[]),
        Ok(Applied::Dropped)
    );
    assert_eq!(fixture.rows().len(), 0);
}

#[test]
fn applying_to_a_capture_that_is_not_stopped_is_dropped() {
    let fixture = seeded();
    fixture.set_state("stopping");
    let pieces = [piece("s1", "s1", Some("A"), "x")];
    assert_eq!(
        fixture.store().apply(CAPTURE, &pieces, &[]),
        Ok(Applied::Dropped)
    );
    assert_eq!(fixture.rows()[1].2, None);
}

#[test]
fn a_line_removed_in_the_meantime_is_not_brought_back_by_a_split() {
    let fixture = seeded();
    fixture
        .conn()
        .execute("DELETE FROM meeting_segments WHERE id = 's2'", [])
        .unwrap();
    let pieces = [
        piece("s1", "s1", Some("A"), "Northwind can"),
        piece("s1", "s1.1", Some("B"), "take the cutover"),
        piece("s2", "s2", Some("B"), "notify-relay needs the webhook"),
    ];
    assert_eq!(
        fixture.store().apply(CAPTURE, &pieces, &[]),
        Ok(Applied::Done)
    );
    let ids: Vec<String> = fixture.rows().into_iter().map(|row| row.1).collect();
    assert_eq!(ids, ["s0", "s1", "s1.1"]);
}

fn room_seeded() -> Fixture {
    let fixture = Fixture::new();
    fixture.add(0, "m0", "mic", (0, 8_000), "Is ledger-core ready");
    fixture.add(
        1,
        "m1",
        "mic",
        (10_000, 18_000),
        "Acme asked about the invoice",
    );
    fixture.add(
        2,
        "m2",
        "mic",
        (20_000, 28_000),
        "Yes it shipped on Thursday",
    );
    fixture.add(
        3,
        "c0",
        "call",
        (11_000, 17_000),
        "notify-relay needs the webhook",
    );
    fixture
}

fn span(start_ms: u64, end_ms: u64) -> RoomSpan {
    RoomSpan { start_ms, end_ms }
}

#[test]
fn a_mic_line_inside_a_room_span_is_marked_room_and_the_rest_stay_you() {
    let fixture = room_seeded();
    let applied = fixture.store().apply(CAPTURE, &[], &[span(9_000, 19_000)]);
    assert_eq!(applied, Ok(Applied::Done));
    let keys: Vec<Option<String>> = fixture.rows().into_iter().map(|row| row.2).collect();
    assert_eq!(keys, [None, Some(ROOM_KEY.to_string()), None, None]);
}

#[test]
fn a_mic_line_with_under_half_its_time_in_the_room_stays_you() {
    let fixture = room_seeded();
    let applied = fixture.store().apply(CAPTURE, &[], &[span(15_000, 18_000)]);
    assert_eq!(applied, Ok(Applied::Done));
    assert_eq!(fixture.rows()[1].2, None);
}

#[test]
fn a_room_span_never_touches_a_call_line() {
    let fixture = room_seeded();
    fixture
        .store()
        .apply(CAPTURE, &[], &[span(0, 30_000)])
        .unwrap();
    assert_eq!(fixture.rows()[3].2, None);
}

#[test]
fn room_is_dropped_when_the_capture_is_not_stopped_or_is_gone() {
    let fixture = room_seeded();
    fixture.set_state("recording");
    assert_eq!(
        fixture.store().apply(CAPTURE, &[], &[span(0, 30_000)]),
        Ok(Applied::Dropped)
    );
    assert_eq!(fixture.rows()[1].2, None);
    assert_eq!(
        fixture.store().apply("cap-acme", &[], &[span(0, 30_000)]),
        Ok(Applied::Dropped)
    );
}

#[test]
fn room_and_call_letters_land_in_one_capture_without_touching_each_other() {
    let fixture = room_seeded();
    let pieces = [piece(
        "c0",
        "c0",
        Some("A"),
        "notify-relay needs the webhook",
    )];
    assert_eq!(
        fixture
            .store()
            .apply(CAPTURE, &pieces, &[span(9_000, 19_000)]),
        Ok(Applied::Done)
    );
    let keys: Vec<Option<String>> = fixture.rows().into_iter().map(|row| row.2).collect();
    assert_eq!(
        keys,
        [
            None,
            Some(ROOM_KEY.to_string()),
            None,
            Some("A".to_string())
        ]
    );
}

#[test]
fn call_letters_and_room_land_together_or_not_at_all() {
    let fixture = room_seeded();
    let pieces = [piece(
        "c0",
        "c0",
        Some("A"),
        "notify-relay needs the webhook",
    )];
    fixture.set_state("recording");
    assert_eq!(
        fixture
            .store()
            .apply(CAPTURE, &pieces, &[span(9_000, 19_000)]),
        Ok(Applied::Dropped)
    );
    let keys: Vec<Option<String>> = fixture.rows().into_iter().map(|row| row.2).collect();
    assert_eq!(keys, [None, None, None, None]);
}
