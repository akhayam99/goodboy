use std::collections::HashMap;
use std::sync::{Arc, Mutex};

use super::channel_info::{channel_info, SlackChannelKind};
use super::line::Line;
use super::pace::Pace;
use super::SlackError;
use crate::util::lock_or_recover;

const KIND_IS_FRESH_MS: i64 = 60_000;

#[derive(Debug, Clone, Default)]
pub(crate) struct Sent {
    pub texts: Vec<String>,
    pub names_before: Vec<String>,
}

#[derive(Default)]
pub struct SlackDesk {
    pub(crate) pace: Arc<Pace>,
    kinds: Mutex<HashMap<(String, String), (i64, SlackChannelKind)>>,
    sent: Mutex<HashMap<String, Sent>>,
}

impl SlackDesk {
    #[cfg(test)]
    pub(crate) fn with_pace(pace: Arc<Pace>) -> Self {
        Self {
            pace,
            ..Self::default()
        }
    }

    pub(crate) async fn is_public(&self, line: &Line, channel: &str) -> Result<bool, SlackError> {
        let me = line.person().await?;
        let key = (
            format!("{}:{}", me.team_id, me.user_id),
            channel.to_string(),
        );
        let now = self.pace.clock().steady_ms();
        let known = lock_or_recover(&self.kinds)
            .get(&key)
            .filter(|(asked_at, _)| now - asked_at < KIND_IS_FRESH_MS)
            .map(|(_, kind)| *kind);
        if let Some(kind) = known {
            return Ok(kind == SlackChannelKind::Public);
        }
        let kind = channel_info(line, channel).await?.kind;
        lock_or_recover(&self.kinds).insert(key, (now, kind));
        Ok(kind == SlackChannelKind::Public)
    }

    pub(super) fn remember_sent(&self, write_id: &str, sent: Sent) {
        lock_or_recover(&self.sent).insert(write_id.to_string(), sent);
    }

    pub(super) fn sent_of(&self, write_id: &str) -> Option<Sent> {
        lock_or_recover(&self.sent).get(write_id).cloned()
    }

    pub(super) fn forget_sent(&self, write_id: &str) {
        lock_or_recover(&self.sent).remove(write_id);
    }
}
