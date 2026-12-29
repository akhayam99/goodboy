use std::collections::{BTreeMap, HashSet};
use std::sync::atomic::{AtomicU64, Ordering};

use super::super::channel_info::{SlackChannelInfo, SlackChannelKind};
use super::super::{Rights, SlackMessageRaw};
use super::notes::ReadTimes;
use super::wire::{team_message, Everyone, TeamChannel, TeamThread};

const DAY_MS: i64 = 24 * 60 * 60 * 1_000;
pub(super) const LOOKS_BACK_MS: i64 = 90 * DAY_MS;
const FIRST_LOOK_MS: i64 = 7 * DAY_MS;
const LIVELY_MS: i64 = DAY_MS;
const LIVELY_EVERY_MS: i64 = 50_000;
const QUIET_EVERY_MS: i64 = 10 * 60 * 1_000 - 10_000;
const LIVELY_TALK_MS: i64 = 7 * DAY_MS;
const QUIET_TALK_EVERY_MS: i64 = 30 * 60 * 1_000 - 10_000;
const NEVER: &str = "0";
use super::super::TALK;

pub(super) fn next_revision() -> u64 {
    static REVISION: AtomicU64 = AtomicU64::new(1);
    REVISION.fetch_add(1, Ordering::Relaxed)
}

pub(super) fn ts_before(wall_ms: i64, ago_ms: i64) -> String {
    format!("{}.000000", (wall_ms - ago_ms).max(0) / 1_000)
}

#[derive(Debug, Clone, PartialEq, Eq)]
struct Movement {
    latest: Option<String>,
    count: u64,
}

struct ThreadHeld {
    last_read: Option<String>,
    messages: Vec<SlackMessageRaw>,
    seen: Movement,
    read_at: i64,
}

pub(super) struct Fetched {
    pub messages: Vec<SlackMessageRaw>,
    pub is_whole: bool,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(super) enum Role {
    Followed,
    Talk,
    Aside,
}

#[derive(Debug, Clone, Copy)]
pub(super) struct Now {
    pub steady_ms: i64,
    pub wall_ms: i64,
}

pub(super) struct Room {
    pub id: String,
    pub name: String,
    pub kind: Option<SlackChannelKind>,
    pub role: Role,
    pub rights: Rights,
    pub with_user: Option<String>,
    pub created: Option<i64>,
    pub revision: u64,
    pub is_over: bool,
    pub is_learned: bool,
    pub last_read: Option<String>,
    read_ts: Option<String>,
    reach: Option<String>,
    floor: Option<String>,
    read_at: Option<i64>,
    failure: Option<&'static str>,
    pub due_at: i64,
    page: BTreeMap<String, SlackMessageRaw>,
    threads: BTreeMap<String, ThreadHeld>,
}

fn first_look_before(start_ts: &str) -> String {
    let seconds = start_ts.split('.').next().unwrap_or_default();
    ts_before(
        seconds.parse::<i64>().unwrap_or_default() * 1_000,
        FIRST_LOOK_MS,
    )
}

fn known(ts: String) -> Option<String> {
    Some(ts).filter(|ts| !ts.is_empty() && ts != NEVER)
}

fn ts_of(message: &SlackMessageRaw) -> &str {
    message.ts.as_deref().unwrap_or_default()
}

fn movement_of(message: &SlackMessageRaw) -> Movement {
    Movement {
        latest: message.latest_reply.clone(),
        count: message.reply_count,
    }
}

impl Room {
    pub fn new(id: &str, name: &str, times: ReadTimes, role: Role, rights: Rights) -> Self {
        let read_ts = known(times.read_ts);
        let start_ts = known(times.start_ts);
        Self {
            id: id.to_string(),
            name: name.to_string(),
            kind: None,
            role,
            rights,
            with_user: None,
            created: None,
            revision: next_revision(),
            is_over: false,
            is_learned: false,
            last_read: None,
            floor: read_ts
                .clone()
                .or_else(|| start_ts.as_deref().map(first_look_before)),
            reach: read_ts.clone().or(start_ts),
            read_ts,
            read_at: None,
            failure: None,
            due_at: 0,
            page: BTreeMap::new(),
            threads: BTreeMap::new(),
        }
    }

    pub fn is_first_time(&self) -> bool {
        self.read_ts.is_none() && !self.is_over
    }

    pub fn is_closed_to_us(&self) -> bool {
        self.kind.is_some_and(|kind| !self.rights.opens(kind))
    }

    pub fn is_talk(&self) -> bool {
        matches!(
            self.kind,
            Some(SlackChannelKind::Direct | SlackChannelKind::Group)
        )
    }

    pub fn allow(&mut self, rights: Rights) {
        if self.rights == rights {
            return;
        }
        let was_closed = self.is_closed_to_us();
        self.rights = rights;
        if self.is_closed_to_us() {
            self.shut();
            return;
        }
        if was_closed {
            self.is_over = false;
            self.is_learned = false;
            self.due_at = 0;
        }
    }

    fn shut(&mut self) {
        self.page.clear();
        self.threads.clear();
        self.failure = None;
        self.is_over = true;
    }

    pub fn is_due(&self, now: Now) -> bool {
        self.role == Role::Followed && now.steady_ms >= self.due_at
    }

    pub fn is_read(&self) -> bool {
        self.read_at.is_some()
    }

    pub fn is_lively(&self, now: Now) -> bool {
        let within = match self.is_talk() {
            true => LIVELY_TALK_MS,
            false => LIVELY_MS,
        };
        let since = ts_before(now.wall_ms, within);
        self.page.values().any(|message| {
            ts_of(message) > since.as_str()
                || message.latest_reply.as_deref() > Some(since.as_str())
        })
    }

    pub fn has_failed(&self) -> bool {
        self.failure.is_some()
    }

    pub fn reach(&self) -> Option<&str> {
        self.reach.as_deref()
    }

    pub fn newest_ts(&self) -> Option<&str> {
        self.page.keys().next_back().map(String::as_str)
    }

    pub fn has_threads(&self) -> bool {
        !self.threads.is_empty()
    }

    pub fn authors(&self) -> impl Iterator<Item = &String> {
        self.page
            .values()
            .chain(self.threads.values().flat_map(|thread| &thread.messages))
            .filter_map(|message| message.user.as_ref())
            .filter(|author| !author.is_empty())
    }

    pub fn learn(&mut self, info: SlackChannelInfo) -> bool {
        let is_new = self.kind != Some(info.kind)
            || self.last_read != info.last_read
            || (self.name != info.name && !info.name.is_empty());
        self.kind = Some(info.kind);
        self.is_learned = true;
        self.last_read = info.last_read;
        if !info.name.is_empty() {
            self.name = info.name;
        }
        self.with_user = info.with_user.or(self.with_user.take());
        self.created = info.created.or(self.created);
        if self.is_closed_to_us() {
            self.shut();
        }
        is_new
    }

    fn quiet_every_ms(&self) -> i64 {
        match self.is_talk() {
            true => QUIET_TALK_EVERY_MS,
            false => QUIET_EVERY_MS,
        }
    }

    fn rest_until_due(&mut self, now: Now) {
        self.due_at = now.steady_ms
            + match self.is_lively(now) {
                true => LIVELY_EVERY_MS,
                false => self.quiet_every_ms(),
            };
    }

    pub fn rest_after_failure(&mut self, now: Now) {
        self.due_at = now.steady_ms + self.quiet_every_ms();
    }

    pub fn rest_closed(&mut self, now: Now) -> bool {
        let has_changed = !self.is_over || self.failure.is_some();
        self.due_at = now.steady_ms + QUIET_EVERY_MS;
        self.is_over = true;
        self.failure = None;
        has_changed
    }

    pub fn take_page(&mut self, fetched: Fetched, now: Now) -> bool {
        if self.is_closed_to_us() {
            return false;
        }
        let before = std::mem::take(&mut self.page);
        let oldest = fetched
            .messages
            .iter()
            .map(|message| ts_of(message).to_string())
            .min()
            .filter(|_| !fetched.is_whole);
        let horizon = ts_before(now.wall_ms, LOOKS_BACK_MS);
        let mut page: BTreeMap<String, SlackMessageRaw> = before
            .iter()
            .filter(|(ts, _)| Some(*ts) < oldest.as_ref() && **ts >= horizon)
            .map(|(ts, message)| (ts.clone(), message.clone()))
            .collect();
        for mut message in fetched.messages {
            message.last_read = None;
            let ts = ts_of(&message).to_string();
            let head = self
                .threads
                .get_mut(&ts)
                .and_then(|thread| thread.messages.first_mut());
            if let Some(head) = head {
                *head = message.clone();
            }
            page.insert(ts, message);
        }
        let has_changed = self.read_at.is_none() || self.failure.is_some() || page != before;
        self.page = page;
        self.reach = self.newest_ts().map(str::to_string).max(self.reach.take());
        self.floor
            .get_or_insert_with(|| ts_before(now.wall_ms, FIRST_LOOK_MS));
        self.failure = None;
        self.read_at = Some(now.wall_ms);
        self.rest_until_due(now);
        has_changed
    }

    pub fn fail(&mut self, kind: &'static str, is_lasting: bool) -> bool {
        let is_over = self.is_over || is_lasting;
        let has_changed = self.failure != Some(kind) || self.is_over != is_over;
        self.failure = Some(kind);
        self.is_over = is_over;
        self.due_at = 0;
        has_changed
    }

    pub fn waiting_threads(&self) -> Vec<(String, String)> {
        let Some(floor) = self.floor.as_deref() else {
            return Vec::new();
        };
        let mut waiting: Vec<(String, String)> = self
            .page
            .iter()
            .filter_map(|(ts, message)| {
                let latest = message.latest_reply.as_deref()?;
                let is_waiting = match self.threads.get(ts) {
                    Some(thread) => thread.seen != movement_of(message),
                    None => latest > floor,
                };
                is_waiting.then(|| (latest.to_string(), ts.clone()))
            })
            .collect();
        waiting.sort();
        waiting
    }

    pub fn has_read(&self, thread_ts: &str) -> bool {
        match thread_ts {
            TALK => self.is_read(),
            _ => self.threads.contains_key(thread_ts),
        }
    }

    pub fn thread_read_at(&self, thread_ts: &str) -> Option<i64> {
        self.threads.get(thread_ts).map(|thread| thread.read_at)
    }

    pub fn take_thread(
        &mut self,
        thread_ts: &str,
        messages: Vec<SlackMessageRaw>,
        now: Now,
    ) -> bool {
        if self.is_closed_to_us() {
            return false;
        }
        let last_read = messages.first().and_then(|head| head.last_read.clone());
        let messages: Vec<SlackMessageRaw> = messages
            .into_iter()
            .map(|mut message| {
                message.last_read = None;
                (ts_of(&message).to_string(), message)
            })
            .collect::<BTreeMap<_, _>>()
            .into_values()
            .collect();
        for message in &messages {
            if let Some(held) = self.page.get_mut(ts_of(message)) {
                *held = message.clone();
            }
        }
        let head = messages
            .first()
            .filter(|message| ts_of(message) == thread_ts)
            .or_else(|| self.page.get(thread_ts));
        let seen = head.map(movement_of).unwrap_or(Movement {
            latest: None,
            count: 0,
        });
        let has_changed = self
            .threads
            .get(thread_ts)
            .is_none_or(|held| held.messages != messages || held.last_read != last_read);
        self.threads.insert(
            thread_ts.to_string(),
            ThreadHeld {
                last_read,
                messages,
                seen,
                read_at: now.steady_ms,
            },
        );
        has_changed
    }

    pub fn keep_threads(&mut self, kept: &HashSet<String>) {
        let page = &self.page;
        self.threads
            .retain(|ts, _| page.contains_key(ts) || kept.contains(ts));
    }

    pub fn replies_read_to(&self) -> Option<String> {
        self.read_at?;
        if !self.is_over || self.is_closed_to_us() {
            return None;
        }
        let first_unread = self
            .waiting_threads()
            .first()
            .map(|(latest, _)| latest.clone());
        self.page
            .values()
            .flat_map(|message| [message.ts.as_ref(), message.latest_reply.as_ref()])
            .flatten()
            .filter(|ts| first_unread.as_ref().is_none_or(|unread| *ts < unread))
            .max()
            .cloned()
            .max(self.read_ts.clone())
    }

    fn with_user_ids(&self, everyone: &Everyone, me: &str) -> Vec<String> {
        match (&self.with_user, self.kind) {
            (Some(user_id), _) => vec![user_id.clone()],
            (None, Some(SlackChannelKind::Group)) => everyone.of_talk(&self.name, me),
            _ => Vec::new(),
        }
    }

    pub fn snapshot(
        &self,
        everyone: &Everyone,
        me: &str,
        shows: impl Fn(&str) -> bool,
        is_found: bool,
    ) -> TeamChannel {
        let messages_of = |messages: &mut dyn Iterator<Item = &SlackMessageRaw>| {
            messages
                .map(|message| team_message(message, everyone))
                .collect()
        };
        TeamChannel {
            channel_id: self.id.clone(),
            name: self.name.clone(),
            kind: self.kind.unwrap_or(SlackChannelKind::Private),
            with_user_ids: self.with_user_ids(everyone, me),
            created_ts: self.created.map(|seconds| format!("{seconds}.000000")),
            is_found,
            revision: self.revision,
            last_read_ts: self.last_read.clone(),
            replies_read_to: self.replies_read_to(),
            is_first_pass_over: self.is_over,
            read_at: self.read_at,
            failure: self.failure.map(str::to_string),
            messages: messages_of(&mut self.page.values()),
            threads: self
                .threads
                .iter()
                .filter(|(thread_ts, thread)| !thread.messages.is_empty() && shows(thread_ts))
                .map(|(thread_ts, thread)| TeamThread {
                    thread_ts: thread_ts.clone(),
                    last_read_ts: thread.last_read.clone(),
                    read_to_ts: thread
                        .seen
                        .latest
                        .clone()
                        .or_else(|| thread.messages.last().and_then(|last| last.ts.clone())),
                    messages: messages_of(&mut thread.messages.iter()),
                })
                .collect(),
        }
    }
}
