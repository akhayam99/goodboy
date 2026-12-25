use super::{lock, Captures};
use crate::voice::types::{TranscriptPayload, MAX_HOLD_MS};

const HOLD_TOO_LONG: &str = "The microphone closed because the hold did not end. Nothing was sent.";

impl Captures {
    pub(crate) fn watch_hold(&self, id: &str, pause: impl Fn()) {
        loop {
            pause();
            if !self.check_hold(id) {
                return;
            }
        }
    }

    pub(super) fn check_hold(&self, id: &str) -> bool {
        let started_at_ms = lock(&self.inner)
            .slot
            .as_ref()
            .filter(|slot| slot.id == id)
            .map(|slot| slot.started_at_ms);
        let Some(started_at_ms) = started_at_ms else {
            return false;
        };
        if (self.now_ms)() - started_at_ms < MAX_HOLD_MS {
            return true;
        }
        self.end_long_hold(id);
        false
    }

    fn end_long_hold(&self, id: &str) {
        let Some(slot) = self.drop_hold(id) else {
            return;
        };
        log::warn!("[voice] hold_not_ended capture={id}");
        if slot.is_quiet {
            return;
        }
        self.events.transcript(
            &slot.window_label,
            &TranscriptPayload {
                capture_id: slot.id,
                committed: String::new(),
                pending_words: String::new(),
                language: slot.language,
                settled: None,
                is_final: true,
                phrase: None,
                is_over_reply: false,
                error: Some(HOLD_TOO_LONG.to_string()),
            },
        );
    }
}
