use super::{lock, Captures};
use crate::voice::error::VoiceError;
use crate::voice::types::{MicState, MAX_AWAITED};

impl Captures {
    #[cfg(test)]
    pub(crate) fn keep(&self, id: &str) -> Result<(), VoiceError> {
        self.keep_beside(id, Vec::new())
    }

    pub(crate) fn keep_beside(&self, id: &str, awaited: Vec<String>) -> Result<(), VoiceError> {
        let (window_label, listen_mark_ms) = {
            let inner = lock(&self.inner);
            let Some(slot) = inner.slot.as_ref().filter(|slot| slot.id == id) else {
                return Err(VoiceError::UnknownCapture);
            };
            if !slot.is_quiet {
                return Ok(());
            }
            (slot.window_label.clone(), slot.listen_mark_ms)
        };
        if let Err(error) = self.listen_yield_to_hold(&window_label, listen_mark_ms) {
            self.cancel(id);
            return Err(error);
        }
        if !self.show(id, awaited) {
            self.listen_after_hold();
            return Err(VoiceError::UnknownCapture);
        }
        self.events.mic_state(&window_label, MicState::Listening);
        Ok(())
    }

    fn show(&self, id: &str, awaited: Vec<String>) -> bool {
        let mut inner = lock(&self.inner);
        let Some(slot) = inner.slot.as_mut().filter(|slot| slot.id == id) else {
            return false;
        };
        slot.is_quiet = false;
        lock(&slot.heard).is_quiet = false;
        inner.latest = Some(id.to_string());
        inner.awaited = awaited;
        inner.awaited.truncate(MAX_AWAITED);
        true
    }
}
