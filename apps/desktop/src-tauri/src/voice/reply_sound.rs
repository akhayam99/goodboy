use tauri::{AppHandle, Manager};

use super::ports::ReplySound;
use crate::speak::VoiceReply;

pub(super) struct AppReplySound(pub AppHandle);

impl ReplySound for AppReplySound {
    fn hush(&self) {
        if let Some(reply) = self.0.try_state::<VoiceReply>() {
            reply.hush();
        }
    }

    fn ms_to_quiet(&self) -> Option<i64> {
        self.0.try_state::<VoiceReply>()?.ms_to_quiet()
    }
}
