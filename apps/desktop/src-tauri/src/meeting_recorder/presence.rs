pub(crate) mod commands;
pub(crate) mod families;
mod machine;
mod reader;
#[cfg(test)]
mod tests;

use std::panic::{catch_unwind, AssertUnwindSafe};
use std::sync::{Arc, Condvar, Mutex, MutexGuard};
use std::time::Duration;

use serde::Serialize;

use families::Kind;
use machine::Machine;
use reader::Reader;

#[cfg(target_os = "macos")]
pub(crate) use reader::read_processes;
pub(crate) use reader::system_reader;

use crate::util::now_ms;

pub(crate) const PRESENCE_EVENT: &str = "call-presence";

const POLL: Duration = Duration::from_secs(1);

pub(crate) const MAIN_WINDOW: &str = "main";

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "kebab-case")]
pub(crate) enum Phase {
    Present,
    Gone,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct FamilyPresence {
    pub family: String,
    pub label: String,
    pub kind: Kind,
    pub phase: Phase,
    pub episode: u64,
    pub started_at_ms: i64,
    pub gone_at_ms: Option<i64>,
    pub is_measured: bool,
    pub can_end_by_presence: bool,
    pub can_follow_mute: bool,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct PresenceSnapshot {
    pub revision: u64,
    pub is_watching: bool,
    pub families: Vec<FamilyPresence>,
}

pub(crate) trait PresenceSink: Send + Sync {
    fn publish(&self, snapshot: &PresenceSnapshot);
}

struct Shared {
    reader: Arc<dyn Reader>,
    events: Arc<dyn PresenceSink>,
    machine: Mutex<Machine>,
    wake: Condvar,
}

#[derive(Clone)]
pub(crate) struct PresenceService {
    shared: Arc<Shared>,
}

impl PresenceService {
    pub(crate) fn new(reader: Arc<dyn Reader>, events: Arc<dyn PresenceSink>) -> Self {
        Self::with_machine(reader, events, Machine::new())
    }

    pub(crate) fn with_machine(
        reader: Arc<dyn Reader>,
        events: Arc<dyn PresenceSink>,
        machine: Machine,
    ) -> Self {
        PresenceService {
            shared: Arc::new(Shared {
                reader,
                events,
                machine: Mutex::new(machine),
                wake: Condvar::new(),
            }),
        }
    }

    fn lock(&self) -> MutexGuard<'_, Machine> {
        self.shared
            .machine
            .lock()
            .unwrap_or_else(|poisoned| poisoned.into_inner())
    }

    pub(crate) fn snapshot(&self) -> PresenceSnapshot {
        self.lock().snapshot()
    }

    pub(crate) fn watch(&self, is_watching: bool) -> PresenceSnapshot {
        let mut machine = self.lock();
        let is_changed = machine.set_watching(is_watching);
        let snapshot = machine.snapshot();
        if is_changed {
            self.shared.events.publish(&snapshot);
            self.shared.wake.notify_all();
        }
        snapshot
    }

    pub(crate) fn expect(&self, apps: Option<Vec<String>>) {
        self.lock().set_expected(apps);
    }

    pub(crate) fn window_destroyed(&self, label: &str) {
        if label == MAIN_WINDOW {
            self.watch(false);
        }
    }

    fn wait_until_watching(&self) {
        let mut machine = self.lock();
        while !machine.is_watching() {
            machine = self
                .shared
                .wake
                .wait(machine)
                .unwrap_or_else(|poisoned| poisoned.into_inner());
        }
    }

    pub(crate) fn tick(&self, now_ms: i64) {
        if !self.lock().is_watching() {
            return;
        }
        let samples = self.shared.reader.read();
        let mut machine = self.lock();
        if !machine.is_watching() {
            return;
        }
        if machine.observe(now_ms, samples.as_deref()) {
            self.shared.events.publish(&machine.snapshot());
        }
    }

    fn guarded_tick(&self, now_ms: i64) -> bool {
        catch_unwind(AssertUnwindSafe(|| self.tick(now_ms))).is_ok()
    }
}

pub(crate) fn spawn(service: PresenceService) {
    let spawned = std::thread::Builder::new()
        .name("call-presence".to_string())
        .spawn(move || {
            let mut is_panic_logged = false;
            loop {
                service.wait_until_watching();
                std::thread::sleep(POLL);
                if service.guarded_tick(now_ms()) || is_panic_logged {
                    continue;
                }
                is_panic_logged = true;
                log::warn!("call presence read panicked, it keeps running");
            }
        });
    if let Err(error) = spawned {
        log::warn!("call presence did not start: {error}");
    }
}
