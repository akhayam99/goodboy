use std::sync::{Arc, Mutex};

use super::manager::{FailureKind, ModelManager, ModelState};
use crate::util::lock_or_recover;

const THREAD: &str = "model-queue";

#[derive(Clone, Default)]
pub(crate) struct DownloadQueue {
    turn: Arc<Mutex<()>>,
}

fn has_room(waiting: &[ModelManager]) -> bool {
    let Some(first) = waiting.first() else {
        return true;
    };
    let wanted: u64 = waiting.iter().map(ModelManager::wanted_bytes).sum();
    if wanted == 0 {
        return true;
    }
    let Some(message) = first.space_fault(wanted) else {
        return true;
    };
    for model in waiting {
        model.refuse(FailureKind::LowDisk, &message);
    }
    false
}

fn run(models: Vec<ModelManager>) {
    let waiting: Vec<ModelManager> = models
        .into_iter()
        .filter(|model| model.snapshot().state == ModelState::Queued)
        .collect();
    if !has_room(&waiting) {
        return;
    }
    for model in waiting {
        model.take_turn();
    }
}

impl DownloadQueue {
    pub(crate) fn begin(&self, models: Vec<ModelManager>) {
        let queued: Vec<ModelManager> = models.into_iter().filter(ModelManager::enqueue).collect();
        if queued.is_empty() {
            return;
        }
        let turn = Arc::clone(&self.turn);
        let work = queued.clone();
        let spawned = std::thread::Builder::new()
            .name(THREAD.to_string())
            .spawn(move || {
                let _turn = lock_or_recover(&turn);
                run(work);
            });
        if let Err(error) = spawned {
            for model in queued {
                model.fail_to_start(&error);
            }
        }
    }
}

#[cfg(test)]
mod tests;
