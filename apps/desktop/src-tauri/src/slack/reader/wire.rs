use std::collections::{HashMap, HashSet};

use serde::Serialize;

use super::super::channel_info::SlackChannelKind;
use super::super::{map_reaction, Rights, SlackMessageRaw, SlackReaction};

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SlackPerson {
    pub team_id: String,
    pub user_id: String,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SlackChanged {
    pub team_id: String,
    pub user_id: String,
    pub channel_id: String,
    pub revision: u64,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct TeamMessage {
    pub ts: String,
    pub thread_ts: Option<String>,
    pub user_id: Option<String>,
    pub robot_name: Option<String>,
    pub is_robot: bool,
    pub is_posted_by_app: bool,
    pub is_attachment_text: bool,
    pub text: String,
    pub file_names: Vec<String>,
    pub subtype: Option<String>,
    pub reply_count: u64,
    pub latest_reply_ts: Option<String>,
    pub reactions: Vec<SlackReaction>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct TeamThread {
    pub thread_ts: String,
    pub last_read_ts: Option<String>,
    pub read_to_ts: Option<String>,
    pub messages: Vec<TeamMessage>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct TeamChannel {
    pub channel_id: String,
    pub name: String,
    pub kind: SlackChannelKind,
    pub with_user_ids: Vec<String>,
    pub created_ts: Option<String>,
    pub is_found: bool,
    pub revision: u64,
    pub last_read_ts: Option<String>,
    pub replies_read_to: Option<String>,
    pub is_first_pass_over: bool,
    pub read_at: Option<i64>,
    pub failure: Option<String>,
    pub messages: Vec<TeamMessage>,
    pub threads: Vec<TeamThread>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ThreadFailure {
    pub channel_id: String,
    pub thread_ts: String,
    pub kind: String,
}

#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct TalksRead {
    pub done: usize,
    pub total: usize,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct TeamSnapshot {
    pub team_id: String,
    pub user_id: String,
    pub rights: Rights,
    pub key_turn: u64,
    pub my_group_ids: Vec<String>,
    pub talks_read: TalksRead,
    pub channels: Vec<TeamChannel>,
    pub thread_failures: Vec<ThreadFailure>,
}

#[derive(Default)]
pub(super) struct Everyone {
    pub known: HashSet<String>,
    pub robots: HashSet<String>,
    pub handles: HashMap<String, String>,
}

impl Everyone {
    pub(super) fn of_talk(&self, name: &str, me: &str) -> Vec<String> {
        let Some((handles, _)) = name
            .strip_prefix("mpdm-")
            .and_then(|handles| handles.rsplit_once('-'))
        else {
            return Vec::new();
        };
        handles
            .split("--")
            .filter_map(|handle| self.handles.get(handle))
            .filter(|user_id| *user_id != me)
            .cloned()
            .collect()
    }

    fn is_robot(&self, message: &SlackMessageRaw) -> bool {
        let Some(user_id) = message.user.as_deref().filter(|id| !id.is_empty()) else {
            return true;
        };
        if self.known.contains(user_id) {
            return self.robots.contains(user_id);
        }
        message.subtype.as_deref() == Some("bot_message")
    }
}

fn filled(value: Option<&String>) -> Option<String> {
    value.filter(|text| !text.trim().is_empty()).cloned()
}

fn attachment_text_of(message: &SlackMessageRaw) -> Option<String> {
    message
        .attachments
        .iter()
        .find_map(|attachment| filled(attachment.fallback.as_ref()))
}

fn robot_name_of(message: &SlackMessageRaw) -> Option<String> {
    filled(message.username.as_ref()).or_else(|| {
        message
            .bot_profile
            .as_ref()
            .and_then(|profile| filled(profile.name.as_ref()))
    })
}

pub(super) fn team_message(message: &SlackMessageRaw, everyone: &Everyone) -> TeamMessage {
    let is_robot = everyone.is_robot(message);
    let own_text = filled(message.text.as_ref());
    let attachment_text = match own_text {
        Some(_) => None,
        None => attachment_text_of(message),
    };
    TeamMessage {
        ts: message.ts.clone().unwrap_or_default(),
        thread_ts: message.thread_ts.clone(),
        user_id: filled(message.user.as_ref()),
        robot_name: is_robot.then(|| robot_name_of(message)).flatten(),
        is_robot,
        is_posted_by_app: filled(message.bot_id.as_ref()).is_some(),
        is_attachment_text: attachment_text.is_some(),
        text: own_text.or(attachment_text).unwrap_or_default(),
        file_names: message
            .files
            .iter()
            .filter_map(|file| filled(file.name.as_ref()).or_else(|| filled(file.title.as_ref())))
            .collect(),
        subtype: message.subtype.clone(),
        reply_count: message.reply_count,
        latest_reply_ts: message.latest_reply.clone(),
        reactions: message
            .reactions
            .iter()
            .cloned()
            .map(map_reaction)
            .collect(),
    }
}
