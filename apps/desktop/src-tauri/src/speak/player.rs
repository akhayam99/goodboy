#![cfg_attr(not(any(target_os = "macos", test)), allow(dead_code))]

use std::collections::VecDeque;
use std::sync::{Condvar, Mutex, MutexGuard};
use std::time::{Duration, Instant};

use super::wire::SAMPLE_RATE;
use crate::util::lock_or_recover;

pub(crate) const ROOM_SAMPLES: usize = SAMPLE_RATE as usize * 2;
const ROOM_POLL: Duration = Duration::from_millis(100);
const LOOKAHEAD: usize = 3;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(crate) enum Played {
    Started { line: u64 },
    Drained { line: u64, delay: Duration },
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(crate) struct Format {
    pub channels: usize,
    pub rate: u32,
}

pub(crate) type Notify = Box<dyn Fn(Played) + Send + Sync>;

struct Current {
    line: u64,
    owner: String,
    has_started: bool,
    is_ended: bool,
    is_drained: bool,
}

#[derive(Default)]
struct Inner {
    current: Option<Current>,
    samples: VecDeque<f32>,
    previous: f32,
    phase: f64,
    sounds_until: Option<Instant>,
}

pub(crate) struct Player {
    inner: Mutex<Inner>,
    room: Condvar,
    notify: Notify,
}

fn curve(previous: f32, points: [f32; 3], phase: f64) -> f32 {
    let [now, next, after] = points.map(f64::from);
    let before = f64::from(previous);
    let bend = 2.0 * before - 5.0 * now + 4.0 * next - after;
    let twist = 3.0 * (now - next) + after - before;
    let value = now + 0.5 * phase * (next - before + phase * (bend + phase * twist));
    value.clamp(-1.0, 1.0) as f32
}

impl Inner {
    fn reset(&mut self, current: Option<Current>) {
        self.current = current;
        self.samples.clear();
        self.previous = 0.0;
        self.phase = 0.0;
    }

    fn take(&mut self, step: f64) -> Option<f32> {
        let is_ended = self.current.as_ref()?.is_ended;
        let needed = match is_ended {
            true => 1,
            false => LOOKAHEAD,
        };
        if self.samples.len() < needed {
            return None;
        }
        let at = |index: usize| self.samples.get(index).copied().unwrap_or(0.0);
        let value = curve(self.previous, [at(0), at(1), at(2)], self.phase);
        self.phase += step;
        while self.phase >= 1.0 {
            self.phase -= 1.0;
            if let Some(passed) = self.samples.pop_front() {
                self.previous = passed;
            }
        }
        Some(value)
    }

    fn started(&mut self) -> Option<Played> {
        let current = self.current.as_mut()?;
        if current.has_started {
            return None;
        }
        current.has_started = true;
        Some(Played::Started { line: current.line })
    }

    fn drained(&mut self, delay: Duration) -> Option<Played> {
        let is_empty = self.samples.is_empty();
        let current = self.current.as_mut()?;
        if !current.is_ended || current.is_drained || !is_empty {
            return None;
        }
        current.is_drained = true;
        Some(Played::Drained {
            line: current.line,
            delay,
        })
    }
}

impl Player {
    pub(crate) fn new(notify: Notify) -> Self {
        Player {
            inner: Mutex::new(Inner::default()),
            room: Condvar::new(),
            notify,
        }
    }

    fn lock(&self) -> MutexGuard<'_, Inner> {
        lock_or_recover(&self.inner)
    }

    pub(crate) fn begin(&self, line: u64, owner: &str) {
        self.lock().reset(Some(Current {
            line,
            owner: owner.to_string(),
            has_started: false,
            is_ended: false,
            is_drained: false,
        }));
        self.room.notify_all();
    }

    pub(crate) fn push(&self, line: u64, samples: &[f32]) -> bool {
        let mut inner = self.lock();
        let is_wanted = inner
            .current
            .as_ref()
            .is_some_and(|current| current.line == line && !current.is_ended);
        if is_wanted {
            inner.samples.extend(samples);
        }
        is_wanted
    }

    pub(crate) fn end(&self, line: u64) {
        let drained = {
            let mut inner = self.lock();
            let Some(current) = inner.current.as_mut() else {
                return;
            };
            if current.line != line {
                return;
            }
            current.is_ended = true;
            inner.drained(Duration::ZERO)
        };
        if let Some(played) = drained {
            (self.notify)(played);
        }
    }

    pub(crate) fn silence(&self) {
        self.lock().reset(None);
        self.room.notify_all();
    }

    pub(crate) fn silence_for(&self, owner: &str) -> bool {
        let was_speaking = {
            let mut inner = self.lock();
            let is_owner = inner
                .current
                .as_ref()
                .is_some_and(|current| current.owner == owner);
            if is_owner {
                inner.reset(None);
            }
            is_owner
        };
        self.room.notify_all();
        was_speaking
    }

    pub(crate) fn ms_to_quiet(&self) -> Option<i64> {
        let until = self.lock().sounds_until?;
        let now = Instant::now();
        let (span, sign) = match until > now {
            true => (until - now, 1),
            false => (now - until, -1),
        };
        i64::try_from(span.as_millis()).ok().map(|ms| ms * sign)
    }

    pub(crate) fn wait_for_room(&self) {
        let mut inner = self.lock();
        while inner.current.is_some() && inner.samples.len() >= ROOM_SAMPLES {
            inner = self
                .room
                .wait_timeout(inner, ROOM_POLL)
                .map(|(guard, _)| guard)
                .unwrap_or_else(|poisoned| poisoned.into_inner().0);
        }
    }

    pub(crate) fn fill(&self, out: &mut [f32], format: Format, delay: Duration) {
        let channels = format.channels.max(1);
        let step = f64::from(SAMPLE_RATE) / f64::from(format.rate.max(1));
        let (started, drained) = {
            let mut inner = self.lock();
            let mut started = None;
            let mut is_sounding = false;
            for frame in out.chunks_mut(channels) {
                let value = inner.take(step);
                if value.is_some() && started.is_none() {
                    started = inner.started();
                }
                is_sounding = is_sounding || value.is_some();
                frame.fill(value.unwrap_or(0.0));
            }
            let frames = (out.len() / channels) as f64;
            let buffer = Duration::from_secs_f64(frames / f64::from(format.rate.max(1)));
            if is_sounding {
                inner.sounds_until = Some(Instant::now() + delay + buffer);
            }
            (started, inner.drained(delay + buffer))
        };
        self.room.notify_all();
        for played in [started, drained].into_iter().flatten() {
            (self.notify)(played);
        }
    }
}

#[cfg(test)]
mod tests;
