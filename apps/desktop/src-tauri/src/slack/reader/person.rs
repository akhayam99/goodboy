use std::collections::{BTreeMap, HashMap, HashSet};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};

use rusqlite::Connection;
use tokio::sync::Notify;

use super::super::agent_check::check_writes_of_person;
use super::super::channel_info::{channel_info, SlackChannelKind};
use super::super::history::history_page;
use super::super::line::Line;
use super::super::user_groups::groups_of;
use super::super::{
    list_conversations, list_users, thread_messages, Rights, SlackChannel, SlackConnection,
    SlackError, SlackMessageRaw, MAX_PAGES, PAGE_LEN, TALK,
};
use super::look::{names, Look, Looks};
use super::notes::{
    followed_anywhere, followed_by, held_threads, is_told_in, read_times, Choice, Followed,
    HeldThread, ReadTimes,
};
use super::room::{next_revision, ts_before, Fetched, Now, Role, Room, LOOKS_BACK_MS};
use super::wire::{
    team_message, Everyone, SlackChanged, TalksRead, TeamMessage, TeamSnapshot, ThreadFailure,
};
use super::world::World;
use crate::util::lock_or_recover;

const EVERY_IN_FRONT_MS: i64 = 60_000;
const EVERY_BEHIND_MS: i64 = 5 * 60_000;
const PEOPLE_EVERY_MS: i64 = 6 * 60 * 60_000;
const NEW_FACE_EVERY_MS: i64 = 10 * 60_000;
const LONG_PAGE_LEN: u32 = 999;
const THREADS_AGAIN: usize = 10;
const CHANNELS_WITHOUT_A_CHOICE: usize = 12;
const GONE: &str = "not_found";
const PRIVATE: &str = "private";
const NO_CHANNEL: &str = "";
const HISTORY: &str = "conversations.history";
const REPLIES: &str = "conversations.replies";
const TALK_PAGE_LEN: u32 = 50;
const TALKS_LISTED_EVERY_MS: i64 = 5 * 60_000;
const JOINED_LISTED_EVERY_MS: i64 = 30 * 60_000;
const GROUPS_EVERY_MS: i64 = 6 * 60 * 60_000;
const READER_CALLS_A_MINUTE: usize = 40;
const MOST_SPARE_CALLS: usize = 30;
const LEAST_SPARE_CALLS: usize = 5;
const SLACK_BROKE: [&str; 3] = ["fatal_error", "internal_error", "service_unavailable"];

pub(super) type ThreadKey = (String, String);

#[derive(Clone, PartialEq, Eq)]
pub(super) struct Key {
    pub mark: String,
    pub rights: Rights,
}

struct KnownKey {
    key: Key,
    turn: u64,
    asked: u64,
}

#[derive(Default)]
struct State {
    workspaces: Vec<String>,
    order: Vec<String>,
    rooms: HashMap<String, Room>,
    everyone: Everyone,
    people_read_at: Option<i64>,
    joined: Option<Vec<SlackChannel>>,
    joined_read_at: i64,
    first_joined: Vec<Followed>,
    talks: Option<Vec<SlackChannel>>,
    talks_read_at: i64,
    rights: Rights,
    keys: HashMap<String, KnownKey>,
    my_groups: Vec<String>,
    groups_asked_at: Option<i64>,
    looks: Looks,
    opened: HashMap<String, ThreadKey>,
    wanted: Vec<ThreadKey>,
    thread_failures: BTreeMap<ThreadKey, &'static str>,
}

pub(super) struct PersonReader {
    pub(super) person: SlackConnection,
    world: Arc<dyn World>,
    state: Mutex<State>,
    wake: Notify,
    pub(super) is_hurried: AtomicBool,
    is_needed: Arc<AtomicBool>,
}

#[derive(Debug, PartialEq, Eq)]
pub(super) enum Stopped {
    KeyRefused,
    NobodyNeedsIt,
}

pub(super) fn wait_for_next(started_ms: i64, now_ms: i64, is_in_front: bool) -> Option<u64> {
    let every = match is_in_front {
        true => EVERY_IN_FRONT_MS,
        false => EVERY_BEHIND_MS,
    };
    u64::try_from(started_ms + every - now_ms)
        .ok()
        .filter(|wait| *wait > 0)
}

fn is_lasting(error: &SlackError) -> bool {
    match error {
        SlackError::NotFound(_) | SlackError::InvalidShape(_) | SlackError::NoRight(_) => true,
        SlackError::Api(detail) => !SLACK_BROKE.contains(&detail.as_str()),
        _ => false,
    }
}

fn is_key_refused(error: &SlackError) -> bool {
    matches!(
        error,
        SlackError::Auth(_)
            | SlackError::NoToken(_)
            | SlackError::Credential(_)
            | SlackError::Secret(_)
    )
}

fn chosen(choice: Choice, first_joined: &[Followed]) -> Vec<Followed> {
    match choice {
        Choice::Followed(channels) => channels,
        Choice::NeverChosen => first_joined.to_vec(),
    }
}

fn first_public_of(joined: &[SlackChannel]) -> Vec<Followed> {
    joined
        .iter()
        .filter(|channel| channel.kind == SlackChannelKind::Public)
        .take(CHANNELS_WITHOUT_A_CHOICE)
        .map(|channel| Followed {
            id: channel.id.clone(),
            name: channel.name.clone(),
        })
        .collect()
}

async fn read_history(
    line: &Line,
    channel: &str,
    page_len: u32,
    reach: Option<&str>,
    now: Now,
) -> Result<Fetched, SlackError> {
    let first = history_page(line, channel, page_len, None).await?;
    let mut messages = first.messages;
    let mut next = first.next;
    let Some(reach) = reach else {
        return Ok(Fetched {
            is_whole: next.is_none(),
            messages,
        });
    };
    let back_to = ts_before(now.wall_ms, LOOKS_BACK_MS).max(reach.to_string());
    for _ in 1..MAX_PAGES {
        let has_reached = messages
            .iter()
            .filter_map(|message| message.ts.as_ref())
            .min()
            .is_none_or(|oldest| *oldest <= back_to);
        let Some(cursor) = next.clone().filter(|_| !has_reached) else {
            break;
        };
        let page = history_page(line, channel, LONG_PAGE_LEN, Some(&cursor)).await?;
        messages.extend(page.messages);
        next = page.next.filter(|further| *further != cursor);
    }
    Ok(Fetched {
        is_whole: next.is_none(),
        messages,
    })
}

impl PersonReader {
    pub(super) fn new(person: SlackConnection, world: Arc<dyn World>) -> Self {
        Self {
            person,
            world,
            state: Mutex::default(),
            wake: Notify::new(),
            is_hurried: AtomicBool::new(false),
            is_needed: Arc::new(AtomicBool::new(true)),
        }
    }

    pub(super) fn person(&self) -> &SlackConnection {
        &self.person
    }

    pub(super) fn line_of_person(&self, workspace_id: &str) -> Result<Line, SlackError> {
        let token = self.world.token_of(workspace_id)?;
        let mut line = Line::of_person(token, Arc::clone(&self.world.desk().pace));
        line.base = self.world.base().to_string();
        Ok(line)
    }

    pub(super) fn team_messages(&self, raw: &[SlackMessageRaw]) -> Vec<TeamMessage> {
        let state = lock_or_recover(&self.state);
        raw.iter()
            .map(|message| team_message(message, &state.everyone))
            .collect()
    }

    fn now(&self) -> Now {
        let clock = self.world.desk().pace.clock();
        Now {
            steady_ms: clock.steady_ms(),
            wall_ms: clock.wall_ms(),
        }
    }

    fn read_notes<T: Default>(
        &self,
        read: impl FnOnce(&Connection) -> rusqlite::Result<T>,
    ) -> Option<T> {
        match read(&lock_or_recover(self.world.db())) {
            Ok(found) => Some(found),
            Err(error) => {
                log::warn!("[slack] notes of the reader unreadable: {error}");
                None
            }
        }
    }

    pub(super) fn learn(&self, workspace: &str, key: Key, asked: u64) {
        let rights = key.rights;
        let (has_news, is_read_with_another) = {
            let mut state = lock_or_recover(&self.state);
            let is_late = state
                .keys
                .get(workspace)
                .is_some_and(|known| known.asked > asked);
            if is_late {
                return;
            }
            let before = state.keys.remove(workspace);
            let has_news = before.as_ref().is_some_and(|before| before.key != key);
            let turn = before
                .filter(|before| before.key.mark == key.mark)
                .map_or_else(next_revision, |before| before.turn);
            state
                .keys
                .insert(workspace.to_string(), KnownKey { key, turn, asked });
            let is_read_with = state.workspaces.first().map(String::as_str) == Some(workspace);
            (has_news, is_read_with && state.rights != rights.to_read())
        };
        if is_read_with_another {
            self.is_hurried.store(true, Ordering::SeqCst);
            self.wake();
        }
        if has_news {
            self.tell(NO_CHANNEL, next_revision());
        }
    }

    pub(super) fn wake(&self) {
        self.wake.notify_one();
    }

    pub(super) fn serve(&self, workspaces: Vec<String>) {
        self.is_needed
            .store(!workspaces.is_empty(), Ordering::SeqCst);
        if workspaces.is_empty() {
            lock_or_recover(&self.state).workspaces.clear();
            return;
        }
        let is_urgent = {
            let mut state = lock_or_recover(&self.state);
            let is_new = workspaces
                .iter()
                .any(|workspace| !state.workspaces.contains(workspace));
            state.workspaces = workspaces;
            let mut has_failed = false;
            for room in state.rooms.values_mut().filter(|room| room.has_failed()) {
                room.due_at = 0;
                has_failed = true;
            }
            is_new || has_failed
        };
        let has_new_channel = self.follow();
        if is_urgent || has_new_channel {
            self.is_hurried.store(true, Ordering::SeqCst);
        }
        self.wake();
    }

    pub(super) fn open_thread(&self, window: &str, thread: Option<ThreadKey>) {
        let Some(thread) = thread else {
            lock_or_recover(&self.state).opened.remove(window);
            self.forget_closed_threads();
            return;
        };
        {
            let mut state = lock_or_recover(&self.state);
            state.opened.insert(window.to_string(), thread.clone());
            state.wanted.retain(|wanted| *wanted != thread);
            state.wanted.push(thread);
        }
        self.forget_closed_threads();
        self.wake();
    }

    fn forget_closed_threads(&self) {
        let closed: Vec<ThreadKey> = {
            let mut state = lock_or_recover(&self.state);
            let opened: HashSet<ThreadKey> = state.opened.values().cloned().collect();
            let closed = state
                .thread_failures
                .keys()
                .filter(|thread| !opened.contains(*thread))
                .cloned()
                .collect();
            state
                .thread_failures
                .retain(|thread, _| opened.contains(thread));
            closed
        };
        for (channel, _) in closed {
            self.tell(&channel, next_revision());
        }
    }

    fn note_thread(&self, thread: &ThreadKey, kind: Option<&'static str>) {
        let has_changed = {
            let mut state = lock_or_recover(&self.state);
            let is_opened = state.opened.values().any(|opened| opened == thread);
            let failure = kind.filter(|_| is_opened);
            let before = match failure {
                Some(kind) => state.thread_failures.insert(thread.clone(), kind),
                None => state.thread_failures.remove(thread),
            };
            before != failure
        };
        if has_changed {
            self.tell(&thread.0, next_revision());
        }
    }

    fn tell(&self, channel: &str, revision: u64) {
        self.world.tell(SlackChanged {
            team_id: self.person.team_id.clone(),
            user_id: self.person.user_id.clone(),
            channel_id: channel.to_string(),
            revision,
        });
    }

    fn change<T>(&self, channel: &str, apply: impl FnOnce(&mut Room) -> (bool, T)) -> Option<T> {
        let mut state = lock_or_recover(&self.state);
        let room = state.rooms.get_mut(channel)?;
        let (has_changed, result) = apply(room);
        if !has_changed {
            return Some(result);
        }
        room.revision = next_revision();
        let revision = room.revision;
        drop(state);
        self.tell(channel, revision);
        Some(result)
    }

    pub(super) fn announce(&self, channel: &str) {
        self.change(channel, |_| (true, ()));
    }

    fn room<T>(&self, channel: &str, read: impl FnOnce(&Room) -> T) -> Option<T> {
        lock_or_recover(&self.state).rooms.get(channel).map(read)
    }

    fn follow(&self) -> bool {
        let workspaces = lock_or_recover(&self.state).workspaces.clone();
        let Some(choices) = self.read_notes(|conn| {
            workspaces
                .iter()
                .map(|workspace| followed_by(conn, workspace))
                .collect::<rusqlite::Result<Vec<_>>>()
        }) else {
            return false;
        };
        let Some(read_times) = self.read_notes(|conn| read_times(conn, &self.person)) else {
            return false;
        };
        let mut state = lock_or_recover(&self.state);
        let state = &mut *state;
        let mut order: Vec<Followed> = Vec::new();
        for channel in choices
            .into_iter()
            .flat_map(|choice| chosen(choice, &state.first_joined))
        {
            if !order.iter().any(|known| known.id == channel.id) {
                order.push(channel);
            }
        }
        let opened: HashSet<&String> = state.opened.values().map(|(channel, _)| channel).collect();
        let talks: HashSet<&String> = state.talks.iter().flatten().map(|talk| &talk.id).collect();
        let is_wanted = |id: &String, room: &Room| match room.role {
            Role::Followed => false,
            Role::Talk => talks.contains(id) || opened.contains(id),
            Role::Aside => room.has_threads() || opened.contains(id),
        };
        state.rooms.retain(|id, room| {
            order.iter().any(|channel| channel.id == *id) || is_wanted(id, room)
        });
        let mut has_new = false;
        for channel in &order {
            let joined = state
                .joined
                .iter()
                .flatten()
                .find(|joined| joined.id == channel.id);
            let is_known = state
                .rooms
                .get(&channel.id)
                .is_some_and(|room| room.role == Role::Followed);
            if !is_known {
                has_new = true;
                state.rooms.insert(
                    channel.id.clone(),
                    Room::new(
                        &channel.id,
                        &channel.name,
                        read_times.get(&channel.id).cloned().unwrap_or_default(),
                        Role::Followed,
                        state.rights,
                    ),
                );
            }
            let room = state.rooms.get_mut(&channel.id);
            if let (Some(room), Some(joined)) = (room, joined) {
                room.kind = room.kind.or(Some(joined.kind));
            }
        }
        for talk in state.talks.iter().flatten() {
            if let Some(room) = state.rooms.get_mut(&talk.id) {
                if room.role == Role::Aside {
                    room.role = Role::Talk;
                }
                continue;
            }
            if !state.rights.opens(talk.kind) {
                continue;
            }
            let times = read_times.get(&talk.id).cloned().unwrap_or_default();
            let mut room = Room::new(&talk.id, &talk.name, times, Role::Talk, state.rights);
            room.kind = Some(talk.kind);
            room.with_user = talk.with_user.clone();
            room.created = talk.created;
            state.rooms.insert(talk.id.clone(), room);
        }
        state.order = order.into_iter().map(|channel| channel.id).collect();
        has_new
    }

    fn take_rights(&self, rights: Rights) -> bool {
        let mut state = lock_or_recover(&self.state);
        if state.rights == rights {
            return false;
        }
        state.rights = rights;
        state.joined = None;
        state.talks = None;
        state.groups_asked_at = None;
        for room in state.rooms.values_mut() {
            room.allow(rights);
        }
        state
            .rooms
            .retain(|_, room| room.role != Role::Talk || !room.is_closed_to_us());
        true
    }

    fn is_told(&self) -> bool {
        let workspaces = lock_or_recover(&self.state).workspaces.clone();
        self.read_notes(|conn| {
            let told: rusqlite::Result<Vec<bool>> = workspaces
                .iter()
                .map(|workspace| is_told_in(conn, workspace))
                .collect();
            Ok(told?.contains(&true))
        })
        .unwrap_or(false)
    }

    async fn line(&self) -> Result<Line, SlackError> {
        let workspaces = lock_or_recover(&self.state).workspaces.clone();
        if workspaces.is_empty() {
            return Err(SlackError::Unneeded);
        }
        let mut last = SlackError::NoToken(workspaces.join(", "));
        for workspace in workspaces {
            let token = match self.world.token_of(&workspace) {
                Ok(token) => token,
                Err(error) => {
                    last = error;
                    continue;
                }
            };
            let line = Line::of_reader(
                self.world.base(),
                token,
                Arc::clone(&self.world.desk().pace),
            )
            .while_needed(&self.is_needed);
            match line.person().await {
                Ok(person)
                    if person.team_id == self.person.team_id
                        && person.user_id == self.person.user_id =>
                {
                    return Ok(line)
                }
                Ok(_) => {}
                Err(error) => last = error,
            }
        }
        Err(last)
    }

    fn fail_everywhere(&self, error: &SlackError) {
        if matches!(error, SlackError::Unneeded) {
            return;
        }
        let order = lock_or_recover(&self.state).order.clone();
        for channel in order {
            self.change(&channel, |room| (room.fail(error.kind(), false), ()));
        }
    }

    async fn read_people(&self, line: &Line) {
        let now = self.now().steady_ms;
        let every = match self.has_new_face() {
            true => NEW_FACE_EVERY_MS,
            false => PEOPLE_EVERY_MS,
        };
        let is_fresh = lock_or_recover(&self.state)
            .people_read_at
            .is_some_and(|read_at| now - read_at < every);
        if is_fresh {
            return;
        }
        let Ok(people) = list_users(line).await else {
            return;
        };
        let everyone = Everyone {
            known: people.iter().map(|person| person.id.clone()).collect(),
            handles: people
                .iter()
                .filter_map(|person| Some((person.handle.clone()?, person.id.clone())))
                .collect(),
            robots: people
                .into_iter()
                .filter(|person| person.is_bot)
                .map(|person| person.id)
                .collect(),
        };
        let channels: Vec<String> = {
            let mut state = lock_or_recover(&self.state);
            state.people_read_at = Some(now);
            let is_same =
                state.everyone.known == everyone.known && state.everyone.robots == everyone.robots;
            state.everyone = everyone;
            state
                .rooms
                .values()
                .filter(|room| !is_same && room.newest_ts().is_some())
                .map(|room| room.id.clone())
                .collect()
        };
        for channel in channels {
            self.announce(&channel);
        }
    }

    fn has_new_face(&self) -> bool {
        let state = lock_or_recover(&self.state);
        for author in state.rooms.values().flat_map(Room::authors) {
            if !state.everyone.known.contains(author) {
                return true;
            }
        }
        false
    }

    async fn read_joined(&self, line: &Line, is_told: bool) {
        let now = self.now().steady_ms;
        let (is_fresh, rights) = {
            let state = lock_or_recover(&self.state);
            let is_young = !is_told || now - state.joined_read_at < JOINED_LISTED_EVERY_MS;
            (state.joined.is_some() && is_young, state.rights)
        };
        if is_fresh {
            return;
        }
        let Ok(joined) = list_conversations(line, rights.channel_types()).await else {
            return;
        };
        {
            let mut state = lock_or_recover(&self.state);
            if state.first_joined.is_empty() {
                state.first_joined = first_public_of(&joined);
            }
            state.joined = Some(joined);
            state.joined_read_at = now;
        }
        self.follow();
    }

    async fn read_talk_list(&self, line: &Line) {
        let now = self.now().steady_ms;
        let (is_fresh, rights) = {
            let state = lock_or_recover(&self.state);
            let is_young = now - state.talks_read_at < TALKS_LISTED_EVERY_MS;
            (state.talks.is_some() && is_young, state.rights)
        };
        let Some(types) = rights.talk_types().filter(|_| !is_fresh) else {
            return;
        };
        let Ok(talks) = list_conversations(line, types).await else {
            return;
        };
        {
            let mut state = lock_or_recover(&self.state);
            state.talks = Some(talks);
            state.talks_read_at = now;
        }
        self.follow();
    }

    async fn read_my_groups(&self, line: &Line) {
        let now = self.now().steady_ms;
        let is_wanted = {
            let state = lock_or_recover(&self.state);
            let is_fresh = state
                .groups_asked_at
                .is_some_and(|asked_at| now - asked_at < GROUPS_EVERY_MS);
            state.rights.can_read_my_groups && !is_fresh
        };
        if !is_wanted {
            return;
        }
        let Ok(groups) = groups_of(line, &self.person.user_id).await else {
            lock_or_recover(&self.state).groups_asked_at =
                Some(now - GROUPS_EVERY_MS + NEW_FACE_EVERY_MS);
            return;
        };
        let rooms: Vec<String> = {
            let mut state = lock_or_recover(&self.state);
            state.groups_asked_at = Some(now);
            let is_same = state.my_groups == groups;
            state.my_groups = groups;
            state
                .rooms
                .values()
                .filter(|room| !is_same && room.newest_ts().is_some())
                .map(|room| room.id.clone())
                .collect()
        };
        for room in rooms {
            self.announce(&room);
        }
    }

    async fn learn_channel(&self, line: &Line, channel: &str) -> Result<(), SlackError> {
        let info = channel_info(line, channel).await?;
        self.change(channel, |room| (room.learn(info), ()));
        Ok(())
    }

    fn go_on_after(&self, error: &SlackError) -> Result<(), Stopped> {
        if matches!(error, SlackError::Unneeded) {
            return Err(Stopped::NobodyNeedsIt);
        }
        if is_key_refused(error) {
            self.fail_everywhere(error);
            return Err(Stopped::KeyRefused);
        }
        Ok(())
    }

    fn missed_thread(&self, thread: &ThreadKey, error: &SlackError) -> Result<(), Stopped> {
        if !matches!(error, SlackError::Unneeded) {
            self.note_thread(thread, Some(error.kind()));
        }
        self.go_on_after(error)
    }

    fn missed(&self, channel: &str, error: &SlackError) -> Result<(), Stopped> {
        self.go_on_after(error)?;
        let is_lasting = is_lasting(error);
        let now = self.now();
        self.change(channel, |room| {
            let has_changed = room.fail(error.kind(), is_lasting);
            if room.role == Role::Talk {
                room.rest_after_failure(now);
            }
            (has_changed, ())
        });
        Ok(())
    }

    async fn read_thread(&self, line: &Line, thread: &ThreadKey) -> Result<(), Stopped> {
        let (channel, thread_ts) = thread;
        if thread_ts == TALK {
            return match self.read_page(line, channel).await {
                Ok(_) => {
                    self.note_thread(thread, None);
                    Ok(())
                }
                Err(error) => self.missed_thread(thread, &error),
            };
        }
        let messages = match thread_messages(line, channel, thread_ts).await {
            Ok(messages) => messages,
            Err(SlackError::NotFound(_)) => Vec::new(),
            Err(error) => return self.missed_thread(thread, &error),
        };
        let now = self.now();
        let failure = messages.is_empty().then_some(GONE);
        self.change(channel, |room| {
            (room.take_thread(thread_ts, messages, now), ())
        });
        self.note_thread(thread, failure);
        Ok(())
    }

    async fn enter(&self, line: &Line, channel: &str) -> Result<bool, SlackError> {
        if self.room(channel, |_| ()).is_none() {
            let rights = lock_or_recover(&self.state).rights;
            let info = channel_info(line, channel).await?;
            if !rights.opens(info.kind) {
                return Ok(false);
            }
            let mut room = Room::new(channel, "", ReadTimes::default(), Role::Aside, rights);
            room.learn(info);
            room.is_over = true;
            lock_or_recover(&self.state)
                .rooms
                .entry(channel.to_string())
                .or_insert(room);
        }
        let is_known = self
            .room(channel, |room| room.kind.is_some())
            .unwrap_or(false);
        if !is_known {
            self.learn_channel(line, channel).await?;
        }
        Ok(self.room(channel, Room::is_closed_to_us) == Some(false))
    }

    async fn read_opened(&self, line: &Line, thread: &ThreadKey) -> Result<(), Stopped> {
        match self.enter(line, &thread.0).await {
            Ok(true) => self.read_thread(line, thread).await,
            Ok(false) => {
                self.note_thread(thread, Some(PRIVATE));
                Ok(())
            }
            Err(error) => self.missed_thread(thread, &error),
        }
    }

    pub(super) async fn read_wanted(&self, line: &Line) -> Result<(), Stopped> {
        loop {
            let Some(thread) = lock_or_recover(&self.state).wanted.pop() else {
                return Ok(());
            };
            let outcome = self.read_opened(line, &thread).await;
            if outcome == Err(Stopped::NobodyNeedsIt) {
                lock_or_recover(&self.state).wanted.push(thread);
            }
            outcome?;
        }
    }

    fn held(&self) -> Vec<HeldThread> {
        let is_told = self.is_told();
        self.read_notes(|conn| {
            let followed = followed_anywhere(conn, &self.person.team_id)?;
            let state = lock_or_recover(&self.state);
            Ok(held_threads(conn, &self.person)?
                .into_iter()
                .filter(|held| {
                    let is_ours = state
                        .rooms
                        .get(&held.channel)
                        .is_some_and(|room| room.role != Role::Aside);
                    let is_kept = held.is_later || is_told;
                    is_ours || (is_kept && !followed.contains(&held.channel))
                })
                .collect())
        })
        .unwrap_or_default()
    }

    async fn read_held(&self, line: &Line) -> Result<(), Stopped> {
        for held in self.held() {
            let is_read = self
                .room(&held.channel, |room| room.has_read(&held.thread_ts))
                .unwrap_or(false);
            if is_read {
                continue;
            }
            match self.enter(line, &held.channel).await {
                Ok(true) => {}
                Err(SlackError::Unneeded) => return Err(Stopped::NobodyNeedsIt),
                _ => continue,
            }
            self.read_wanted(line).await?;
            let is_aside = self.room(&held.channel, |room| room.role) == Some(Role::Aside);
            let thread = (held.channel, held.thread_ts);
            if is_aside && !held.is_later {
                lock_or_recover(&self.state)
                    .looks
                    .found
                    .insert(thread.clone());
            }
            self.read_thread(line, &thread).await?;
        }
        Ok(())
    }

    async fn read_page(&self, line: &Line, channel: &str) -> Result<bool, SlackError> {
        let Some((reach, newest, is_known, is_learned, page_len)) = self.room(channel, |room| {
            (
                room.reach().map(str::to_string),
                room.newest_ts().or(room.reach()).map(str::to_string),
                room.kind.is_some(),
                room.is_learned,
                match room.is_talk() {
                    true => TALK_PAGE_LEN,
                    false => PAGE_LEN,
                },
            )
        }) else {
            return Ok(false);
        };
        if !is_known {
            self.learn_channel(line, channel).await?;
        }
        if self.room(channel, Room::is_closed_to_us) != Some(false) {
            let now = self.now();
            self.change(channel, |room| (room.rest_closed(now), ()));
            return Ok(false);
        }
        let now = self.now();
        let history = read_history(line, channel, page_len, reach.as_deref(), now);
        let fetched = match is_known && !is_learned {
            true => {
                let (fetched, info) = tokio::join!(history, channel_info(line, channel));
                if let Ok(info) = info {
                    self.change(channel, |room| (room.learn(info), ()));
                }
                fetched?
            }
            false => history.await?,
        };
        if self.room(channel, Room::is_closed_to_us) != Some(false) {
            return Ok(false);
        }
        self.change(channel, |room| (room.take_page(fetched, now), ()));
        let has_new_message = self
            .room(channel, |room| room.newest_ts() > newest.as_deref())
            .unwrap_or(false);
        if has_new_message && is_learned {
            match self.learn_channel(line, channel).await {
                Err(error) if is_key_refused(&error) || matches!(error, SlackError::Unneeded) => {
                    return Err(error)
                }
                _ => {}
            }
        }
        Ok(self.room(channel, Room::is_closed_to_us) == Some(false))
    }

    async fn read_channel(&self, line: &Line, channel: &str) -> Result<(), Stopped> {
        let outcome = self.read_page_and_threads(line, channel).await;
        if outcome.is_err() {
            self.change(channel, |room| {
                room.due_at = 0;
                (false, ())
            });
        }
        outcome
    }

    async fn read_page_and_threads(&self, line: &Line, channel: &str) -> Result<(), Stopped> {
        let is_newest_first = self.room(channel, Room::is_first_time).unwrap_or_default();
        let has_page = match self.read_page(line, channel).await {
            Ok(has_page) => has_page,
            Err(error) => return self.missed(channel, &error),
        };
        if !has_page {
            return Ok(());
        }
        let mut tried: HashSet<String> = HashSet::new();
        loop {
            self.read_wanted(line).await?;
            let mut waiting = self
                .room(channel, Room::waiting_threads)
                .unwrap_or_default();
            if is_newest_first {
                waiting.reverse();
            }
            let Some((_, thread_ts)) = waiting
                .into_iter()
                .find(|(_, thread_ts)| !tried.contains(thread_ts))
            else {
                break;
            };
            tried.insert(thread_ts.clone());
            self.read_thread(line, &(channel.to_string(), thread_ts))
                .await?;
        }
        self.change(channel, |room| {
            let has_changed = !room.is_over;
            room.is_over = true;
            (has_changed, ())
        });
        Ok(())
    }

    async fn read_again(&self, line: &Line, started_ms: i64) -> Result<(), Stopped> {
        let mut threads: Vec<ThreadKey> = self
            .held()
            .into_iter()
            .map(|held| (held.channel, held.thread_ts))
            .collect();
        {
            let mut state = lock_or_recover(&self.state);
            threads.extend(state.opened.values().cloned());
            threads.extend(state.looks.found.iter().cloned());
            for room in state.rooms.values_mut() {
                let kept: HashSet<String> = threads
                    .iter()
                    .filter(|(channel, _)| *channel == room.id)
                    .map(|(_, thread_ts)| thread_ts.clone())
                    .collect();
                room.keep_threads(&kept);
            }
            state.rooms.retain(|id, room| {
                room.role != Role::Aside
                    || room.has_threads()
                    || threads.iter().any(|(channel, _)| channel == id)
            });
        }
        let mut waiting: Vec<(i64, ThreadKey)> = threads
            .into_iter()
            .filter_map(|thread| {
                let read_at = self.room(&thread.0, |room| room.thread_read_at(&thread.1))??;
                Some((read_at, thread))
            })
            .filter(|(read_at, _)| *read_at < started_ms)
            .collect();
        waiting.sort();
        waiting.dedup();
        for (_, thread) in waiting.into_iter().take(THREADS_AGAIN) {
            self.read_wanted(line).await?;
            self.read_thread(line, &thread).await?;
        }
        Ok(())
    }

    fn spare_calls(&self) -> usize {
        let now = self.now();
        let state = lock_or_recover(&self.state);
        let lively = state
            .rooms
            .values()
            .filter(|room| room.role == Role::Followed && room.is_lively(now))
            .count();
        READER_CALLS_A_MINUTE
            .saturating_sub(lively)
            .clamp(LEAST_SPARE_CALLS, MOST_SPARE_CALLS)
    }

    fn talks_due(&self) -> Vec<String> {
        let now = self.now();
        let state = lock_or_recover(&self.state);
        let due_of = |is_lively: bool| {
            let mut due: Vec<(i64, i64, &String)> = state
                .rooms
                .values()
                .filter(|room| room.role == Role::Talk && now.steady_ms >= room.due_at)
                .filter(|room| room.is_lively(now) == is_lively)
                .map(|room| (room.due_at, -room.created.unwrap_or_default(), &room.id))
                .collect();
            due.sort();
            due.into_iter().map(|(_, _, id)| id.clone())
        };
        let mut lively = due_of(true);
        let mut others = due_of(false);
        let mut order = Vec::new();
        loop {
            let next = [lively.next(), others.next()];
            if next.iter().all(Option::is_none) {
                return order;
            }
            order.extend(next.into_iter().flatten());
        }
    }

    async fn read_talks(&self, line: &Line, most: usize) -> Result<(), Stopped> {
        for (at, talk) in self.talks_due().into_iter().take(most).enumerate() {
            if self.is_hurried.load(Ordering::SeqCst)
                || (at >= LEAST_SPARE_CALLS && !line.has_room_for(HISTORY))
            {
                return Ok(());
            }
            self.read_channel(line, &talk).await?;
        }
        Ok(())
    }

    fn others_of_mine(&self) -> Vec<SlackChannel> {
        let anywhere = self
            .read_notes(|conn| followed_anywhere(conn, &self.person.team_id))
            .unwrap_or_default();
        let state = lock_or_recover(&self.state);
        state
            .joined
            .iter()
            .flatten()
            .filter(|channel| channel.kind == SlackChannelKind::Public)
            .filter(|channel| !anywhere.contains(&channel.id) && !state.order.contains(&channel.id))
            .cloned()
            .collect()
    }

    async fn look_in(&self, line: &Line, channel: &SlackChannel) -> Result<(), Stopped> {
        let now = self.now();
        let page = match history_page(line, &channel.id, PAGE_LEN, None).await {
            Ok(page) => page,
            Err(error) => {
                lock_or_recover(&self.state).looks.rest(&channel.id, now);
                return self.go_on_after(&error);
            }
        };
        lock_or_recover(&self.state).looks.take_page(
            &channel.id,
            &page.messages,
            &self.person.user_id,
            now,
        );
        Ok(())
    }

    fn missed_look(&self, look: Look, error: &SlackError) -> Result<(), Stopped> {
        if !is_lasting(error) {
            lock_or_recover(&self.state).looks.put_back(look);
        }
        self.go_on_after(error)
    }

    async fn look_at(&self, line: &Line, look: Look) -> Result<(), Stopped> {
        let (channel, thread_ts) = look.thread.clone();
        let messages = match thread_messages(line, &channel, &thread_ts).await {
            Ok(messages) => messages,
            Err(error) => return self.missed_look(look, &error),
        };
        let is_named = messages
            .iter()
            .any(|message| names(message, &self.person.user_id, &look.since));
        if !is_named {
            return Ok(());
        }
        match self.enter(line, &channel).await {
            Ok(true) => {}
            Ok(false) => return Ok(()),
            Err(error) => return self.missed_look(look, &error),
        }
        lock_or_recover(&self.state)
            .looks
            .found
            .insert(look.thread.clone());
        let now = self.now();
        self.change(&channel, |room| {
            (room.take_thread(&thread_ts, messages, now), ())
        });
        Ok(())
    }

    fn forget_found(&self) {
        let found = lock_or_recover(&self.state).looks.forget();
        for (channel, _) in found {
            self.announce(&channel);
        }
    }

    async fn look_for_me(&self, line: &Line, most: usize) -> Result<(), Stopped> {
        let others = self.others_of_mine();
        let due = lock_or_recover(&self.state).looks.due(&others, self.now());
        for channel in due.into_iter().take(most) {
            if self.is_hurried.load(Ordering::SeqCst) || !line.has_room_for(HISTORY) {
                break;
            }
            self.look_in(line, &channel).await?;
        }
        let waiting = lock_or_recover(&self.state).looks.count();
        for _ in 0..most.min(waiting) {
            if self.is_hurried.load(Ordering::SeqCst) || !line.has_room_for(REPLIES) {
                break;
            }
            let Some(look) = lock_or_recover(&self.state).looks.next() else {
                break;
            };
            self.look_at(line, look).await?;
        }
        Ok(())
    }

    async fn read_all(&self, line: &Line, started_ms: i64) -> Result<(), Stopped> {
        let is_told = self.is_told();
        self.read_people(line).await;
        self.read_joined(line, is_told).await;
        self.read_talk_list(line).await;
        self.read_my_groups(line).await;
        let world = &self.world;
        for channel in check_writes_of_person(line, world.desk(), world.db(), &self.person).await {
            self.announce(&channel);
        }
        self.read_held(line).await?;
        let order = lock_or_recover(&self.state).order.clone();
        for channel in order {
            let now = self.now();
            if self.room(&channel, |room| room.is_due(now)) == Some(true) {
                self.read_channel(line, &channel).await?;
            }
        }
        self.read_wanted(line).await?;
        if !is_told {
            self.forget_found();
        }
        self.read_again(line, started_ms).await?;
        let spare = self.spare_calls();
        let looks = match is_told {
            true => (spare / 4).max(1),
            false => 0,
        };
        self.read_talks(line, spare - looks).await?;
        if is_told {
            self.look_for_me(line, looks).await?;
        }
        Ok(())
    }

    pub(super) async fn pass(&self) {
        self.is_hurried.store(false, Ordering::SeqCst);
        let started_ms = self.now().steady_ms;
        self.follow();
        let line = match self.line().await {
            Ok(line) => line,
            Err(error) => return self.fail_everywhere(&error),
        };
        if self.take_rights(line.rights().to_read()) {
            self.tell(NO_CHANNEL, next_revision());
        }
        if self.read_all(&line, started_ms).await == Err(Stopped::KeyRefused) {
            log::warn!("[slack] the key was refused while reading");
        }
    }

    async fn rest_until(&self, started_ms: i64) {
        loop {
            if self.is_hurried.load(Ordering::SeqCst) {
                return;
            }
            let has_wanted = !lock_or_recover(&self.state).wanted.is_empty();
            if has_wanted {
                match self.line().await {
                    Ok(line) => {
                        let _ = self.read_wanted(&line).await;
                    }
                    Err(SlackError::Unneeded) => {}
                    Err(error) => {
                        let wanted = std::mem::take(&mut lock_or_recover(&self.state).wanted);
                        for thread in wanted {
                            let _ = self.missed_thread(&thread, &error);
                        }
                    }
                }
            }
            let is_in_front = self.world.is_in_front();
            let Some(wait) = wait_for_next(started_ms, self.now().steady_ms, is_in_front) else {
                return;
            };
            tokio::select! {
                () = self.world.desk().pace.clock().rest(wait) => {}
                () = self.wake.notified() => {}
            }
        }
    }

    pub(super) async fn run(self: Arc<Self>) {
        loop {
            if lock_or_recover(&self.state).workspaces.is_empty() {
                self.wake.notified().await;
                continue;
            }
            let started_ms = self.now().steady_ms;
            self.pass().await;
            self.rest_until(started_ms).await;
        }
    }

    pub(super) fn snapshot(&self, workspace_id: &str, channel: Option<&str>) -> TeamSnapshot {
        let followed = self.read_notes(|conn| {
            let later: HashSet<ThreadKey> = held_threads(conn, &self.person)?
                .into_iter()
                .filter(|held| held.is_later)
                .map(|held| (held.channel, held.thread_ts))
                .collect();
            Ok(Some((
                followed_by(conn, workspace_id)?,
                followed_anywhere(conn, &self.person.team_id)?,
                is_told_in(conn, workspace_id)?,
                later,
            )))
        });
        let state = lock_or_recover(&self.state);
        let (own, anywhere, is_told, later) = match followed.flatten() {
            Some((choice, anywhere, is_told, later)) => (
                chosen(choice, &state.first_joined),
                anywhere,
                is_told,
                later,
            ),
            None => Default::default(),
        };
        let is_opened = |thread: &ThreadKey| state.opened.values().any(|opened| opened == thread);
        let shows = |room: &Room, thread_ts: &str| {
            let thread = (room.id.clone(), thread_ts.to_string());
            is_told
                || !state.looks.found.contains(&thread)
                || later.contains(&thread)
                || is_opened(&thread)
        };
        let mut left_behind: Vec<&Room> = state
            .rooms
            .values()
            .filter(|room| match room.role {
                Role::Followed => false,
                Role::Talk => room.is_read() || room.has_failed(),
                Role::Aside => !anywhere.contains(&room.id),
            })
            .collect();
        left_behind.sort_by(|left, right| left.id.cmp(&right.id));
        let talks: Vec<&Room> = state
            .rooms
            .values()
            .filter(|room| room.role == Role::Talk)
            .collect();
        let talks_read = TalksRead {
            done: talks
                .iter()
                .filter(|room| room.is_read() || room.has_failed())
                .count(),
            total: talks.len(),
        };
        let channels = own
            .iter()
            .filter_map(|followed| state.rooms.get(&followed.id))
            .chain(left_behind)
            .filter(|room| channel.is_none_or(|channel| channel == room.id))
            .map(|room| {
                let is_found = room.role == Role::Aside && state.looks.has_found_in(&room.id);
                room.snapshot(
                    &state.everyone,
                    &self.person.user_id,
                    |thread_ts| shows(room, thread_ts),
                    is_found,
                )
            })
            .collect();
        let known = state.keys.get(workspace_id);
        TeamSnapshot {
            team_id: self.person.team_id.clone(),
            user_id: self.person.user_id.clone(),
            rights: state
                .rights
                .writing_like(known.map(|known| known.key.rights).unwrap_or_default()),
            key_turn: known.map_or(0, |known| known.turn),
            my_group_ids: state.my_groups.clone(),
            talks_read,
            channels,
            thread_failures: state
                .thread_failures
                .iter()
                .map(|((channel_id, thread_ts), kind)| ThreadFailure {
                    channel_id: channel_id.clone(),
                    thread_ts: thread_ts.clone(),
                    kind: (*kind).to_string(),
                })
                .collect(),
        }
    }
}
