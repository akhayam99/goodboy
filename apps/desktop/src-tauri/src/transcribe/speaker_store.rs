use rusqlite::{params, Connection, OptionalExtension, Transaction};

use crate::util::now_ms;

#[derive(Debug, Clone, PartialEq, Eq)]
pub(crate) struct CallLine {
    pub id: String,
    pub start_ms: u64,
    pub end_ms: u64,
    pub text: String,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub(crate) struct Piece {
    pub line_id: String,
    pub id: String,
    pub start_ms: u64,
    pub end_ms: u64,
    pub text: String,
    pub speaker_key: Option<String>,
}

pub(crate) const ROOM_KEY: &str = "room";

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(crate) struct RoomSpan {
    pub start_ms: u64,
    pub end_ms: u64,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub(crate) struct StoreError(pub String);

impl From<rusqlite::Error> for StoreError {
    fn from(error: rusqlite::Error) -> Self {
        StoreError(error.to_string())
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(crate) enum Applied {
    Done,
    Dropped,
}

pub(crate) trait SpeakerStore: Send + Sync {
    fn call_lines(&self, capture_id: &str) -> Result<Option<Vec<CallLine>>, StoreError>;

    fn apply(&self, capture_id: &str, pieces: &[Piece]) -> Result<Applied, StoreError>;

    fn apply_room(&self, capture_id: &str, room: &[RoomSpan]) -> Result<Applied, StoreError>;
}

pub(crate) struct SqliteSpeakerStore<Open> {
    open: Open,
}

impl<Open> SqliteSpeakerStore<Open>
where
    Open: Fn() -> Result<Connection, StoreError> + Send + Sync,
{
    pub(crate) fn new(open: Open) -> Self {
        SqliteSpeakerStore { open }
    }
}

const STOPPED: &str = "stopped";

fn is_stopped(conn: &Connection, capture_id: &str) -> Result<bool, StoreError> {
    let state: Option<String> = conn
        .query_row(
            "SELECT state FROM meeting_captures WHERE id = ?1",
            [capture_id],
            |row| row.get(0),
        )
        .optional()?;
    Ok(state.as_deref() == Some(STOPPED))
}

#[derive(Debug, Clone)]
struct Row {
    id: String,
    channel: String,
    start_ms: i64,
    end_ms: i64,
    text: String,
    confidence: Option<f64>,
    speaker_key: Option<String>,
    created_at: i64,
}

fn rows_of(tx: &Transaction, capture_id: &str) -> Result<Vec<(i64, Row)>, StoreError> {
    let mut statement = tx.prepare(
        "SELECT seq, id, channel, start_ms, end_ms, text, confidence, speaker_key, created_at
         FROM meeting_segments WHERE capture_id = ?1 ORDER BY seq",
    )?;
    let rows = statement
        .query_map([capture_id], |row| {
            Ok((
                row.get::<_, i64>(0)?,
                Row {
                    id: row.get(1)?,
                    channel: row.get(2)?,
                    start_ms: row.get(3)?,
                    end_ms: row.get(4)?,
                    text: row.get(5)?,
                    confidence: row.get(6)?,
                    speaker_key: row.get(7)?,
                    created_at: row.get(8)?,
                },
            ))
        })?
        .collect::<Result<Vec<_>, _>>()?;
    Ok(rows)
}

fn pieces_of<'a>(pieces: &'a [Piece], line_id: &str) -> Vec<&'a Piece> {
    pieces
        .iter()
        .filter(|piece| piece.line_id == line_id)
        .collect()
}

fn relabel(
    tx: &Transaction,
    capture_id: &str,
    rows: &[(i64, Row)],
    pieces: &[Piece],
) -> Result<(), StoreError> {
    let now = now_ms();
    for (_, row) in rows {
        let Some(piece) = pieces_of(pieces, &row.id).first().copied() else {
            continue;
        };
        tx.execute(
            "UPDATE meeting_segments SET speaker_key = ?1, updated_at = ?2
             WHERE capture_id = ?3 AND id = ?4 AND channel = 'call'",
            params![piece.speaker_key, now, capture_id, row.id],
        )?;
    }
    Ok(())
}

fn rewrite(
    tx: &Transaction,
    capture_id: &str,
    rows: &[(i64, Row)],
    pieces: &[Piece],
) -> Result<(), StoreError> {
    let now = now_ms();
    let first_seq = rows.first().map_or(0, |(seq, _)| *seq);
    tx.execute(
        "DELETE FROM meeting_segments WHERE capture_id = ?1",
        [capture_id],
    )?;
    let mut seq = first_seq;
    let mut insert = tx.prepare(
        "INSERT INTO meeting_segments
           (id, capture_id, seq, channel, start_ms, end_ms, text, confidence, speaker_key, created_at, updated_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11)",
    )?;
    for (_, row) in rows {
        let own: Vec<&Piece> = pieces_of(pieces, &row.id)
            .into_iter()
            .filter(|_| row.channel == "call")
            .collect();
        if own.is_empty() {
            insert.execute(params![
                row.id,
                capture_id,
                seq,
                row.channel,
                row.start_ms,
                row.end_ms,
                row.text,
                row.confidence,
                row.speaker_key,
                row.created_at,
                now
            ])?;
            seq += 1;
            continue;
        }
        for piece in own {
            insert.execute(params![
                piece.id,
                capture_id,
                seq,
                row.channel,
                piece.start_ms as i64,
                piece.end_ms as i64,
                piece.text,
                row.confidence,
                piece.speaker_key,
                row.created_at,
                now
            ])?;
            seq += 1;
        }
    }
    Ok(())
}

fn overlap_ms(row: &Row, room: &[RoomSpan]) -> u64 {
    let start = row.start_ms.max(0) as u64;
    let end = row.end_ms.max(0) as u64;
    room.iter()
        .map(|span| {
            end.min(span.end_ms)
                .saturating_sub(start.max(span.start_ms))
        })
        .sum()
}

fn is_in_room(row: &Row, room: &[RoomSpan]) -> bool {
    let length = (row.end_ms.max(0) as u64).saturating_sub(row.start_ms.max(0) as u64);
    row.channel == "mic" && length > 0 && overlap_ms(row, room) * 2 > length
}

fn is_split(rows: &[(i64, Row)], pieces: &[Piece]) -> bool {
    rows.iter()
        .any(|(_, row)| pieces_of(pieces, &row.id).len() > 1)
}

impl<Open> SpeakerStore for SqliteSpeakerStore<Open>
where
    Open: Fn() -> Result<Connection, StoreError> + Send + Sync,
{
    fn call_lines(&self, capture_id: &str) -> Result<Option<Vec<CallLine>>, StoreError> {
        let conn = (self.open)()?;
        if !is_stopped(&conn, capture_id)? {
            return Ok(None);
        }
        let mut statement = conn.prepare(
            "SELECT id, start_ms, end_ms, text FROM meeting_segments
             WHERE capture_id = ?1 AND channel = 'call' ORDER BY start_ms, end_ms, seq",
        )?;
        let lines = statement
            .query_map([capture_id], |row| {
                Ok(CallLine {
                    id: row.get(0)?,
                    start_ms: row.get::<_, i64>(1)?.max(0) as u64,
                    end_ms: row.get::<_, i64>(2)?.max(0) as u64,
                    text: row.get(3)?,
                })
            })?
            .collect::<Result<Vec<_>, _>>()?;
        Ok(Some(lines))
    }

    fn apply(&self, capture_id: &str, pieces: &[Piece]) -> Result<Applied, StoreError> {
        let mut conn = (self.open)()?;
        let tx = conn.transaction()?;
        if !is_stopped(&tx, capture_id)? {
            return Ok(Applied::Dropped);
        }
        let rows = rows_of(&tx, capture_id)?;
        if is_split(&rows, pieces) {
            rewrite(&tx, capture_id, &rows, pieces)?;
        }
        if !is_split(&rows, pieces) {
            relabel(&tx, capture_id, &rows, pieces)?;
        }
        tx.commit()?;
        Ok(Applied::Done)
    }

    fn apply_room(&self, capture_id: &str, room: &[RoomSpan]) -> Result<Applied, StoreError> {
        let mut conn = (self.open)()?;
        let tx = conn.transaction()?;
        if !is_stopped(&tx, capture_id)? {
            return Ok(Applied::Dropped);
        }
        let now = now_ms();
        for (_, row) in rows_of(&tx, capture_id)? {
            if !is_in_room(&row, room) {
                continue;
            }
            tx.execute(
                "UPDATE meeting_segments SET speaker_key = ?1, updated_at = ?2
                 WHERE capture_id = ?3 AND id = ?4 AND channel = 'mic'",
                params![ROOM_KEY, now, capture_id, row.id],
            )?;
        }
        tx.commit()?;
        Ok(Applied::Done)
    }
}

#[cfg(test)]
pub(super) mod tests;
