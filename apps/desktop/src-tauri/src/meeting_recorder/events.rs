use tauri::{AppHandle, Emitter, Manager};

use super::presence::{PresenceSink, PresenceSnapshot, PRESENCE_EVENT};
use super::state::RecorderSnapshot;
use crate::speak::VoiceReply;

pub(crate) const STATE_EVENT: &str = "meeting-recorder-state";

pub(crate) trait EventSink: Send + Sync {
    fn before_capture(&self);

    fn publish(&self, snapshot: &RecorderSnapshot);
}

pub(crate) struct TauriEvents(pub AppHandle);

impl EventSink for TauriEvents {
    fn before_capture(&self) {
        if let Some(reply) = self.0.try_state::<VoiceReply>() {
            reply.hush();
        }
    }

    fn publish(&self, snapshot: &RecorderSnapshot) {
        if let Err(error) = self.0.emit(STATE_EVENT, snapshot) {
            log::warn!("meeting recorder state event failed: {error}");
        }
    }
}

impl PresenceSink for TauriEvents {
    fn publish(&self, snapshot: &PresenceSnapshot) {
        if let Err(error) = self.0.emit(PRESENCE_EVENT, snapshot) {
            log::warn!("call presence event failed: {error}");
        }
    }
}

#[cfg(test)]
pub(crate) mod collect {
    use std::sync::Mutex;

    use super::EventSink;
    use crate::meeting_recorder::state::RecorderSnapshot;

    #[derive(Default)]
    pub(crate) struct Collected(Mutex<Vec<RecorderSnapshot>>);

    impl Collected {
        pub(crate) fn all(&self) -> Vec<RecorderSnapshot> {
            self.0.lock().expect("lock").clone()
        }
    }

    impl EventSink for Collected {
        fn before_capture(&self) {}

        fn publish(&self, snapshot: &RecorderSnapshot) {
            self.0.lock().expect("lock").push(snapshot.clone());
        }
    }
}
