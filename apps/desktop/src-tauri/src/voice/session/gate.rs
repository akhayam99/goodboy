use std::sync::Arc;

use crate::meeting_recorder::capture::SAMPLE_RATE;
use crate::voice::ports::ReplySound;

pub(super) const REPLY_TAIL_MS: i64 = 300;
const SAMPLES_PER_MS: i64 = SAMPLE_RATE as i64 / 1_000;

pub(super) struct Gate {
    pub reply: Arc<dyn ReplySound>,
}

impl Gate {
    pub(super) fn closed_samples(&self, count: usize) -> usize {
        let Some(to_quiet) = self.reply.ms_to_quiet() else {
            return 0;
        };
        let count_samples = i64::try_from(count).unwrap_or(i64::MAX);
        let closed = (to_quiet.saturating_add(REPLY_TAIL_MS))
            .saturating_mul(SAMPLES_PER_MS)
            .saturating_add(count_samples);
        usize::try_from(closed.clamp(0, count_samples)).unwrap_or(0)
    }
}
