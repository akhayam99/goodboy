use rusqlite::{Connection, Row};

use super::SlackConnection;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(super) enum WriteKind {
    Reply,
    Reaction,
}

impl WriteKind {
    fn name(self) -> &'static str {
        match self {
            WriteKind::Reply => "reply",
            WriteKind::Reaction => "reaction",
        }
    }
}

pub(super) struct NewWrite<'a> {
    pub person: &'a SlackConnection,
    pub channel: &'a str,
    pub thread_ts: &'a str,
    pub after_ts: &'a str,
    pub read_ts: &'a str,
    pub kind: WriteKind,
    pub emoji: Option<&'a str>,
    pub agent: &'a str,
    pub now_ms: i64,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub(super) struct OpenWrite {
    pub id: String,
    pub team_id: String,
    pub user_id: String,
    pub channel: String,
    pub thread_ts: String,
    pub after_ts: String,
    pub kind: WriteKind,
    pub emoji: Option<String>,
    pub created_at: i64,
}

const NO_NAME: &str = "agent";
const OPEN: &str = "SELECT id, channel_id, thread_ts, after_ts, kind, emoji, created_at, team_id,
     user_id
     FROM team_agent_writes WHERE source = 'slack' AND message_ts IS NULL";

fn open_write_of(row: &Row<'_>) -> rusqlite::Result<OpenWrite> {
    let kind: String = row.get(4)?;
    Ok(OpenWrite {
        id: row.get(0)?,
        channel: row.get(1)?,
        thread_ts: row.get(2)?,
        after_ts: row.get(3)?,
        kind: match kind.as_str() {
            "reaction" => WriteKind::Reaction,
            _ => WriteKind::Reply,
        },
        emoji: row.get(5)?,
        created_at: row.get(6)?,
        team_id: row.get(7)?,
        user_id: row.get(8)?,
    })
}

pub(super) fn note_write(conn: &Connection, write: &NewWrite<'_>) -> rusqlite::Result<String> {
    let id = crate::util::uuid_v4();
    conn.execute(
        "INSERT INTO team_agent_writes
         (id, source, team_id, user_id, channel_id, thread_ts, after_ts, read_ts, message_ts, kind,
          emoji, name, created_at, updated_at)
         VALUES (?1, 'slack', ?2, ?3, ?4, ?5, ?6, ?7, NULL, ?8, ?9, ?10, ?11, ?11)",
        rusqlite::params![
            id,
            write.person.team_id,
            write.person.user_id,
            write.channel,
            write.thread_ts,
            write.after_ts,
            write.read_ts,
            write.kind.name(),
            write.emoji,
            write.agent,
            write.now_ms,
        ],
    )?;
    Ok(id)
}

pub(super) fn settle_write(
    conn: &Connection,
    id: &str,
    message_ts: &str,
    now_ms: i64,
) -> rusqlite::Result<()> {
    conn.execute(
        "UPDATE team_agent_writes SET message_ts = ?2, updated_at = ?3
         WHERE id = ?1 AND message_ts IS NULL",
        rusqlite::params![id, message_ts, now_ms],
    )
    .map(|_| ())
}

pub(super) fn drop_write(conn: &Connection, id: &str) -> rusqlite::Result<()> {
    conn.execute("DELETE FROM team_agent_writes WHERE id = ?1", [id])
        .map(|_| ())
}

pub(super) fn open_write(conn: &Connection, id: &str) -> rusqlite::Result<Vec<OpenWrite>> {
    conn.prepare(&format!("{OPEN} AND id = ?1"))?
        .query_map([id], open_write_of)?
        .collect()
}

pub(super) fn open_writes_of_person(
    conn: &Connection,
    person: &SlackConnection,
) -> rusqlite::Result<Vec<OpenWrite>> {
    conn.prepare(&format!(
        "{OPEN} AND team_id = ?1 AND user_id = ?2 ORDER BY created_at, id"
    ))?
    .query_map([&person.team_id, &person.user_id], open_write_of)?
    .collect()
}

pub(super) fn open_writes_in(
    conn: &Connection,
    channel: &str,
    ts: &str,
) -> rusqlite::Result<Vec<OpenWrite>> {
    conn.prepare(&format!(
        "{OPEN} AND channel_id = ?1 AND (thread_ts = ?2 OR after_ts = ?2) ORDER BY created_at, id"
    ))?
    .query_map([channel, ts], open_write_of)?
    .collect()
}

pub(super) fn settled_replies_in(
    conn: &Connection,
    channel: &str,
) -> rusqlite::Result<Vec<String>> {
    conn.prepare(
        "SELECT message_ts FROM team_agent_writes
         WHERE source = 'slack' AND kind = 'reply' AND channel_id = ?1 AND message_ts IS NOT NULL",
    )?
    .query_map([channel], |row| row.get(0))?
    .collect()
}

pub(crate) fn agent_name_of(conn: &Connection, run_id: Option<&str>) -> String {
    let Some(run_id) = run_id else {
        return NO_NAME.to_string();
    };
    conn.query_row(
        "SELECT name FROM live_agents WHERE provider_run_id = ?1 LIMIT 1",
        [run_id],
        |row| row.get(0),
    )
    .unwrap_or_else(|_| NO_NAME.to_string())
}
