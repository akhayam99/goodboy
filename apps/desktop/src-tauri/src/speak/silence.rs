use std::sync::{Mutex, MutexGuard};

use serde::Serialize;

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct Silent {
    pub app: Option<String>,
}

#[derive(Debug, Default)]
pub(crate) struct Silence(Mutex<Option<Silent>>);

impl Silence {
    fn held(&self) -> MutexGuard<'_, Option<Silent>> {
        self.0
            .lock()
            .unwrap_or_else(|poisoned| poisoned.into_inner())
    }

    pub(crate) fn note(&self, app: Option<String>) {
        *self.held() = Some(Silent { app });
    }

    pub(crate) fn clear(&self) {
        *self.held() = None;
    }

    pub(crate) fn last(&self) -> Option<Silent> {
        self.held().clone()
    }
}
