use std::collections::{BTreeMap, HashMap, HashSet};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};

use rusqlite::Connection;
use tokio::sync::Notify;

use super::super::agent_check::check_writes_of_person;
use super::super::channel_info::{channel_info, SlackChannelKind};
use super::super::history::history_page;
use super::super::line::Line;
use super::super::{
    list_channels, list_users, thread_messages, SlackChannel, SlackConnection, SlackError,
    MAX_PAGES, PAGE_LEN,
};
use super::notes::{
    followed_anywhere, followed_by, held_threads, read_times, Choice, Followed, HeldThread,
    ReadTimes,
};
use super::room::{next_revision, ts_before, Fetched, Now, Room, LOOKS_BACK_MS};
use super::wire::{Everyone, SlackChanged, TeamSnapshot, ThreadFailure};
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

type ThreadKey = (String, String);

#[derive(Default)]
struct State {
    workspaces: Vec<String>,
    order: Vec<String>,
    rooms: HashMap<String, Room>,
    everyone: Everyone,
    people_read_at: Option<i64>,
    joined: Option<Vec<SlackChannel>>,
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
    matches!(
        error,
        SlackError::NotFound(_) | SlackError::Api(_) | SlackError::InvalidShape(_)
    )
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

fn chosen(choice: Choice, joined: Option<&Vec<SlackChannel>>) -> Vec<Followed> {
    match choice {
        Choice::Followed(channels) => channels,
        Choice::NeverChosen => joined
            .into_iter()
            .flatten()
            .take(CHANNELS_WITHOUT_A_CHOICE)
            .map(|channel| Followed {
                id: channel.id.clone(),
                name: channel.name.clone(),
            })
            .collect(),
    }
}

async fn read_history(
    line: &Line,
    channel: &str,
    reach: Option<&str>,
    now: Now,
) -> Result<Fetched, SlackError> {
    let first = history_page(line, channel, PAGE_LEN, None).await?;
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
            is_new || state.rooms.values().any(Room::has_failed)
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
            .flat_map(|choice| chosen(choice, state.joined.as_ref()))
        {
            if !order.iter().any(|known| known.id == channel.id) {
                order.push(channel);
            }
        }
        let opened: HashSet<&String> = state.opened.values().map(|(channel, _)| channel).collect();
        state.rooms.retain(|id, room| {
            order.iter().any(|channel| channel.id == *id)
                || (!room.is_followed && (room.has_threads() || opened.contains(id)))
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
                .is_some_and(|room| room.is_followed);
            if !is_known {
                has_new = true;
                state.rooms.insert(
                    channel.id.clone(),
                    Room::new(
                        &channel.id,
                        &channel.name,
                        read_times.get(&channel.id).cloned().unwrap_or_default(),
                        true,
                    ),
                );
            }
            let room = state.rooms.get_mut(&channel.id);
            if let (Some(room), Some(joined)) = (room, joined) {
                room.kind = room.kind.or(Some(joined.kind));
            }
        }
        state.order = order.into_iter().map(|channel| channel.id).collect();
        has_new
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

    async fn read_joined(&self, line: &Line) {
        if lock_or_recover(&self.state).joined.is_some() {
            return;
        }
        if let Ok(joined) = list_channels(line).await {
            lock_or_recover(&self.state).joined = Some(joined);
            self.follow();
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
        self.change(channel, |room| (room.fail(error.kind(), is_lasting), ()));
        Ok(())
    }

    async fn read_thread(&self, line: &Line, thread: &ThreadKey) -> Result<(), Stopped> {
        let (channel, thread_ts) = thread;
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
            if channel_info(line, channel).await?.kind != SlackChannelKind::Public {
                return Ok(false);
            }
            lock_or_recover(&self.state)
                .rooms
                .entry(channel.to_string())
                .or_insert_with(|| Room::new(channel, "", ReadTimes::default(), false))
                .is_over = true;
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
        self.read_notes(|conn| {
            let followed = followed_anywhere(conn, &self.person.team_id)?;
            let state = lock_or_recover(&self.state);
            Ok(held_threads(conn, &self.person)?
                .into_iter()
                .filter(|held| {
                    let is_ours = state
                        .rooms
                        .get(&held.channel)
                        .is_some_and(|room| room.is_followed);
                    is_ours || (held.is_later && !followed.contains(&held.channel))
                })
                .collect())
        })
        .unwrap_or_default()
    }

    async fn read_held(&self, line: &Line) -> Result<(), Stopped> {
        for held in self.held() {
            let is_read = self
                .room(&held.channel, |room| {
                    room.thread_read_at(&held.thread_ts).is_some()
                })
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
            self.read_thread(line, &(held.channel, held.thread_ts))
                .await?;
        }
        Ok(())
    }

    async fn read_page(&self, line: &Line, channel: &str) -> Result<bool, SlackError> {
        let Some((reach, newest, is_known, is_learned)) = self.room(channel, |room| {
            (
                room.reach().map(str::to_string),
                room.newest_ts().or(room.reach()).map(str::to_string),
                room.kind.is_some(),
                room.is_learned,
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
        let history = read_history(line, channel, reach.as_deref(), now);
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
            for room in state.rooms.values_mut() {
                let kept: HashSet<String> = threads
                    .iter()
                    .filter(|(channel, _)| *channel == room.id)
                    .map(|(_, thread_ts)| thread_ts.clone())
                    .collect();
                room.keep_threads(&kept);
            }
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

    async fn read_all(&self, line: &Line, started_ms: i64) -> Result<(), Stopped> {
        self.read_people(line).await;
        self.read_joined(line).await;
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
        self.read_again(line, started_ms).await
    }

    pub(super) async fn pass(&self) {
        let started_ms = self.now().steady_ms;
        self.follow();
        let line = match self.line().await {
            Ok(line) => line,
            Err(error) => return self.fail_everywhere(&error),
        };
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
            self.is_hurried.store(false, Ordering::SeqCst);
            let started_ms = self.now().steady_ms;
            self.pass().await;
            self.rest_until(started_ms).await;
        }
    }

    pub(super) fn snapshot(&self, workspace_id: &str, channel: Option<&str>) -> TeamSnapshot {
        let followed = self.read_notes(|conn| {
            Ok(Some((
                followed_by(conn, workspace_id)?,
                followed_anywhere(conn, &self.person.team_id)?,
            )))
        });
        let state = lock_or_recover(&self.state);
        let (own, anywhere) = match followed.flatten() {
            Some((choice, anywhere)) => (chosen(choice, state.joined.as_ref()), anywhere),
            None => Default::default(),
        };
        let mut left_behind: Vec<&Room> = state
            .rooms
            .values()
            .filter(|room| !room.is_followed && !anywhere.contains(&room.id))
            .collect();
        left_behind.sort_by(|left, right| left.id.cmp(&right.id));
        let channels = own
            .iter()
            .filter_map(|followed| state.rooms.get(&followed.id))
            .chain(left_behind)
            .filter(|room| channel.is_none_or(|channel| channel == room.id))
            .map(|room| room.snapshot(&state.everyone))
            .collect();
        TeamSnapshot {
            team_id: self.person.team_id.clone(),
            user_id: self.person.user_id.clone(),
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
