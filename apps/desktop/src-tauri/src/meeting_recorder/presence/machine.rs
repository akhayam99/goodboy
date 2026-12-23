use std::collections::BTreeMap;

use super::families::{family_of_process, measured_of, Family, Kind, Measured, FAMILIES, MEASURED};
use super::{FamilyPresence, Phase, PresenceSnapshot};

pub(crate) const OFFER_AFTER_MS: i64 = 8_000;
pub(crate) const EXPECTED_OFFER_AFTER_MS: i64 = 2_000;
pub(crate) const MAX_EXPECTED_APPS: usize = 16;
pub(crate) const GONE_AFTER_MS: i64 = 15_000;
pub(crate) const FORGET_GONE_AFTER_MS: i64 = 600_000;
pub(crate) const WAKE_GAP_MS: i64 = 5_000;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(crate) enum Flag {
    Yes,
    No,
    Unknown,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub(crate) struct Sample {
    pub bundle_id: Option<String>,
    pub owner_bundle_id: Option<String>,
    pub input: Flag,
    pub output: Flag,
}

#[derive(Debug, Clone, Copy)]
struct Rule {
    is_input_enough: bool,
    hold_ms: i64,
}

#[derive(Debug, Clone, Copy)]
struct Usage {
    input: Flag,
    output: Flag,
}

impl Usage {
    const IDLE: Usage = Usage {
        input: Flag::No,
        output: Flag::No,
    };

    fn is_active(self, rule: Rule) -> bool {
        self.input == Flag::Yes && (rule.is_input_enough || self.output == Flag::Yes)
    }

    fn is_idle(self) -> bool {
        self.input == Flag::No && self.output == Flag::No
    }
}

fn merged(left: Flag, right: Flag) -> Flag {
    match (left, right) {
        (Flag::Yes, _) | (_, Flag::Yes) => Flag::Yes,
        (Flag::Unknown, _) | (_, Flag::Unknown) => Flag::Unknown,
        _ => Flag::No,
    }
}

fn usage_by_family(samples: &[Sample]) -> BTreeMap<&'static str, Usage> {
    let mut usage: BTreeMap<&'static str, Usage> = BTreeMap::new();
    for sample in samples {
        let Some(family) = family_of_process(
            sample.owner_bundle_id.as_deref(),
            sample.bundle_id.as_deref(),
        ) else {
            continue;
        };
        let entry = usage.entry(family.key).or_insert(Usage::IDLE);
        entry.input = merged(entry.input, sample.input);
        entry.output = merged(entry.output, sample.output);
    }
    usage
}

#[derive(Debug, Clone)]
struct Track {
    phase: Option<Phase>,
    episode: u64,
    started_at_ms: i64,
    gone_at_ms: Option<i64>,
    held_since_ms: Option<i64>,
    idle_since_ms: Option<i64>,
}

impl Track {
    fn absent() -> Self {
        Track {
            phase: None,
            episode: 0,
            started_at_ms: 0,
            gone_at_ms: None,
            held_since_ms: None,
            idle_since_ms: None,
        }
    }

    fn is_forgotten(&self) -> bool {
        self.phase.is_none() && self.held_since_ms.is_none()
    }

    fn reset_timers(&mut self) {
        self.held_since_ms = None;
        self.idle_since_ms = None;
    }
}

#[derive(Debug)]
pub(crate) struct Machine {
    measured: &'static [Measured],
    is_watching: bool,
    expected_apps: Option<Vec<String>>,
    revision: u64,
    next_episode: u64,
    last_tick_ms: Option<i64>,
    tracks: BTreeMap<&'static str, Track>,
}

impl Machine {
    pub(crate) fn new() -> Self {
        Self::with_measured(MEASURED)
    }

    pub(crate) fn with_measured(measured: &'static [Measured]) -> Self {
        Machine {
            measured,
            is_watching: false,
            expected_apps: None,
            revision: 0,
            next_episode: 1,
            last_tick_ms: None,
            tracks: BTreeMap::new(),
        }
    }

    pub(crate) fn is_watching(&self) -> bool {
        self.is_watching
    }

    pub(crate) fn set_watching(&mut self, is_watching: bool) -> bool {
        if self.is_watching == is_watching {
            return false;
        }
        self.is_watching = is_watching;
        if !is_watching {
            self.expected_apps = None;
        }
        self.tracks.clear();
        self.last_tick_ms = None;
        self.revision += 1;
        true
    }

    pub(crate) fn set_expected(&mut self, apps: Option<Vec<String>>) {
        self.expected_apps = apps.map(|mut apps| {
            apps.truncate(MAX_EXPECTED_APPS);
            apps
        });
    }

    fn rule_of(&self, family: &Family) -> Rule {
        let is_expected = self.expected_apps.as_ref().is_some_and(|apps| {
            family.kind == Kind::Browser || apps.iter().any(|key| key == family.key)
        });
        if is_expected {
            return Rule {
                is_input_enough: true,
                hold_ms: EXPECTED_OFFER_AFTER_MS,
            };
        }
        Rule {
            is_input_enough: family.kind == Kind::App,
            hold_ms: OFFER_AFTER_MS,
        }
    }

    pub(crate) fn snapshot(&self) -> PresenceSnapshot {
        let families = self
            .tracks
            .iter()
            .filter_map(|(key, track)| self.presence_of(key, track))
            .collect();
        PresenceSnapshot {
            revision: self.revision,
            is_watching: self.is_watching,
            families,
        }
    }

    fn presence_of(&self, key: &str, track: &Track) -> Option<FamilyPresence> {
        let phase = track.phase?;
        let family = family_by_key(key)?;
        let measured = measured_of(self.measured, key);
        Some(FamilyPresence {
            family: family.key.to_string(),
            label: family.label.to_string(),
            kind: family.kind,
            phase,
            episode: track.episode,
            started_at_ms: track.started_at_ms,
            gone_at_ms: track.gone_at_ms,
            is_measured: measured.is_some(),
            can_end_by_presence: measured.is_some_and(|entry| !entry.is_pause_only),
            can_follow_mute: measured.is_some_and(|entry| entry.can_follow_mute),
        })
    }

    pub(crate) fn observe(&mut self, now_ms: i64, samples: Option<&[Sample]>) -> bool {
        let Some(samples) = samples else {
            return false;
        };
        let is_after_gap = self
            .last_tick_ms
            .is_some_and(|last| now_ms < last || now_ms.saturating_sub(last) > WAKE_GAP_MS);
        self.last_tick_ms = Some(now_ms);
        if is_after_gap {
            self.tracks.values_mut().for_each(Track::reset_timers);
        }
        let usage = usage_by_family(samples);
        let mut is_changed = false;
        for family in FAMILIES {
            let now_usage = usage.get(family.key).copied().unwrap_or(Usage::IDLE);
            let rule = self.rule_of(family);
            let is_known = self.tracks.contains_key(family.key);
            if !is_known && !now_usage.is_active(rule) {
                continue;
            }
            let mut track = self.tracks.remove(family.key).unwrap_or_else(Track::absent);
            is_changed |= self.step(&mut track, now_usage, rule, now_ms);
            if !track.is_forgotten() {
                self.tracks.insert(family.key, track);
            }
        }
        if is_changed {
            self.revision += 1;
        }
        is_changed
    }

    fn step(&mut self, track: &mut Track, usage: Usage, rule: Rule, now_ms: i64) -> bool {
        match track.phase {
            None => self.step_absent(track, usage, rule, now_ms),
            Some(Phase::Present) => step_present(track, usage, now_ms),
            Some(Phase::Gone) => step_gone(track, usage, rule, now_ms),
        }
    }

    fn step_absent(&mut self, track: &mut Track, usage: Usage, rule: Rule, now_ms: i64) -> bool {
        let Some(since) = held_since(track, usage, rule, now_ms) else {
            return false;
        };
        track.phase = Some(Phase::Present);
        track.episode = self.next_episode;
        self.next_episode += 1;
        track.started_at_ms = since;
        track.gone_at_ms = None;
        track.held_since_ms = None;
        track.idle_since_ms = None;
        true
    }
}

fn held_since(track: &mut Track, usage: Usage, rule: Rule, now_ms: i64) -> Option<i64> {
    if !usage.is_active(rule) {
        track.held_since_ms = None;
        return None;
    }
    let since = *track.held_since_ms.get_or_insert(now_ms);
    (now_ms.saturating_sub(since) >= rule.hold_ms).then_some(since)
}

fn step_present(track: &mut Track, usage: Usage, now_ms: i64) -> bool {
    if !usage.is_idle() {
        track.idle_since_ms = None;
        return false;
    }
    let since = *track.idle_since_ms.get_or_insert(now_ms);
    if now_ms.saturating_sub(since) < GONE_AFTER_MS {
        return false;
    }
    track.phase = Some(Phase::Gone);
    track.gone_at_ms = Some(now_ms);
    track.idle_since_ms = None;
    true
}

fn step_gone(track: &mut Track, usage: Usage, rule: Rule, now_ms: i64) -> bool {
    if held_since(track, usage, rule, now_ms).is_some() {
        track.phase = Some(Phase::Present);
        track.gone_at_ms = None;
        track.held_since_ms = None;
        track.idle_since_ms = None;
        return true;
    }
    let gone_at = track.gone_at_ms.unwrap_or(now_ms);
    if now_ms.saturating_sub(gone_at) < FORGET_GONE_AFTER_MS {
        return false;
    }
    *track = Track::absent();
    true
}

fn family_by_key(key: &str) -> Option<&'static Family> {
    FAMILIES.iter().find(|family| family.key == key)
}
