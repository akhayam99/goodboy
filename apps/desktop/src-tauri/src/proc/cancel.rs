use std::collections::HashMap;
use std::sync::{Mutex, MutexGuard, OnceLock};

type Slots = Mutex<HashMap<String, bool>>;

fn slots() -> &'static Slots {
    static SLOTS: OnceLock<Slots> = OnceLock::new();
    SLOTS.get_or_init(|| Mutex::new(HashMap::new()))
}

fn locked() -> MutexGuard<'static, HashMap<String, bool>> {
    slots()
        .lock()
        .unwrap_or_else(|poisoned| poisoned.into_inner())
}

pub(crate) struct Watch {
    id: String,
}

impl Drop for Watch {
    fn drop(&mut self) {
        locked().remove(&self.id);
    }
}

pub(crate) fn watch(id: &str) -> Watch {
    locked().entry(id.to_string()).or_insert(false);
    Watch { id: id.to_string() }
}

pub(crate) fn is_cancelled(id: &str) -> bool {
    locked().get(id).copied().unwrap_or(false)
}

pub(crate) fn request(id: &str) -> bool {
    match locked().get_mut(id) {
        Some(is_cancelled) => {
            *is_cancelled = true;
            true
        }
        None => false,
    }
}

#[tauri::command]
pub fn proc_cancel(id: String) -> bool {
    request(&id)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_cancel_for_a_running_id_is_flagged_and_reported() {
        let watch = watch("cancel-test-running");

        assert!(!is_cancelled("cancel-test-running"));
        assert!(request("cancel-test-running"));
        assert!(is_cancelled("cancel-test-running"));
        drop(watch);
    }

    #[test]
    fn a_cancel_for_an_id_that_ended_is_a_no_op() {
        let watch = watch("cancel-test-ended");
        drop(watch);

        assert!(!request("cancel-test-ended"));
        assert!(!is_cancelled("cancel-test-ended"));
    }

    #[test]
    fn a_cancel_for_an_id_nobody_watched_is_a_no_op() {
        assert!(!request("cancel-test-never-seen"));
        assert!(!proc_cancel("cancel-test-never-seen".to_string()));
    }
}
