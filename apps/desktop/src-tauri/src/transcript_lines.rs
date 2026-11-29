use rusqlite::{params, Connection};
use serde::Deserialize;
use tauri::State;
use thiserror::Error;

use crate::db::Db;
use crate::util::lock_or_recover;

#[derive(Debug, Error)]
pub enum TranscriptLinesError {
    #[error("{0}")]
    Refused(String),
    #[error("could not remove the lines: {0}")]
    Failed(String),
}

impl TranscriptLinesError {
    fn kind(&self) -> &'static str {
        match self {
            TranscriptLinesError::Refused(_) => "refused",
            TranscriptLinesError::Failed(_) => "failed",
        }
    }
}

impl From<rusqlite::Error> for TranscriptLinesError {
    fn from(error: rusqlite::Error) -> Self {
        TranscriptLinesError::Failed(error.to_string())
    }
}

crate::util::impl_error_serialize!(TranscriptLinesError);

#[derive(Debug, Deserialize, PartialEq, Eq)]
#[serde(tag = "kind", rename_all = "camelCase")]
pub enum LineTarget {
    Speaker {
        #[serde(rename = "speakerKey")]
        speaker_key: String,
    },
    Mic,
    UnlabelledCall,
}

const LIVE_CAPTURE: &str = "EXISTS (
    SELECT 1 FROM meeting_captures live
    WHERE live.meeting_id = ?1 AND live.state IN ('recording', 'paused', 'stopping')
)";

const OF_THE_MEETING: &str = "id IN (
    SELECT s.id FROM meeting_segments s
    JOIN meeting_captures c ON c.id = s.capture_id
    WHERE c.meeting_id = ?1";

fn delete_sql(target: &LineTarget) -> String {
    let condition = match target {
        LineTarget::Speaker { .. } => "AND s.channel = 'call' AND s.speaker_key = ?2",
        LineTarget::Mic => "AND s.channel = 'mic'",
        LineTarget::UnlabelledCall => "AND s.channel = 'call' AND s.speaker_key IS NULL",
    };
    format!("DELETE FROM meeting_segments WHERE {OF_THE_MEETING} {condition})")
}

pub(crate) fn remove_lines(
    conn: &Connection,
    meeting_id: &str,
    target: &LineTarget,
) -> Result<usize, TranscriptLinesError> {
    if meeting_id.is_empty() {
        return Err(TranscriptLinesError::Refused(
            "name the meeting whose lines go".to_string(),
        ));
    }
    if let LineTarget::Speaker { speaker_key } = target {
        if speaker_key.is_empty() {
            return Err(TranscriptLinesError::Refused(
                "name the speaker whose lines go".to_string(),
            ));
        }
    }
    let transaction = conn.unchecked_transaction()?;
    let is_live: bool = transaction.query_row(
        &format!("SELECT {LIVE_CAPTURE}"),
        params![meeting_id],
        |row| row.get(0),
    )?;
    if is_live {
        return Err(TranscriptLinesError::Refused(
            "stop the call before removing lines".to_string(),
        ));
    }
    let sql = delete_sql(target);
    let removed = match target {
        LineTarget::Speaker { speaker_key } => {
            transaction.execute(&sql, params![meeting_id, speaker_key])?
        }
        LineTarget::Mic | LineTarget::UnlabelledCall => {
            transaction.execute(&sql, params![meeting_id])?
        }
    };
    transaction.commit()?;
    Ok(removed)
}

#[tauri::command]
pub async fn transcript_remove_lines(
    state: State<'_, Db>,
    meeting_id: String,
    target: LineTarget,
) -> Result<usize, TranscriptLinesError> {
    let conn = lock_or_recover(&state.0);
    remove_lines(&conn, &meeting_id, &target)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::integrations::http::test_support::assert_error_shape;

    fn seeded() -> Connection {
        let conn = crate::test_support::migrated_connection();
        conn.execute_batch(
            "INSERT INTO meetings
               (id, event_uid, occurrence_date, title_snapshot, start_at, end_at, created_at, updated_at)
             VALUES
               ('mtg-harborline', 'sync@harborline.example', 1, 'Harborline sync', 1, 2, 1, 1),
               ('mtg-northwind', 'review@northwind.example', 1, 'Northwind review', 1, 2, 1, 1);
             INSERT INTO meeting_captures (id, meeting_id, state, started_at, created_at, updated_at)
             VALUES
               ('cap-h', 'mtg-harborline', 'stopped', 1, 1, 1),
               ('cap-n', 'mtg-northwind', 'stopped', 1, 1, 1);
             INSERT INTO meeting_segments
               (id, capture_id, seq, channel, start_ms, end_ms, text, speaker_key, created_at, updated_at)
             VALUES
               ('h-0', 'cap-h', 0, 'mic', 0, 900, 'Ship payments-api on Friday', NULL, 1, 1),
               ('h-1', 'cap-h', 1, 'call', 1000, 1900, 'I can take notify-relay', 'A', 1, 1),
               ('h-2', 'cap-h', 2, 'call', 2000, 2900, 'Fine with me', 'B', 1, 1),
               ('h-3', 'cap-h', 3, 'call', 3000, 3900, 'Who is next', NULL, 1, 1),
               ('h-4', 'cap-h', 4, 'call', 4000, 4900, 'I will write it up', 'A', 1, 1),
               ('n-0', 'cap-n', 0, 'call', 0, 900, 'Same speaker key in another meeting', 'A', 1, 1);",
        )
        .expect("seed");
        conn
    }

    fn remaining(conn: &Connection, meeting_id: &str) -> Vec<String> {
        let mut statement = conn
            .prepare(
                "SELECT s.id FROM meeting_segments s
                 JOIN meeting_captures c ON c.id = s.capture_id
                 WHERE c.meeting_id = ?1 ORDER BY s.seq",
            )
            .expect("prepare");
        statement
            .query_map(params![meeting_id], |row| row.get::<_, String>(0))
            .expect("query")
            .map(|id| id.expect("id"))
            .collect()
    }

    fn speaker(key: &str) -> LineTarget {
        LineTarget::Speaker {
            speaker_key: key.to_string(),
        }
    }

    #[test]
    fn a_speakers_lines_go_and_the_others_stay() {
        let conn = seeded();
        let removed = remove_lines(&conn, "mtg-harborline", &speaker("A")).expect("removed");
        assert_eq!(removed, 2);
        assert_eq!(remaining(&conn, "mtg-harborline"), ["h-0", "h-2", "h-3"]);
    }

    #[test]
    fn the_same_speaker_key_in_another_meeting_stays() {
        let conn = seeded();
        remove_lines(&conn, "mtg-harborline", &speaker("A")).expect("removed");
        assert_eq!(remaining(&conn, "mtg-northwind"), ["n-0"]);
    }

    #[test]
    fn your_own_lines_go_by_channel() {
        let conn = seeded();
        let removed = remove_lines(&conn, "mtg-harborline", &LineTarget::Mic).expect("removed");
        assert_eq!(removed, 1);
        assert_eq!(
            remaining(&conn, "mtg-harborline"),
            ["h-1", "h-2", "h-3", "h-4"]
        );
    }

    #[test]
    fn unlabelled_call_lines_go_without_touching_named_speakers() {
        let conn = seeded();
        let removed =
            remove_lines(&conn, "mtg-harborline", &LineTarget::UnlabelledCall).expect("removed");
        assert_eq!(removed, 1);
        assert_eq!(
            remaining(&conn, "mtg-harborline"),
            ["h-0", "h-1", "h-2", "h-4"]
        );
    }

    #[test]
    fn a_live_capture_refuses_and_removes_nothing() {
        let conn = seeded();
        conn.execute(
            "UPDATE meeting_captures SET state = 'recording' WHERE id = 'cap-h'",
            [],
        )
        .expect("live");
        let error = remove_lines(&conn, "mtg-harborline", &speaker("A")).expect_err("refused");
        assert_eq!(error.kind(), "refused");
        assert_eq!(remaining(&conn, "mtg-harborline").len(), 5);
    }

    #[test]
    fn an_empty_speaker_or_meeting_is_refused() {
        let conn = seeded();
        assert_eq!(
            remove_lines(&conn, "mtg-harborline", &speaker(""))
                .expect_err("refused")
                .kind(),
            "refused"
        );
        assert_eq!(
            remove_lines(&conn, "", &LineTarget::Mic)
                .expect_err("refused")
                .kind(),
            "refused"
        );
        assert_eq!(remaining(&conn, "mtg-harborline").len(), 5);
    }

    #[test]
    fn a_failure_in_the_delete_rolls_the_transaction_back() {
        let conn = seeded();
        conn.execute_batch(
            "CREATE TRIGGER refuse_delete BEFORE DELETE ON meeting_segments
             WHEN old.id = 'h-4' BEGIN SELECT RAISE(ABORT, 'refused'); END;",
        )
        .expect("trigger");
        let error = remove_lines(&conn, "mtg-harborline", &speaker("A")).expect_err("failed");
        assert_eq!(error.kind(), "failed");
        assert_eq!(remaining(&conn, "mtg-harborline").len(), 5);
    }

    #[test]
    fn a_meeting_with_no_such_lines_removes_nothing() {
        let conn = seeded();
        let removed = remove_lines(&conn, "mtg-harborline", &speaker("Z")).expect("removed");
        assert_eq!(removed, 0);
    }

    #[test]
    fn the_target_reads_its_camel_case_wire_shape() {
        let target: LineTarget =
            serde_json::from_str(r#"{"kind":"speaker","speakerKey":"A"}"#).expect("speaker");
        assert_eq!(target, speaker("A"));
        let mic: LineTarget = serde_json::from_str(r#"{"kind":"mic"}"#).expect("mic");
        assert_eq!(mic, LineTarget::Mic);
        let call: LineTarget =
            serde_json::from_str(r#"{"kind":"unlabelledCall"}"#).expect("call");
        assert_eq!(call, LineTarget::UnlabelledCall);
    }

    #[test]
    fn every_error_serializes_to_a_kind_and_a_message() {
        for (error, kind) in [
            (TranscriptLinesError::Refused("busy".to_string()), "refused"),
            (TranscriptLinesError::Failed("lost".to_string()), "failed"),
        ] {
            assert_error_shape(&error, kind);
        }
    }
}
