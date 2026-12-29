use std::collections::BTreeSet;
use std::sync::Mutex;

use rusqlite::Connection;

use super::agent_writes::{
    drop_write, open_write, open_writes_in, open_writes_of_person, settle_write,
    settled_replies_in, OpenWrite, WriteKind,
};
use super::desk::{Sent, SlackDesk};
use super::line::Line;
use super::same_text::is_same_text;
use super::{thread_messages, SlackConnection, SlackError, SlackMessageRaw};
use crate::util::lock_or_recover;

pub(crate) const A_POST_MAY_STILL_LAND_MS: i64 = 2 * 60 * 1_000;

#[derive(Debug, PartialEq, Eq)]
enum Verdict {
    Landed(String),
    NotThere,
}

pub(super) fn names_of(message: &SlackMessageRaw, user_id: &str) -> Vec<String> {
    message
        .reactions
        .iter()
        .filter(|reaction| reaction.users.iter().any(|user| user == user_id))
        .filter_map(|reaction| reaction.name.clone())
        .collect()
}

fn is_same_emoji(sent: &str, stored: &str) -> bool {
    let one_name = |name: &str| match name {
        "thumbsup" => "+1".to_string(),
        "thumbsdown" => "-1".to_string(),
        other => other.to_string(),
    };
    one_name(sent) == one_name(stored)
}

fn reaction_verdict(
    write: &OpenWrite,
    messages: &[SlackMessageRaw],
    user_id: &str,
    sent: Option<&Sent>,
) -> Verdict {
    let Some(message) = messages
        .iter()
        .find(|message| message.ts.as_deref() == Some(write.after_ts.as_str()))
    else {
        return Verdict::NotThere;
    };
    let emoji = write.emoji.as_deref().unwrap_or_default();
    let before = sent.map_or(&[][..], |sent| sent.names_before.as_slice());
    let is_there = names_of(message, user_id)
        .iter()
        .any(|name| is_same_emoji(emoji, name) && !before.contains(name));
    match is_there {
        true => Verdict::Landed(write.after_ts.clone()),
        false => Verdict::NotThere,
    }
}

fn reply_verdict(
    write: &OpenWrite,
    messages: &[SlackMessageRaw],
    user_id: &str,
    sent: Option<&Sent>,
    settled: &[String],
) -> Verdict {
    let found = messages.iter().find_map(|message| {
        let ts = message.ts.as_deref()?;
        let is_candidate = message.user.as_deref() == Some(user_id)
            && ts > write.after_ts.as_str()
            && !settled.iter().any(|known| known == ts);
        let text = message.text.as_deref().unwrap_or_default();
        let is_the_agents = match sent {
            Some(sent) => sent.texts.iter().any(|sent| is_same_text(sent, text)),
            None => message.bot_id.is_some(),
        };
        (is_candidate && is_the_agents).then(|| ts.to_string())
    });
    found.map_or(Verdict::NotThere, Verdict::Landed)
}

fn close_write(
    conn: &Connection,
    desk: &SlackDesk,
    write: &OpenWrite,
    messages: &[SlackMessageRaw],
    user_id: &str,
) -> rusqlite::Result<bool> {
    let sent = desk.sent_of(&write.id);
    let verdict = match write.kind {
        WriteKind::Reaction => reaction_verdict(write, messages, user_id, sent.as_ref()),
        WriteKind::Reply => reply_verdict(
            write,
            messages,
            user_id,
            sent.as_ref(),
            &settled_replies_in(conn, &write.channel)?,
        ),
    };
    let now = desk.pace.clock().wall_ms();
    let may_still_land = now - write.created_at < A_POST_MAY_STILL_LAND_MS;
    match verdict {
        Verdict::Landed(ts) => settle_write(conn, &write.id, &ts, now)?,
        Verdict::NotThere if may_still_land => return Ok(false),
        Verdict::NotThere => drop_write(conn, &write.id)?,
    }
    desk.forget_sent(&write.id);
    Ok(true)
}

async fn check(
    line: &Line,
    desk: &SlackDesk,
    db: &Mutex<Connection>,
    mut writes: Vec<OpenWrite>,
) -> Vec<String> {
    if writes.is_empty() {
        return Vec::new();
    }
    let Ok(me) = line.person().await else {
        return Vec::new();
    };
    writes.retain(|write| write.team_id == me.team_id && write.user_id == me.user_id);
    let threads: BTreeSet<(String, String)> = writes
        .iter()
        .map(|write| (write.channel.clone(), place_of(write)))
        .collect();
    let mut changed = Vec::new();
    for (channel, thread_ts) in threads {
        let messages = match thread_messages(line, &channel, &thread_ts).await {
            Ok(messages) => messages,
            Err(SlackError::NotFound(_)) => Vec::new(),
            Err(_) => continue,
        };
        let conn = lock_or_recover(db);
        for write in writes
            .iter()
            .filter(|write| write.channel == channel && place_of(write) == thread_ts)
        {
            match close_write(&conn, desk, write, &messages, &me.user_id) {
                Ok(true) => changed.push(channel.clone()),
                Ok(false) => {}
                Err(error) => log::warn!("[slack] agent write not settled: {error}"),
            }
        }
    }
    changed.dedup();
    changed
}

fn place_of(write: &OpenWrite) -> String {
    match write.kind {
        WriteKind::Reply => write.thread_ts.clone(),
        WriteKind::Reaction => write.after_ts.clone(),
    }
}

pub(crate) async fn check_one_write(
    line: &Line,
    desk: &SlackDesk,
    db: &Mutex<Connection>,
    write_id: &str,
) -> Vec<String> {
    let writes = open_write(&lock_or_recover(db), write_id).unwrap_or_default();
    check(line, desk, db, writes).await
}

pub(super) async fn check_writes_of_person(
    line: &Line,
    desk: &SlackDesk,
    db: &Mutex<Connection>,
    person: &SlackConnection,
) -> Vec<String> {
    let writes = open_writes_of_person(&lock_or_recover(db), person).unwrap_or_default();
    check(line, desk, db, writes).await
}

pub(super) async fn check_before_the_person(
    line: &Line,
    desk: &SlackDesk,
    db: &Mutex<Connection>,
    channel: &str,
    ts: &str,
) {
    let writes = open_writes_in(&lock_or_recover(db), channel, ts).unwrap_or_default();
    check(line, desk, db, writes).await;
}
