use std::sync::{Arc, Condvar, Mutex};
use std::time::Duration;

use tauri::{AppHandle, Emitter, Manager};

use super::alerts::{wait_until, AlertBook, ArmedCall};
use super::alerts_window::{is_chip_open, is_chip_wanted, is_indicator_required, show_chip};
use crate::meeting_recorder::state::RecorderState;
use crate::meeting_recorder::Recorder;
use crate::util::now_ms;

pub(crate) const ALERT_EVENT: &str = "calendar-alert";
const MAIN_WINDOW: &str = "main";
const KEEPALIVE_TICK: Duration = Duration::from_secs(2);
const KEEPALIVE_HEIGHT: f64 = 120.0;
const KEEPALIVE_MAX_FAILURES: u32 = 5;

#[derive(Default, Clone)]
pub(crate) struct CallAlerts {
    inner: Arc<(Mutex<AlertBook>, Condvar)>,
}

impl CallAlerts {
    fn with_book<T>(&self, work: impl FnOnce(&mut AlertBook) -> T) -> T {
        let (lock, wake) = &*self.inner;
        let mut book = lock.lock().unwrap_or_else(|poisoned| poisoned.into_inner());
        let result = work(&mut book);
        wake.notify_all();
        result
    }

    pub(crate) fn arm(&self, calls: Vec<ArmedCall>) -> usize {
        self.with_book(|book| book.arm(calls))
    }

    pub(crate) fn snooze(&self, event_id: &str, at: i64) -> bool {
        self.with_book(|book| book.snooze(event_id, at))
    }
}

fn is_capture_without_indicator(state: RecorderState, failures: u32) -> bool {
    is_indicator_required(state) && failures >= KEEPALIVE_MAX_FAILURES
}

fn keep_chip_alive(app: AppHandle) {
    std::thread::spawn(move || {
        let mut failures: u32 = 0;
        loop {
            std::thread::sleep(KEEPALIVE_TICK);
            let Some(recorder) = app.try_state::<Recorder>() else {
                continue;
            };
            let snapshot = recorder.state();
            if !is_chip_wanted(snapshot.state) || is_chip_open(&app) {
                failures = 0;
                continue;
            }
            match show_chip(&app, KEEPALIVE_HEIGHT) {
                Ok(_) => failures = 0,
                Err(error) => {
                    failures += 1;
                    log::warn!("[calendar] chip_not_recreated reason={error}");
                }
            }
            if !is_capture_without_indicator(snapshot.state, failures) {
                continue;
            }
            if let Some(meeting_key) = snapshot.meeting_key {
                log::warn!("[calendar] capture_stopped reason=no_indicator");
                if let Err(error) = recorder.stop(&meeting_key) {
                    log::warn!("[calendar] capture_not_stopped reason={error}");
                }
            }
            failures = 0;
        }
    });
}

pub(crate) fn start(app: AppHandle, alerts: CallAlerts) {
    keep_chip_alive(app.clone());
    std::thread::spawn(move || {
        let (lock, wake) = &*alerts.inner;
        let mut book = lock.lock().unwrap_or_else(|poisoned| poisoned.into_inner());
        loop {
            let now = now_ms();
            for alert in book.due(now) {
                if let Err(error) = app.emit_to(MAIN_WINDOW, ALERT_EVENT, &alert) {
                    log::warn!("[calendar] alert_not_sent reason={error}");
                }
            }
            let wait = wait_until(book.next_at(now), now);
            book = match wake.wait_timeout(book, wait) {
                Ok((guard, _)) => guard,
                Err(poisoned) => poisoned.into_inner().0,
            };
        }
    });
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_capture_with_no_indicator_for_long_enough_is_stopped() {
        for state in [
            RecorderState::Recording,
            RecorderState::Paused,
            RecorderState::Stopping,
        ] {
            assert!(!is_capture_without_indicator(
                state,
                KEEPALIVE_MAX_FAILURES - 1
            ));
            assert!(is_capture_without_indicator(state, KEEPALIVE_MAX_FAILURES));
        }
    }

    #[test]
    fn nothing_is_stopped_when_no_capture_needs_an_indicator() {
        for state in [
            RecorderState::Idle,
            RecorderState::Consenting,
            RecorderState::Failed,
        ] {
            assert!(!is_capture_without_indicator(state, 99));
        }
    }
}
