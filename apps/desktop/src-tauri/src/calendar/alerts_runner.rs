use std::sync::{Arc, Condvar, Mutex};
use std::time::Duration;

use tauri::{AppHandle, Emitter, Manager};

use super::alerts::{wait_until, AlertBook, ArmedCall};
use super::alerts_commands::{frame_of, header_in_front, is_held_shown, ChipView, CHIP_VIEW_EVENT};
use super::alerts_window::{
    hide_chip, is_chip_open, is_indicator_needed, is_main_frontmost, show_chip, CHIP_LABEL,
};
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
    chip_wake: Arc<(Mutex<bool>, Condvar)>,
}

fn wait_for_wake(wake: &(Mutex<bool>, Condvar), timeout: Duration) {
    let (lock, signal) = wake;
    let mut is_woken = lock.lock().unwrap_or_else(|poisoned| poisoned.into_inner());
    if !*is_woken {
        is_woken = match signal.wait_timeout(is_woken, timeout) {
            Ok((guard, _)) => guard,
            Err(poisoned) => poisoned.into_inner().0,
        };
    }
    *is_woken = false;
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

    pub(crate) fn wake_chip(&self) {
        let (lock, signal) = &*self.chip_wake;
        *lock.lock().unwrap_or_else(|poisoned| poisoned.into_inner()) = true;
        signal.notify_all();
    }
}

fn is_capture_without_indicator(
    state: RecorderState,
    is_main_frontmost: bool,
    failures: u32,
) -> bool {
    is_indicator_needed(state, is_main_frontmost) && failures >= KEEPALIVE_MAX_FAILURES
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum Tick {
    Steady,
    Show,
    Hide,
    Refresh,
}

fn tick_of(is_due: bool, is_open: bool, can_close: bool, sent_can_close: Option<bool>) -> Tick {
    if is_due && !is_open {
        return Tick::Show;
    }
    if !is_due && is_open {
        return Tick::Hide;
    }
    if is_due && sent_can_close.is_some_and(|sent| sent != can_close) {
        return Tick::Refresh;
    }
    Tick::Steady
}

fn keep_chip_alive(app: AppHandle, alerts: CallAlerts) {
    std::thread::spawn(move || {
        let mut failures: u32 = 0;
        loop {
            wait_for_wake(&alerts.chip_wake, KEEPALIVE_TICK);
            let (Some(recorder), Some(chip)) =
                (app.try_state::<Recorder>(), app.try_state::<ChipView>())
            else {
                continue;
            };
            let snapshot = recorder.state();
            chip.note_state(snapshot.state);
            let is_open_main = header_in_front(&app, &chip);
            let held = chip.held();
            let is_due =
                is_held_shown(&held, snapshot.state, is_open_main, is_main_frontmost(&app));
            let frame = frame_of(&held, snapshot.state);
            let can_close = frame.as_ref().is_some_and(|frame| frame.can_close);
            match tick_of(is_due, is_chip_open(&app), can_close, held.sent_can_close) {
                Tick::Steady => {
                    failures = 0;
                    continue;
                }
                Tick::Hide => {
                    failures = 0;
                    if let Err(error) = hide_chip(&app) {
                        log::warn!("[calendar] chip_not_hidden reason={error}");
                    }
                    continue;
                }
                Tick::Refresh => {
                    if let Some(frame) = frame {
                        match app.emit_to(CHIP_LABEL, CHIP_VIEW_EVENT, frame) {
                            Ok(()) => chip.note_sent(can_close),
                            Err(error) => {
                                log::warn!("[calendar] chip_not_refreshed reason={error}");
                            }
                        }
                    }
                    continue;
                }
                Tick::Show => {}
            }
            match show_chip(&app, KEEPALIVE_HEIGHT) {
                Ok(_) => {
                    failures = 0;
                    chip.note_sent(can_close);
                }
                Err(error) => {
                    failures += 1;
                    log::warn!("[calendar] chip_not_recreated reason={error}");
                }
            }
            if !is_capture_without_indicator(snapshot.state, is_open_main, failures) {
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
    keep_chip_alive(app.clone(), alerts.clone());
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
                false,
                KEEPALIVE_MAX_FAILURES - 1
            ));
            assert!(is_capture_without_indicator(
                state,
                false,
                KEEPALIVE_MAX_FAILURES
            ));
        }
    }

    #[test]
    fn nothing_is_stopped_when_no_capture_needs_an_indicator() {
        for state in [
            RecorderState::Idle,
            RecorderState::Consenting,
            RecorderState::Failed,
        ] {
            assert!(!is_capture_without_indicator(state, false, 99));
        }
    }

    #[test]
    fn a_capture_is_not_stopped_while_the_app_header_shows_it() {
        for state in [
            RecorderState::Recording,
            RecorderState::Paused,
            RecorderState::Stopping,
        ] {
            assert!(!is_capture_without_indicator(state, true, 99));
        }
    }

    #[test]
    fn a_capture_is_stopped_when_goodboy_is_behind_and_the_chip_cannot_be_shown() {
        for state in [
            RecorderState::Recording,
            RecorderState::Paused,
            RecorderState::Stopping,
        ] {
            let is_main_frontmost = false;
            assert!(is_capture_without_indicator(
                state,
                is_main_frontmost,
                KEEPALIVE_MAX_FAILURES
            ));
        }
    }

    #[test]
    fn a_focus_change_wakes_the_tick_before_its_timeout() {
        let alerts = CallAlerts::default();
        alerts.wake_chip();
        let started = std::time::Instant::now();
        wait_for_wake(&alerts.chip_wake, Duration::from_secs(30));
        assert!(started.elapsed() < Duration::from_secs(5));
    }

    #[test]
    fn the_tick_waits_its_full_turn_when_nothing_woke_it() {
        let alerts = CallAlerts::default();
        let started = std::time::Instant::now();
        wait_for_wake(&alerts.chip_wake, Duration::from_millis(40));
        assert!(started.elapsed() >= Duration::from_millis(30));
    }

    #[test]
    fn the_tick_shows_a_due_chip_that_is_not_open() {
        assert_eq!(tick_of(true, false, false, None), Tick::Show);
    }

    #[test]
    fn the_tick_hides_an_open_chip_that_is_no_longer_due() {
        assert_eq!(tick_of(false, true, false, Some(false)), Tick::Hide);
    }

    #[test]
    fn the_tick_leaves_a_chip_alone_when_nothing_changed() {
        assert_eq!(tick_of(true, true, true, Some(true)), Tick::Steady);
        assert_eq!(tick_of(false, false, false, None), Tick::Steady);
        assert_eq!(tick_of(true, true, true, None), Tick::Steady);
    }

    #[test]
    fn the_tick_refreshes_an_open_chip_when_it_can_no_longer_be_closed() {
        assert_eq!(tick_of(true, true, false, Some(true)), Tick::Refresh);
        assert_eq!(tick_of(true, true, true, Some(false)), Tick::Refresh);
    }

    #[test]
    fn the_tick_refreshes_a_chip_opened_by_a_command_whose_frame_went_stale() {
        let chip = ChipView::default();
        chip.note_sent(true);
        assert_eq!(
            tick_of(true, true, false, chip.held().sent_can_close),
            Tick::Refresh
        );
        chip.note_sent(false);
        assert_eq!(
            tick_of(true, true, false, chip.held().sent_can_close),
            Tick::Steady
        );
    }
}
