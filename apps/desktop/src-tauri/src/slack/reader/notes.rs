use std::collections::{HashMap, HashSet};

use rusqlite::Connection;
use serde::Deserialize;

use super::super::SlackConnection;

#[derive(Debug, Clone, PartialEq, Eq, Deserialize)]
pub(super) struct Followed {
    pub id: String,
    #[serde(default)]
    pub name: String,
}

#[derive(Debug, Default, Deserialize)]
#[serde(rename_all = "camelCase", default)]
struct Config {
    team_id: String,
    has_selected_channels: Option<bool>,
    followed_channels: Vec<Followed>,
    is_told_when_named: Option<bool>,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub(super) enum Choice {
    Followed(Vec<Followed>),
    NeverChosen,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub(super) struct HeldThread {
    pub channel: String,
    pub thread_ts: String,
    pub is_later: bool,
}

fn configs(conn: &Connection) -> rusqlite::Result<Vec<(String, Config)>> {
    conn.prepare(
        "SELECT workspace_id, config FROM integration_bindings
         WHERE provider = 'slack' ORDER BY project_id IS NOT NULL, created_at, id",
    )?
    .query_map([], |row| {
        let raw: String = row.get(1)?;
        Ok((row.get(0)?, serde_json::from_str(&raw).unwrap_or_default()))
    })?
    .collect()
}

pub(super) fn followed_by(conn: &Connection, workspace_id: &str) -> rusqlite::Result<Choice> {
    let config = configs(conn)?
        .into_iter()
        .find(|(workspace, _)| workspace == workspace_id)
        .map(|(_, config)| config);
    Ok(match config {
        Some(config) if config.has_selected_channels != Some(true) => Choice::NeverChosen,
        Some(config) => Choice::Followed(config.followed_channels),
        None => Choice::Followed(Vec::new()),
    })
}

pub(super) fn is_told_in(conn: &Connection, workspace_id: &str) -> rusqlite::Result<bool> {
    Ok(configs(conn)?
        .into_iter()
        .find(|(workspace, _)| workspace == workspace_id)
        .is_some_and(|(_, config)| config.is_told_when_named == Some(true)))
}

pub(super) fn followed_anywhere(
    conn: &Connection,
    team_id: &str,
) -> rusqlite::Result<HashSet<String>> {
    Ok(configs(conn)?
        .into_iter()
        .filter(|(_, config)| config.team_id == team_id)
        .flat_map(|(_, config)| config.followed_channels)
        .map(|channel| channel.id)
        .collect())
}

#[derive(Debug, Clone, Default)]
pub(super) struct ReadTimes {
    pub start_ts: String,
    pub read_ts: String,
}

pub(super) fn read_times(
    conn: &Connection,
    person: &SlackConnection,
) -> rusqlite::Result<HashMap<String, ReadTimes>> {
    conn.prepare(
        "SELECT channel_id, start_ts, read_ts FROM team_channels
         WHERE source = 'slack' AND team_id = ?1 AND user_id = ?2",
    )?
    .query_map([&person.team_id, &person.user_id], |row| {
        let times = ReadTimes {
            start_ts: row.get(1)?,
            read_ts: row.get(2)?,
        };
        Ok((row.get(0)?, times))
    })?
    .collect()
}

pub(super) fn held_threads(
    conn: &Connection,
    person: &SlackConnection,
) -> rusqlite::Result<Vec<HeldThread>> {
    conn.prepare(
        "SELECT channel_id, thread_ts, max(kind = 'later') FROM team_marks
         WHERE source = 'slack' AND team_id = ?1 AND user_id = ?2 AND kind IN ('later', 'waiting')
         GROUP BY channel_id, thread_ts ORDER BY channel_id, thread_ts",
    )?
    .query_map([&person.team_id, &person.user_id], |row| {
        Ok(HeldThread {
            channel: row.get(0)?,
            thread_ts: row.get(1)?,
            is_later: row.get(2)?,
        })
    })?
    .collect()
}
