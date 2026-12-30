use std::sync::Arc;

use serde::Serialize;
use tauri::State;

use super::super::channel_info::{channel_info, SlackChannelKind};
use super::super::line::Line;
use super::super::{thread_messages, SlackError};
use super::person::PersonReader;
use super::wire::TeamMessage;
use super::SlackReaders;
use crate::util::lock_or_recover;

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PublicChannels {
    pub team_id: String,
    pub user_id: String,
    pub public_ids: Vec<String>,
    pub unsure_ids: Vec<String>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PublicThread {
    pub team_id: String,
    pub user_id: String,
    pub messages: Option<Vec<TeamMessage>>,
}

struct Reading {
    reader: Arc<PersonReader>,
    line: Line,
}

async fn is_public(line: &Line, channel: &str) -> Result<bool, SlackError> {
    Ok(channel_info(line, channel).await?.kind == SlackChannelKind::Public)
}

impl SlackReaders {
    async fn reading_of(&self, workspace_id: &str) -> Result<Option<Reading>, SlackError> {
        let Some(reader) = lock_or_recover(&self.0).reader_of_workspace(workspace_id) else {
            return Ok(None);
        };
        let line = reader.line_of_person(workspace_id)?;
        let asked = line.person().await?;
        let shown = reader.person();
        let is_same = asked.team_id == shown.team_id && asked.user_id == shown.user_id;
        Ok(is_same.then_some(Reading { reader, line }))
    }

    pub(super) async fn public_channels(
        &self,
        workspace_id: &str,
        channel_ids: Vec<String>,
    ) -> Result<Option<PublicChannels>, SlackError> {
        let Some(Reading { reader, line }) = self.reading_of(workspace_id).await? else {
            return Ok(None);
        };
        let mut public_ids = Vec::new();
        let mut unsure_ids = Vec::new();
        for channel in channel_ids {
            match is_public(&line, &channel).await {
                Ok(true) => public_ids.push(channel),
                Ok(false) => {}
                Err(_) => unsure_ids.push(channel),
            }
        }
        let person = reader.person();
        Ok(Some(PublicChannels {
            team_id: person.team_id.clone(),
            user_id: person.user_id.clone(),
            public_ids,
            unsure_ids,
        }))
    }

    pub(super) async fn public_thread(
        &self,
        workspace_id: &str,
        channel_id: &str,
        thread_ts: &str,
    ) -> Result<Option<PublicThread>, SlackError> {
        let Some(Reading { reader, line }) = self.reading_of(workspace_id).await? else {
            return Ok(None);
        };
        let messages = match is_public(&line, channel_id).await? {
            true => {
                let raw = thread_messages(&line, channel_id, thread_ts).await?;
                Some(reader.team_messages(&raw))
            }
            false => None,
        };
        let person = reader.person();
        Ok(Some(PublicThread {
            team_id: person.team_id.clone(),
            user_id: person.user_id.clone(),
            messages,
        }))
    }
}

#[tauri::command]
pub async fn slack_public_channels(
    workspace_id: String,
    channel_ids: Vec<String>,
    readers: State<'_, SlackReaders>,
) -> Result<Option<PublicChannels>, SlackError> {
    readers.public_channels(&workspace_id, channel_ids).await
}

#[tauri::command]
pub async fn slack_public_thread(
    workspace_id: String,
    channel_id: String,
    thread_ts: String,
    readers: State<'_, SlackReaders>,
) -> Result<Option<PublicThread>, SlackError> {
    readers
        .public_thread(&workspace_id, &channel_id, &thread_ts)
        .await
}
