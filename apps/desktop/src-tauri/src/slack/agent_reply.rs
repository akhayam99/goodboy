use std::sync::Mutex;

use rusqlite::Connection;
use serde_json::Value;

use super::agent_writes::{drop_write, note_write, settle_write, NewWrite, WriteKind};
use super::desk::{Sent, SlackDesk};
use super::find_reply::{find_reply, ReplySearch};
use super::line::Line;
use super::{
    post_from_its_place, thread_messages, Post, SlackError, SlackMessage, SlackMessageRaw,
    POST_METHOD,
};
use crate::util::lock_or_recover;

pub(super) const UNCONFIRMED: &str =
    "It may have been sent. Do not send it again. Tell the person.";
pub(super) const NEVER_READ: &str = "0";

pub(crate) struct AgentWay<'a> {
    pub line: &'a Line,
    pub desk: &'a SlackDesk,
    pub db: &'a Mutex<Connection>,
    pub agent: &'a str,
}

pub(crate) struct AgentReply {
    pub channel: String,
    pub thread_ts: String,
    pub text: String,
    pub signature: Option<String>,
}

pub(crate) struct AgentAnswer {
    pub value: Value,
    pub open_write: Option<String>,
}

pub(super) fn settled(value: impl serde::Serialize) -> Result<AgentAnswer, SlackError> {
    let value =
        serde_json::to_value(value).map_err(|error| SlackError::InvalidShape(error.to_string()))?;
    Ok(AgentAnswer {
        value,
        open_write: None,
    })
}

pub(super) fn in_doubt(write_id: String) -> AgentAnswer {
    AgentAnswer {
        value: serde_json::json!({ "status": "unconfirmed", "message": UNCONFIRMED }),
        open_write: Some(write_id),
    }
}

pub(super) fn thread_of(message: &SlackMessageRaw, asked_ts: &str) -> String {
    message
        .thread_ts
        .clone()
        .or_else(|| message.ts.clone())
        .unwrap_or_else(|| asked_ts.to_string())
}

impl AgentWay<'_> {
    pub(super) fn note(&self, write: &NewWrite<'_>) -> Result<String, SlackError> {
        note_write(&lock_or_recover(self.db), write)
            .map_err(|error| SlackError::NotNoted(error.to_string()))
    }

    pub(super) fn landed(&self, write_id: &str, message_ts: &str) {
        let now = self.desk.pace.clock().wall_ms();
        self.desk.forget_sent(write_id);
        if let Err(error) = settle_write(&lock_or_recover(self.db), write_id, message_ts, now) {
            log::warn!("[slack] agent write not settled: {error}");
        }
    }

    pub(super) fn refused(&self, write_id: &str) {
        self.desk.forget_sent(write_id);
        if let Err(error) = drop_write(&lock_or_recover(self.db), write_id) {
            log::warn!("[slack] refused agent write not dropped: {error}");
        }
    }
}

async fn found_after(
    line: &Line,
    reply: &AgentReply,
    thread_ts: &str,
    since_ts: &str,
    texts: &[String],
) -> Option<SlackMessage> {
    let search = ReplySearch {
        channel: &reply.channel,
        thread_ts,
        since_ts,
        texts,
    };
    find_reply(line, search).await.ok().flatten()
}

async fn whole_thread(line: &Line, reply: &AgentReply) -> Result<Vec<SlackMessageRaw>, SlackError> {
    let messages = thread_messages(line, &reply.channel, &reply.thread_ts).await?;
    let first_ts = messages
        .first()
        .map(|message| thread_of(message, &reply.thread_ts))
        .filter(|thread_ts| *thread_ts != reply.thread_ts);
    match first_ts {
        Some(thread_ts) => thread_messages(line, &reply.channel, &thread_ts).await,
        None => Ok(messages),
    }
}

pub(crate) async fn post_agent_reply(
    way: &AgentWay<'_>,
    reply: AgentReply,
) -> Result<AgentAnswer, SlackError> {
    let me = way.line.person().await?;
    way.line.take_place(POST_METHOD).await?;
    let messages = whole_thread(way.line, &reply).await?;
    let head = messages
        .first()
        .ok_or_else(|| SlackError::NotFound("thread_not_found".to_string()))?;
    let after_ts = messages
        .iter()
        .filter_map(|message| message.ts.as_deref())
        .max()
        .unwrap_or(&reply.thread_ts)
        .to_string();
    let thread_ts = thread_of(head, &reply.thread_ts);
    let write_id = way.note(&NewWrite {
        person: &me,
        channel: &reply.channel,
        thread_ts: &thread_ts,
        after_ts: &after_ts,
        read_ts: head.last_read.as_deref().unwrap_or(NEVER_READ),
        kind: WriteKind::Reply,
        emoji: None,
        agent: way.agent,
        now_ms: way.desk.pace.clock().wall_ms(),
    })?;
    let signed = reply
        .signature
        .as_ref()
        .map(|signature| format!("{}\n{signature}", reply.text));
    let texts: Vec<String> = std::iter::once(reply.text.clone()).chain(signed).collect();
    way.desk.remember_sent(
        &write_id,
        Sent {
            texts: texts.clone(),
            names_before: Vec::new(),
        },
    );
    let post = Post {
        channel: &reply.channel,
        thread_ts: Some(&thread_ts),
        text: &reply.text,
        signature: reply.signature.as_deref(),
    };
    let message = match post_from_its_place(way.line, post).await {
        Ok(message) => Some(message),
        Err(SlackError::Unconfirmed(_) | SlackError::Blocked { .. }) => {
            found_after(way.line, &reply, &thread_ts, &after_ts, &texts).await
        }
        Err(error) => {
            way.refused(&write_id);
            return Err(error);
        }
    };
    let Some(message) = message else {
        return Ok(in_doubt(write_id));
    };
    way.landed(&write_id, &message.ts);
    settled(message)
}

#[cfg(test)]
mod tests;
