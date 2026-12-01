pub(crate) mod commands;
mod families;
mod machine;
mod reader;
#[cfg(test)]
mod tests;

use std::sync::{Arc, Mutex, MutexGuard};
use std::time::Duration;

use serde::Serialize;

use families::Kind;
use machine::Machine;
use reader::Reader;

pub(crate) use reader::system_reader;

use crate::util::now_ms;

pub(crate) const PRESENCE_EVENT: &str = "call-presence";

const POLL: Duration = Duration::from_secs(1);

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
        let (snapshot, is_changed) = {
            let mut machine = self.lock();
            let is_changed = machine.set_watching(is_watching);
            (machine.snapshot(), is_changed)
        };
        if is_changed {
            self.shared.events.publish(&snapshot);
        }
        snapshot
    }

    pub(crate) fn tick(&self, now_ms: i64) {
        if !self.lock().is_watching() {
            return;
        }
        let samples = self.shared.reader.read();
        let published = {
            let mut machine = self.lock();
            if !machine.is_watching() {
                return;
            }
            machine
                .observe(now_ms, samples.as_deref())
                .then(|| machine.snapshot())
        };
        if let Some(snapshot) = published {
            self.shared.events.publish(&snapshot);
        }
    }
}

pub(crate) fn spawn(service: PresenceService) {
    let spawned = std::thread::Builder::new()
        .name("call-presence".to_string())
        .spawn(move || loop {
            std::thread::sleep(POLL);
            service.tick(now_ms());
        });
    if let Err(error) = spawned {
        log::warn!("call presence did not start: {error}");
    }
}
