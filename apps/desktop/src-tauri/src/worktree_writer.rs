use std::collections::{HashMap, HashSet};
use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::{Arc, Mutex, MutexGuard};
use std::time::{Duration, Instant};

use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Emitter, State};

pub const UNBOUND_LEASE_STEAL_AFTER: Duration = Duration::from_secs(120);
const PLACE_IN_LINE_KEPT: Duration = Duration::from_secs(180);

#[derive(Debug, Clone)]
pub struct LeaseHolder {
    id: String,
    token: String,
    run_id: Option<String>,
    has_exited: bool,
    granted_at: Instant,
}

#[derive(Debug, Clone)]
struct Waiter {
    id: String,
    asked_at: Instant,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum Asks {
    Once,
    InLine,
}

#[derive(Debug, Default)]
pub struct LeaseSlot {
    holder: Option<LeaseHolder>,
    waiters: Vec<Waiter>,
}

impl LeaseSlot {
    fn leave_line(&mut self, holder: &str) {
        self.waiters.retain(|waiting| waiting.id != holder);
    }

    fn is_used(&self) -> bool {
        self.holder.is_some() || !self.waiters.is_empty()
    }

    fn drop_expired_waiters(&mut self, now: Instant) {
        self.waiters
            .retain(|waiting| now.saturating_duration_since(waiting.asked_at) < PLACE_IN_LINE_KEPT);
    }
}

type LeaseMap = HashMap<String, LeaseSlot>;
pub type WriterLeaseRegistry = Arc<Mutex<LeaseMap>>;

#[derive(Default)]
pub struct WriterLeases(pub WriterLeaseRegistry);

impl WriterLeases {
    pub fn new() -> Self {
        Self::default()
    }
}

static NEXT_TOKEN: AtomicU64 = AtomicU64::new(1);

fn next_token() -> String {
    NEXT_TOKEN.fetch_add(1, Ordering::Relaxed).to_string()
}

fn lock(registry: &WriterLeaseRegistry) -> MutexGuard<'_, LeaseMap> {
    registry
        .lock()
        .unwrap_or_else(|poisoned| poisoned.into_inner())
}

#[derive(Debug, Serialize, Clone, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct WriterLeaseStatus {
    pub path: String,
    pub holder: Option<String>,
    pub token: Option<String>,
    pub run_id: Option<String>,
    pub is_granted: bool,
    pub has_exited: bool,
    pub waiting: Vec<String>,
}

#[derive(Debug, Serialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct WriterLeaseEvent {
    pub path: String,
    pub holder: String,
    pub reason: &'static str,
}

pub const EVENT_NAME: &str = "worktree_writer_event";

#[derive(Debug, Deserialize, Clone, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct WriteSetBindingEntry {
    pub path: String,
    pub token: String,
}

#[derive(Debug, Deserialize, Clone, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct WriteSetBinding {
    pub holder: String,
    pub entries: Vec<WriteSetBindingEntry>,
}

#[derive(Debug, Serialize, Deserialize, Clone, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct WriteSetEntry {
    pub path: String,
    pub token: Option<String>,
}

#[derive(Debug, Serialize, Clone, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct WriteSetStatus {
    pub is_granted: bool,
    pub entries: Vec<WriteSetEntry>,
    pub blocked_path: Option<String>,
    pub blocked_by: Option<String>,
}

fn status_of(path: &str, slot: Option<&LeaseSlot>, is_granted: bool) -> WriterLeaseStatus {
    let holder = slot.and_then(|entry| entry.holder.as_ref());
    WriterLeaseStatus {
        path: path.to_string(),
        holder: holder.map(|entry| entry.id.clone()),
        token: holder
            .filter(|_| is_granted)
            .map(|entry| entry.token.clone()),
        run_id: holder.and_then(|entry| entry.run_id.clone()),
        is_granted,
        has_exited: holder.map(|entry| entry.has_exited).unwrap_or(false),
        waiting: slot
            .map(|entry| entry.waiters.iter().map(|one| one.id.clone()).collect())
            .unwrap_or_default(),
    }
}

fn is_abandoned_before_spawn(current: &LeaseHolder, now: Instant) -> bool {
    current.run_id.is_none()
        && now.saturating_duration_since(current.granted_at) >= UNBOUND_LEASE_STEAL_AFTER
}

fn lease_key(path: &str) -> String {
    crate::util::native_path::canonicalize(path)
        .map(|resolved| resolved.to_string_lossy().into_owned())
        .unwrap_or_else(|_| path.to_string())
}

pub fn acquire_lease(
    registry: &WriterLeaseRegistry,
    path: &str,
    holder: &str,
    token: Option<&str>,
) -> WriterLeaseStatus {
    let map = &mut lock(registry);
    acquire_at(
        map,
        &lease_key(path),
        holder,
        token,
        Instant::now(),
        Asks::Once,
    )
}

pub fn acquire_lease_in_line(
    registry: &WriterLeaseRegistry,
    path: &str,
    holder: &str,
    token: Option<&str>,
) -> WriterLeaseStatus {
    let map = &mut lock(registry);
    acquire_at(
        map,
        &lease_key(path),
        holder,
        token,
        Instant::now(),
        Asks::InLine,
    )
}

pub fn live_holder(registry: &WriterLeaseRegistry, path: &str) -> Option<String> {
    let now = Instant::now();
    lock(registry)
        .get(&lease_key(path))
        .and_then(|slot| slot.holder.as_ref())
        .filter(|holder| !holder.has_exited && !is_abandoned_before_spawn(holder, now))
        .map(|holder| holder.id.clone())
}

pub fn release_lease(
    registry: &WriterLeaseRegistry,
    path: &str,
    holder: &str,
    token: Option<&str>,
) -> (WriterLeaseStatus, bool) {
    release_in(&mut lock(registry), &lease_key(path), holder, token)
}

pub fn cancel_lease(registry: &WriterLeaseRegistry, path: &str, holder: &str) -> WriterLeaseStatus {
    cancel_in(&mut lock(registry), &lease_key(path), holder)
}

pub fn abandon_lease(
    registry: &WriterLeaseRegistry,
    path: &str,
    holder: &str,
) -> (WriterLeaseStatus, bool) {
    abandon_in(&mut lock(registry), &lease_key(path), holder)
}

pub fn lease_status(registry: &WriterLeaseRegistry, path: &str) -> WriterLeaseStatus {
    let key = lease_key(path);
    let map = lock(registry);
    status_of(&key, map.get(&key), false)
}

pub fn holds_lease(registry: &WriterLeaseRegistry, path: &str, holder: &str, token: &str) -> bool {
    holds_in(&lock(registry), &lease_key(path), holder, token)
}

fn holds_in(map: &LeaseMap, path: &str, holder: &str, token: &str) -> bool {
    map.get(path)
        .and_then(|slot| slot.holder.as_ref())
        .map(|current| current.id == holder && current.token == token && !current.has_exited)
        .unwrap_or(false)
}

pub fn is_lease_live(registry: &WriterLeaseRegistry, path: &str) -> bool {
    is_lease_live_at(&lock(registry), &lease_key(path), Instant::now())
}

fn is_lease_live_at(map: &LeaseMap, path: &str, now: Instant) -> bool {
    map.get(path)
        .and_then(|slot| slot.holder.as_ref())
        .map(|holder| !holder.has_exited && !is_abandoned_before_spawn(holder, now))
        .unwrap_or(false)
}

fn acquire_at(
    map: &mut LeaseMap,
    path: &str,
    holder: &str,
    token: Option<&str>,
    now: Instant,
    asks: Asks,
) -> WriterLeaseStatus {
    let slot = map.entry(path.to_string()).or_default();
    slot.drop_expired_waiters(now);
    let is_same_id = slot
        .holder
        .as_ref()
        .map(|current| current.id == holder)
        .unwrap_or(false);
    let is_stealable = slot
        .holder
        .as_ref()
        .map(|current| is_abandoned_before_spawn(current, now))
        .unwrap_or(false);
    let is_free = match slot.holder.as_ref() {
        None => true,
        Some(current) => {
            current.has_exited
                || is_stealable
                || (current.id == holder && token == Some(current.token.as_str()))
        }
    };
    let is_next = slot
        .waiters
        .first()
        .map(|waiting| waiting.id == holder)
        .unwrap_or(true);
    let is_reentrant = slot.holder.as_ref().is_some_and(|current| {
        current.id == holder
            && token == Some(current.token.as_str())
            && !current.has_exited
            && !is_stealable
    });
    if is_reentrant || (is_free && is_next) {
        slot.leave_line(holder);
        let kept = match slot.holder.take() {
            Some(current) if current.id == holder && !current.has_exited && !is_stealable => {
                Some(current)
            }
            _ => None,
        };
        slot.holder = Some(kept.unwrap_or(LeaseHolder {
            id: holder.to_string(),
            token: next_token(),
            run_id: None,
            has_exited: false,
            granted_at: now,
        }));
        return status_of(path, map.get(path), true);
    }
    if asks == Asks::InLine && !is_same_id {
        match slot.waiters.iter_mut().find(|waiting| waiting.id == holder) {
            Some(waiting) => waiting.asked_at = now,
            None => slot.waiters.push(Waiter {
                id: holder.to_string(),
                asked_at: now,
            }),
        }
    }
    if slot.holder.is_none() && slot.waiters.is_empty() {
        map.remove(path);
    }
    status_of(path, map.get(path), false)
}

#[cfg(test)]
fn acquire_in(
    map: &mut LeaseMap,
    path: &str,
    holder: &str,
    token: Option<&str>,
) -> WriterLeaseStatus {
    acquire_at(map, path, holder, token, Instant::now(), Asks::InLine)
}

fn release_in(
    map: &mut LeaseMap,
    path: &str,
    holder: &str,
    token: Option<&str>,
) -> (WriterLeaseStatus, bool) {
    let Some(slot) = map.get_mut(path) else {
        return (status_of(path, None, false), false);
    };
    slot.leave_line(holder);
    let owns = slot
        .holder
        .as_ref()
        .map(|current| {
            current.id == holder && token.map(|value| value == current.token).unwrap_or(false)
        })
        .unwrap_or(false);
    if owns {
        slot.holder = None;
    }
    let is_empty = slot.holder.is_none() && slot.waiters.is_empty();
    if is_empty {
        map.remove(path);
    }
    (status_of(path, map.get(path), false), owns)
}

fn cancel_in(map: &mut LeaseMap, path: &str, holder: &str) -> WriterLeaseStatus {
    let Some(slot) = map.get_mut(path) else {
        return status_of(path, None, false);
    };
    slot.leave_line(holder);
    if slot.holder.is_none() && slot.waiters.is_empty() {
        map.remove(path);
    }
    status_of(path, map.get(path), false)
}

fn abandon_in(map: &mut LeaseMap, path: &str, holder: &str) -> (WriterLeaseStatus, bool) {
    let Some(slot) = map.get_mut(path) else {
        return (status_of(path, None, false), false);
    };
    slot.leave_line(holder);
    let owns = slot
        .holder
        .as_ref()
        .map(|current| current.id == holder)
        .unwrap_or(false);
    if owns {
        slot.holder = None;
    }
    if slot.holder.is_none() && slot.waiters.is_empty() {
        map.remove(path);
    }
    (status_of(path, map.get(path), false), owns)
}

fn canonical_keys(paths: &[String]) -> Vec<String> {
    let mut keys: Vec<String> = paths.iter().map(|path| lease_key(path)).collect();
    keys.sort();
    keys.dedup();
    keys
}

fn blocker_at(map: &LeaseMap, key: &str, holder: &str, now: Instant) -> Option<String> {
    let slot = map.get(key)?;
    if let Some(current) = slot.holder.as_ref() {
        let is_free = current.has_exited || is_abandoned_before_spawn(current, now);
        if !is_free {
            return Some(current.id.clone());
        }
    }
    slot.waiters
        .iter()
        .find(|waiting| now.saturating_duration_since(waiting.asked_at) < PLACE_IN_LINE_KEPT)
        .filter(|waiting| waiting.id != holder)
        .map(|waiting| waiting.id.clone())
}

fn release_all(map: &mut LeaseMap, entries: &[WriteSetEntry], holder: &str) -> Vec<String> {
    let mut released = Vec::new();
    for entry in entries {
        let (_, owns) = release_in(map, &entry.path, holder, entry.token.as_deref());
        if owns {
            released.push(entry.path.clone());
        }
    }
    released
}

fn take_place_in_line(map: &mut LeaseMap, keys: &[String], holder: &str, now: Instant) {
    map.retain(|_, slot| {
        slot.drop_expired_waiters(now);
        slot.is_used()
    });
    let held: HashSet<&String> = map
        .iter()
        .filter(|(_, slot)| slot.waiters.iter().any(|waiting| waiting.id == holder))
        .map(|(key, _)| key)
        .collect();
    let is_same_line = held.len() == keys.len() && keys.iter().all(|key| held.contains(key));
    if !is_same_line {
        leave_every_line(map, holder);
    }
    for key in keys {
        let slot = map.entry(key.clone()).or_default();
        match slot.waiters.iter_mut().find(|waiting| waiting.id == holder) {
            Some(waiting) => waiting.asked_at = now,
            None => slot.waiters.push(Waiter {
                id: holder.to_string(),
                asked_at: now,
            }),
        }
    }
}

fn leave_every_line(map: &mut LeaseMap, holder: &str) {
    map.retain(|_, slot| {
        slot.leave_line(holder);
        slot.is_used()
    });
}

fn acquire_write_set_at(
    map: &mut LeaseMap,
    paths: &[String],
    holder: &str,
    now: Instant,
    asks: Asks,
) -> WriteSetStatus {
    let keys = canonical_keys(paths);
    if asks == Asks::InLine {
        take_place_in_line(map, &keys, holder, now);
    }
    for key in &keys {
        if let Some(blocker) = blocker_at(map, key, holder, now) {
            return WriteSetStatus {
                is_granted: false,
                entries: Vec::new(),
                blocked_path: Some(key.clone()),
                blocked_by: Some(blocker),
            };
        }
    }
    let mut granted: Vec<WriteSetEntry> = Vec::new();
    for key in &keys {
        let status = acquire_at(map, key, holder, None, now, Asks::Once);
        if !status.is_granted {
            release_all(map, &granted, holder);
            return WriteSetStatus {
                is_granted: false,
                entries: Vec::new(),
                blocked_path: Some(key.clone()),
                blocked_by: status.holder,
            };
        }
        granted.push(WriteSetEntry {
            path: key.clone(),
            token: status.token,
        });
    }
    WriteSetStatus {
        is_granted: true,
        entries: granted,
        blocked_path: None,
        blocked_by: None,
    }
}

pub fn acquire_write_set(
    registry: &WriterLeaseRegistry,
    paths: &[String],
    holder: &str,
) -> WriteSetStatus {
    acquire_write_set_at(
        &mut lock(registry),
        paths,
        holder,
        Instant::now(),
        Asks::Once,
    )
}

pub fn acquire_write_set_in_line(
    registry: &WriterLeaseRegistry,
    paths: &[String],
    holder: &str,
) -> WriteSetStatus {
    acquire_write_set_at(
        &mut lock(registry),
        paths,
        holder,
        Instant::now(),
        Asks::InLine,
    )
}

fn renew_write_set_at(
    map: &mut LeaseMap,
    entries: &[WriteSetEntry],
    holder: &str,
    now: Instant,
) -> bool {
    let is_held = !entries.is_empty()
        && entries.iter().all(|entry| {
            entry
                .token
                .as_deref()
                .is_some_and(|token| holds_in(map, &entry.path, holder, token))
        });
    if !is_held {
        return false;
    }
    for entry in entries {
        if let Some(current) = map
            .get_mut(&entry.path)
            .and_then(|slot| slot.holder.as_mut())
        {
            current.granted_at = now;
        }
    }
    true
}

pub fn renew_write_set(
    registry: &WriterLeaseRegistry,
    entries: &[WriteSetEntry],
    holder: &str,
) -> bool {
    renew_write_set_at(&mut lock(registry), entries, holder, Instant::now())
}

pub fn release_write_set(
    registry: &WriterLeaseRegistry,
    entries: &[WriteSetEntry],
    holder: &str,
) -> Vec<String> {
    let keyed: Vec<WriteSetEntry> = entries
        .iter()
        .map(|entry| WriteSetEntry {
            path: lease_key(&entry.path),
            token: entry.token.clone(),
        })
        .collect();
    release_all(&mut lock(registry), &keyed, holder)
}

fn bind_run_in(map: &mut LeaseMap, path: &str, holder: &str, token: &str, run_id: &str) -> bool {
    let Some(current) = map.get_mut(path).and_then(|slot| slot.holder.as_mut()) else {
        return false;
    };
    if current.id != holder
        || current.token != token
        || current.has_exited
        || current.run_id.is_some()
    {
        return false;
    }
    current.run_id = Some(run_id.to_string());
    true
}

fn mark_exited_in(map: &mut LeaseMap, path: &str, holder: &str, token: &str) -> bool {
    let Some(current) = map.get_mut(path).and_then(|slot| slot.holder.as_mut()) else {
        return false;
    };
    if current.id != holder || current.token != token {
        return false;
    }
    current.has_exited = true;
    true
}

pub(crate) fn emit_lease_event(app: &AppHandle, path: &str, holder: &str, reason: &'static str) {
    let _ = app.emit(
        EVENT_NAME,
        WriterLeaseEvent {
            path: path.to_string(),
            holder: holder.to_string(),
            reason,
        },
    );
}

pub struct RunLeaseGuard {
    registry: WriterLeaseRegistry,
    holder: String,
    entries: Vec<(String, String)>,
    on_exit: Box<dyn Fn(&str) + Send>,
}

impl RunLeaseGuard {
    pub fn bind(
        registry: &WriterLeaseRegistry,
        path: &str,
        holder: &str,
        token: &str,
        run_id: &str,
        on_exit: impl Fn(&str) + Send + 'static,
    ) -> Option<Self> {
        let entry = WriteSetBindingEntry {
            path: path.to_string(),
            token: token.to_string(),
        };
        Self::bind_set(registry, holder, &[entry], run_id, on_exit)
    }

    pub fn bind_set(
        registry: &WriterLeaseRegistry,
        holder: &str,
        entries: &[WriteSetBindingEntry],
        run_id: &str,
        on_exit: impl Fn(&str) + Send + 'static,
    ) -> Option<Self> {
        let mut bound: Vec<(String, String)> = Vec::new();
        let mut guard = Self {
            registry: Arc::clone(registry),
            holder: holder.to_string(),
            entries: Vec::new(),
            on_exit: Box::new(on_exit),
        };
        for entry in entries {
            let key = lease_key(&entry.path);
            if !bind_run_in(&mut lock(registry), &key, holder, &entry.token, run_id) {
                guard.entries = bound;
                return None;
            }
            bound.push((key, entry.token.clone()));
        }
        guard.entries = bound;
        Some(guard)
    }
}

impl Drop for RunLeaseGuard {
    fn drop(&mut self) {
        for (path, token) in &self.entries {
            let marked = mark_exited_in(&mut lock(&self.registry), path, &self.holder, token);
            if marked {
                (self.on_exit)(path);
            }
        }
    }
}

#[tauri::command]
pub fn worktree_writer_acquire(
    state: State<'_, WriterLeases>,
    path: String,
    holder: String,
    token: Option<String>,
    is_in_line: Option<bool>,
) -> WriterLeaseStatus {
    match is_in_line {
        Some(true) => acquire_lease_in_line(&state.0, &path, &holder, token.as_deref()),
        _ => acquire_lease(&state.0, &path, &holder, token.as_deref()),
    }
}

#[tauri::command]
pub fn worktree_writer_release(
    app: AppHandle,
    state: State<'_, WriterLeases>,
    path: String,
    holder: String,
    token: Option<String>,
) -> WriterLeaseStatus {
    let (status, released) = release_lease(&state.0, &path, &holder, token.as_deref());
    if released {
        emit_lease_event(&app, &path, &holder, "released");
    }
    status
}

#[tauri::command]
pub fn worktree_writer_cancel(
    state: State<'_, WriterLeases>,
    path: String,
    holder: String,
) -> WriterLeaseStatus {
    cancel_lease(&state.0, &path, &holder)
}

#[tauri::command]
pub fn worktree_writer_abandon(
    app: AppHandle,
    state: State<'_, WriterLeases>,
    path: String,
    holder: String,
) -> WriterLeaseStatus {
    let (status, released) = abandon_lease(&state.0, &path, &holder);
    if released {
        emit_lease_event(&app, &path, &holder, "abandoned");
    }
    status
}

#[tauri::command]
pub fn worktree_write_set_acquire(
    state: State<'_, WriterLeases>,
    paths: Vec<String>,
    holder: String,
    is_in_line: Option<bool>,
) -> WriteSetStatus {
    match is_in_line {
        Some(true) => acquire_write_set_in_line(&state.0, &paths, &holder),
        _ => acquire_write_set(&state.0, &paths, &holder),
    }
}

#[tauri::command]
pub async fn worktree_write_set_cancel(
    state: State<'_, WriterLeases>,
    holder: String,
) -> Result<(), String> {
    leave_every_line(&mut lock(&state.0), &holder);
    Ok(())
}

#[tauri::command]
pub async fn worktree_write_set_renew(
    state: State<'_, WriterLeases>,
    entries: Vec<WriteSetEntry>,
    holder: String,
) -> Result<bool, String> {
    Ok(renew_write_set(&state.0, &entries, &holder))
}

#[tauri::command]
pub fn worktree_write_set_release(
    app: AppHandle,
    state: State<'_, WriterLeases>,
    entries: Vec<WriteSetEntry>,
    holder: String,
) -> Vec<String> {
    let released = release_write_set(&state.0, &entries, &holder);
    for path in &released {
        emit_lease_event(&app, path, &holder, "released");
    }
    released
}

#[tauri::command]
pub fn worktree_writer_status(state: State<'_, WriterLeases>, path: String) -> WriterLeaseStatus {
    lease_status(&state.0, &path)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn granted_token(status: &WriterLeaseStatus) -> String {
        status.token.clone().expect("granted lease carries a token")
    }

    #[test]
    fn acquire_grants_a_free_worktree() {
        let mut map = LeaseMap::new();
        let status = acquire_in(&mut map, "/repo/one", "attempt-a", None);
        assert!(status.is_granted);
        assert_eq!(status.holder.as_deref(), Some("attempt-a"));
        assert!(status.waiting.is_empty());
        assert!(status.token.is_some());
    }

    #[test]
    fn acquire_denies_a_second_holder_and_queues_it() {
        let mut map = LeaseMap::new();
        acquire_in(&mut map, "/repo/one", "attempt-a", None);
        let status = acquire_in(&mut map, "/repo/one", "attempt-b", None);
        assert!(!status.is_granted);
        assert_eq!(status.holder.as_deref(), Some("attempt-a"));
        assert_eq!(status.waiting, vec!["attempt-b".to_string()]);
        assert_eq!(status.token, None);
    }

    #[test]
    fn acquire_is_idempotent_for_the_token_the_holder_was_given() {
        let mut map = LeaseMap::new();
        let first = acquire_in(&mut map, "/repo/one", "attempt-a", None);
        let token = granted_token(&first);
        let status = acquire_in(&mut map, "/repo/one", "attempt-a", Some(&token));
        assert!(status.is_granted);
        assert_eq!(granted_token(&status), token);
        assert!(status.waiting.is_empty());
    }

    #[test]
    fn acquire_is_idempotent_for_the_holder_while_another_attempt_is_queued() {
        let mut map = LeaseMap::new();
        let first = acquire_in(&mut map, "/repo/one", "attempt-a", None);
        let token = granted_token(&first);
        let queued = acquire_in(&mut map, "/repo/one", "attempt-b", None);
        assert!(!queued.is_granted);

        let again = acquire_in(&mut map, "/repo/one", "attempt-a", Some(&token));

        assert!(again.is_granted);
        assert_eq!(granted_token(&again), token);
        assert_eq!(again.holder.as_deref(), Some("attempt-a"));
        assert_eq!(again.waiting, vec!["attempt-b".to_string()]);
    }

    #[test]
    fn a_queued_attempt_still_waits_for_its_turn_after_the_holder_re_acquires() {
        let mut map = LeaseMap::new();
        let first = acquire_in(&mut map, "/repo/one", "attempt-a", None);
        let token = granted_token(&first);
        acquire_in(&mut map, "/repo/one", "attempt-b", None);
        acquire_in(&mut map, "/repo/one", "attempt-a", Some(&token));

        let (_, was_released) = release_in(&mut map, "/repo/one", "attempt-a", Some(&token));
        let next = acquire_in(&mut map, "/repo/one", "attempt-b", None);

        assert!(was_released);
        assert!(next.is_granted);
        assert_eq!(next.holder.as_deref(), Some("attempt-b"));
    }

    #[test]
    fn acquire_refuses_a_second_window_holding_the_same_id_without_the_token() {
        let mut map = LeaseMap::new();
        let first = acquire_in(&mut map, "/repo/one", "agent-1", None);
        let token = map["/repo/one"].holder.as_ref().unwrap().token.clone();
        bind_run_in(&mut map, "/repo/one", "agent-1", &token, "run-1");
        let second = acquire_in(&mut map, "/repo/one", "agent-1", None);
        assert!(!second.is_granted);
        assert!(second.waiting.is_empty());
        let stale = acquire_in(&mut map, "/repo/one", "agent-1", Some("not-the-token"));
        assert!(!stale.is_granted);
        let again = acquire_in(
            &mut map,
            "/repo/one",
            "agent-1",
            Some(&granted_token(&first)),
        );
        assert!(again.is_granted);
        assert_eq!(again.run_id.as_deref(), Some("run-1"));
    }

    #[test]
    fn distinct_worktrees_are_independent() {
        let mut map = LeaseMap::new();
        let first = acquire_in(&mut map, "/repo/one", "attempt-a", None);
        let second = acquire_in(&mut map, "/repo/two", "attempt-b", None);
        assert!(first.is_granted);
        assert!(second.is_granted);
    }

    #[test]
    fn waiters_keep_their_arrival_order() {
        let mut map = LeaseMap::new();
        acquire_in(&mut map, "/repo/one", "attempt-a", None);
        acquire_in(&mut map, "/repo/one", "attempt-b", None);
        acquire_in(&mut map, "/repo/one", "attempt-c", None);
        acquire_in(&mut map, "/repo/one", "attempt-b", None);
        let status = acquire_in(&mut map, "/repo/one", "attempt-c", None);
        assert_eq!(
            status.waiting,
            vec!["attempt-b".to_string(), "attempt-c".to_string()]
        );
    }

    #[test]
    fn release_hands_the_worktree_to_the_first_waiter() {
        let mut map = LeaseMap::new();
        let first = acquire_in(&mut map, "/repo/one", "attempt-a", None);
        acquire_in(&mut map, "/repo/one", "attempt-b", None);
        acquire_in(&mut map, "/repo/one", "attempt-c", None);
        let (_, released) = release_in(
            &mut map,
            "/repo/one",
            "attempt-a",
            Some(&granted_token(&first)),
        );
        assert!(released);
        let denied = acquire_in(&mut map, "/repo/one", "attempt-c", None);
        assert!(!denied.is_granted);
        let granted = acquire_in(&mut map, "/repo/one", "attempt-b", None);
        assert!(granted.is_granted);
        assert_eq!(granted.waiting, vec!["attempt-c".to_string()]);
    }

    #[test]
    fn releasing_a_waiter_frees_the_worktree_for_the_next_one() {
        let mut map = LeaseMap::new();
        let first = acquire_in(&mut map, "/repo/one", "attempt-a", None);
        acquire_in(&mut map, "/repo/one", "attempt-b", None);
        acquire_in(&mut map, "/repo/one", "attempt-c", None);
        cancel_in(&mut map, "/repo/one", "attempt-b");
        let (_, released) = release_in(
            &mut map,
            "/repo/one",
            "attempt-a",
            Some(&granted_token(&first)),
        );
        assert!(released);
        let granted = acquire_in(&mut map, "/repo/one", "attempt-c", None);
        assert!(granted.is_granted);
    }

    #[test]
    fn release_from_a_waiter_only_cancels_its_wait() {
        let mut map = LeaseMap::new();
        acquire_in(&mut map, "/repo/one", "attempt-a", None);
        let second = acquire_in(&mut map, "/repo/one", "attempt-b", None);
        let (status, released) =
            release_in(&mut map, "/repo/one", "attempt-b", second.token.as_deref());
        assert!(!released);
        assert_eq!(status.holder.as_deref(), Some("attempt-a"));
        assert!(status.waiting.is_empty());
    }

    #[test]
    fn release_from_a_stale_holder_keeps_the_current_one() {
        let mut map = LeaseMap::new();
        let first = acquire_in(&mut map, "/repo/one", "attempt-a", None);
        let stale = granted_token(&first);
        let (_, released) = release_in(&mut map, "/repo/one", "attempt-a", Some(&stale));
        assert!(released);
        acquire_in(&mut map, "/repo/one", "attempt-b", None);
        let (status, released_again) = release_in(&mut map, "/repo/one", "attempt-a", Some(&stale));
        assert!(!released_again);
        assert_eq!(status.holder.as_deref(), Some("attempt-b"));
    }

    #[test]
    fn a_release_without_a_token_never_unseats_the_holder() {
        let mut map = LeaseMap::new();
        acquire_in(&mut map, "/repo/one", "agent-1", None);
        let token = map["/repo/one"].holder.as_ref().unwrap().token.clone();
        bind_run_in(&mut map, "/repo/one", "agent-1", &token, "run-1");
        let (status, released) = release_in(&mut map, "/repo/one", "agent-1", None);
        assert!(!released);
        assert_eq!(status.holder.as_deref(), Some("agent-1"));
        let denied = acquire_in(&mut map, "/repo/one", "agent-2", None);
        assert!(!denied.is_granted);
        assert_eq!(denied.holder.as_deref(), Some("agent-1"));
    }

    #[test]
    fn cancel_drops_a_wait_and_leaves_the_holder_in_place() {
        let mut map = LeaseMap::new();
        acquire_in(&mut map, "/repo/one", "agent-1", None);
        acquire_in(&mut map, "/repo/one", "agent-2", None);
        let status = cancel_in(&mut map, "/repo/one", "agent-2");
        assert_eq!(status.holder.as_deref(), Some("agent-1"));
        assert!(status.waiting.is_empty());
        let self_cancel = cancel_in(&mut map, "/repo/one", "agent-1");
        assert_eq!(self_cancel.holder.as_deref(), Some("agent-1"));
    }

    #[test]
    fn abandoning_a_holder_frees_the_worktree_for_the_next_one() {
        let mut map = LeaseMap::new();
        acquire_in(&mut map, "/repo/one", "agent-1", None);
        acquire_in(&mut map, "/repo/one", "agent-2", None);
        let (status, released) = abandon_in(&mut map, "/repo/one", "agent-1");
        assert!(released);
        assert_eq!(status.holder, None);
        let granted = acquire_in(&mut map, "/repo/one", "agent-2", None);
        assert!(granted.is_granted);
        let (_, released_again) = abandon_in(&mut map, "/repo/one", "agent-1");
        assert!(!released_again);
    }

    #[test]
    fn a_lease_that_never_bound_a_run_is_stolen_once_the_grace_runs_out() {
        let mut map = LeaseMap::new();
        let start = Instant::now();
        let first = acquire_at(&mut map, "/repo/one", "agent-1", None, start, Asks::InLine);
        assert!(first.is_granted);
        let early = acquire_at(
            &mut map,
            "/repo/one",
            "agent-2",
            None,
            start + UNBOUND_LEASE_STEAL_AFTER - Duration::from_secs(1),
            Asks::InLine,
        );
        assert!(!early.is_granted);
        let stolen = acquire_at(
            &mut map,
            "/repo/one",
            "agent-2",
            None,
            start + UNBOUND_LEASE_STEAL_AFTER,
            Asks::InLine,
        );
        assert!(stolen.is_granted);
        assert_eq!(stolen.holder.as_deref(), Some("agent-2"));
        assert_ne!(stolen.token, first.token);
    }

    #[test]
    fn a_lease_bound_to_a_run_is_never_stolen_however_long_it_runs() {
        let mut map = LeaseMap::new();
        let start = Instant::now();
        acquire_at(&mut map, "/repo/one", "agent-1", None, start, Asks::InLine);
        let token = map["/repo/one"].holder.as_ref().unwrap().token.clone();
        bind_run_in(&mut map, "/repo/one", "agent-1", &token, "run-1");
        let denied = acquire_at(
            &mut map,
            "/repo/one",
            "agent-2",
            None,
            start + UNBOUND_LEASE_STEAL_AFTER * 10,
            Asks::InLine,
        );
        assert!(!denied.is_granted);
        assert_eq!(denied.holder.as_deref(), Some("agent-1"));
    }

    #[test]
    fn a_window_that_lost_its_token_reclaims_its_own_stale_lease_with_a_fresh_one() {
        let mut map = LeaseMap::new();
        let start = Instant::now();
        let first = acquire_at(&mut map, "/repo/one", "agent-1", None, start, Asks::InLine);
        let reclaimed = acquire_at(
            &mut map,
            "/repo/one",
            "agent-1",
            None,
            start + UNBOUND_LEASE_STEAL_AFTER,
            Asks::InLine,
        );
        assert!(reclaimed.is_granted);
        assert_ne!(reclaimed.token, first.token);
        let (_, released) = release_in(
            &mut map,
            "/repo/one",
            "agent-1",
            Some(&granted_token(&first)),
        );
        assert!(!released);
        assert!(!bind_run_in(
            &mut map,
            "/repo/one",
            "agent-1",
            &granted_token(&first),
            "old-run"
        ));
        assert!(!mark_exited_in(
            &mut map,
            "/repo/one",
            "agent-1",
            &granted_token(&first)
        ));
    }

    #[test]
    fn an_orphaned_guard_cannot_mark_a_reclaimed_same_id_lease_exited() {
        let registry = WriterLeases::new().0;
        let first = acquire_in(&mut lock(&registry), "/repo/one", "agent-1", None);
        let old_guard = RunLeaseGuard::bind(
            &registry,
            "/repo/one",
            "agent-1",
            &granted_token(&first),
            "old-run",
            |_| {},
        )
        .unwrap();
        abandon_in(&mut lock(&registry), "/repo/one", "agent-1");
        let reclaimed = acquire_in(&mut lock(&registry), "/repo/one", "agent-1", None);
        let new_guard = RunLeaseGuard::bind(
            &registry,
            "/repo/one",
            "agent-1",
            &granted_token(&reclaimed),
            "new-run",
            |_| {},
        )
        .unwrap();
        drop(old_guard);
        let status = status_of("/repo/one", lock(&registry).get("/repo/one"), false);
        assert!(!status.has_exited);
        assert_eq!(status.run_id.as_deref(), Some("new-run"));
        assert!(!acquire_in(&mut lock(&registry), "/repo/one", "agent-2", None).is_granted);
        drop(new_guard);
        assert!(acquire_in(&mut lock(&registry), "/repo/one", "agent-2", None).is_granted);
    }

    #[test]
    fn binding_refuses_a_stolen_lease_and_preserves_the_new_run() {
        let mut map = LeaseMap::new();
        let start = Instant::now();
        let first = acquire_at(&mut map, "/repo/one", "agent-1", None, start, Asks::InLine);
        let stolen = acquire_at(
            &mut map,
            "/repo/one",
            "agent-2",
            None,
            start + UNBOUND_LEASE_STEAL_AFTER,
            Asks::InLine,
        );
        assert!(!bind_run_in(
            &mut map,
            "/repo/one",
            "agent-1",
            &granted_token(&first),
            "old-run"
        ));
        assert!(bind_run_in(
            &mut map,
            "/repo/one",
            "agent-2",
            &granted_token(&stolen),
            "new-run"
        ));
        assert!(!bind_run_in(
            &mut map,
            "/repo/one",
            "agent-2",
            &granted_token(&stolen),
            "duplicate-run"
        ));
        assert_eq!(
            status_of("/repo/one", map.get("/repo/one"), false)
                .run_id
                .as_deref(),
            Some("new-run")
        );
    }

    #[test]
    fn a_stolen_lease_outranks_a_waiter_that_arrived_first() {
        let mut map = LeaseMap::new();
        let start = Instant::now();
        acquire_at(&mut map, "/repo/one", "agent-1", None, start, Asks::InLine);
        acquire_at(&mut map, "/repo/one", "agent-2", None, start, Asks::InLine);
        let jumped = acquire_at(
            &mut map,
            "/repo/one",
            "agent-3",
            None,
            start + UNBOUND_LEASE_STEAL_AFTER,
            Asks::InLine,
        );
        assert!(!jumped.is_granted);
        let granted = acquire_at(
            &mut map,
            "/repo/one",
            "agent-2",
            None,
            start + UNBOUND_LEASE_STEAL_AFTER,
            Asks::InLine,
        );
        assert!(granted.is_granted);
    }

    #[test]
    fn release_with_a_stale_token_keeps_the_current_lease() {
        let mut map = LeaseMap::new();
        let first = acquire_in(&mut map, "/repo/one", "agent-1", None);
        let stale = granted_token(&first);
        release_in(&mut map, "/repo/one", "agent-1", Some(&stale));
        let second = acquire_in(&mut map, "/repo/one", "agent-1", None);
        assert!(second.is_granted);
        let (status, released) = release_in(&mut map, "/repo/one", "agent-1", Some(&stale));
        assert!(!released);
        assert_eq!(status.holder.as_deref(), Some("agent-1"));
    }

    #[test]
    fn an_exited_process_makes_the_lease_reclaimable() {
        let mut map = LeaseMap::new();
        acquire_in(&mut map, "/repo/one", "attempt-a", None);
        let token = map["/repo/one"].holder.as_ref().unwrap().token.clone();
        bind_run_in(&mut map, "/repo/one", "attempt-a", &token, "run-1");
        let blocked = acquire_in(&mut map, "/repo/one", "attempt-b", None);
        assert!(!blocked.is_granted);
        assert!(mark_exited_in(&mut map, "/repo/one", "attempt-a", &token));
        let status = acquire_in(&mut map, "/repo/one", "attempt-b", None);
        assert!(status.is_granted);
        assert_eq!(status.holder.as_deref(), Some("attempt-b"));
    }

    #[test]
    fn binding_a_run_requires_the_current_holder() {
        let mut map = LeaseMap::new();
        acquire_in(&mut map, "/repo/one", "attempt-a", None);
        let token = map["/repo/one"].holder.as_ref().unwrap().token.clone();
        bind_run_in(&mut map, "/repo/one", "attempt-b", &token, "run-1");
        assert!(!mark_exited_in(&mut map, "/repo/one", "attempt-b", &token));
        let stale = status_of("/repo/one", map.get("/repo/one"), false);
        assert!(!stale.has_exited);
        assert_eq!(stale.run_id, None);
        let token = map["/repo/one"].holder.as_ref().unwrap().token.clone();
        bind_run_in(&mut map, "/repo/one", "attempt-a", &token, "run-1");
        let bound = status_of("/repo/one", map.get("/repo/one"), false);
        assert_eq!(bound.run_id.as_deref(), Some("run-1"));
    }

    #[test]
    fn status_reports_a_free_worktree() {
        let map = LeaseMap::new();
        let status = status_of("/repo/one", map.get("/repo/one"), false);
        assert_eq!(status.holder, None);
        assert!(!status.is_granted);
        assert!(status.waiting.is_empty());
    }

    #[test]
    fn a_poisoned_registry_still_serves_the_lease() {
        let registry: WriterLeaseRegistry = Arc::new(Mutex::new(LeaseMap::new()));
        let poisoner = Arc::clone(&registry);
        let _ = std::thread::spawn(move || {
            let _guard = poisoner.lock().expect("fresh mutex");
            panic!("poison the registry");
        })
        .join();
        assert!(registry.is_poisoned());
        let status = acquire_in(&mut lock(&registry), "/repo/one", "agent-1", None);
        assert!(status.is_granted);
        let denied = acquire_in(&mut lock(&registry), "/repo/one", "agent-2", None);
        assert!(!denied.is_granted);
    }

    fn paths(values: &[&str]) -> Vec<String> {
        values.iter().map(|value| value.to_string()).collect()
    }

    fn token_of(status: &WriteSetStatus, path: &str) -> String {
        status
            .entries
            .iter()
            .find(|entry| entry.path == path)
            .and_then(|entry| entry.token.clone())
            .expect("entry carries a token")
    }

    #[test]
    fn a_write_set_grants_every_key_or_none() {
        let mut map = LeaseMap::new();
        let status = acquire_write_set_at(
            &mut map,
            &paths(&["/repo/one", "/repo/.git"]),
            "agent-1",
            Instant::now(),
            Asks::Once,
        );
        assert!(status.is_granted);
        assert_eq!(status.blocked_path, None);
        assert_eq!(
            status
                .entries
                .iter()
                .map(|entry| entry.path.as_str())
                .collect::<Vec<_>>(),
            vec!["/repo/.git", "/repo/one"]
        );
        assert!(status.entries.iter().all(|entry| entry.token.is_some()));
    }

    #[test]
    fn a_busy_key_denies_the_whole_set_and_leaves_the_free_keys_free() {
        let mut map = LeaseMap::new();
        acquire_in(&mut map, "/repo/two", "agent-1", None);
        let denied = acquire_write_set_at(
            &mut map,
            &paths(&["/repo/one", "/repo/two", "/repo/three"]),
            "agent-2",
            Instant::now(),
            Asks::Once,
        );
        assert!(!denied.is_granted);
        assert!(denied.entries.is_empty());
        assert_eq!(denied.blocked_path.as_deref(), Some("/repo/two"));
        assert_eq!(denied.blocked_by.as_deref(), Some("agent-1"));
        assert!(acquire_in(&mut map, "/repo/one", "agent-3", None).is_granted);
        assert!(acquire_in(&mut map, "/repo/three", "agent-4", None).is_granted);
        assert!(map["/repo/two"].waiters.is_empty());
    }

    #[test]
    fn a_failed_grant_rolls_back_the_keys_it_already_took() {
        let mut map = LeaseMap::new();
        let first = acquire_write_set_at(
            &mut map,
            &paths(&["/repo/one", "/repo/two"]),
            "agent-1",
            Instant::now(),
            Asks::Once,
        );
        let released = release_all(&mut map, &first.entries[..1], "agent-1");
        assert_eq!(released, vec!["/repo/one".to_string()]);
        assert!(acquire_in(&mut map, "/repo/one", "agent-2", None).is_granted);
        assert_eq!(
            map["/repo/two"]
                .holder
                .as_ref()
                .map(|holder| holder.id.as_str()),
            Some("agent-1")
        );
    }

    #[test]
    fn two_writers_on_different_worktrees_of_one_repo_serialize_on_the_git_directory() {
        let mut map = LeaseMap::new();
        let first = acquire_write_set_at(
            &mut map,
            &paths(&["/repo/wt-a", "/repo/.git"]),
            "agent-1",
            Instant::now(),
            Asks::Once,
        );
        assert!(first.is_granted);
        let second = acquire_write_set_at(
            &mut map,
            &paths(&["/repo/wt-b", "/repo/.git"]),
            "agent-2",
            Instant::now(),
            Asks::Once,
        );
        assert!(!second.is_granted);
        assert_eq!(second.blocked_path.as_deref(), Some("/repo/.git"));
        assert!(acquire_in(&mut map, "/repo/wt-b", "agent-3", None).is_granted);
    }

    #[test]
    fn a_writer_on_another_repo_is_not_held_up() {
        let mut map = LeaseMap::new();
        acquire_write_set_at(
            &mut map,
            &paths(&["/repo/wt-a", "/repo/.git"]),
            "agent-1",
            Instant::now(),
            Asks::Once,
        );
        let other = acquire_write_set_at(
            &mut map,
            &paths(&["/other/wt", "/other/.git"]),
            "agent-2",
            Instant::now(),
            Asks::Once,
        );
        assert!(other.is_granted);
    }

    #[test]
    fn the_order_and_duplicates_of_the_keys_do_not_change_the_set() {
        let mut map = LeaseMap::new();
        let status = acquire_write_set_at(
            &mut map,
            &paths(&["/repo/two", "/repo/one", "/repo/two"]),
            "agent-1",
            Instant::now(),
            Asks::Once,
        );
        assert_eq!(status.entries.len(), 2);
        assert_eq!(status.entries[0].path, "/repo/one");
        assert_eq!(status.entries[1].path, "/repo/two");
    }

    #[test]
    fn a_resolver_waiting_on_a_key_keeps_its_place_ahead_of_a_write_set() {
        let mut map = LeaseMap::new();
        acquire_in(&mut map, "/repo/one", "resolver-a", None);
        acquire_in(&mut map, "/repo/one", "resolver-b", None);
        let holder_token = map["/repo/one"].holder.as_ref().map(|h| h.token.clone());
        let (_, released) =
            release_in(&mut map, "/repo/one", "resolver-a", holder_token.as_deref());
        assert!(released);
        let denied = acquire_write_set_at(
            &mut map,
            &paths(&["/repo/one", "/repo/.git"]),
            "agent-1",
            Instant::now(),
            Asks::Once,
        );
        assert!(!denied.is_granted);
        assert_eq!(denied.blocked_by.as_deref(), Some("resolver-b"));
        assert!(acquire_in(&mut map, "/repo/one", "resolver-b", None).is_granted);
    }

    #[test]
    fn an_exited_run_frees_every_key_of_its_set() {
        let registry = WriterLeases::new().0;
        let granted = acquire_write_set(&registry, &paths(&["/repo/one", "/repo/.git"]), "agent-1");
        let entries: Vec<WriteSetBindingEntry> = granted
            .entries
            .iter()
            .map(|entry| WriteSetBindingEntry {
                path: entry.path.clone(),
                token: entry.token.clone().expect("token"),
            })
            .collect();
        let exited = Arc::new(Mutex::new(Vec::<String>::new()));
        let seen = Arc::clone(&exited);
        let guard = RunLeaseGuard::bind_set(&registry, "agent-1", &entries, "run-1", move |path| {
            seen.lock().expect("lock").push(path.to_string());
        })
        .expect("bound");
        let blocked = acquire_write_set(&registry, &paths(&["/repo/.git"]), "agent-2");
        assert!(!blocked.is_granted);
        drop(guard);
        let mut freed = exited.lock().expect("lock").clone();
        freed.sort();
        assert_eq!(
            freed,
            vec!["/repo/.git".to_string(), "/repo/one".to_string()]
        );
        assert!(
            acquire_write_set(&registry, &paths(&["/repo/one", "/repo/.git"]), "agent-2")
                .is_granted
        );
    }

    #[test]
    fn a_set_with_a_foreign_token_is_not_bound_and_frees_what_it_bound() {
        let registry = WriterLeases::new().0;
        let granted = acquire_write_set(&registry, &paths(&["/repo/one", "/repo/two"]), "agent-1");
        let entries = vec![
            WriteSetBindingEntry {
                path: "/repo/one".to_string(),
                token: token_of(&granted, "/repo/one"),
            },
            WriteSetBindingEntry {
                path: "/repo/two".to_string(),
                token: "not-the-token".to_string(),
            },
        ];
        let bound = RunLeaseGuard::bind_set(&registry, "agent-1", &entries, "run-1", |_| {});
        assert!(bound.is_none());
        assert!(acquire_write_set(&registry, &paths(&["/repo/one"]), "agent-2").is_granted);
    }

    #[test]
    fn releasing_a_set_releases_only_what_the_holder_owns() {
        let registry = WriterLeases::new().0;
        let granted = acquire_write_set(&registry, &paths(&["/repo/one", "/repo/two"]), "agent-1");
        let mut entries = granted.entries.clone();
        entries[1].token = Some("stale".to_string());
        let released = release_write_set(&registry, &entries, "agent-1");
        assert_eq!(released, vec!["/repo/one".to_string()]);
        assert!(acquire_write_set(&registry, &paths(&["/repo/one"]), "agent-2").is_granted);
        assert!(!acquire_write_set(&registry, &paths(&["/repo/two"]), "agent-2").is_granted);
        let again = release_write_set(&registry, &granted.entries, "agent-1");
        assert_eq!(again, vec!["/repo/two".to_string()]);
    }

    #[test]
    fn a_holder_that_never_bound_a_run_is_stolen_from_once_the_grace_runs_out() {
        let mut map = LeaseMap::new();
        let start = Instant::now();
        acquire_write_set_at(
            &mut map,
            &paths(&["/repo/one", "/repo/.git"]),
            "agent-1",
            start,
            Asks::Once,
        );
        let early = acquire_write_set_at(
            &mut map,
            &paths(&["/repo/.git"]),
            "agent-2",
            start + UNBOUND_LEASE_STEAL_AFTER - Duration::from_secs(1),
            Asks::Once,
        );
        assert!(!early.is_granted);
        let stolen = acquire_write_set_at(
            &mut map,
            &paths(&["/repo/.git"]),
            "agent-2",
            start + UNBOUND_LEASE_STEAL_AFTER,
            Asks::Once,
        );
        assert!(stolen.is_granted);
    }

    #[test]
    fn a_write_whose_window_went_away_does_not_hold_agents_back() {
        let registry = WriterLeases::new().0;
        let long_ago = Instant::now()
            .checked_sub(UNBOUND_LEASE_STEAL_AFTER * 2)
            .expect("the machine is up for four minutes");
        acquire_at(
            &mut lock(&registry),
            &lease_key("/repo/ledger-core"),
            "accept:candidate-1",
            None,
            long_ago,
            Asks::Once,
        );

        assert!(!is_lease_live(&registry, "/repo/ledger-core"));
        assert_eq!(
            crate::folder_runs::wait_for_person(
                &registry,
                &["/repo/ledger-core"],
                Duration::from_millis(200),
                || false
            ),
            crate::folder_runs::Waited::Free
        );
    }

    #[test]
    fn a_place_in_line_ends_when_nobody_asks_again() {
        let mut map = LeaseMap::new();
        let start = Instant::now();
        let first = acquire_at(
            &mut map,
            "/repo/one",
            "attempt-a",
            None,
            start,
            Asks::InLine,
        );
        acquire_at(&mut map, "/repo/one", "gone", None, start, Asks::InLine);
        acquire_at(
            &mut map,
            "/repo/one",
            "attempt-c",
            None,
            start,
            Asks::InLine,
        );
        let token = granted_token(&first);
        bind_run_in(&mut map, "/repo/one", "attempt-a", &token, "run-1");
        let later = start + PLACE_IN_LINE_KEPT;
        acquire_at(
            &mut map,
            "/repo/one",
            "attempt-c",
            None,
            later,
            Asks::InLine,
        );
        release_in(&mut map, "/repo/one", "attempt-a", first.token.as_deref());

        assert_eq!(
            blocker_at(&map, "/repo/one", "attempt-c", later),
            None,
            "a window that closed still stands in line"
        );
        assert!(acquire_at(&mut map, "/repo/one", "attempt-c", None, later, Asks::Once).is_granted);
    }

    fn ask_in_line(
        map: &mut LeaseMap,
        values: &[&str],
        holder: &str,
        now: Instant,
    ) -> WriteSetStatus {
        acquire_write_set_at(map, &paths(values), holder, now, Asks::InLine)
    }

    #[test]
    fn the_first_in_line_gets_the_whole_set() {
        let mut map = LeaseMap::new();
        let now = Instant::now();
        let writing = ask_in_line(&mut map, &["/work/one", "/work/two"], "agent-1", now);
        let first = ask_in_line(&mut map, &["/work/two", "/work/three"], "agent-2", now);
        let second = ask_in_line(&mut map, &["/work/three"], "agent-3", now);
        assert!(writing.is_granted);
        assert_eq!(first.blocked_by.as_deref(), Some("agent-1"));
        assert_eq!(second.blocked_by.as_deref(), Some("agent-2"));

        release_all(&mut map, &writing.entries, "agent-1");

        assert!(!ask_in_line(&mut map, &["/work/three"], "agent-3", now).is_granted);
        let next = ask_in_line(&mut map, &["/work/two", "/work/three"], "agent-2", now);
        assert!(next.is_granted);
        assert_eq!(next.entries.len(), 2);
        release_all(&mut map, &next.entries, "agent-2");
        assert!(ask_in_line(&mut map, &["/work/three"], "agent-3", now).is_granted);
    }

    #[test]
    fn two_sets_that_cross_never_wait_for_each_other() {
        let mut map = LeaseMap::new();
        let now = Instant::now();
        let writing = ask_in_line(&mut map, &["/work/one", "/work/two"], "agent-1", now);
        ask_in_line(&mut map, &["/work/one"], "agent-2", now);
        ask_in_line(&mut map, &["/work/one", "/work/two"], "agent-3", now);
        ask_in_line(&mut map, &["/work/one", "/work/two"], "agent-2", now);
        release_all(&mut map, &writing.entries, "agent-1");

        assert!(!ask_in_line(&mut map, &["/work/one", "/work/two"], "agent-2", now).is_granted);
        assert!(ask_in_line(&mut map, &["/work/one", "/work/two"], "agent-3", now).is_granted);
    }

    #[test]
    fn who_leaves_the_line_blocks_nobody() {
        let mut map = LeaseMap::new();
        let now = Instant::now();
        let writing = ask_in_line(&mut map, &["/work/one", "/work/two"], "agent-1", now);
        ask_in_line(&mut map, &["/work/one", "/work/two"], "agent-2", now);
        ask_in_line(&mut map, &["/work/two"], "agent-3", now);
        release_all(&mut map, &writing.entries, "agent-1");
        assert!(!ask_in_line(&mut map, &["/work/two"], "agent-3", now).is_granted);

        leave_every_line(&mut map, "agent-2");

        assert!(ask_in_line(&mut map, &["/work/two"], "agent-3", now).is_granted);
        assert!(!map.contains_key("/work/one"));
    }

    #[test]
    fn a_renewed_lease_is_not_stolen() {
        let mut map = LeaseMap::new();
        let start = Instant::now();
        let copying = ask_in_line(&mut map, &["/work/one", "/work/two"], "agent-1", start);
        let almost = start + UNBOUND_LEASE_STEAL_AFTER - Duration::from_secs(1);
        assert!(renew_write_set_at(
            &mut map,
            &copying.entries,
            "agent-1",
            almost
        ));

        let later = start + UNBOUND_LEASE_STEAL_AFTER + Duration::from_secs(30);

        assert!(!ask_in_line(&mut map, &["/work/one"], "agent-2", later).is_granted);
        assert!(renew_write_set_at(
            &mut map,
            &copying.entries,
            "agent-1",
            later
        ));
    }

    #[test]
    fn a_silent_one_is() {
        let mut map = LeaseMap::new();
        let start = Instant::now();
        let copying = ask_in_line(&mut map, &["/work/one", "/work/two"], "agent-1", start);
        let later = start + UNBOUND_LEASE_STEAL_AFTER;

        assert!(ask_in_line(&mut map, &["/work/one"], "agent-2", later).is_granted);
        assert!(!renew_write_set_at(
            &mut map,
            &copying.entries,
            "agent-1",
            later
        ));
        assert!(!renew_write_set_at(&mut map, &[], "agent-1", later));
    }
}
