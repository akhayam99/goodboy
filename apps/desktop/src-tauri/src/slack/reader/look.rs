use std::collections::{HashMap, HashSet, VecDeque};

use super::super::{SlackChannel, SlackMessageRaw};
use super::person::ThreadKey;
use super::room::{ts_before, Now};

const DAY_MS: i64 = 24 * 60 * 60 * 1_000;
const EVERY_MS: i64 = 30 * 60 * 1_000 - 10_000;
const MESSAGES_BACK_MS: i64 = 7 * DAY_MS;
const THREADS_BACK_MS: i64 = 3 * DAY_MS;

pub(super) struct Look {
    pub thread: ThreadKey,
    pub since: String,
}

struct Looked {
    due_at: i64,
    messages_to: Option<String>,
    threads_to: Option<String>,
}

#[derive(Default)]
pub(super) struct Looks {
    channels: HashMap<String, Looked>,
    waiting: VecDeque<Look>,
    pub found: HashSet<ThreadKey>,
}

fn ts_of(message: &SlackMessageRaw) -> &str {
    message.ts.as_deref().unwrap_or_default()
}

pub(super) fn names(message: &SlackMessageRaw, me: &str, since: &str) -> bool {
    let text = message.text.as_deref().unwrap_or_default();
    ts_of(message) > since
        && message.user.as_deref() != Some(me)
        && (text.contains(&format!("<@{me}>")) || text.contains(&format!("<@{me}|")))
}

impl Looks {
    pub fn due(&self, others: &[SlackChannel], now: Now) -> Vec<SlackChannel> {
        let mut due: Vec<(i64, &SlackChannel)> = others
            .iter()
            .map(|channel| {
                let due_at = self
                    .channels
                    .get(&channel.id)
                    .map_or(0, |looked| looked.due_at);
                (due_at, channel)
            })
            .filter(|(due_at, _)| *due_at <= now.steady_ms)
            .collect();
        due.sort_by_key(|(due_at, _)| *due_at);
        due.into_iter()
            .map(|(_, channel)| channel.clone())
            .collect()
    }

    pub fn rest(&mut self, channel: &str, now: Now) {
        let looked = self
            .channels
            .entry(channel.to_string())
            .or_insert_with(|| Looked {
                due_at: 0,
                messages_to: None,
                threads_to: None,
            });
        looked.due_at = now.steady_ms + EVERY_MS;
    }

    pub fn take_page(&mut self, channel: &str, page: &[SlackMessageRaw], me: &str, now: Now) {
        self.rest(channel, now);
        let Some(looked) = self.channels.get_mut(channel) else {
            return;
        };
        let messages_since = looked
            .messages_to
            .clone()
            .unwrap_or_else(|| ts_before(now.wall_ms, MESSAGES_BACK_MS));
        let threads_since = looked
            .threads_to
            .clone()
            .unwrap_or_else(|| ts_before(now.wall_ms, THREADS_BACK_MS));
        let newest_message = page.iter().map(ts_of).max().map(str::to_string);
        let newest_reply = page
            .iter()
            .filter_map(|message| message.latest_reply.clone())
            .max();
        let mut wanted: Vec<(String, Look)> = Vec::new();
        for message in page {
            let thread_ts = message
                .thread_ts
                .clone()
                .unwrap_or_else(|| ts_of(message).to_string());
            let thread = (channel.to_string(), thread_ts);
            if names(message, me, &messages_since) {
                let since = messages_since.clone();
                wanted.push((ts_of(message).to_string(), Look { thread, since }));
                continue;
            }
            let Some(latest) = message
                .latest_reply
                .clone()
                .filter(|latest| *latest > threads_since)
            else {
                continue;
            };
            let since = threads_since.clone();
            wanted.push((latest, Look { thread, since }));
        }
        looked.messages_to = newest_message.max(Some(messages_since));
        looked.threads_to = newest_reply.max(Some(threads_since));
        wanted.sort_by(|(left, _), (right, _)| right.cmp(left));
        for (_, look) in wanted {
            if !self
                .waiting
                .iter()
                .any(|waiting| waiting.thread == look.thread)
            {
                self.waiting.push_back(look);
            }
        }
    }

    pub fn next(&mut self) -> Option<Look> {
        self.waiting.pop_front()
    }

    pub fn count(&self) -> usize {
        self.waiting.len()
    }

    pub fn put_back(&mut self, look: Look) {
        self.waiting.push_back(look);
    }

    pub fn has_found_in(&self, channel: &str) -> bool {
        self.found.iter().any(|(held, _)| held == channel)
    }

    pub fn forget(&mut self) -> HashSet<ThreadKey> {
        self.channels.clear();
        self.waiting.clear();
        std::mem::take(&mut self.found)
    }
}
