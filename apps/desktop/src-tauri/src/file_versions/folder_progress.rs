use std::collections::HashMap;
use std::sync::{Mutex, MutexGuard, OnceLock, PoisonError};

use serde::Serialize;

use super::folder_store::FolderPaths;

const REPORT_EVERY: usize = 20;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct FirstCopyProgress {
    pub(super) saved_count: usize,
    pub(super) total_count: usize,
}

fn running() -> MutexGuard<'static, HashMap<String, FirstCopyProgress>> {
    static RUNNING: OnceLock<Mutex<HashMap<String, FirstCopyProgress>>> = OnceLock::new();
    RUNNING
        .get_or_init(Default::default)
        .lock()
        .unwrap_or_else(PoisonError::into_inner)
}

pub(super) fn first_copy_of(key: &str) -> Option<FirstCopyProgress> {
    running().get(key).copied()
}

pub(super) struct FirstCopy {
    key: Option<String>,
    total_count: usize,
}

impl FirstCopy {
    pub(super) fn start(folder: &FolderPaths, is_ready: bool, total_count: usize) -> Self {
        let copy = Self {
            key: (!is_ready).then(|| folder.key.clone()),
            total_count,
        };
        copy.report(0);
        copy
    }

    pub(super) fn report(&self, saved_count: usize) {
        let Some(key) = self
            .key
            .as_ref()
            .filter(|_| saved_count.is_multiple_of(REPORT_EVERY))
        else {
            return;
        };
        running().insert(
            key.clone(),
            FirstCopyProgress {
                saved_count,
                total_count: self.total_count,
            },
        );
    }
}

impl Drop for FirstCopy {
    fn drop(&mut self) {
        if let Some(key) = &self.key {
            running().remove(key);
        }
    }
}
