use std::sync::Mutex;

use rusqlite::Connection;
use tauri::{AppHandle, Emitter, Manager};

use super::super::desk::SlackDesk;
use super::super::{read_token, SlackError, SlackTokenCache, API_BASE};
use super::wire::SlackChanged;
use crate::calendar::alerts_window::{is_window_frontmost, CHIP_LABEL};
use crate::db::Db;

const CHANGED_EVENT: &str = "slack-changed";

pub(super) trait World: Send + Sync {
    fn base(&self) -> &str;
    fn desk(&self) -> &SlackDesk;
    fn db(&self) -> &Mutex<Connection>;
    fn token_of(&self, workspace_id: &str) -> Result<String, SlackError>;
    fn tell(&self, change: SlackChanged);
    fn is_in_front(&self) -> bool;
}

pub(super) struct AppWorld {
    app: AppHandle,
}

impl AppWorld {
    pub(super) fn new(app: AppHandle) -> Self {
        Self { app }
    }
}

impl World for AppWorld {
    fn base(&self) -> &str {
        API_BASE
    }

    fn desk(&self) -> &SlackDesk {
        self.app.state::<SlackDesk>().inner()
    }

    fn db(&self) -> &Mutex<Connection> {
        &self.app.state::<Db>().inner().0
    }

    fn token_of(&self, workspace_id: &str) -> Result<String, SlackError> {
        read_token(workspace_id, None, &self.app.state::<SlackTokenCache>())
    }

    fn tell(&self, change: SlackChanged) {
        if self.app.emit(CHANGED_EVENT, change).is_err() {
            log::warn!("[slack] the change event was not sent");
        }
    }

    fn is_in_front(&self) -> bool {
        self.app.windows().iter().any(|(label, window)| {
            label != CHIP_LABEL
                && is_window_frontmost(
                    window.is_visible().unwrap_or(false),
                    window.is_minimized().unwrap_or(false),
                    window.is_focused().unwrap_or(false),
                )
        })
    }
}
