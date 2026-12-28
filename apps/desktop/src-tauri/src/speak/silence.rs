use std::sync::{Mutex, MutexGuard};

use serde::Serialize;

use super::core::Mic;

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct Silent {
    pub app: Option<String>,
    pub is_recording: bool,
}

#[derive(Debug, Default)]
pub(crate) struct Silence(Mutex<Option<Silent>>);

impl Silence {
    fn held(&self) -> MutexGuard<'_, Option<Silent>> {
        self.0
            .lock()
            .unwrap_or_else(|poisoned| poisoned.into_inner())
    }

    pub(crate) fn note(&self, mic: &Mic) {
        *self.held() = match mic {
            Mic::Taken { app } => Some(Silent {
                app: app.clone(),
                is_recording: false,
            }),
            Mic::Recording => Some(Silent {
                app: None,
                is_recording: true,
            }),
            Mic::Free | Mic::Held | Mic::Unclear => None,
        };
    }

    pub(crate) fn clear(&self) {
        *self.held() = None;
    }

    pub(crate) fn last(&self) -> Option<Silent> {
        self.held().clone()
    }
}
