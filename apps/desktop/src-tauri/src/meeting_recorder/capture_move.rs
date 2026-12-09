use std::collections::{BTreeMap, BTreeSet};

use rusqlite::{params, Connection, OptionalExtension, Transaction, TransactionBehavior};
use serde::{Deserialize, Serialize};

use super::transcript::StoreError;
use crate::util::now_ms;

const LIVE_STATES: &str = "('recording', 'paused', 'stopping')";

#[derive(Debug, Clone, PartialEq, Eq, Deserialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct MoveRequest {
    pub from_meeting_id: String,
    pub to_meeting_id: String,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct MovedCapture {
    pub capture_id: String,
    pub shift_ms: i64,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct KeyRemap {
    pub from_key: String,
    pub to_key: String,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct MoveReceipt {
    pub from_meeting_id: String,
    pub to_meeting_id: String,
    pub moved: Vec<MovedCapture>,
    pub target_capture_ids: Vec<String>,
    pub target_shift_ms: i64,
    pub remapped: Vec<KeyRemap>,
    pub kept_keys: Vec<String>,
}

fn count(conn: &Connection, sql: &str, meeting_id: &str) -> Result<i64, StoreError> {
    Ok(conn.query_row(sql, [meeting_id], |row| row.get(0))?)
}

fn is_known(conn: &Connection, meeting_id: &str) -> Result<bool, StoreError> {
    let found: Option<i64> = conn
        .query_row(
            "SELECT 1 FROM meetings WHERE id = ?1",
            [meeting_id],
            |row| row.get(0),
        )
        .optional()?;
    Ok(found.is_some())
}

fn first_start(tx: &Transaction, meeting_id: &str) -> Result<Option<i64>, StoreError> {
    Ok(tx.query_row(
        "SELECT MIN(started_at) FROM meeting_captures WHERE meeting_id = ?1",
        [meeting_id],
        |row| row.get(0),
    )?)
}

fn capture_ids(tx: &Transaction, meeting_id: &str) -> Result<Vec<String>, StoreError> {
    let mut statement = tx
        .prepare("SELECT id FROM meeting_captures WHERE meeting_id = ?1 ORDER BY started_at, id")?;
    let ids = statement
        .query_map([meeting_id], |row| row.get::<_, String>(0))?
        .collect::<Result<Vec<_>, _>>()?;
    Ok(ids)
}

fn shift_segments(tx: &Transaction, capture_id: &str, shift_ms: i64) -> Result<(), StoreError> {
    if shift_ms == 0 {
        return Ok(());
    }
    tx.execute(
        "UPDATE meeting_segments
         SET start_ms = MAX(0, start_ms + ?1), end_ms = MAX(0, end_ms + ?1)
         WHERE capture_id = ?2",
        params![shift_ms, capture_id],
    )?;
    Ok(())
}

fn keys_of_captures(tx: &Transaction, ids: &[String]) -> Result<BTreeSet<String>, StoreError> {
    let mut keys = BTreeSet::new();
    for id in ids {
        let mut statement = tx.prepare(
            "SELECT DISTINCT speaker_key FROM meeting_segments
             WHERE capture_id = ?1 AND speaker_key IS NOT NULL",
        )?;
        let rows = statement
            .query_map([id], |row| row.get::<_, String>(0))?
            .collect::<Result<Vec<_>, _>>()?;
        keys.extend(rows);
    }
    Ok(keys)
}

fn names_of(tx: &Transaction, meeting_id: &str) -> Result<BTreeMap<String, String>, StoreError> {
    let mut statement =
        tx.prepare("SELECT speaker_key, name FROM meeting_speakers WHERE meeting_id = ?1")?;
    let rows = statement
        .query_map([meeting_id], |row| {
            Ok((row.get::<_, String>(0)?, row.get::<_, String>(1)?))
        })?
        .collect::<Result<Vec<_>, _>>()?;
    Ok(rows.into_iter().collect())
}

fn free_key(base: &str, taken: &BTreeSet<String>) -> String {
    let lettered = ('b'..='z')
        .map(|letter| format!("{base}{letter}"))
        .find(|candidate| !taken.contains(candidate));
    lettered.unwrap_or_else(|| format!("{base}{}", taken.len() + 1))
}

fn remap_keys(
    tx: &Transaction,
    capture_ids: &[String],
    pairs: &[KeyRemap],
) -> Result<(), StoreError> {
    for id in capture_ids {
        for pair in pairs {
            tx.execute(
                "UPDATE meeting_segments SET speaker_key = ?1
                 WHERE capture_id = ?2 AND speaker_key = ?3",
                params![pair.to_key, id, pair.from_key],
            )?;
        }
    }
    Ok(())
}

fn refuse_live(tx: &Transaction, meeting_id: &str) -> Result<(), StoreError> {
    let live = count(
        tx,
        &format!(
            "SELECT COUNT(*) FROM meeting_captures WHERE meeting_id = ?1 AND state IN {LIVE_STATES}"
        ),
        meeting_id,
    )?;
    if live > 0 {
        return Err(StoreError::Refused("capture_live"));
    }
    Ok(())
}

pub(super) fn move_captures(
    conn: &mut Connection,
    request: &MoveRequest,
) -> Result<MoveReceipt, StoreError> {
    if request.from_meeting_id == request.to_meeting_id {
        return Err(StoreError::Refused("same_meeting"));
    }
    let tx = conn.transaction_with_behavior(TransactionBehavior::Immediate)?;
    if !is_known(&tx, &request.from_meeting_id)? || !is_known(&tx, &request.to_meeting_id)? {
        return Err(StoreError::MeetingGone);
    }
    refuse_live(&tx, &request.from_meeting_id)?;
    refuse_live(&tx, &request.to_meeting_id)?;
    let moving = capture_ids(&tx, &request.from_meeting_id)?;
    if moving.is_empty() {
        return Err(StoreError::Refused("nothing_to_move"));
    }
    let staying = capture_ids(&tx, &request.to_meeting_id)?;
    let from_first = first_start(&tx, &request.from_meeting_id)?.unwrap_or(0);
    let to_first = first_start(&tx, &request.to_meeting_id)?;
    let new_first = to_first.map_or(from_first, |first| first.min(from_first));
    let moved_shift = from_first - new_first;
    let target_shift = to_first.map_or(0, |first| first - new_first);

    let target_names = names_of(&tx, &request.to_meeting_id)?;
    let source_names = names_of(&tx, &request.from_meeting_id)?;
    let target_keys: BTreeSet<String> = keys_of_captures(&tx, &staying)?
        .into_iter()
        .chain(target_names.keys().cloned())
        .collect();
    let moving_keys = keys_of_captures(&tx, &moving)?;
    let mut taken = target_keys.clone();
    taken.extend(moving_keys.iter().cloned());
    let mut remapped = Vec::new();
    let mut kept_keys = Vec::new();
    for key in &moving_keys {
        if !target_keys.contains(key) {
            kept_keys.push(key.clone());
            continue;
        }
        let is_same_person = match (source_names.get(key), target_names.get(key)) {
            (Some(source), Some(target)) => source == target,
            _ => false,
        };
        if is_same_person {
            kept_keys.push(key.clone());
            continue;
        }
        let to_key = free_key(key, &taken);
        taken.insert(to_key.clone());
        remapped.push(KeyRemap {
            from_key: key.clone(),
            to_key,
        });
    }

    for id in &moving {
        shift_segments(&tx, id, moved_shift)?;
    }
    for id in &staying {
        shift_segments(&tx, id, target_shift)?;
    }
    remap_keys(&tx, &moving, &remapped)?;
    let now = now_ms();
    for id in &moving {
        tx.execute(
            "UPDATE meeting_captures SET meeting_id = ?1, updated_at = ?2 WHERE id = ?3",
            params![request.to_meeting_id, now, id],
        )?;
    }
    tx.commit()?;
    Ok(MoveReceipt {
        from_meeting_id: request.from_meeting_id.clone(),
        to_meeting_id: request.to_meeting_id.clone(),
        moved: moving
            .into_iter()
            .map(|capture_id| MovedCapture {
                capture_id,
                shift_ms: moved_shift,
            })
            .collect(),
        target_capture_ids: staying,
        target_shift_ms: target_shift,
        remapped,
        kept_keys,
    })
}

pub(super) fn undo_move(conn: &mut Connection, receipt: &MoveReceipt) -> Result<(), StoreError> {
    let tx = conn.transaction_with_behavior(TransactionBehavior::Immediate)?;
    if !is_known(&tx, &receipt.from_meeting_id)? || !is_known(&tx, &receipt.to_meeting_id)? {
        return Err(StoreError::MeetingGone);
    }
    refuse_live(&tx, &receipt.to_meeting_id)?;
    let here = capture_ids(&tx, &receipt.to_meeting_id)?;
    let ids: Vec<String> = receipt
        .moved
        .iter()
        .map(|moved| moved.capture_id.clone())
        .collect();
    if ids.iter().any(|id| !here.contains(id)) {
        return Err(StoreError::Refused("capture_moved_again"));
    }
    let back: Vec<KeyRemap> = receipt
        .remapped
        .iter()
        .map(|pair| KeyRemap {
            from_key: pair.to_key.clone(),
            to_key: pair.from_key.clone(),
        })
        .collect();
    remap_keys(&tx, &ids, &back)?;
    let now = now_ms();
    for moved in &receipt.moved {
        shift_segments(&tx, &moved.capture_id, -moved.shift_ms)?;
        tx.execute(
            "UPDATE meeting_captures SET meeting_id = ?1, updated_at = ?2 WHERE id = ?3",
            params![receipt.from_meeting_id, now, moved.capture_id],
        )?;
    }
    for id in receipt
        .target_capture_ids
        .iter()
        .filter(|id| here.contains(id))
    {
        shift_segments(&tx, id, -receipt.target_shift_ms)?;
    }
    tx.commit()?;
    Ok(())
}

#[cfg(test)]
mod tests;
