use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicUsize, Ordering};

use rusqlite::types::Value;
use rusqlite::{params_from_iter, Connection};

use super::SqliteTranscript;
use crate::meeting_recorder::capture::Channel;
use crate::meeting_recorder::transcript::{
    CaptureState, Segment, StoreError, TranscriptStore, Written,
};
use crate::transcribe::speaker_store::{
    Applied, Piece, SpeakerStore, SqliteSpeakerStore, StoreError as SpeakerStoreError,
};

static NEXT: AtomicUsize = AtomicUsize::new(0);

pub(crate) const HARBORLINE: &str = "mtg-harborline";
pub(crate) const NORTHWIND: &str = "mtg-northwind";

type Open = Box<dyn Fn() -> Result<Connection, StoreError> + Send + Sync>;

pub(crate) struct Fixture {
    dir: PathBuf,
}

fn connect(path: &Path) -> Result<Connection, StoreError> {
    let conn = Connection::open(path)?;
    conn.execute_batch("PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;")?;
    Ok(conn)
}

impl Fixture {
    pub(crate) fn new() -> Self {
        let dir = std::env::temp_dir().join(format!(
            "goodboy-transcript-store-{}-{}",
            std::process::id(),
            NEXT.fetch_add(1, Ordering::SeqCst)
        ));
        std::fs::create_dir_all(&dir).unwrap();
        let fixture = Fixture { dir };
        let conn = fixture.conn();
        crate::test_support::apply_migrated_schema(&conn);
        conn.execute_batch(
            "INSERT INTO meetings (id, event_uid, occurrence_date, title_snapshot, start_at, end_at, created_at, updated_at)
             VALUES ('mtg-harborline', 'sync@harborline.example', 0, 'Harborline weekly sync', 0, 1, 1, 1),
                    ('mtg-northwind', 'review@northwind.example', 0, 'Northwind review', 0, 1, 1, 1);",
        )
        .unwrap();
        fixture
    }

    pub(crate) fn path(&self) -> PathBuf {
        self.dir.join("data.db")
    }

    pub(crate) fn conn(&self) -> Connection {
        connect(&self.path()).unwrap()
    }

    pub(crate) fn opener(&self) -> Open {
        let path = self.path();
        Box::new(move || connect(&path))
    }

    pub(crate) fn store(&self) -> SqliteTranscript<Open> {
        SqliteTranscript::new(self.opener())
    }

    pub(crate) fn speaker_store(
        &self,
    ) -> SqliteSpeakerStore<impl Fn() -> Result<Connection, SpeakerStoreError> + Send + Sync> {
        let path = self.path();
        SqliteSpeakerStore::new(move || {
            connect(&path).map_err(|error| SpeakerStoreError(format!("{error:?}")))
        })
    }

    pub(crate) fn rows(&self, sql: &str, params: &[&str]) -> Vec<Vec<Value>> {
        let conn = self.conn();
        let mut statement = conn.prepare(sql).unwrap();
        let width = statement.column_count();
        statement
            .query_map(params_from_iter(params.iter()), |row| {
                (0..width).map(|index| row.get::<_, Value>(index)).collect()
            })
            .unwrap()
            .collect::<Result<Vec<_>, _>>()
            .unwrap()
    }

    pub(crate) fn typescript_rows(&self, query: &str, params: &[&str]) -> Vec<Vec<Value>> {
        self.rows(&typescript_sql(query), params)
    }
}

impl Drop for Fixture {
    fn drop(&mut self) {
        let _ = std::fs::remove_dir_all(&self.dir);
    }
}

fn typescript_source(file: &str) -> String {
    let path = Path::new(env!("CARGO_MANIFEST_DIR"))
        .join("../../../packages/db/src")
        .join(file);
    std::fs::read_to_string(path).unwrap()
}

fn live_capture_states() -> String {
    typescript_source("shared/liveCaptureStates.ts")
        .split('"')
        .nth(1)
        .expect("liveCaptureStates.ts holds one quoted list")
        .to_string()
}

pub(crate) fn typescript_sql(query: &str) -> String {
    let source = typescript_source("queries/meetingText.ts");
    let start = source
        .find(&format!("export const {query} = async"))
        .unwrap_or_else(|| panic!("{query} is not in meetingText.ts"));
    let tail = &source[start..];
    let open = tail.find('`').unwrap() + 1;
    let close = tail[open..].find('`').unwrap();
    tail[open..open + close].replace("${LIVE_CAPTURE_STATES}", &live_capture_states())
}

fn segment(channel: Channel, start_ms: u64, text: &str) -> Segment {
    Segment {
        channel,
        start_ms,
        end_ms: start_ms + 1_000,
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

#[test]
fn an_opened_capture_is_recording_with_every_required_column_filled() {
    let fixture = Fixture::new();
    let id = fixture.store().open(HARBORLINE, 5_000).unwrap();
    let rows = fixture.rows(
        "SELECT state, started_at, ended_at, created_at, updated_at, meeting_id
         FROM meeting_captures WHERE id = ?1",
        &[&id],
    );
    assert_eq!(
        rows,
        vec![vec![
            Value::Text("recording".to_string()),
            Value::Integer(5_000),
            Value::Null,
            Value::Integer(5_000),
            Value::Integer(5_000),
            Value::Text(HARBORLINE.to_string()),
        ]]
    );
}

#[test]
fn a_meeting_that_does_not_exist_opens_nothing() {
    let fixture = Fixture::new();
    assert_eq!(
        fixture.store().open("mtg-acme", 1),
        Err(StoreError::MeetingGone)
    );
    assert!(fixture
        .rows("SELECT id FROM meeting_captures", &[])
        .is_empty());
}

#[test]
fn segments_read_in_time_order_across_batches_while_seq_keeps_the_insert_order() {
    let fixture = Fixture::new();
    let store = fixture.store();
    let id = store.open(HARBORLINE, 1).unwrap();
    store
        .append(
            &id,
            vec![
                segment(Channel::System, 5_000, "third"),
                segment(Channel::Mic, 1_000, "first"),
                segment(Channel::Mic, 2_000, "second"),
            ],
        )
        .unwrap();
    store
        .append(&id, vec![segment(Channel::System, 500, "later batch")])
        .unwrap();
    assert_eq!(
        texts(&store, HARBORLINE),
        ["later batch", "first", "second", "third"]
    );
    let seqs = fixture.rows(
        "SELECT seq FROM meeting_segments WHERE capture_id = ?1 ORDER BY seq",
        &[&id],
    );
    assert_eq!(
        seqs,
        (0..4)
            .map(|seq| vec![Value::Integer(seq)])
            .collect::<Vec<_>>()
    );
    assert_eq!(store.count(HARBORLINE), Ok(4));
    assert_eq!(store.count(NORTHWIND), Ok(0));
}

#[test]
fn two_channel_batches_out_of_time_order_read_back_in_time_order() {
    let fixture = Fixture::new();
    let store = fixture.store();
    let id = store.open(HARBORLINE, 1).unwrap();
    store
        .append(
            &id,
            vec![
                segment(Channel::Mic, 0, "mic 0"),
                segment(Channel::Mic, 15_000, "mic 15"),
                segment(Channel::Mic, 27_000, "mic 27"),
                segment(Channel::Mic, 30_000, "mic 30"),
            ],
        )
        .unwrap();
    store
        .append(
            &id,
            vec![
                segment(Channel::System, 6_000, "call 6"),
                segment(Channel::System, 15_000, "call 15"),
            ],
        )
        .unwrap();
    let expected = ["mic 0", "call 6", "mic 15", "call 15", "mic 27", "mic 30"];
    assert_eq!(texts(&store, HARBORLINE), expected);
    let ts_rows = fixture.typescript_rows("readMeetingTranscript", &[HARBORLINE]);
    let ts_texts: Vec<Value> = ts_rows.iter().map(|row| row[4].clone()).collect();
    assert_eq!(
        ts_texts,
        expected
            .iter()
            .map(|text| Value::Text((*text).to_string()))
            .collect::<Vec<_>>()
    );
}

#[test]
fn a_tie_on_start_and_end_puts_you_before_call_and_captures_keep_their_order() {
    let fixture = Fixture::new();
    let store = fixture.store();
    let first = store.open(HARBORLINE, 1).unwrap();
    store
        .append(
            &first,
            vec![
                segment(Channel::System, 5_000, "call tie"),
                segment(Channel::Mic, 5_000, "mic tie"),
                segment(Channel::Mic, 9_000, "mic 9"),
            ],
        )
        .unwrap();
    store.mark(&first, CaptureState::Stopped, 10_000).unwrap();
    let second = store.open(HARBORLINE, 20_000).unwrap();
    store
        .append(&second, vec![segment(Channel::Mic, 1_000, "resumed")])
        .unwrap();
    assert_eq!(
        texts(&store, HARBORLINE),
        ["mic tie", "call tie", "mic 9", "resumed"]
    );
}

#[test]
fn channels_are_saved_as_the_schema_names_them_and_timestamps_are_filled() {
    let fixture = Fixture::new();
    let store = fixture.store();
    let id = store.open(HARBORLINE, 1).unwrap();
    store
        .append(
            &id,
            vec![
                segment(Channel::Mic, 0, "mine"),
                segment(Channel::System, 2_000, "theirs"),
            ],
        )
        .unwrap();
    let rows = fixture.rows(
        "SELECT channel, speaker_key, confidence, created_at > 0, updated_at > 0
         FROM meeting_segments WHERE capture_id = ?1 ORDER BY seq",
        &[&id],
    );
    assert_eq!(
        rows,
        vec![
            vec![
                Value::Text("mic".to_string()),
                Value::Null,
                Value::Null,
                Value::Integer(1),
                Value::Integer(1)
            ],
            vec![
                Value::Text("call".to_string()),
                Value::Null,
                Value::Null,
                Value::Integer(1),
                Value::Integer(1)
            ],
        ]
    );
    let back = store.segments(HARBORLINE).unwrap();
    assert_eq!(back[0].channel, Channel::Mic);
    assert_eq!(back[1].channel, Channel::System);
}

#[test]
fn two_captures_of_one_meeting_read_back_oldest_first() {
    let fixture = Fixture::new();
    let store = fixture.store();
    let first = store.open(HARBORLINE, 10).unwrap();
    let second = store.open(HARBORLINE, 20).unwrap();
    store
        .append(&second, vec![segment(Channel::Mic, 0, "after")])
        .unwrap();
    store
        .append(&first, vec![segment(Channel::Mic, 0, "before")])
        .unwrap();
    assert_eq!(texts(&store, HARBORLINE), ["before", "after"]);
}

#[test]
fn the_first_capture_start_is_the_oldest_of_that_meeting_only() {
    let fixture = Fixture::new();
    let store = fixture.store();
    assert_eq!(store.first_started_at(HARBORLINE), Ok(None));
    store.open(HARBORLINE, 300).unwrap();
    store.open(HARBORLINE, 100).unwrap();
    store.open(NORTHWIND, 50).unwrap();
    assert_eq!(store.first_started_at(HARBORLINE), Ok(Some(100)));
    assert_eq!(store.first_started_at(NORTHWIND), Ok(Some(50)));
    assert_eq!(store.first_started_at("mtg-acme"), Ok(None));
}

#[test]
fn deleting_a_meeting_removes_its_captures_and_segments() {
    let fixture = Fixture::new();
    let store = fixture.store();
    let kept = store.open(NORTHWIND, 1).unwrap();
    store
        .append(&kept, vec![segment(Channel::Mic, 0, "stays")])
        .unwrap();
    let id = store.open(HARBORLINE, 1).unwrap();
    store
        .append(&id, vec![segment(Channel::Mic, 0, "goes")])
        .unwrap();
    fixture
        .conn()
        .execute("DELETE FROM meetings WHERE id = ?1", [HARBORLINE])
        .unwrap();
    assert_eq!(store.count(HARBORLINE), Ok(0));
    assert_eq!(texts(&store, NORTHWIND), ["stays"]);
    assert_eq!(
        fixture.rows("SELECT id FROM meeting_captures", &[]).len(),
        1
    );
}

#[test]
fn a_write_after_the_meeting_was_deleted_is_dropped() {
    let fixture = Fixture::new();
    let store = fixture.store();
    let id = store.open(HARBORLINE, 1).unwrap();
    fixture
        .conn()
        .execute("DELETE FROM meetings WHERE id = ?1", [HARBORLINE])
        .unwrap();
    assert_eq!(
        store.append(&id, vec![segment(Channel::Mic, 0, "late")]),
        Ok(Written::Dropped)
    );
    assert_eq!(
        store.mark(&id, CaptureState::Stopped, 9),
        Ok(Written::Dropped)
    );
    assert!(fixture
        .rows("SELECT id FROM meeting_segments", &[])
        .is_empty());
}

#[test]
fn marking_a_capture_over_sets_its_end_and_going_live_again_clears_it() {
    let fixture = Fixture::new();
    let store = fixture.store();
    let id = store.open(HARBORLINE, 1).unwrap();
    store.mark(&id, CaptureState::Paused, 2).unwrap();
    store.mark(&id, CaptureState::Stopped, 9).unwrap();
    let stopped = fixture.rows(
        "SELECT state, ended_at, updated_at FROM meeting_captures WHERE id = ?1",
        &[&id],
    );
    assert_eq!(
        stopped,
        vec![vec![
            Value::Text("stopped".to_string()),
            Value::Integer(9),
            Value::Integer(9)
        ]]
    );
    store.mark(&id, CaptureState::Recording, 12).unwrap();
    let live = fixture.rows(
        "SELECT state, ended_at FROM meeting_captures WHERE id = ?1",
        &[&id],
    );
    assert_eq!(
        live,
        vec![vec![Value::Text("recording".to_string()), Value::Null]]
    );
}

#[test]
fn an_empty_capture_is_abandoned_and_one_with_text_stays() {
    let fixture = Fixture::new();
    let store = fixture.store();
    let empty = store.open(HARBORLINE, 1).unwrap();
    let used = store.open(HARBORLINE, 2).unwrap();
    store
        .append(&used, vec![segment(Channel::Mic, 0, "kept")])
        .unwrap();
    store.abandon(&empty).unwrap();
    store.abandon(&used).unwrap();
    assert_eq!(
        fixture.rows("SELECT id FROM meeting_captures", &[]),
        vec![vec![Value::Text(used)]]
    );
}

#[test]
fn a_crash_leaves_live_captures_that_the_next_launch_stops_with_their_text() {
    let fixture = Fixture::new();
    let store = fixture.store();
    let recording = store.open(HARBORLINE, 100).unwrap();
    store
        .append(
            &recording,
            vec![segment(Channel::Mic, 0, "before the crash")],
        )
        .unwrap();
    let paused = store.open(HARBORLINE, 200).unwrap();
    store.mark(&paused, CaptureState::Paused, 250).unwrap();
    let stopping = store.open(NORTHWIND, 300).unwrap();
    store.mark(&stopping, CaptureState::Stopping, 310).unwrap();
    let failed = store.open(NORTHWIND, 400).unwrap();
    store.mark(&failed, CaptureState::Failed, 410).unwrap();
    let done = store.open(NORTHWIND, 500).unwrap();
    store.mark(&done, CaptureState::Stopped, 510).unwrap();

    let last_text_at = match &fixture.rows(
        "SELECT updated_at FROM meeting_captures WHERE id = ?1",
        &[&recording],
    )[0][0]
    {
        Value::Integer(at) => *at,
        other => panic!("updated_at is an integer, got {other:?}"),
    };
    let relaunched = fixture.store();
    assert_eq!(relaunched.reconcile(9_000), Ok(3));

    let states = fixture.rows(
        "SELECT id, state, ended_at FROM meeting_captures ORDER BY started_at",
        &[],
    );
    let stopped = |id: &str, ended_at: i64| {
        vec![
            Value::Text(id.to_string()),
            Value::Text("stopped".to_string()),
            Value::Integer(ended_at),
        ]
    };
    assert_eq!(states[0], stopped(&recording, last_text_at));
    assert_eq!(states[1], stopped(&paused, 250));
    assert_eq!(states[2], stopped(&stopping, 310));
    assert_eq!(states[3][1], Value::Text("failed".to_string()));
    assert_eq!(states[4], stopped(&done, 510));
    assert_eq!(texts(&relaunched, HARBORLINE), ["before the crash"]);
    assert_eq!(relaunched.reconcile(9_001), Ok(0));
}

#[test]
fn a_capture_never_resumes_after_a_relaunch() {
    let fixture = Fixture::new();
    let id = fixture.store().open(HARBORLINE, 1).unwrap();
    fixture.store().reconcile(2).unwrap();
    let rows = fixture.rows("SELECT state FROM meeting_captures WHERE id = ?1", &[&id]);
    assert_eq!(rows, vec![vec![Value::Text("stopped".to_string())]]);
}

#[test]
fn saved_segments_survive_a_relaunch_and_every_reader_sees_them() {
    let fixture = Fixture::new();
    let store = fixture.store();
    let id = store.open(HARBORLINE, 1).unwrap();
    store
        .append(
            &id,
            vec![
                segment(Channel::Mic, 0, "Ship payments-api on Friday"),
                segment(Channel::System, 1_000, "I can take notify-relay"),
                segment(Channel::System, 2_000, "Fine with me"),
            ],
        )
        .unwrap();
    let speakers = fixture.speaker_store();
    assert_eq!(speakers.call_lines(&id).unwrap(), None);
    store.mark(&id, CaptureState::Stopped, 9).unwrap();
    drop(store);

    let relaunched = fixture.store();
    assert_eq!(
        texts(&relaunched, HARBORLINE),
        [
            "Ship payments-api on Friday",
            "I can take notify-relay",
            "Fine with me"
        ]
    );
    let lines = speakers.call_lines(&id).unwrap().unwrap();
    assert_eq!(
        lines
            .iter()
            .map(|line| line.text.as_str())
            .collect::<Vec<_>>(),
        ["I can take notify-relay", "Fine with me"]
    );
    let labelled = Piece {
        line_id: lines[0].id.clone(),
        id: lines[0].id.clone(),
        start_ms: lines[0].start_ms,
        end_ms: lines[0].end_ms,
        text: lines[0].text.clone(),
        speaker_key: Some("A".to_string()),
    };
    assert_eq!(speakers.apply(&id, &[labelled], &[]), Ok(Applied::Done));
    assert_eq!(
        texts(&relaunched, HARBORLINE),
        [
            "Ship payments-api on Friday",
            "I can take notify-relay",
            "Fine with me"
        ]
    );
}

#[test]
fn the_typescript_queries_read_what_the_store_wrote() {
    let fixture = Fixture::new();
    let store = fixture.store();
    let id = store.open(HARBORLINE, 1_000).unwrap();
    store
        .append(
            &id,
            vec![
                segment(Channel::Mic, 0, "Ship payments-api on Friday"),
                segment(Channel::System, 4_000, "I can take notify-relay"),
            ],
        )
        .unwrap();
    store.mark(&id, CaptureState::Stopped, 5_000).unwrap();

    let transcript = fixture.typescript_rows("readMeetingTranscript", &[HARBORLINE]);
    let lines: Vec<(Value, Value, Value)> = transcript
        .iter()
        .map(|row| (row[1].clone(), row[2].clone(), row[4].clone()))
        .collect();
    assert_eq!(
        lines,
        vec![
            (
                Value::Text("mic".to_string()),
                Value::Integer(0),
                Value::Text("Ship payments-api on Friday".to_string())
            ),
            (
                Value::Text("call".to_string()),
                Value::Integer(4_000),
                Value::Text("I can take notify-relay".to_string())
            ),
        ]
    );
    assert!(fixture
        .typescript_rows("readMeetingTranscript", &[NORTHWIND])
        .is_empty());

    let facts = fixture.typescript_rows("listMeetingTextFacts", &[]);
    assert_eq!(
        facts,
        vec![vec![
            Value::Text(HARBORLINE.to_string()),
            Value::Integer(2),
            Value::Integer(5_000),
            Value::Integer(0)
        ]]
    );
}

#[test]
fn a_capture_keeps_the_language_it_was_given() {
    let fixture = Fixture::new();
    let store = fixture.store();
    let id = store.open(HARBORLINE, 1).unwrap();
    assert_eq!(store.set_language(&id, "it", 9), Ok(Written::Done));
    let rows = fixture.rows(
        "SELECT language, updated_at FROM meeting_captures WHERE id = ?1",
        &[&id],
    );
    assert_eq!(
        rows,
        vec![vec![Value::Text("it".to_string()), Value::Integer(9)]]
    );
    assert_eq!(store.set_language("gone", "en", 9), Ok(Written::Dropped));
}
