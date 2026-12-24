use std::sync::Arc;

use super::{Msg, Post, Said};
use crate::speak::player::Player;

#[derive(Clone)]
pub(crate) struct Remote {
    pub player: Arc<Player>,
    pub post: Post,
}

impl Remote {
    pub(crate) fn speak(&self, said: Said) -> bool {
        self.player.silence();
        (self.post)(Msg::Speak(said))
    }

    pub(crate) fn stop(&self, window_label: &str) -> bool {
        self.player.silence_for(window_label);
        (self.post)(Msg::Stop {
            window_label: window_label.to_string(),
        })
    }

    pub(crate) fn hush(&self) -> bool {
        self.player.silence();
        (self.post)(Msg::Hush)
    }

    pub(crate) fn forget(&self, language: &str) -> bool {
        (self.post)(Msg::Forget {
            language: language.to_string(),
        })
    }

    pub(crate) fn shutdown(&self) {
        self.player.silence();
        (self.post)(Msg::Shutdown);
    }
}
