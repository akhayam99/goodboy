use tauri::{AppHandle, Emitter};

use super::model::{ModelEvents, ModelSnapshot};

pub(crate) const MODEL_EVENT: &str = "transcribe-model";

pub(crate) struct TauriEvents(pub AppHandle);

impl ModelEvents for TauriEvents {
    fn publish(&self, snapshot: &ModelSnapshot) {
        if let Err(error) = self.0.emit(MODEL_EVENT, snapshot) {
            log::warn!("[transcribe] model_event_failed reason={error}");
        }
    }
}
