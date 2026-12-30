use super::agent_check::{check_one_write, names_of};
use super::agent_reply::{in_doubt, settled, thread_of, AgentAnswer, AgentWay, NEVER_READ};
use super::agent_writes::{NewWrite, WriteKind};
use super::desk::Sent;
use super::{react_from_its_place, thread_messages, SlackError, REACT_METHOD};

pub(crate) struct AgentReaction {
    pub channel: String,
    pub message_ts: String,
    pub name: String,
}

pub(crate) async fn add_agent_reaction(
    way: &AgentWay<'_>,
    reaction: AgentReaction,
) -> Result<AgentAnswer, SlackError> {
    let me = way.line.person().await?;
    way.line.take_place(REACT_METHOD).await?;
    let messages = thread_messages(way.line, &reaction.channel, &reaction.message_ts).await?;
    let message = messages
        .iter()
        .find(|message| message.ts.as_deref() == Some(reaction.message_ts.as_str()))
        .ok_or_else(|| SlackError::NotFound("message_not_found".to_string()))?;
    let write_id = way.note(&NewWrite {
        person: &me,
        channel: &reaction.channel,
        thread_ts: &thread_of(message, &reaction.message_ts),
        after_ts: &reaction.message_ts,
        read_ts: message.last_read.as_deref().unwrap_or(NEVER_READ),
        kind: WriteKind::Reaction,
        emoji: Some(&reaction.name),
        agent: way.agent,
        now_ms: way.desk.pace.clock().wall_ms(),
    })?;
    way.desk.remember_sent(
        &write_id,
        Sent {
            texts: Vec::new(),
            names_before: names_of(message, &me.user_id),
        },
    );
    let outcome = react_from_its_place(
        way.line,
        &reaction.channel,
        &reaction.message_ts,
        &reaction.name,
    )
    .await;
    match outcome {
        Ok(()) => {
            way.landed(&write_id, &reaction.message_ts);
            settled(())
        }
        Err(SlackError::Unconfirmed(_) | SlackError::Blocked { .. }) => {
            let changed = check_one_write(way.line, way.desk, way.db, &write_id).await;
            match changed.is_empty() {
                true => Ok(in_doubt(write_id)),
                false => settled(()),
            }
        }
        Err(error) => {
            way.refused(&write_id);
            Err(error)
        }
    }
}
