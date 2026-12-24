use rusqlite::{params, Connection, OptionalExtension, TransactionBehavior};

use super::capture::Channel;
use super::capture_move::{move_captures, undo_move, MoveReceipt, MoveRequest};
use super::line_removal::{remove_lines, restore_lines, LineRemoval, RemoveOutcome, RemovedLines};
use super::transcript::echo_text::{dedupe, REACH_MS};
use super::transcript::{CaptureState, Segment, StoreError, TranscriptStore, Written};
use crate::util::{now_ms, uuid_v4};

pub(crate) struct SqliteTranscript<Open> {
    open: Open,
}

pub(crate) fn open_database() -> Result<Connection, StoreError> {
    let path =
        crate::db::resolve_db_path().map_err(|error| StoreError::Failed(error.to_string()))?;
    crate::db::open_connection(&path).map_err(|error| StoreError::Failed(error.to_string()))
}

fn channel_name(channel: Channel) -> &'static str {
    match channel {
        Channel::Mic => "mic",
        Channel::System => "call",
    }
}

fn channel_of(name: &str) -> Option<Channel> {
    match name {
        "mic" => Some(Channel::Mic),
        "call" => Some(Channel::System),
        _ => None,
    }
}

fn is_present(conn: &Connection, capture_id: &str) -> Result<bool, StoreError> {
    let found: Option<i64> = conn
        .query_row(
            "SELECT 1 FROM meeting_captures WHERE id = ?1",
            [capture_id],
            |row| row.get(0),
        )
        .optional()?;
    Ok(found.is_some())
}

fn held_near(
    conn: &Connection,
    capture_id: &str,
    batch: &[Segment],
) -> Result<(Vec<String>, Vec<Segment>), StoreError> {
    let Some(first) = batch.iter().map(|segment| segment.start_ms).min() else {
        return Ok((Vec::new(), Vec::new()));
    };
    let last = batch
        .iter()
        .map(|segment| segment.end_ms)
        .max()
        .unwrap_or(first);
    let from = i64::try_from(first.saturating_sub(REACH_MS)).unwrap_or(i64::MAX);
    let to = i64::try_from(last.saturating_add(REACH_MS)).unwrap_or(i64::MAX);
    let mut statement = conn.prepare(
        "SELECT id, channel, start_ms, end_ms, text FROM meeting_segments
         WHERE capture_id = ?1 AND end_ms >= ?2 AND start_ms <= ?3
         ORDER BY seq",
    )?;
    let rows = statement
        .query_map(params![capture_id, from, to], |row| {
            Ok((
                row.get::<_, String>(0)?,
                row.get::<_, String>(1)?,
                row.get::<_, i64>(2)?,
                row.get::<_, i64>(3)?,
                row.get::<_, String>(4)?,
            ))
        })?
        .collect::<Result<Vec<_>, _>>()?;
    Ok(rows
        .into_iter()
        .filter_map(|(id, channel, start_ms, end_ms, text)| {
            let segment = Segment {
                channel: channel_of(&channel)?,
                start_ms: start_ms.max(0) as u64,
                end_ms: end_ms.max(0) as u64,
                text,
            };
            Some((id, segment))
        })
        .unzip())
}

impl<Open> SqliteTranscript<Open>
where
    Open: Fn() -> Result<Connection, StoreError> + Send + Sync,
{
    pub(crate) fn new(open: Open) -> Self {
        SqliteTranscript { open }
    }

    pub(crate) fn reconcile(&self, at_ms: i64) -> Result<usize, StoreError> {
        let conn = (self.open)()?;
        let changed = conn.execute(
            "UPDATE meeting_captures
             SET state = 'stopped',
                 ended_at = COALESCE(ended_at, MAX(started_at, updated_at)),
                 updated_at = ?1
             WHERE state IN ('recording', 'paused', 'stopping')",
            [at_ms],
        )?;
        Ok(changed)
    }
}

impl<Open> TranscriptStore for SqliteTranscript<Open>
where
    Open: Fn() -> Result<Connection, StoreError> + Send + Sync,
{
    fn open(&self, meeting_key: &str, at_ms: i64) -> Result<String, StoreError> {
        let conn = (self.open)()?;
        let id = uuid_v4();
        let inserted = conn.execute(
            "INSERT INTO meeting_captures (id, meeting_id, state, started_at, created_at, updated_at)
             SELECT ?1, id, 'recording', ?2, ?2, ?2 FROM meetings WHERE id = ?3",
            params![id, at_ms, meeting_key],
        )?;
        if inserted == 0 {
            return Err(StoreError::MeetingGone);
        }
        Ok(id)
    }

    fn mark(
        &self,
        capture_id: &str,
        state: CaptureState,
        at_ms: i64,
    ) -> Result<Written, StoreError> {
        let conn = (self.open)()?;
        let ended_at = state.is_over().then_some(at_ms);
        let changed = conn.execute(
            "UPDATE meeting_captures SET state = ?1, ended_at = ?2, updated_at = ?3 WHERE id = ?4",
            params![state.as_str(), ended_at, at_ms, capture_id],
        )?;
        if changed == 0 {
            return Ok(Written::Dropped);
        }
        Ok(Written::Done)
    }

    fn set_language(
        &self,
        capture_id: &str,
        language: &str,
        at_ms: i64,
    ) -> Result<Written, StoreError> {
        let conn = (self.open)()?;
        let changed = conn.execute(
            "UPDATE meeting_captures SET language = ?1, updated_at = ?2 WHERE id = ?3",
            params![language, at_ms, capture_id],
        )?;
        if changed == 0 {
            return Ok(Written::Dropped);
        }
        Ok(Written::Done)
    }

    fn append(&self, capture_id: &str, segments: Vec<Segment>) -> Result<Written, StoreError> {
        let mut conn = (self.open)()?;
        let tx = conn.transaction_with_behavior(TransactionBehavior::Immediate)?;
        if !is_present(&tx, capture_id)? {
            return Ok(Written::Dropped);
        }
        let mut batch = segments;
        batch.sort_by_key(Segment::time_key);
        let mut seq: i64 = tx.query_row(
            "SELECT COALESCE(MAX(seq) + 1, 0) FROM meeting_segments WHERE capture_id = ?1",
            [capture_id],
            |row| row.get(0),
        )?;
        let (held_ids, held) = held_near(&tx, capture_id, &batch)?;
        let plan = dedupe(&held, batch);
        for index in &plan.removed {
            tx.execute(
                "DELETE FROM meeting_segments WHERE id = ?1",
                [&held_ids[*index]],
            )?;
        }
        let batch = plan.kept;
        let now = now_ms();
        {
            let mut insert = tx.prepare(
                "INSERT INTO meeting_segments
                   (id, capture_id, seq, channel, start_ms, end_ms, text, created_at, updated_at)
                 VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?8)",
            )?;
            for segment in &batch {
                insert.execute(params![
                    uuid_v4(),
                    capture_id,
                    seq,
                    channel_name(segment.channel),
                    i64::try_from(segment.start_ms).unwrap_or(i64::MAX),
                    i64::try_from(segment.end_ms).unwrap_or(i64::MAX),
                    segment.text,
                    now
                ])?;
                seq += 1;
            }
        }
        tx.execute(
            "UPDATE meeting_captures SET updated_at = ?1 WHERE id = ?2",
            params![now, capture_id],
        )?;
        tx.commit()?;
        Ok(Written::Done)
    }

    fn abandon(&self, capture_id: &str) -> Result<(), StoreError> {
        let conn = (self.open)()?;
        conn.execute(
            "DELETE FROM meeting_captures
             WHERE id = ?1
               AND NOT EXISTS (SELECT 1 FROM meeting_segments WHERE capture_id = ?1)",
            [capture_id],
        )?;
        Ok(())
    }

    fn segments(&self, meeting_key: &str) -> Result<Vec<Segment>, StoreError> {
        let conn = (self.open)()?;
        let mut statement = conn.prepare(
            "SELECT s.channel, s.start_ms, s.end_ms, s.text
             FROM meeting_segments s
             JOIN meeting_captures c ON c.id = s.capture_id
             WHERE c.meeting_id = ?1
             ORDER BY c.started_at, c.id, s.start_ms, s.end_ms,
                      CASE s.channel WHEN 'mic' THEN 0 ELSE 1 END, s.seq",
        )?;
        let rows = statement
            .query_map([meeting_key], |row| {
                Ok((
                    row.get::<_, String>(0)?,
                    row.get::<_, i64>(1)?,
                    row.get::<_, i64>(2)?,
                    row.get::<_, String>(3)?,
                ))
            })?
            .collect::<Result<Vec<_>, _>>()?;
        Ok(rows
            .into_iter()
            .filter_map(|(channel, start_ms, end_ms, text)| {
                Some(Segment {
                    channel: channel_of(&channel)?,
                    start_ms: start_ms.max(0) as u64,
                    end_ms: end_ms.max(0) as u64,
                    text,
                })
            })
            .collect())
    }

    fn count(&self, meeting_key: &str) -> Result<usize, StoreError> {
        let conn = (self.open)()?;
        let count: i64 = conn.query_row(
            "SELECT COUNT(*) FROM meeting_segments s
             JOIN meeting_captures c ON c.id = s.capture_id
             WHERE c.meeting_id = ?1",
            [meeting_key],
            |row| row.get(0),
        )?;
        Ok(usize::try_from(count).unwrap_or(0))
    }

    fn first_started_at(&self, meeting_key: &str) -> Result<Option<i64>, StoreError> {
        let conn = (self.open)()?;
        let first: Option<i64> = conn.query_row(
            "SELECT MIN(started_at) FROM meeting_captures WHERE meeting_id = ?1",
            [meeting_key],
            |row| row.get(0),
        )?;
        Ok(first)
    }

    fn move_captures(&self, request: &MoveRequest) -> Result<MoveReceipt, StoreError> {
        let mut conn = (self.open)()?;
        move_captures(&mut conn, request)
    }

    fn undo_move(&self, receipt: &MoveReceipt) -> Result<(), StoreError> {
        let mut conn = (self.open)()?;
        undo_move(&mut conn, receipt)
    }

    fn remove_lines(&self, request: &LineRemoval) -> Result<RemoveOutcome, StoreError> {
        let mut conn = (self.open)()?;
        remove_lines(&mut conn, request)
    }

    fn restore_lines(&self, removed: &RemovedLines) -> Result<bool, StoreError> {
        let mut conn = (self.open)()?;
        restore_lines(&mut conn, removed)
    }
}

#[cfg(test)]
mod echo_tests;
#[cfg(test)]
pub(super) mod tests;
