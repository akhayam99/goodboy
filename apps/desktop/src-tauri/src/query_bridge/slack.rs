use std::sync::Mutex;

use rusqlite::Connection;
use serde::{Deserialize, Serialize};
use serde_json::Value;
use tauri::{AppHandle, Manager};

use super::args::required_text;
use super::dispatch::{insert_integration_draft, Args, IntegrationDraftParams, Scope};
use super::harmless_mentions::harmless_mentions;
use super::untrusted::untrusted_block;
use crate::db::Db;
use crate::slack::agent_check::{check_one_write, A_POST_MAY_STILL_LAND_MS};
use crate::slack::agent_writes::agent_name_of;
use crate::slack::channel_info::SlackChannelKind;
use crate::slack::desk::SlackDesk;
use crate::slack::line::Line;
use crate::slack::{
    add_agent_reaction, get_permalink, get_thread, line_of_workspace, list_channels,
    list_thread_heads, list_users, post_agent_reply, AgentAnswer, AgentReaction, AgentReply,
    AgentWay, SlackChannel, SlackError,
};
use crate::util::lock_or_recover;

const SOURCE: &str = "Slack";
const CHANNELS_WITHOUT_A_CHOICE: usize = 12;

#[derive(Clone, Debug, Deserialize)]
struct SlackChannelSetting {
    id: String,
}

#[derive(Clone, Debug, Default, Deserialize)]
#[serde(rename_all = "camelCase")]
struct SlackAgentPolicy {
    read_followed: Option<String>,
    read_others: Option<String>,
    reply: Option<String>,
    react: Option<String>,
}

#[derive(Clone, Debug, Default, Deserialize)]
struct SlackSignature {
    agents: Option<bool>,
    text: Option<String>,
}

#[derive(Clone, Debug, Default, Deserialize)]
#[serde(rename_all = "camelCase")]
struct SlackBridgeSettings {
    followed_channels: Vec<SlackChannelSetting>,
    has_selected_channels: Option<bool>,
    agent_policy: SlackAgentPolicy,
    signature: SlackSignature,
}

struct Door<'a> {
    settings: SlackBridgeSettings,
    workspace: &'a str,
    session: &'a str,
    agent: String,
    line: &'a Line,
    desk: &'a SlackDesk,
    db: &'a Mutex<Connection>,
}

struct Told {
    value: Value,
    open_write: Option<String>,
}

fn settings_of(raw: &str) -> Result<SlackBridgeSettings, String> {
    serde_json::from_str(raw).map_err(|error| error.to_string())
}

fn text(args: &Args, key: &str) -> Result<String, String> {
    required_text(args, key).map_err(|error| error.message)
}

fn said(error: SlackError) -> String {
    error.to_string()
}

fn told(value: Value) -> Told {
    Told {
        value,
        open_write: None,
    }
}

fn answered(answer: AgentAnswer) -> Told {
    Told {
        value: answer.value,
        open_write: answer.open_write,
    }
}

fn framed(value: impl Serialize) -> Result<Told, String> {
    let words = serde_json::to_string_pretty(&value).map_err(|error| error.to_string())?;
    Ok(told(Value::String(untrusted_block(SOURCE, &words))))
}

fn is_shared(settings: &SlackBridgeSettings, channel: &str) -> bool {
    if settings.has_selected_channels != Some(true) {
        return true;
    }
    let is_followed = settings
        .followed_channels
        .iter()
        .any(|candidate| candidate.id == channel);
    let policy = match is_followed {
        true => &settings.agent_policy.read_followed,
        false => &settings.agent_policy.read_others,
    };
    policy.as_deref() == Some("allow")
}

fn signature_of(settings: &SlackBridgeSettings) -> Option<String> {
    if settings.signature.agents != Some(true) {
        return None;
    }
    settings
        .signature
        .text
        .clone()
        .filter(|value| !value.trim().is_empty())
}

fn channels_for_agents(
    settings: &SlackBridgeSettings,
    channels: Vec<SlackChannel>,
) -> Vec<SlackChannel> {
    let most = match settings.has_selected_channels {
        Some(true) => usize::MAX,
        _ => CHANNELS_WITHOUT_A_CHOICE,
    };
    channels
        .into_iter()
        .filter(|channel| channel.kind == SlackChannelKind::Public)
        .filter(|channel| is_shared(settings, &channel.id))
        .take(most)
        .collect()
}

impl Door<'_> {
    async fn open(&self, args: &Args) -> Result<String, String> {
        let channel = text(args, "channel")?;
        if channel.starts_with('D') {
            return Err("agents never read or write direct messages".to_string());
        }
        if !is_shared(&self.settings, &channel) {
            return Err(format!(
                "this channel has not been shared with Goodboy: {channel}"
            ));
        }
        let is_public = self
            .desk
            .is_public(self.line, &channel)
            .await
            .map_err(|error| {
                format!(
                    "agents use public channels only, and Slack did not confirm this one: {error}"
                )
            })?;
        if !is_public {
            return Err(format!("agents use public channels only: {channel}"));
        }
        Ok(channel)
    }

    fn draft(&self, verb: &str, target: Value, body: &str) -> Result<Told, String> {
        insert_integration_draft(
            &lock_or_recover(self.db),
            IntegrationDraftParams {
                workspace_id: self.workspace,
                session_id: self.session,
                verb,
                target,
                body,
            },
        )
        .map(told)
    }

    fn way(&self) -> AgentWay<'_> {
        AgentWay {
            line: self.line,
            desk: self.desk,
            db: self.db,
            agent: &self.agent,
        }
    }

    async fn reply(&self, args: &Args) -> Result<Told, String> {
        let thread_ts = text(args, "ts")?;
        let body = harmless_mentions(&text(args, "text")?);
        let channel = self.open(args).await?;
        match self.settings.agent_policy.reply.as_deref().unwrap_or("ask") {
            "ask" => self.draft(
                "reply",
                serde_json::json!({ "channelId": channel, "threadTs": thread_ts }),
                &body,
            ),
            "never" => Err("Slack replies are disabled for agents".to_string()),
            "allow" => {
                let reply = AgentReply {
                    channel,
                    thread_ts,
                    text: body,
                    signature: signature_of(&self.settings),
                };
                post_agent_reply(&self.way(), reply)
                    .await
                    .map(answered)
                    .map_err(said)
            }
            value => Err(format!("unknown Slack reply policy: {value}")),
        }
    }

    async fn react(&self, args: &Args) -> Result<Told, String> {
        let message_ts = text(args, "ts")?;
        let name = text(args, "name")?;
        let channel = self.open(args).await?;
        match self
            .settings
            .agent_policy
            .react
            .as_deref()
            .unwrap_or("allow")
        {
            "ask" => self.draft(
                "reaction-add",
                serde_json::json!({ "channelId": channel, "messageTs": message_ts }),
                &name,
            ),
            "never" => Err("Slack reactions are disabled for agents".to_string()),
            "allow" => {
                let reaction = AgentReaction {
                    channel,
                    message_ts,
                    name,
                };
                add_agent_reaction(&self.way(), reaction)
                    .await
                    .map(answered)
                    .map_err(said)
            }
            value => Err(format!("unknown Slack reaction policy: {value}")),
        }
    }

    async fn run(&self, verb: &str, args: &Args) -> Result<Told, String> {
        match verb {
            "channels" => {
                let channels = list_channels(self.line).await.map_err(said)?;
                framed(channels_for_agents(&self.settings, channels))
            }
            "thread-heads" => {
                let channel = self.open(args).await?;
                framed(list_thread_heads(self.line, &channel).await.map_err(said)?)
            }
            "thread" => {
                let ts = text(args, "ts")?;
                let channel = self.open(args).await?;
                framed(get_thread(self.line, &channel, &ts).await.map_err(said)?)
            }
            "permalink" => {
                let ts = text(args, "ts")?;
                let channel = self.open(args).await?;
                let link = get_permalink(self.line, &channel, &ts)
                    .await
                    .map_err(said)?;
                Ok(told(Value::String(link)))
            }
            "users" => framed(list_users(self.line).await.map_err(said)?),
            "reply" => self.reply(args).await,
            "reaction-add" => self.react(args).await,
            _ => Err(format!("unhandled Slack command: {verb}")),
        }
    }
}

fn look_again_later(app: &AppHandle, line: Line, write_id: String) {
    let app = app.clone();
    tauri::async_runtime::spawn(async move {
        let desk = app.state::<SlackDesk>();
        desk.pace
            .clock()
            .rest(A_POST_MAY_STILL_LAND_MS.unsigned_abs())
            .await;
        let db = app.state::<Db>();
        for channel in check_one_write(&line, &desk, &db.0, &write_id).await {
            crate::slack::reader::announce(&app, &channel);
        }
    });
}

pub(super) async fn run(app: &AppHandle, verb: &str, scope: &Scope<'_>) -> Result<Value, String> {
    let raw = crate::integration_credentials::config_for_binding(
        "slack",
        scope.workspace,
        scope.project_id(),
    )
    .map_err(|error| error.to_string())?
    .ok_or_else(|| "slack is not connected in this workspace".to_string())?;
    let desk = app.state::<SlackDesk>();
    let db = app.state::<Db>();
    let line = line_of_workspace(app, scope.workspace, scope.project_id()).map_err(said)?;
    let agent = agent_name_of(&lock_or_recover(&db.0), scope.run_id);
    let told = Door {
        settings: settings_of(&raw)?,
        workspace: scope.workspace,
        session: scope.session,
        agent,
        line: &line,
        desk: &desk,
        db: &db.0,
    }
    .run(verb, scope.args)
    .await?;
    if let Some(write_id) = told.open_write {
        look_again_later(app, line, write_id);
    }
    Ok(told.value)
}

#[cfg(test)]
mod tests;
