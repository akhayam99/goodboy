use std::collections::{HashMap, HashSet, VecDeque};
use std::path::Path;
use std::sync::{Mutex, MutexGuard};

use serde::Serialize;
use tauri::Rect;

use super::act::sign_in::is_sign_in_page;
use super::act::wire::ActView;
use super::lend::{EndReason, LendChange, LendRead, LendWhat, TabLend};
use super::local::{self, LocalFile, LocalGrant};
use super::page_read::place_of;
use super::passkey_offer::PasskeyOffer;
use super::profile::ProfileId;
use super::reason::{self, PROFILE_BUSY, SESSION_CLOSING, TAB_GONE};
use super::site_answers::SiteAnswers;
use crate::util::{lock_or_recover, MessageError};

const TRAIL_HOSTS: usize = 20;
const TRAIL_DEPTH: usize = 5;

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) enum TabState {
    Live,
    Asleep,
    Closed,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct TabFacts {
    pub(crate) id: String,
    pub(crate) session_id: String,
    pub(crate) url: String,
    pub(crate) title: String,
    pub(crate) state: TabState,
    pub(crate) is_shown: bool,
    pub(crate) hidden_since_ms: Option<i64>,
    pub(crate) opener_id: Option<String>,
    pub(crate) is_passkey_blocked: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub(crate) passkey_ask: Option<PasskeyAsk>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub(crate) passkey_offer: Option<PasskeyOffer>,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct PasskeyAccount {
    pub(crate) credential_id: String,
    pub(crate) name: String,
    pub(crate) created_ms: i64,
}

#[cfg_attr(not(target_os = "macos"), allow(dead_code))]
#[derive(Clone, Debug, PartialEq, Eq, Serialize)]
#[serde(tag = "kind", rename_all = "camelCase")]
pub(crate) enum PasskeyAsk {
    Missing {
        #[serde(rename = "isWaiting")]
        is_waiting: bool,
    },
    Unsupported {
        #[serde(rename = "isWaiting")]
        is_waiting: bool,
    },
    TooSoon,
    Elsewhere,
    Repeated,
    Touch {
        site: String,
    },
    Choose {
        site: String,
        accounts: Vec<PasskeyAccount>,
    },
}

#[cfg_attr(not(target_os = "macos"), allow(dead_code))]
pub(crate) struct AskChange {
    pub(crate) navigation: Option<u64>,
    pub(crate) is_from: fn(Option<&PasskeyAsk>) -> bool,
    pub(crate) to: Option<PasskeyAsk>,
}

#[derive(Clone, Debug)]
struct Tab {
    facts: TabFacts,
    window_label: String,
    profile: ProfileId,
    rect: Rect,
    opened: u64,
    grants: Vec<LocalGrant>,
    navigation: u64,
    hosts: VecDeque<String>,
    trail_parent: Option<String>,
    place: Option<String>,
    has_unasked_change: bool,
}

impl Tab {
    fn is_hidden_popup_of(&self, session_id: &str) -> bool {
        self.facts.session_id == session_id
            && self.facts.opener_id.is_some()
            && !self.facts.is_shown
            && !self.is_closed()
    }

    fn is_closed(&self) -> bool {
        self.facts.state == TabState::Closed
    }

    fn remember_host(&mut self, host: &str) {
        if host.is_empty() || self.hosts.iter().any(|known| known == host) {
            return;
        }
        if self.hosts.len() >= TRAIL_HOSTS {
            self.hosts.pop_front();
        }
        self.hosts.push_back(host.to_string());
    }
}

#[derive(Default)]
struct Tabs {
    by_id: HashMap<String, Tab>,
    next_opened: u64,
    pending_popups: HashMap<String, usize>,
    closings: HashMap<(String, String), u64>,
    clearing: HashSet<ProfileId>,
    held_passkeys: HashSet<String>,
    lends: HashMap<String, TabLend>,
    ended_lends: Vec<(String, LendChange)>,
    lend_generation: u64,
    answers: SiteAnswers,
}

impl Tabs {
    fn end_lend(&mut self, id: &str, reason: EndReason) {
        let Some(lend) = self.lends.remove(id) else {
            return;
        };
        let window_label = self
            .by_id
            .get(id)
            .map(|tab| tab.window_label.clone())
            .unwrap_or_default();
        self.ended_lends
            .push((window_label, LendChange::ended(&lend, reason)));
    }

    fn add_lend(&mut self, request: SiteLend<'_>) -> TabLend {
        self.lend_generation += 1;
        let is_away = self
            .by_id
            .get(request.tab_id)
            .and_then(|tab| tab.place.as_deref())
            .is_some_and(|place| place != request.site);
        let has_unasked_change = self
            .by_id
            .get(request.tab_id)
            .is_some_and(|tab| tab.has_unasked_change);
        let lend = TabLend {
            tab_id: request.tab_id.to_string(),
            session_id: request.session_id.to_string(),
            origin: request.site.to_string(),
            lent_at: request.now_ms,
            generation: self.lend_generation,
            last_read: None,
            act: ActView {
                can_act: request.can_act,
                is_away,
                ..ActView::fresh()
            },
            pending: None,
            typed: 0,
            cover: None,
            has_unasked_change,
        };
        self.lends.insert(request.tab_id.to_string(), lend.clone());
        lend
    }

    fn end_lends_where(&mut self, reason: EndReason, matches: impl Fn(&Tab) -> bool) {
        let mut ids: Vec<String> = self
            .lends
            .keys()
            .filter(|id| self.by_id.get(*id).is_some_and(&matches))
            .cloned()
            .collect();
        ids.sort();
        for id in ids {
            self.end_lend(&id, reason);
        }
    }

    fn generation(&self, session_id: &str, window_label: &str) -> u64 {
        self.closings
            .get(&(session_id.to_string(), window_label.to_string()))
            .copied()
            .unwrap_or_default()
    }

    fn opener_of(&self, id: &str) -> Option<&str> {
        self.by_id.get(id)?.trail_parent.as_deref()
    }

    fn reaches(&self, from: &str, target: &str) -> bool {
        let mut opener = self.opener_of(from);
        for _ in 0..TRAIL_DEPTH {
            let Some(next) = opener else {
                return false;
            };
            if next == target {
                return true;
            }
            opener = self.opener_of(next);
        }
        false
    }

    fn openers_of(&self, is_wanted: impl Fn(&Tab) -> bool) -> HashSet<&str> {
        self.by_id
            .values()
            .filter(|tab| is_wanted(tab))
            .filter_map(|tab| tab.facts.opener_id.as_deref())
            .collect()
    }

    fn ids_of(&self, session_id: &str) -> Vec<String> {
        let mut found: Vec<&Tab> = self
            .by_id
            .values()
            .filter(|tab| tab.facts.session_id == session_id)
            .collect();
        found.sort_by_key(|tab| tab.opened);
        found.into_iter().map(|tab| tab.facts.id.clone()).collect()
    }
}

#[derive(Default)]
pub(crate) struct BrowserRegistry {
    tabs: Mutex<Tabs>,
    gate: Mutex<()>,
}

pub(crate) struct NewTab<'a> {
    pub(crate) id: &'a str,
    pub(crate) session_id: &'a str,
    pub(crate) window_label: &'a str,
    pub(crate) profile: ProfileId,
    pub(crate) url: &'a str,
    pub(crate) rect: Rect,
    pub(crate) is_shown: bool,
    pub(crate) opener_id: Option<&'a str>,
    pub(crate) now_ms: i64,
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub(crate) struct PopupSeat {
    pub(crate) opener_id: String,
    pub(crate) session_id: String,
    pub(crate) window_label: String,
    pub(crate) profile: ProfileId,
    pub(crate) generation: u64,
}

#[derive(Debug, PartialEq, Eq)]
pub(crate) enum SeatRefusal {
    OpenerGone,
    Full,
}

#[cfg_attr(not(target_os = "macos"), allow(dead_code))]
#[derive(Debug, PartialEq, Eq)]
pub(crate) enum PopupRefusal {
    SessionClosing,
    OpenerGone,
    Clearing,
}

impl PopupRefusal {
    #[cfg_attr(not(target_os = "macos"), allow(dead_code))]
    pub(crate) fn reason(&self) -> MessageError {
        match self {
            Self::SessionClosing => reason::refused(SESSION_CLOSING),
            Self::OpenerGone => reason::failed(TAB_GONE),
            Self::Clearing => reason::refused(PROFILE_BUSY),
        }
    }
}

#[derive(Debug, PartialEq, Eq)]
pub(crate) enum ClearRefusal {
    Clearing,
}

#[derive(Debug, PartialEq, Eq)]
pub(crate) enum LendRefusal {
    Gone,
    OtherSession,
    NotLive,
    Moved,
}

pub(crate) struct LendRequest<'a> {
    pub(crate) tab_id: &'a str,
    pub(crate) session_id: &'a str,
    pub(crate) origin: &'a str,
    pub(crate) navigation: u64,
    pub(crate) now_ms: i64,
}

pub(crate) struct SiteLend<'a> {
    pub(crate) tab_id: &'a str,
    pub(crate) session_id: &'a str,
    pub(crate) site: &'a str,
    pub(crate) can_act: bool,
    pub(crate) now_ms: i64,
}

pub(crate) struct Arrival<'a> {
    pub(crate) tab_id: &'a str,
    pub(crate) url: &'a str,
}

pub(crate) struct ReadyNote<'a> {
    pub(crate) tab_id: &'a str,
    pub(crate) generation: u64,
    pub(crate) navigation: u64,
    pub(crate) place: &'a str,
    pub(crate) can_lend: bool,
    pub(crate) is_at_sign_in: bool,
    pub(crate) is_settled: bool,
}

pub(crate) struct LendUpdate<T> {
    pub(crate) window_label: String,
    pub(crate) lend: TabLend,
    pub(crate) out: T,
}

pub(crate) struct ReadNote<'a> {
    pub(crate) tab_id: &'a str,
    pub(crate) session_id: &'a str,
    pub(crate) what: LendWhat,
    pub(crate) role: &'a str,
    pub(crate) generation: u64,
    pub(crate) now_ms: i64,
}

impl BrowserRegistry {
    pub(crate) fn reserve_popup(
        &self,
        opener_id: &str,
        limit: usize,
    ) -> Result<PopupSeat, SeatRefusal> {
        let mut tabs = lock_or_recover(&self.tabs);
        let opener = tabs.by_id.get(opener_id).ok_or(SeatRefusal::OpenerGone)?;
        let seat = PopupSeat {
            opener_id: opener_id.to_string(),
            session_id: opener.facts.session_id.clone(),
            window_label: opener.window_label.clone(),
            profile: opener.profile,
            generation: tabs.generation(&opener.facts.session_id, &opener.window_label),
        };
        let hidden = tabs
            .by_id
            .values()
            .filter(|tab| tab.is_hidden_popup_of(&seat.session_id))
            .count();
        let pending = tabs
            .pending_popups
            .entry(seat.session_id.clone())
            .or_default();
        if hidden + *pending >= limit {
            return Err(SeatRefusal::Full);
        }
        *pending += 1;
        Ok(seat)
    }

    pub(crate) fn release_popup(&self, seat: &PopupSeat) {
        let mut tabs = lock_or_recover(&self.tabs);
        let Some(pending) = tabs.pending_popups.get_mut(&seat.session_id) else {
            return;
        };
        *pending = pending.saturating_sub(1);
        if *pending == 0 {
            tabs.pending_popups.remove(&seat.session_id);
        }
    }

    pub(crate) fn generation(&self, session_id: &str, window_label: &str) -> u64 {
        lock_or_recover(&self.tabs).generation(session_id, window_label)
    }

    pub(crate) fn close_session(&self, session_id: &str, window_labels: &[String]) -> Vec<String> {
        let mut tabs = lock_or_recover(&self.tabs);
        tabs.end_lends_where(EndReason::Session, |tab| tab.facts.session_id == session_id);
        tabs.answers.forget_session(session_id);
        let mut labels: Vec<String> = window_labels.to_vec();
        labels.extend(
            tabs.by_id
                .values()
                .filter(|tab| tab.facts.session_id == session_id)
                .map(|tab| tab.window_label.clone()),
        );
        labels.sort();
        labels.dedup();
        for label in labels {
            *tabs
                .closings
                .entry((session_id.to_string(), label))
                .or_default() += 1;
        }
        tabs.ids_of(session_id)
    }

    pub(crate) fn session_tab_ids(&self, session_id: &str) -> Vec<String> {
        lock_or_recover(&self.tabs).ids_of(session_id)
    }

    pub(crate) fn insert_in_generation(
        &self,
        tab: NewTab<'_>,
        generation: u64,
    ) -> Option<TabFacts> {
        let mut tabs = lock_or_recover(&self.tabs);
        if tabs.generation(tab.session_id, tab.window_label) != generation {
            return None;
        }
        if tab
            .opener_id
            .is_some_and(|opener| !tabs.by_id.contains_key(opener))
        {
            return None;
        }
        Some(Self::insert_locked(&mut tabs, tab))
    }

    #[cfg_attr(not(target_os = "macos"), allow(dead_code))]
    pub(crate) fn insert_popup(
        &self,
        tab: NewTab<'_>,
        generation: u64,
    ) -> Result<TabFacts, PopupRefusal> {
        let mut tabs = lock_or_recover(&self.tabs);
        if tabs.generation(tab.session_id, tab.window_label) != generation {
            return Err(PopupRefusal::SessionClosing);
        }
        let has_opener = tab
            .opener_id
            .and_then(|opener| tabs.by_id.get(opener))
            .is_some_and(|opener| !opener.is_closed());
        if !has_opener {
            return Err(PopupRefusal::OpenerGone);
        }
        if tabs.clearing.contains(&tab.profile) {
            return Err(PopupRefusal::Clearing);
        }
        Ok(Self::insert_locked(&mut tabs, tab))
    }

    #[cfg(test)]
    pub(crate) fn insert(&self, tab: NewTab<'_>) -> TabFacts {
        let mut tabs = lock_or_recover(&self.tabs);
        Self::insert_locked(&mut tabs, tab)
    }

    fn insert_locked(tabs: &mut Tabs, tab: NewTab<'_>) -> TabFacts {
        let opened = tabs.next_opened;
        tabs.next_opened += 1;
        let is_passkey_blocked = tabs.held_passkeys.remove(tab.id);
        let facts = TabFacts {
            id: tab.id.to_string(),
            session_id: tab.session_id.to_string(),
            url: tab.url.to_string(),
            title: String::new(),
            state: state_of_shown(tab.is_shown),
            is_shown: tab.is_shown,
            hidden_since_ms: hidden_since(tab.is_shown, tab.now_ms),
            opener_id: tab.opener_id.map(str::to_string),
            is_passkey_blocked,
            passkey_ask: None,
            passkey_offer: None,
        };
        tabs.by_id.insert(
            tab.id.to_string(),
            Tab {
                facts: facts.clone(),
                window_label: tab.window_label.to_string(),
                profile: tab.profile,
                rect: tab.rect,
                opened,
                grants: Vec::new(),
                navigation: 0,
                hosts: VecDeque::new(),
                trail_parent: tab.opener_id.map(str::to_string),
                place: None,
                has_unasked_change: false,
            },
        );
        facts
    }

    pub(crate) fn facts(&self, id: &str) -> Option<TabFacts> {
        lock_or_recover(&self.tabs)
            .by_id
            .get(id)
            .map(|tab| tab.facts.clone())
    }

    pub(crate) fn window_of(&self, id: &str) -> Option<String> {
        lock_or_recover(&self.tabs)
            .by_id
            .get(id)
            .map(|tab| tab.window_label.clone())
    }

    pub(crate) fn profile_of(&self, id: &str) -> Option<ProfileId> {
        lock_or_recover(&self.tabs)
            .by_id
            .get(id)
            .map(|tab| tab.profile)
    }

    pub(crate) fn open_outside(&self, profile: &ProfileId) -> Vec<String> {
        let tabs = lock_or_recover(&self.tabs);
        let mut found: Vec<&Tab> = tabs
            .by_id
            .values()
            .filter(|tab| tab.profile != *profile && !tab.is_closed())
            .collect();
        found.sort_by_key(|tab| tab.opened);
        found.into_iter().map(|tab| tab.facts.id.clone()).collect()
    }

    pub(crate) fn is_clearing(&self, profile: &ProfileId) -> bool {
        lock_or_recover(&self.tabs).clearing.contains(profile)
    }

    pub(crate) fn begin_clear(&self, profile: &ProfileId) -> Result<Vec<String>, ClearRefusal> {
        let mut tabs = lock_or_recover(&self.tabs);
        if tabs.clearing.contains(profile) {
            return Err(ClearRefusal::Clearing);
        }
        let mut open: Vec<&Tab> = tabs
            .by_id
            .values()
            .filter(|tab| tab.profile == *profile && !tab.is_closed())
            .collect();
        open.sort_by_key(|tab| tab.opened);
        let open = open.into_iter().map(|tab| tab.facts.id.clone()).collect();
        tabs.clearing.insert(*profile);
        Ok(open)
    }

    pub(crate) fn end_clear(&self, profile: &ProfileId) {
        lock_or_recover(&self.tabs).clearing.remove(profile);
    }

    pub(crate) fn mark_switched(&self, id: &str, now_ms: i64) -> Option<TabFacts> {
        let mut tabs = lock_or_recover(&self.tabs);
        let tab = tabs.by_id.get_mut(id)?;
        if tab.is_closed() {
            return None;
        }
        tabs.end_lend(id, EndReason::Closed);
        let tab = tabs.by_id.get_mut(id)?;
        let before = tab.facts.clone();
        tab.facts.state = TabState::Closed;
        tab.facts.is_shown = false;
        tab.facts.hidden_since_ms = Some(now_ms);
        Some(before)
    }

    pub(crate) fn restore(&self, before: TabFacts) {
        let mut tabs = lock_or_recover(&self.tabs);
        if let Some(tab) = tabs.by_id.get_mut(&before.id) {
            tab.facts = before;
        }
    }

    pub(crate) fn remove(&self, id: &str) -> Option<TabFacts> {
        let mut tabs = lock_or_recover(&self.tabs);
        tabs.held_passkeys.remove(id);
        tabs.end_lend(id, EndReason::Closed);
        let removed = tabs.by_id.remove(id)?;
        for tab in tabs.by_id.values_mut() {
            if tab.trail_parent.as_deref() == Some(id) {
                tab.trail_parent.clone_from(&removed.trail_parent);
            }
        }
        let parent = removed
            .trail_parent
            .as_deref()
            .and_then(|parent| tabs.by_id.get_mut(parent));
        if let Some(parent) = parent {
            for host in &removed.hosts {
                parent.remember_host(host);
            }
        }
        Some(removed.facts)
    }

    pub(crate) fn remember_host(&self, id: &str, host: &str) {
        if let Some(tab) = lock_or_recover(&self.tabs).by_id.get_mut(id) {
            tab.remember_host(host);
        }
    }

    pub(crate) fn trail_of(&self, id: &str) -> Vec<String> {
        let tabs = lock_or_recover(&self.tabs);
        if !tabs.by_id.contains_key(id) {
            return Vec::new();
        }
        let mut members = vec![id];
        let mut opener = tabs.opener_of(id);
        for _ in 0..TRAIL_DEPTH {
            let Some(next) = opener else {
                break;
            };
            members.push(next);
            opener = tabs.opener_of(next);
        }
        let mut popups: Vec<&Tab> = tabs
            .by_id
            .values()
            .filter(|tab| tabs.reaches(&tab.facts.id, id))
            .collect();
        popups.sort_by_key(|tab| tab.opened);
        members.extend(popups.into_iter().map(|tab| tab.facts.id.as_str()));
        let mut trail: Vec<String> = Vec::new();
        for host in members
            .into_iter()
            .filter_map(|member| tabs.by_id.get(member))
            .flat_map(|tab| tab.hosts.iter())
        {
            if !trail.contains(host) {
                trail.push(host.clone());
            }
        }
        trail
    }

    pub(crate) fn list(&self, session_id: &str, window_label: &str) -> Vec<TabFacts> {
        let tabs = lock_or_recover(&self.tabs);
        let mut found: Vec<&Tab> = tabs
            .by_id
            .values()
            .filter(|tab| tab.facts.session_id == session_id && tab.window_label == window_label)
            .collect();
        found.sort_by_key(|tab| tab.opened);
        found.into_iter().map(|tab| tab.facts.clone()).collect()
    }

    pub(crate) fn remove_window(&self, window_label: &str) -> Vec<String> {
        let mut tabs = lock_or_recover(&self.tabs);
        tabs.end_lends_where(EndReason::Window, |tab| tab.window_label == window_label);
        let mut removed: Vec<String> = tabs
            .by_id
            .iter()
            .filter(|(_, tab)| tab.window_label == window_label)
            .map(|(id, _)| id.clone())
            .collect();
        removed.sort();
        tabs.by_id.retain(|_, tab| tab.window_label != window_label);
        tabs.closings
            .retain(|(_, window), _| window != window_label);
        removed
    }

    pub(crate) fn session_ids(&self) -> Vec<String> {
        let tabs = lock_or_recover(&self.tabs);
        let mut ids: Vec<String> = tabs
            .by_id
            .values()
            .map(|tab| tab.facts.session_id.clone())
            .collect();
        ids.sort();
        ids.dedup();
        ids
    }

    #[cfg(test)]
    pub(crate) fn ids_of_session(&self, session_id: &str, window_label: &str) -> Vec<String> {
        self.list(session_id, window_label)
            .into_iter()
            .map(|facts| facts.id)
            .collect()
    }

    #[cfg(test)]
    pub(crate) fn is_empty(&self) -> bool {
        lock_or_recover(&self.tabs).by_id.is_empty()
    }

    pub(crate) fn set_shown(&self, id: &str, is_shown: bool, now_ms: i64) -> Option<TabFacts> {
        self.update(id, |facts| {
            if facts.state == TabState::Closed || facts.is_shown == is_shown {
                return;
            }
            facts.is_shown = is_shown;
            facts.state = state_of_shown(is_shown);
            facts.hidden_since_ms = hidden_since(is_shown, now_ms);
        })
    }

    pub(crate) fn gate(&self) -> MutexGuard<'_, ()> {
        lock_or_recover(&self.gate)
    }

    pub(crate) fn state_of(&self, id: &str) -> Option<TabState> {
        lock_or_recover(&self.tabs)
            .by_id
            .get(id)
            .map(|tab| tab.facts.state)
    }

    pub(crate) fn rect_of(&self, id: &str) -> Option<Rect> {
        lock_or_recover(&self.tabs)
            .by_id
            .get(id)
            .map(|tab| tab.rect)
    }

    pub(crate) fn set_rect(&self, id: &str, rect: Rect) -> Option<TabFacts> {
        let mut tabs = lock_or_recover(&self.tabs);
        let tab = tabs.by_id.get_mut(id)?;
        tab.rect = rect;
        Some(tab.facts.clone())
    }

    pub(crate) fn expired(&self, now_ms: i64, limit_ms: i64) -> Vec<String> {
        let tabs = lock_or_recover(&self.tabs);
        let held = tabs.openers_of(|tab| !tab.is_closed());
        let mut found: Vec<&Tab> = tabs
            .by_id
            .values()
            .filter(|tab| {
                tab.facts.state == TabState::Asleep
                    && !held.contains(tab.facts.id.as_str())
                    && tab
                        .facts
                        .hidden_since_ms
                        .is_some_and(|since| now_ms.saturating_sub(since) >= limit_ms)
            })
            .collect();
        found.sort_by_key(|tab| (tab.facts.hidden_since_ms, tab.opened));
        found.into_iter().map(|tab| tab.facts.id.clone()).collect()
    }

    pub(crate) fn over_cap(&self, window_label: &str, limit: usize) -> Vec<String> {
        let tabs = lock_or_recover(&self.tabs);
        let in_window = || {
            tabs.by_id
                .values()
                .filter(|tab| tab.window_label == window_label && !tab.is_closed())
        };
        let excess = in_window().count().saturating_sub(limit);
        let behind_shown = tabs.openers_of(|tab| tab.facts.is_shown);
        let held = tabs.openers_of(|tab| !tab.is_closed());
        let mut hidden: Vec<&Tab> = in_window()
            .filter(|tab| !tab.facts.is_shown && !behind_shown.contains(tab.facts.id.as_str()))
            .collect();
        hidden.sort_by_key(|tab| {
            let is_held = held.contains(tab.facts.id.as_str());
            (is_held, tab.facts.hidden_since_ms, tab.opened)
        });
        hidden
            .into_iter()
            .take(excess)
            .map(|tab| tab.facts.id.clone())
            .collect()
    }

    pub(crate) fn mark_closed(&self, id: &str) -> Option<TabFacts> {
        let mut tabs = lock_or_recover(&self.tabs);
        let tab = tabs.by_id.get_mut(id)?;
        if tab.facts.is_shown || tab.is_closed() {
            return None;
        }
        tabs.end_lend(id, EndReason::Closed);
        let tab = tabs.by_id.get_mut(id)?;
        tab.facts.state = TabState::Closed;
        Some(tab.facts.clone())
    }

    pub(crate) fn reopen_asleep(&self, id: &str) -> Option<TabFacts> {
        let mut tabs = lock_or_recover(&self.tabs);
        let tab = tabs.by_id.get_mut(id)?;
        if tab.facts.is_shown || !tab.is_closed() {
            return None;
        }
        tab.facts.state = TabState::Asleep;
        Some(tab.facts.clone())
    }

    pub(crate) fn revive(&self, id: &str, is_shown: bool, now_ms: i64) -> Option<TabFacts> {
        let mut tabs = lock_or_recover(&self.tabs);
        let tab = tabs.by_id.get_mut(id)?;
        if !tab.is_closed() {
            return None;
        }
        tab.facts.state = state_of_shown(is_shown);
        tab.facts.is_shown = is_shown;
        tab.facts.hidden_since_ms = hidden_since(is_shown, now_ms);
        Some(tab.facts.clone())
    }

    pub(crate) fn grant_local(&self, id: &str, file: &LocalFile) -> Option<String> {
        let mut tabs = lock_or_recover(&self.tabs);
        let tab = tabs.by_id.get_mut(id)?;
        let wide_page = local::wide_page_of(file);
        let same = tab
            .grants
            .iter()
            .find(|grant| grant.folder == file.folder && grant.wide_page == wide_page);
        if let Some(grant) = same {
            return Some(grant.token.clone());
        }
        let token = crate::util::uuid_v4();
        tab.grants.push(LocalGrant {
            token: token.clone(),
            folder: file.folder.clone(),
            wide_page,
        });
        Some(token)
    }

    pub(crate) fn revoke_local(&self, id: &str) {
        if let Some(tab) = lock_or_recover(&self.tabs).by_id.get_mut(id) {
            tab.grants.clear();
        }
    }

    pub(crate) fn local_grant(&self, id: &str, token: &str) -> Option<LocalGrant> {
        lock_or_recover(&self.tabs)
            .by_id
            .get(id)?
            .grants
            .iter()
            .find(|grant| grant.token == token)
            .cloned()
    }

    pub(crate) fn grant_covering(&self, id: &str, path: &Path) -> Option<LocalGrant> {
        lock_or_recover(&self.tabs)
            .by_id
            .get(id)?
            .grants
            .iter()
            .find(|grant| local::grants_path(grant, path))
            .cloned()
    }

    pub(crate) fn mark_navigated(&self, id: &str) {
        if let Some(tab) = lock_or_recover(&self.tabs).by_id.get_mut(id) {
            tab.navigation = tab.navigation.wrapping_add(1);
            tab.has_unasked_change = false;
        }
    }

    pub(crate) fn navigation_of(&self, id: &str) -> Option<u64> {
        lock_or_recover(&self.tabs)
            .by_id
            .get(id)
            .map(|tab| tab.navigation)
    }

    pub(crate) fn set_url(&self, id: &str, url: &str) -> Option<TabFacts> {
        self.update(id, |facts| facts.url = url.to_string())
    }

    pub(crate) fn set_title(&self, id: &str, title: &str) -> Option<TabFacts> {
        self.update(id, |facts| facts.title = title.to_string())
    }

    #[cfg_attr(not(target_os = "macos"), allow(dead_code))]
    pub(crate) fn mark_passkey_blocked(&self, id: &str) -> Option<TabFacts> {
        let mut tabs = lock_or_recover(&self.tabs);
        let Some(tab) = tabs.by_id.get_mut(id) else {
            tabs.held_passkeys.insert(id.to_string());
            return None;
        };
        tab.facts.is_passkey_blocked = true;
        Some(tab.facts.clone())
    }

    #[cfg(test)]
    pub(crate) fn set_passkey_ask(&self, id: &str, ask: Option<PasskeyAsk>) -> Option<TabFacts> {
        self.update(id, |facts| facts.passkey_ask = ask)
    }

    #[cfg_attr(not(target_os = "macos"), allow(dead_code))]
    pub(crate) fn change_passkey_ask(&self, id: &str, change: AskChange) -> bool {
        let mut tabs = lock_or_recover(&self.tabs);
        let Some(tab) = tabs.by_id.get_mut(id) else {
            return false;
        };
        let is_same_page = change
            .navigation
            .is_none_or(|navigation| navigation == tab.navigation);
        if !is_same_page || !(change.is_from)(tab.facts.passkey_ask.as_ref()) {
            return false;
        }
        if tab.facts.passkey_ask == change.to {
            return false;
        }
        tab.facts.passkey_ask = change.to;
        true
    }

    #[cfg_attr(not(target_os = "macos"), allow(dead_code))]
    pub(crate) fn offer_passkey(&self, id: &str, offer: PasskeyOffer) -> Option<TabFacts> {
        self.update(id, |facts| facts.passkey_offer = Some(offer))
    }

    #[cfg_attr(not(target_os = "macos"), allow(dead_code))]
    pub(crate) fn drop_passkey_offers(&self) -> Vec<TabFacts> {
        lock_or_recover(&self.tabs)
            .by_id
            .values_mut()
            .filter(|tab| tab.facts.passkey_offer.is_some())
            .map(|tab| {
                tab.facts.passkey_offer = None;
                tab.facts.clone()
            })
            .collect()
    }

    pub(crate) fn clear_passkey(&self, id: &str) -> Option<TabFacts> {
        self.update(id, |facts| {
            facts.is_passkey_blocked = false;
            facts.passkey_ask = None;
            facts.passkey_offer = None;
        })
    }

    pub(crate) fn begin_lend(
        &self,
        request: LendRequest<'_>,
    ) -> Result<(TabLend, bool), LendRefusal> {
        let mut tabs = lock_or_recover(&self.tabs);
        let tab = tabs.by_id.get(request.tab_id).ok_or(LendRefusal::Gone)?;
        if tab.facts.session_id != request.session_id {
            return Err(LendRefusal::OtherSession);
        }
        if let Some(lend) = tabs.lends.get(request.tab_id) {
            return Ok((lend.clone(), false));
        }
        if tab.facts.state != TabState::Live {
            return Err(LendRefusal::NotLive);
        }
        if tab.navigation != request.navigation {
            return Err(LendRefusal::Moved);
        }
        let lend = tabs.add_lend(SiteLend {
            tab_id: request.tab_id,
            session_id: request.session_id,
            site: request.origin,
            can_act: false,
            now_ms: request.now_ms,
        });
        Ok((lend, true))
    }

    pub(crate) fn begin_site_lend(
        &self,
        request: SiteLend<'_>,
    ) -> Result<(TabLend, bool), LendRefusal> {
        let mut tabs = lock_or_recover(&self.tabs);
        let tab = tabs.by_id.get(request.tab_id).ok_or(LendRefusal::Gone)?;
        if tab.facts.session_id != request.session_id {
            return Err(LendRefusal::OtherSession);
        }
        let state = tab.facts.state;
        let same = tabs
            .lends
            .get(request.tab_id)
            .filter(|lend| lend.origin == request.site && lend.act.can_act == request.can_act);
        if let Some(lend) = same {
            return Ok((lend.clone(), false));
        }
        if state != TabState::Live {
            return Err(LendRefusal::NotLive);
        }
        tabs.end_lend(request.tab_id, EndReason::Taken);
        Ok((tabs.add_lend(request), true))
    }

    pub(super) fn with_answers<T>(
        &self,
        run: impl FnOnce(&mut SiteAnswers, &mut HashMap<String, TabLend>) -> T,
    ) -> T {
        let mut tabs = lock_or_recover(&self.tabs);
        let Tabs { answers, lends, .. } = &mut *tabs;
        run(answers, lends)
    }

    pub(crate) fn lend_of(&self, id: &str) -> Option<TabLend> {
        lock_or_recover(&self.tabs).lends.get(id).cloned()
    }

    pub(crate) fn lends_in(&self, session_id: &str, window_label: &str) -> Vec<TabLend> {
        let tabs = lock_or_recover(&self.tabs);
        Self::lends_sorted(&tabs, |tab| {
            tab.facts.session_id == session_id && tab.window_label == window_label
        })
    }

    pub(crate) fn lends_of_session(&self, session_id: &str) -> Vec<TabLend> {
        let tabs = lock_or_recover(&self.tabs);
        Self::lends_sorted(&tabs, |tab| tab.facts.session_id == session_id)
    }

    fn lends_sorted(tabs: &Tabs, wanted: impl Fn(&Tab) -> bool) -> Vec<TabLend> {
        let mut found: Vec<(u64, TabLend)> = tabs
            .lends
            .iter()
            .filter_map(|(id, lend)| {
                let tab = tabs.by_id.get(id).filter(|tab| wanted(tab))?;
                Some((tab.opened, lend.clone()))
            })
            .collect();
        found.sort_by_key(|(opened, _)| *opened);
        found.into_iter().map(|(_, lend)| lend).collect()
    }

    pub(crate) fn end_lend(&self, id: &str, reason: EndReason) {
        lock_or_recover(&self.tabs).end_lend(id, reason);
    }

    pub(crate) fn note_arrival(
        &self,
        Arrival { tab_id, url }: Arrival<'_>,
    ) -> Option<LendUpdate<bool>> {
        let mut tabs = lock_or_recover(&self.tabs);
        let Tabs { by_id, lends, .. } = &mut *tabs;
        let tab = by_id.get_mut(tab_id)?;
        let place = place_of(url);
        tab.place = Some(place.clone());
        let lend = lends.get_mut(tab_id)?;
        let before = lend.act.clone();
        let is_away = place != lend.origin;
        lend.desk().navigated();
        lend.act.is_ready = false;
        lend.act.forget_place();
        if before.is_away && !is_away {
            tab.facts.title.clear();
        }
        lend.act.is_away = is_away;
        if is_away || before.is_away {
            lend.act.is_at_sign_in = is_sign_in_page(url, false);
        }
        Some(LendUpdate {
            window_label: tab.window_label.clone(),
            lend: lend.clone(),
            out: before != lend.act,
        })
    }

    pub(crate) fn note_unasked_change(&self, tab_id: &str) {
        let mut tabs = lock_or_recover(&self.tabs);
        if let Some(tab) = tabs.by_id.get_mut(tab_id) {
            tab.has_unasked_change = true;
        }
        if let Some(lend) = tabs.lends.get_mut(tab_id) {
            lend.has_unasked_change = true;
        }
    }

    pub(crate) fn note_ready(&self, note: ReadyNote<'_>) -> Option<LendUpdate<bool>> {
        let mut tabs = lock_or_recover(&self.tabs);
        let Tabs { by_id, lends, .. } = &mut *tabs;
        let tab = by_id
            .get(note.tab_id)
            .filter(|tab| tab.navigation == note.navigation)?;
        let lend = lends
            .get_mut(note.tab_id)
            .filter(|lend| lend.generation == note.generation)
            .filter(|lend| lend.act.is_away == (lend.origin != note.place))?;
        let before = lend.act.clone();
        lend.act.note_look(&note);
        Some(LendUpdate {
            window_label: tab.window_label.clone(),
            lend: lend.clone(),
            out: before != lend.act,
        })
    }

    pub(crate) fn note_lend_read(&self, note: ReadNote<'_>) -> Option<(String, LendChange)> {
        let mut tabs = lock_or_recover(&self.tabs);
        let window_label = tabs.by_id.get(note.tab_id)?.window_label.clone();
        let lend = tabs.lends.get_mut(note.tab_id)?;
        if lend.session_id != note.session_id || lend.generation != note.generation {
            return None;
        }
        lend.last_read = Some(LendRead {
            at: note.now_ms,
            what: note.what,
            role: note.role.to_string(),
        });
        Some((window_label, LendChange::lent(lend)))
    }

    pub(crate) fn update_lend<T>(
        &self,
        id: &str,
        change: impl FnOnce(&mut TabLend) -> T,
    ) -> Option<LendUpdate<T>> {
        Self::change_lend(&mut lock_or_recover(&self.tabs), id, change)
    }

    pub(crate) fn update_live_lend<T>(
        &self,
        id: &str,
        change: impl FnOnce(&mut TabLend) -> T,
    ) -> Option<LendUpdate<T>> {
        let mut tabs = lock_or_recover(&self.tabs);
        if tabs.by_id.get(id)?.facts.state != TabState::Live {
            return None;
        }
        Self::change_lend(&mut tabs, id, change)
    }

    fn change_lend<T>(
        tabs: &mut Tabs,
        id: &str,
        change: impl FnOnce(&mut TabLend) -> T,
    ) -> Option<LendUpdate<T>> {
        let window_label = tabs.by_id.get(id)?.window_label.clone();
        let lend = tabs.lends.get_mut(id)?;
        let out = change(lend);
        Some(LendUpdate {
            window_label,
            lend: lend.clone(),
            out,
        })
    }

    pub(crate) fn update_each_lend(
        &self,
        mut change: impl FnMut(&mut TabLend) -> bool,
    ) -> Vec<(String, TabLend)> {
        let mut tabs = lock_or_recover(&self.tabs);
        let ids: Vec<String> = tabs.lends.keys().cloned().collect();
        let mut changed = Vec::new();
        for id in ids {
            let window_label = tabs
                .by_id
                .get(&id)
                .map(|tab| tab.window_label.clone())
                .unwrap_or_default();
            if let Some(lend) = tabs.lends.get_mut(&id) {
                if change(lend) {
                    changed.push((window_label, lend.clone()));
                }
            }
        }
        changed
    }

    pub(crate) fn take_lend_ends(&self) -> Vec<(String, LendChange)> {
        std::mem::take(&mut lock_or_recover(&self.tabs).ended_lends)
    }

    fn update(&self, id: &str, change: impl FnOnce(&mut TabFacts)) -> Option<TabFacts> {
        let mut tabs = lock_or_recover(&self.tabs);
        let tab = tabs.by_id.get_mut(id)?;
        change(&mut tab.facts);
        Some(tab.facts.clone())
    }
}

fn state_of_shown(is_shown: bool) -> TabState {
    match is_shown {
        true => TabState::Live,
        false => TabState::Asleep,
    }
}

fn hidden_since(is_shown: bool, now_ms: i64) -> Option<i64> {
    match is_shown {
        true => None,
        false => Some(now_ms),
    }
}

#[cfg(test)]
mod tests {
    use serde_json::json;
    use tauri::{LogicalPosition, LogicalSize};

    use super::*;
    use crate::util::wire_shape::assert_wire_value;

    const LIMIT_MS: i64 = 600_000;

    fn rect() -> Rect {
        Rect {
            position: LogicalPosition::new(0.0, 0.0).into(),
            size: LogicalSize::new(100.0, 100.0).into(),
        }
    }

    fn profile() -> ProfileId {
        ProfileId::of_workspace("harborline").expect("workspace id is valid")
    }

    fn open(registry: &BrowserRegistry, id: &str, session_id: &str, is_shown: bool) -> TabFacts {
        registry.insert(NewTab {
            id,
            session_id,
            window_label: "main",
            profile: profile(),
            url: "http://localhost:5173/",
            rect: rect(),
            is_shown,
            opener_id: None,
            now_ms: 1_000,
        })
    }

    fn open_in(registry: &BrowserRegistry, id: &str, window_label: &str) -> TabFacts {
        registry.insert(NewTab {
            id,
            session_id: "harborline",
            window_label,
            profile: profile(),
            url: "about:blank",
            rect: rect(),
            is_shown: true,
            opener_id: None,
            now_ms: 0,
        })
    }

    fn popup(registry: &BrowserRegistry, id: &str, seat: &PopupSeat) -> TabFacts {
        let facts = registry.insert(NewTab {
            id,
            session_id: &seat.session_id,
            window_label: &seat.window_label,
            profile: seat.profile,
            url: "https://example.com/",
            rect: rect(),
            is_shown: false,
            opener_id: Some(&seat.opener_id),
            now_ms: 2_000,
        });
        registry.release_popup(seat);
        facts
    }

    #[test]
    fn starts_empty() {
        assert!(BrowserRegistry::default().is_empty());
    }

    #[test]
    fn counts_each_navigation_of_one_tab_only() {
        let registry = BrowserRegistry::default();
        open(&registry, "0f1e", "harborline", true);
        open(&registry, "1a2b", "harborline", true);
        let before = registry.navigation_of("0f1e").expect("a tab");

        registry.mark_navigated("0f1e");

        assert_ne!(registry.navigation_of("0f1e"), Some(before));
        assert_eq!(registry.navigation_of("1a2b"), Some(0));
        assert_eq!(registry.navigation_of("gone"), None);
        registry.mark_navigated("gone");
    }

    #[test]
    fn puts_back_a_shown_tab_whose_switch_close_failed() {
        let registry = BrowserRegistry::default();
        let shown = open(&registry, "a", "harborline", true);
        let before = registry.mark_switched("a", 5_000).expect("was open");
        assert_eq!(before, shown);
        let closed = registry.facts("a").expect("still listed");
        assert_eq!(closed.state, TabState::Closed);
        assert!(!closed.is_shown);
        assert_eq!(registry.mark_switched("a", 6_000), None);
        registry.restore(before);
        assert_eq!(registry.facts("a"), Some(shown));
    }

    #[test]
    fn lists_the_open_tabs_outside_a_profile_in_opening_order() {
        let registry = BrowserRegistry::default();
        let acme = ProfileId::of_workspace("acme").expect("workspace id is valid");
        open(&registry, "b", "harborline", true);
        open(&registry, "a", "harborline", false);
        open(&registry, "closed", "harborline", false);
        registry.mark_closed("closed");
        assert_eq!(registry.open_outside(&acme), vec!["b", "a"]);
        assert!(registry.open_outside(&profile()).is_empty());
    }

    #[test]
    fn a_clear_names_the_open_tabs_of_its_profile_and_runs_one_at_a_time() {
        let registry = BrowserRegistry::default();
        let acme = ProfileId::of_workspace("acme").expect("workspace id is valid");
        open(&registry, "b", "harborline", false);
        open(&registry, "a", "harborline", false);
        assert_eq!(
            registry.begin_clear(&profile()),
            Ok(vec!["b".into(), "a".into()])
        );
        assert_eq!(registry.begin_clear(&acme), Ok(Vec::new()));
        registry.end_clear(&profile());
        registry.mark_closed("a");
        registry.mark_closed("b");
        assert_eq!(registry.begin_clear(&profile()), Ok(Vec::new()));
        assert!(registry.is_clearing(&profile()));
        assert_eq!(
            registry.begin_clear(&profile()),
            Err(ClearRefusal::Clearing)
        );
        registry.end_clear(&profile());
        assert!(!registry.is_clearing(&profile()));
    }

    #[test]
    fn lists_a_session_s_tabs_in_the_order_they_opened() {
        let registry = BrowserRegistry::default();
        open(&registry, "c", "harborline", true);
        open(&registry, "a", "harborline", false);
        open(&registry, "b", "northwind", true);
        open(&registry, "d", "harborline", false);
        assert_eq!(
            registry.ids_of_session("harborline", "main"),
            vec!["c", "a", "d"]
        );
        assert_eq!(registry.ids_of_session("northwind", "main"), vec!["b"]);
        assert!(registry.ids_of_session("cascadia", "main").is_empty());
    }

    #[test]
    fn lists_only_the_tabs_of_the_window_that_asks() {
        let registry = BrowserRegistry::default();
        open_in(&registry, "a", "main");
        open_in(&registry, "b", "win-2");
        assert_eq!(registry.ids_of_session("harborline", "main"), vec!["a"]);
        assert_eq!(registry.ids_of_session("harborline", "win-2"), vec!["b"]);
        assert!(registry.list("harborline", "win-3").is_empty());
    }

    #[test]
    fn seats_popups_up_to_the_limit_and_counts_seats_still_opening() {
        let registry = BrowserRegistry::default();
        open(&registry, "opener", "harborline", true);
        let first = registry.reserve_popup("opener", 2).expect("first seat");
        assert_eq!(first.session_id, "harborline");
        assert_eq!(first.window_label, "main");
        let second = registry.reserve_popup("opener", 2).expect("second seat");
        assert_eq!(registry.reserve_popup("opener", 2), Err(SeatRefusal::Full));
        popup(&registry, "p1", &first);
        popup(&registry, "p2", &second);
        assert_eq!(registry.reserve_popup("opener", 2), Err(SeatRefusal::Full));
        assert_eq!(
            registry.facts("p1").and_then(|facts| facts.opener_id),
            Some("opener".to_string())
        );
    }

    #[test]
    fn frees_a_seat_when_a_popup_is_shown_closed_or_never_opened() {
        let registry = BrowserRegistry::default();
        open(&registry, "opener", "harborline", true);
        let seat = registry.reserve_popup("opener", 1).expect("seat");
        registry.release_popup(&seat);
        let seat = registry
            .reserve_popup("opener", 1)
            .expect("seat after a failed open");
        popup(&registry, "p1", &seat);
        assert_eq!(registry.reserve_popup("opener", 1), Err(SeatRefusal::Full));
        registry.set_shown("p1", true, 3_000);
        let seat = registry
            .reserve_popup("opener", 1)
            .expect("seat after show");
        popup(&registry, "p2", &seat);
        registry.remove("p2");
        assert!(registry.reserve_popup("opener", 1).is_ok());
    }

    #[test]
    fn frees_the_seats_of_popups_the_sweep_or_the_cap_closed() {
        let registry = BrowserRegistry::default();
        open(&registry, "opener", "harborline", true);
        for id in ["p1", "p2", "p3", "p4"] {
            let seat = registry.reserve_popup("opener", 4).expect("seat");
            popup(&registry, id, &seat);
        }
        assert_eq!(registry.reserve_popup("opener", 4), Err(SeatRefusal::Full));
        for id in ["p1", "p2", "p3", "p4"] {
            registry.mark_closed(id);
        }
        let seat = registry
            .reserve_popup("opener", 4)
            .expect("seat once the popups are closed");
        popup(&registry, "p5", &seat);
        assert_eq!(registry.state_of("p5"), Some(TabState::Asleep));
        assert_eq!(registry.state_of("p1"), Some(TabState::Closed));
    }

    #[test]
    fn counts_popups_per_session_and_refuses_a_gone_opener() {
        let registry = BrowserRegistry::default();
        open(&registry, "opener", "harborline", true);
        open(&registry, "other", "northwind", true);
        let seat = registry.reserve_popup("opener", 1).expect("seat");
        popup(&registry, "p1", &seat);
        assert!(registry.reserve_popup("other", 1).is_ok());
        assert_eq!(
            registry.reserve_popup("gone", 1),
            Err(SeatRefusal::OpenerGone)
        );
    }

    #[test]
    fn refuses_a_popup_whose_opener_closed_before_it_was_inserted() {
        let registry = BrowserRegistry::default();
        open(&registry, "opener", "harborline", true);
        let seat = registry.reserve_popup("opener", 1).expect("seat");
        registry.remove("opener");
        let inserted = registry.insert_in_generation(
            NewTab {
                id: "p1",
                session_id: &seat.session_id,
                profile: seat.profile,
                window_label: &seat.window_label,
                url: "https://example.com/",
                is_shown: false,
                opener_id: Some(&seat.opener_id),
                now_ms: 2_000,
                rect: rect(),
            },
            seat.generation,
        );
        assert!(inserted.is_none());
        assert!(registry.is_empty());
    }

    #[test]
    fn closes_a_session_in_every_window_and_marks_each_one_closing() {
        let registry = BrowserRegistry::default();
        open(&registry, "a", "harborline", true);
        open_in(&registry, "b", "win-2");
        open(&registry, "c", "northwind", true);
        let windows = vec!["main".to_string(), "win-2".to_string(), "win-3".to_string()];
        let ids = registry.close_session("harborline", &windows);
        assert_eq!(ids, vec!["a", "b"]);
        assert_eq!(registry.session_tab_ids("harborline"), vec!["a", "b"]);
        for label in ["main", "win-2", "win-3"] {
            assert_eq!(registry.generation("harborline", label), 1);
        }
        assert_eq!(registry.generation("northwind", "main"), 0);
    }

    #[test]
    fn remembers_the_window_that_owns_a_tab() {
        let registry = BrowserRegistry::default();
        open_in(&registry, "a", "win-2");
        assert_eq!(registry.window_of("a").as_deref(), Some("win-2"));
        assert_eq!(registry.window_of("gone"), None);
    }

    #[test]
    fn stamps_when_a_tab_was_hidden_and_clears_it_when_shown() {
        let registry = BrowserRegistry::default();
        assert_eq!(
            open(&registry, "a", "harborline", false).hidden_since_ms,
            Some(1_000)
        );
        let shown = registry.set_shown("a", true, 2_000).expect("tab exists");
        assert_eq!(shown.hidden_since_ms, None);
        let hidden = registry.set_shown("a", false, 3_000).expect("tab exists");
        assert_eq!(hidden.hidden_since_ms, Some(3_000));
        let again = registry.set_shown("a", false, 9_000).expect("tab exists");
        assert_eq!(again.hidden_since_ms, Some(3_000));
    }

    #[test]
    fn keeps_the_address_and_title_the_page_reported() {
        let registry = BrowserRegistry::default();
        open(&registry, "a", "harborline", true);
        registry.set_url("a", "https://example.com/");
        registry.set_title("a", "Example Domain");
        let facts = registry.facts("a").expect("tab exists");
        assert_eq!(facts.url, "https://example.com/");
        assert_eq!(facts.title, "Example Domain");
        assert_eq!(registry.set_title("gone", "x"), None);
    }

    #[test]
    fn a_tab_starts_without_a_blocked_passkey() {
        let registry = BrowserRegistry::default();
        let facts = open(&registry, "a", "harborline", true);
        assert!(!facts.is_passkey_blocked);
    }

    #[test]
    fn holds_a_passkey_ask_that_arrives_before_its_tab_is_registered() {
        let registry = BrowserRegistry::default();
        assert_eq!(registry.mark_passkey_blocked("a"), None);
        let facts = open(&registry, "a", "harborline", true);
        assert!(facts.is_passkey_blocked);
        let other = open(&registry, "b", "harborline", true);
        assert!(!other.is_passkey_blocked);
    }

    #[test]
    fn drops_a_held_passkey_ask_when_its_tab_is_removed_unregistered() {
        let registry = BrowserRegistry::default();
        registry.mark_passkey_blocked("a");
        registry.remove("a");
        let facts = open(&registry, "a", "harborline", true);
        assert!(!facts.is_passkey_blocked);
    }

    #[test]
    fn marks_and_clears_a_blocked_passkey_on_its_own_tab_only() {
        let registry = BrowserRegistry::default();
        open(&registry, "a", "harborline", true);
        open(&registry, "b", "harborline", true);
        let marked = registry.mark_passkey_blocked("a").expect("tab exists");
        assert!(marked.is_passkey_blocked);
        assert!(!registry.facts("b").expect("tab exists").is_passkey_blocked);
        registry.clear_passkey("a");
        assert!(!registry.facts("a").expect("tab exists").is_passkey_blocked);
    }

    #[test]
    fn forgets_a_removed_tab() {
        let registry = BrowserRegistry::default();
        open(&registry, "a", "harborline", true);
        assert_eq!(
            registry.remove("a").map(|facts| facts.id),
            Some("a".to_string())
        );
        assert_eq!(registry.remove("a"), None);
        assert!(registry.is_empty());
    }

    #[test]
    fn forgets_the_tabs_of_a_closed_window_only() {
        let registry = BrowserRegistry::default();
        open(&registry, "a", "harborline", true);
        open_in(&registry, "b", "win-2");
        assert_eq!(registry.remove_window("win-2"), vec!["b".to_string()]);
        assert_eq!(registry.ids_of_session("harborline", "main"), vec!["a"]);
        assert!(registry.ids_of_session("harborline", "win-2").is_empty());
    }

    fn hide_at(registry: &BrowserRegistry, id: &str, now_ms: i64) {
        registry.set_shown(id, false, now_ms);
    }

    #[test]
    fn follows_shown_and_hidden_as_live_and_asleep() {
        let registry = BrowserRegistry::default();
        assert_eq!(
            open(&registry, "a", "harborline", true).state,
            TabState::Live
        );
        assert_eq!(
            open(&registry, "b", "harborline", false).state,
            TabState::Asleep
        );
        hide_at(&registry, "a", 2_000);
        assert_eq!(registry.state_of("a"), Some(TabState::Asleep));
        registry.set_shown("a", true, 3_000);
        assert_eq!(registry.state_of("a"), Some(TabState::Live));
        assert_eq!(registry.state_of("gone"), None);
    }

    fn popup_of<'a>(id: &'a str, opener_id: &'a str) -> NewTab<'a> {
        NewTab {
            id,
            session_id: "harborline",
            window_label: "main",
            profile: profile(),
            url: "https://example.com/",
            rect: rect(),
            is_shown: false,
            opener_id: Some(opener_id),
            now_ms: 2_000,
        }
    }

    #[test]
    fn a_popup_enters_only_beside_a_live_opener_of_a_session_that_stays() {
        let registry = BrowserRegistry::default();
        open(&registry, "opener", "harborline", true);
        let generation = registry.generation("harborline", "main");

        assert!(registry
            .insert_popup(popup_of("a", "opener"), generation)
            .is_ok());
        assert_eq!(
            registry.insert_popup(popup_of("b", "gone"), generation),
            Err(PopupRefusal::OpenerGone)
        );
        registry.begin_clear(&profile()).expect("clears");
        assert_eq!(
            registry.insert_popup(popup_of("b", "opener"), generation),
            Err(PopupRefusal::Clearing)
        );
        registry.end_clear(&profile());
        registry.mark_switched("opener", 3_000);
        assert_eq!(
            registry.insert_popup(popup_of("b", "opener"), generation),
            Err(PopupRefusal::OpenerGone)
        );
        registry.close_session("harborline", &["main".to_string()]);
        assert_eq!(
            registry.insert_popup(popup_of("b", "opener"), generation),
            Err(PopupRefusal::SessionClosing)
        );
        assert_eq!(registry.facts("b"), None);
    }

    #[test]
    fn the_cap_spares_the_page_behind_a_shown_popup_and_takes_other_openers_last() {
        let registry = BrowserRegistry::default();
        open(&registry, "root", "harborline", false);
        registry.insert(popup_of("middle", "root"));
        registry.insert(popup_of("front", "middle"));
        registry.set_shown("front", true, 3_000);
        open(&registry, "other", "harborline", false);

        assert_eq!(registry.over_cap("main", 3), vec!["other"]);
        assert_eq!(registry.over_cap("main", 0), vec!["other", "root"]);
        registry.set_shown("front", false, 4_000);
        assert_eq!(
            registry.over_cap("main", 0),
            vec!["other", "front", "root", "middle"]
        );
    }

    #[test]
    fn a_page_sleeps_on_while_a_popup_it_opened_is_alive() {
        let registry = BrowserRegistry::default();
        open(&registry, "opener", "harborline", false);
        registry.insert(popup_of("popup", "opener"));
        let late = 2_000 + LIMIT_MS;
        assert_eq!(registry.expired(late, LIMIT_MS), vec!["popup"]);
        registry.mark_closed("popup");
        assert_eq!(registry.expired(late, LIMIT_MS), vec!["opener"]);
    }

    #[test]
    fn expires_only_asleep_tabs_hidden_for_the_limit_oldest_first() {
        let registry = BrowserRegistry::default();
        open(&registry, "shown", "harborline", true);
        open(&registry, "late", "harborline", true);
        open(&registry, "early", "harborline", true);
        hide_at(&registry, "late", 5_000);
        hide_at(&registry, "early", 1_000);
        assert!(registry.expired(1_000 + LIMIT_MS - 1, LIMIT_MS).is_empty());
        assert_eq!(registry.expired(1_000 + LIMIT_MS, LIMIT_MS), vec!["early"]);
        assert_eq!(
            registry.expired(5_000 + LIMIT_MS, LIMIT_MS),
            vec!["early", "late"]
        );
        assert!(!registry
            .expired(i64::MAX, LIMIT_MS)
            .contains(&"shown".to_string()));
    }

    #[test]
    fn skips_a_closed_tab_when_expiring() {
        let registry = BrowserRegistry::default();
        open(&registry, "a", "harborline", false);
        registry.mark_closed("a");
        assert!(registry.expired(i64::MAX, LIMIT_MS).is_empty());
    }

    #[test]
    fn restarts_the_sleep_timer_each_time_a_tab_is_hidden() {
        let registry = BrowserRegistry::default();
        open(&registry, "a", "harborline", true);
        hide_at(&registry, "a", 1_000);
        registry.set_shown("a", true, 400_000);
        hide_at(&registry, "a", 500_000);
        assert!(registry.expired(1_000 + LIMIT_MS, LIMIT_MS).is_empty());
        assert_eq!(registry.expired(500_000 + LIMIT_MS, LIMIT_MS), vec!["a"]);
    }

    #[test]
    fn names_the_least_recently_shown_hidden_tabs_over_the_cap() {
        let registry = BrowserRegistry::default();
        for id in ["a", "b", "c", "d", "e", "f"] {
            open(&registry, id, "harborline", true);
        }
        hide_at(&registry, "c", 1_000);
        hide_at(&registry, "a", 2_000);
        hide_at(&registry, "e", 3_000);
        assert_eq!(registry.over_cap("main", 4), vec!["c", "a"]);
        assert_eq!(registry.over_cap("main", 5), vec!["c"]);
        assert!(registry.over_cap("main", 6).is_empty());
    }

    #[test]
    fn never_names_a_shown_tab_over_the_cap() {
        let registry = BrowserRegistry::default();
        for id in ["a", "b", "c"] {
            open(&registry, id, "harborline", true);
        }
        hide_at(&registry, "b", 1_000);
        assert_eq!(registry.over_cap("main", 0), vec!["b"]);
    }

    #[test]
    fn counts_the_cap_per_window_and_skips_closed_tabs() {
        let registry = BrowserRegistry::default();
        open(&registry, "a", "harborline", false);
        open(&registry, "b", "harborline", false);
        open_in(&registry, "other", "win-2");
        assert_eq!(registry.over_cap("main", 1), vec!["a"]);
        assert!(registry.over_cap("win-2", 1).is_empty());
        registry.mark_closed("a");
        assert!(registry.over_cap("main", 1).is_empty());
    }

    #[test]
    fn refuses_to_close_a_shown_tab() {
        let registry = BrowserRegistry::default();
        open(&registry, "a", "harborline", true);
        assert_eq!(registry.mark_closed("a"), None);
        assert_eq!(registry.state_of("a"), Some(TabState::Live));
    }

    #[test]
    fn keeps_the_address_and_title_of_a_closed_tab_and_revives_it_under_the_same_id() {
        let registry = BrowserRegistry::default();
        open(&registry, "a", "harborline", false);
        registry.set_url("a", "https://example.com/docs");
        registry.set_title("a", "Docs");
        let closed = registry.mark_closed("a").expect("tab exists");
        assert_eq!(closed.state, TabState::Closed);
        assert_eq!(closed.url, "https://example.com/docs");
        assert_eq!(closed.title, "Docs");
        assert_eq!(registry.ids_of_session("harborline", "main"), vec!["a"]);
        let revived = registry.revive("a", true, 9_000).expect("tab is closed");
        assert_eq!(revived.id, "a");
        assert_eq!(revived.state, TabState::Live);
        assert_eq!(revived.hidden_since_ms, None);
        assert_eq!(revived.url, "https://example.com/docs");
        assert_eq!(registry.revive("a", true, 9_500), None);
    }

    #[test]
    fn remembers_each_host_once_and_drops_the_oldest_past_twenty() {
        let registry = BrowserRegistry::default();
        open(&registry, "a", "harborline", true);
        registry.remember_host("a", "app.harborline.dev");
        registry.remember_host("a", "login.cascadia-id.com");
        registry.remember_host("a", "app.harborline.dev");
        registry.remember_host("a", "");
        assert_eq!(
            registry.trail_of("a"),
            vec!["app.harborline.dev", "login.cascadia-id.com"]
        );
        for index in 0..19 {
            registry.remember_host("a", &format!("h{index}.northwind.test"));
        }
        let trail = registry.trail_of("a");
        assert_eq!(trail.len(), 20);
        assert_eq!(trail[0], "login.cascadia-id.com");
        assert_eq!(trail[19], "h18.northwind.test");
        assert!(registry.trail_of("gone").is_empty());
        registry.remember_host("gone", "acme.test");
        assert!(registry.trail_of("gone").is_empty());
    }

    #[test]
    fn keeps_the_trail_of_a_tab_that_sleeps_and_wakes_under_the_same_id() {
        let registry = BrowserRegistry::default();
        open(&registry, "a", "harborline", false);
        registry.remember_host("a", "localhost");
        registry.remember_host("a", "login.cascadia-id.com");
        registry.mark_closed("a").expect("tab is asleep");
        assert_eq!(
            registry.trail_of("a"),
            vec!["localhost", "login.cascadia-id.com"]
        );
        registry.revive("a", true, 9_000).expect("tab is closed");
        assert_eq!(
            registry.trail_of("a"),
            vec!["localhost", "login.cascadia-id.com"]
        );
        let facts = serde_json::to_value(registry.facts("a").expect("facts")).expect("json");
        assert!(!facts.to_string().contains("cascadia"), "{facts}");
    }

    #[test]
    fn unions_a_popup_trail_with_its_opener_both_ways() {
        let registry = BrowserRegistry::default();
        open(&registry, "opener", "harborline", true);
        open(&registry, "other", "harborline", true);
        registry.remember_host("opener", "app.harborline.dev");
        registry.remember_host("other", "acme.test");
        let seat = registry.reserve_popup("opener", 2).expect("seat");
        popup(&registry, "p1", &seat);
        registry.remember_host("p1", "login.cascadia-id.com");
        registry.remember_host("p1", "app.harborline.dev");
        assert_eq!(
            registry.trail_of("opener"),
            vec!["app.harborline.dev", "login.cascadia-id.com"]
        );
        assert_eq!(
            registry.trail_of("p1"),
            vec!["login.cascadia-id.com", "app.harborline.dev"]
        );
        assert_eq!(registry.trail_of("other"), vec!["acme.test"]);
    }

    #[test]
    fn hands_a_closed_popup_s_hosts_to_its_opener() {
        let registry = BrowserRegistry::default();
        open(&registry, "opener", "harborline", true);
        registry.remember_host("opener", "app.harborline.dev");
        let seat = registry.reserve_popup("opener", 1).expect("seat");
        popup(&registry, "p1", &seat);
        registry.remember_host("p1", "login.cascadia-id.com");
        registry.remove("p1");
        assert_eq!(
            registry.trail_of("opener"),
            vec!["app.harborline.dev", "login.cascadia-id.com"]
        );
    }

    #[test]
    fn keeps_a_nested_popup_in_the_trail_when_the_middle_one_closes_first() {
        let registry = BrowserRegistry::default();
        open(&registry, "root", "harborline", true);
        registry.remember_host("root", "app.harborline.dev");
        let seat = registry.reserve_popup("root", 4).expect("seat");
        popup(&registry, "middle", &seat);
        registry.remember_host("middle", "login.cascadia-id.com");
        let seat = registry.reserve_popup("middle", 4).expect("seat");
        popup(&registry, "leaf", &seat);
        registry.remember_host("leaf", "auth.northwind.test");
        registry.remove("middle");
        let mut expected = vec![
            "app.harborline.dev",
            "login.cascadia-id.com",
            "auth.northwind.test",
        ];
        assert_eq!(registry.trail_of("root"), expected);
        assert!(registry
            .trail_of("leaf")
            .contains(&"app.harborline.dev".to_string()));
        registry.remember_host("leaf", "acme.test");
        registry.remove("leaf");
        expected.push("acme.test");
        assert_eq!(registry.trail_of("root"), expected);
    }

    #[test]
    fn walks_at_most_five_popups_deep() {
        let registry = BrowserRegistry::default();
        open(&registry, "t0", "harborline", true);
        registry.remember_host("t0", "h0.northwind.test");
        for depth in 1..=6 {
            let seat = registry
                .reserve_popup(&format!("t{}", depth - 1), 8)
                .expect("seat");
            popup(&registry, &format!("t{depth}"), &seat);
            registry.remember_host(&format!("t{depth}"), &format!("h{depth}.northwind.test"));
        }
        let from_root = registry.trail_of("t0");
        assert!(from_root.contains(&"h5.northwind.test".to_string()));
        assert!(!from_root.contains(&"h6.northwind.test".to_string()));
        let from_leaf = registry.trail_of("t6");
        assert!(from_leaf.contains(&"h1.northwind.test".to_string()));
        assert!(!from_leaf.contains(&"h0.northwind.test".to_string()));
    }

    #[test]
    fn rolls_a_tab_back_to_asleep_when_its_webview_would_not_close() {
        let registry = BrowserRegistry::default();
        open(&registry, "a", "harborline", false);
        open(&registry, "b", "harborline", true);
        assert!(registry.mark_closed("a").is_some());
        assert_eq!(registry.mark_closed("a"), None);
        let back = registry.reopen_asleep("a").expect("tab is closed");
        assert_eq!(back.state, TabState::Asleep);
        assert_eq!(back.hidden_since_ms, Some(1_000));
        assert_eq!(registry.expired(1_000 + LIMIT_MS, LIMIT_MS), vec!["a"]);
        assert_eq!(registry.reopen_asleep("a"), None);
        assert_eq!(registry.reopen_asleep("b"), None);
        assert_eq!(registry.reopen_asleep("gone"), None);
    }

    #[test]
    fn leaves_a_closed_tab_closed_when_it_is_shown_or_hidden() {
        let registry = BrowserRegistry::default();
        open(&registry, "a", "harborline", false);
        registry.mark_closed("a");
        let shown = registry.set_shown("a", true, 2_000).expect("tab exists");
        assert_eq!(shown.state, TabState::Closed);
        assert!(!shown.is_shown);
    }

    #[test]
    fn remembers_the_last_place_of_a_tab() {
        let registry = BrowserRegistry::default();
        open(&registry, "a", "harborline", true);
        let moved = Rect {
            position: LogicalPosition::new(10.0, 20.0).into(),
            size: LogicalSize::new(300.0, 400.0).into(),
        };
        registry.set_rect("a", moved);
        assert_eq!(
            format!("{:?}", registry.rect_of("a")),
            format!("{:?}", Some(moved))
        );
        assert!(registry.rect_of("gone").is_none());
    }

    #[test]
    fn keeps_a_page_live_under_a_drag_cover_and_shows_it_at_the_release_place() {
        let registry = BrowserRegistry::default();
        for id in ["a", "b", "c", "d"] {
            open(&registry, id, "harborline", true);
        }
        hide_at(&registry, "a", 1_000);
        assert!(registry.over_cap("main", 4).is_empty());
        let released = Rect {
            position: LogicalPosition::new(1020.0, 96.0).into(),
            size: LogicalSize::new(420.0, 360.0).into(),
        };
        registry.set_rect("a", released);
        let shown = registry.set_shown("a", true, 1_200).expect("tab exists");
        assert_eq!(shown.state, TabState::Live);
        assert!(shown.is_shown);
        assert_eq!(
            format!("{:?}", registry.rect_of("a")),
            format!("{:?}", Some(released))
        );
    }

    #[test]
    fn wire_shape_tab_facts() {
        assert_wire_value(
            &TabFacts {
                id: "a".to_string(),
                session_id: "harborline".to_string(),
                url: "https://example.com/".to_string(),
                title: "Example Domain".to_string(),
                state: TabState::Asleep,
                is_shown: false,
                hidden_since_ms: Some(3_000),
                opener_id: Some("b".to_string()),
                is_passkey_blocked: true,
                passkey_ask: Some(PasskeyAsk::Choose {
                    site: "harborline.test".to_string(),
                    accounts: vec![PasskeyAccount {
                        credential_id: "b25l".to_string(),
                        name: "dana@harborline.test".to_string(),
                        created_ms: 1_800_000_000_000,
                    }],
                }),
                passkey_offer: Some(crate::browser::passkey_offer::OFFER),
            },
            json!({
                "id": "a",
                "sessionId": "harborline",
                "url": "https://example.com/",
                "title": "Example Domain",
                "state": "asleep",
                "isShown": false,
                "hiddenSinceMs": 3000,
                "openerId": "b",
                "isPasskeyBlocked": true,
                "passkeyAsk": {
                    "kind": "choose",
                    "site": "harborline.test",
                    "accounts": [{
                        "credentialId": "b25l",
                        "name": "dana@harborline.test",
                        "createdMs": 1_800_000_000_000_i64,
                    }],
                },
                "passkeyOffer": {
                    "site": "google.com",
                    "url": "https://myaccount.google.com/signinoptions/passkeys",
                },
            }),
        );
    }

    #[test]
    fn a_tab_with_no_passkey_ask_sends_no_ask_and_a_missing_one_sends_its_kind() {
        let registry = BrowserRegistry::default();
        open(&registry, "a", "harborline", true);
        let quiet = serde_json::to_value(registry.facts("a").expect("tab exists")).unwrap();
        assert!(quiet.get("passkeyAsk").is_none());
        assert!(quiet.get("passkeyOffer").is_none());
        let asked = registry
            .set_passkey_ask("a", Some(PasskeyAsk::Missing { is_waiting: true }))
            .expect("tab exists");
        assert_eq!(
            serde_json::to_value(asked).unwrap()["passkeyAsk"],
            json!({ "kind": "missing", "isWaiting": true })
        );
        let repeated = registry
            .set_passkey_ask("a", Some(PasskeyAsk::Repeated))
            .expect("tab exists");
        assert_eq!(
            serde_json::to_value(repeated).unwrap()["passkeyAsk"],
            json!({ "kind": "repeated" })
        );
        let site = "harborline.test".to_string();
        let touched = registry
            .set_passkey_ask("a", Some(PasskeyAsk::Touch { site }))
            .expect("tab exists");
        assert_eq!(
            serde_json::to_value(touched).unwrap()["passkeyAsk"],
            json!({ "kind": "touch", "site": "harborline.test" })
        );
        let unsupported = PasskeyAsk::Unsupported { is_waiting: true };
        let blocked = registry
            .set_passkey_ask("a", Some(unsupported))
            .expect("tab exists");
        assert_eq!(
            serde_json::to_value(blocked).unwrap()["passkeyAsk"],
            json!({ "kind": "unsupported", "isWaiting": true })
        );
        let soon = registry
            .set_passkey_ask("a", Some(PasskeyAsk::TooSoon))
            .expect("tab exists");
        assert_eq!(
            serde_json::to_value(soon).unwrap()["passkeyAsk"],
            json!({ "kind": "tooSoon" })
        );
    }

    #[test]
    fn clearing_a_passkey_drops_the_notice_and_the_ask_of_that_tab_only() {
        let registry = BrowserRegistry::default();
        open(&registry, "a", "harborline", true);
        open(&registry, "b", "harborline", true);
        for id in ["a", "b"] {
            registry.mark_passkey_blocked(id);
            registry.set_passkey_ask(id, Some(PasskeyAsk::Missing { is_waiting: true }));
        }
        let cleared = registry.clear_passkey("a").expect("tab exists");
        assert!(!cleared.is_passkey_blocked);
        assert_eq!(cleared.passkey_ask, None);
        let other = registry.facts("b").expect("tab exists");
        assert!(other.is_passkey_blocked);
        assert_eq!(
            other.passkey_ask,
            Some(PasskeyAsk::Missing { is_waiting: true })
        );
        assert_eq!(registry.clear_passkey("gone"), None);
    }
}
