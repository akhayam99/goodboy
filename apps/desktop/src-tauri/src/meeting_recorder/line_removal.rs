use std::collections::BTreeSet;

use rusqlite::{params, Connection, OptionalExtension, Transaction, TransactionBehavior};
use serde::{Deserialize, Serialize};

use super::capture_move::{first_start, LIVE_STATES};
use super::transcript::StoreError;

const PURGE_KEY: &str = "meetings.transcripts_purge_mark";

#[derive(Debug, Clone, PartialEq, Eq, Deserialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct LineRemoval {
    pub meeting_id: String,
    pub line_ids: Vec<String>,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct RemovedLine {
    pub id: String,
    pub capture_id: String,
    pub seq: i64,
    pub channel: String,
    pub start_ms: i64,
    pub end_ms: i64,
    pub text: String,
    pub confidence: Option<f64>,
    pub speaker_key: Option<String>,
    pub created_at: i64,
    pub updated_at: i64,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct RemovedLines {
    pub meeting_id: String,
    pub lines: Vec<RemovedLine>,
    pub first_started_at: Option<i64>,
    pub purge_mark: Option<String>,
}

#[derive(Debug, Clone, PartialEq, Serialize)]
#[serde(tag = "status", rename_all = "camelCase")]
pub(crate) enum RemoveOutcome {
    Removed { removed: RemovedLines },
    Busy,
    Missing,
}

fn is_live(tx: &Transaction, meeting_id: &str) -> Result<bool, StoreError> {
    let live: i64 = tx.query_row(
        &format!(
            "SELECT COUNT(*) FROM meeting_captures WHERE meeting_id = ?1 AND state IN {LIVE_STATES}"
        ),
        [meeting_id],
        |row| row.get(0),
    )?;
    Ok(live > 0)
}

fn purge_mark(tx: &Transaction) -> Result<Option<String>, StoreError> {
    Ok(tx
        .query_row(
            "SELECT value FROM settings WHERE key = ?1",
            [PURGE_KEY],
            |row| row.get(0),
        )
        .optional()?)
}

fn line_of(
    tx: &Transaction,
    meeting_id: &str,
    line_id: &str,
) -> Result<Option<RemovedLine>, StoreError> {
    Ok(tx
        .query_row(
            "SELECT s.id, s.capture_id, s.seq, s.channel, s.start_ms, s.end_ms, s.text,
                    s.confidence, s.speaker_key, s.created_at, s.updated_at
             FROM meeting_segments s
             JOIN meeting_captures c ON c.id = s.capture_id
             WHERE c.meeting_id = ?1 AND s.id = ?2",
            params![meeting_id, line_id],
            |row| {
                Ok(RemovedLine {
                    id: row.get(0)?,
                    capture_id: row.get(1)?,
                    seq: row.get(2)?,
                    channel: row.get(3)?,
                    start_ms: row.get(4)?,
                    end_ms: row.get(5)?,
                    text: row.get(6)?,
                    confidence: row.get(7)?,
                    speaker_key: row.get(8)?,
                    created_at: row.get(9)?,
                    updated_at: row.get(10)?,
                })
            },
        )
        .optional()?)
}

pub(super) fn remove_lines(
    conn: &mut Connection,
    request: &LineRemoval,
) -> Result<RemoveOutcome, StoreError> {
    let tx = conn.transaction_with_behavior(TransactionBehavior::Immediate)?;
    if is_live(&tx, &request.meeting_id)? {
        return Ok(RemoveOutcome::Busy);
    }
    let ids: BTreeSet<&String> = request.line_ids.iter().collect();
    let mut lines = Vec::new();
    for id in ids {
        if let Some(line) = line_of(&tx, &request.meeting_id, id)? {
            lines.push(line);
        }
    }
    if lines.is_empty() {
        return Ok(RemoveOutcome::Missing);
    }
    let first_started_at = first_start(&tx, &request.meeting_id)?;
    let purge_mark = purge_mark(&tx)?;
    for line in &lines {
        tx.execute("DELETE FROM meeting_segments WHERE id = ?1", [&line.id])?;
    }
    tx.commit()?;
    Ok(RemoveOutcome::Removed {
        removed: RemovedLines {
            meeting_id: request.meeting_id.clone(),
            lines,
            first_started_at,
            purge_mark,
        },
    })
}

pub(super) fn restore_lines(
    conn: &mut Connection,
    removed: &RemovedLines,
) -> Result<bool, StoreError> {
    let tx = conn.transaction_with_behavior(TransactionBehavior::Immediate)?;
    if purge_mark(&tx)? != removed.purge_mark {
        return Ok(false);
    }
    if first_start(&tx, &removed.meeting_id)? != removed.first_started_at {
        return Ok(false);
    }
    for line in &removed.lines {
        let written = tx.execute(
            "INSERT INTO meeting_segments
               (id, capture_id, seq, channel, start_ms, end_ms, text, confidence, speaker_key,
                created_at, updated_at)
             SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11
             WHERE EXISTS (SELECT 1 FROM meeting_captures WHERE id = ?2 AND meeting_id = ?12)
               AND NOT EXISTS (
                 SELECT 1 FROM meeting_segments
                 WHERE id = ?1 OR (capture_id = ?2 AND seq = ?3)
               )",
            params![
                line.id,
                line.capture_id,
                line.seq,
                line.channel,
                line.start_ms,
                line.end_ms,
                line.text,
                line.confidence,
                line.speaker_key,
                line.created_at,
                line.updated_at,
                removed.meeting_id,
            ],
        )?;
        if written == 0 {
            return Ok(false);
        }
    }
    tx.commit()?;
    Ok(true)
}

#[cfg(test)]
mod tests;
