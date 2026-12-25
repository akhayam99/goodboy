#![cfg_attr(not(target_os = "macos"), allow(dead_code, unused_imports))]

use std::collections::HashSet;
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};

use serde::Serialize;
use tauri::{AppHandle, Emitter, EventTarget, Manager, State, Window};

use crate::util::lock_or_recover;
use crate::window_close::CLOSE_FALLBACK;

const QUIT_ASK_EVENT: &str = "goodboy://quit-ask";
const QUIT_STOP_EVENT: &str = "goodboy://quit-stop";
const STOP_DEADLINE: Duration = Duration::from_secs(5);
const STOP_POLL: Duration = Duration::from_millis(50);
const MAIN_WINDOW: &str = "main";
const APP_WINDOW_PREFIX: &str = "win-";

#[derive(Default, Debug)]
struct Quit {
    asked_at: Option<Instant>,
    is_claimed: bool,
    stopping: Option<HashSet<String>>,
}

#[derive(Default, Clone)]
pub struct QuitState(Arc<Mutex<Quit>>);

#[derive(Clone, Serialize)]
struct QuitAsk {
    count: usize,
}

#[derive(Debug, PartialEq, Eq)]
enum QuitStep {
    Leave,
    Ask,
}

impl QuitState {
    fn request(&self, live: usize, at: Instant) -> QuitStep {
        let mut quit = lock_or_recover(&self.0);
        if live == 0 || quit.stopping.is_some() {
            return QuitStep::Leave;
        }
        quit.asked_at = Some(at);
        quit.is_claimed = false;
        QuitStep::Ask
    }

    fn claim(&self) {
        lock_or_recover(&self.0).is_claimed = true;
    }

    fn is_unclaimed(&self, at: Instant) -> bool {
        let quit = lock_or_recover(&self.0);
        quit.asked_at == Some(at) && !quit.is_claimed
    }

    fn start_stopping(&self, labels: HashSet<String>) -> bool {
        let mut quit = lock_or_recover(&self.0);
        if quit.stopping.is_some() {
            return false;
        }
        quit.stopping = Some(labels);
        true
    }

    fn stopped(&self, label: &str) {
        if let Some(labels) = lock_or_recover(&self.0).stopping.as_mut() {
            labels.remove(label);
        }
    }

    fn is_every_window_stopped(&self) -> bool {
        lock_or_recover(&self.0)
            .stopping
            .as_ref()
            .is_some_and(HashSet::is_empty)
    }
}

fn is_app_window(label: &str) -> bool {
    label == MAIN_WINDOW || label.starts_with(APP_WINDOW_PREFIX)
}

fn app_window_labels(app: &AppHandle) -> HashSet<String> {
    app.windows()
        .into_keys()
        .filter(|label| is_app_window(label))
        .collect()
}

#[cfg(target_os = "macos")]
fn front_window_label(app: &AppHandle) -> Option<String> {
    let windows = app.windows();
    let focused = windows
        .values()
        .filter(|window| is_app_window(window.label()))
        .find(|window| window.is_focused().unwrap_or(false))
        .map(|window| window.label().to_string());
    focused.or_else(|| {
        windows
            .contains_key(MAIN_WINDOW)
            .then(|| MAIN_WINDOW.to_string())
    })
}

#[cfg(target_os = "macos")]
pub fn request(app: &AppHandle) {
    let live = app
        .state::<crate::turn::TurnRegistry>()
        .live_turns()
        .count();
    let state = app.state::<QuitState>().inner().clone();
    let at = Instant::now();
    if state.request(live, at) == QuitStep::Leave {
        app.exit(0);
        return;
    }
    let Some(label) = front_window_label(app) else {
        app.exit(0);
        return;
    };
    if label == MAIN_WINDOW {
        crate::window_close::reveal_main(app);
    }
    let ask = QuitAsk { count: live };
    if let Err(error) = app.emit_to(
        EventTarget::webview_window(label.as_str()),
        QUIT_ASK_EVENT,
        ask,
    ) {
        log::warn!("[quit] ask_failed label={label} error={error}");
        app.exit(0);
        return;
    }
    let app = app.clone();
    std::thread::spawn(move || {
        std::thread::sleep(CLOSE_FALLBACK);
        if !state.is_unclaimed(at) {
            return;
        }
        log::warn!("[quit] fallback label={label}");
        app.exit(0);
    });
}

#[tauri::command]
pub fn app_quit_claim(state: State<'_, QuitState>) {
    state.claim();
}

#[tauri::command]
pub fn app_quit_confirm(app: AppHandle, state: State<'_, QuitState>) {
    if !state.start_stopping(app_window_labels(&app)) {
        return;
    }
    if let Err(error) = app.emit(QUIT_STOP_EVENT, ()) {
        log::warn!("[quit] stop_failed error={error}");
    }
    let state = state.inner().clone();
    std::thread::spawn(move || {
        let deadline = Instant::now() + STOP_DEADLINE;
        while !state.is_every_window_stopped() && Instant::now() < deadline {
            std::thread::sleep(STOP_POLL);
        }
        app.exit(0);
    });
}

#[tauri::command]
pub fn app_quit_stopped(window: Window, state: State<'_, QuitState>) {
    state.stopped(window.label());
}

#[cfg(test)]
mod tests {
    use super::*;

    fn labels(names: &[&str]) -> HashSet<String> {
        names.iter().map(|name| (*name).to_string()).collect()
    }

    #[test]
    fn leaves_at_once_when_no_agent_works() {
        let state = QuitState::default();

        assert_eq!(state.request(0, Instant::now()), QuitStep::Leave);
    }

    #[test]
    fn asks_when_an_agent_works_in_any_window() {
        let state = QuitState::default();

        assert_eq!(state.request(3, Instant::now()), QuitStep::Ask);
    }

    #[test]
    fn a_page_that_never_answers_is_due_for_the_fallback() {
        let state = QuitState::default();
        let at = Instant::now();
        state.request(1, at);

        assert!(state.is_unclaimed(at));
    }

    #[test]
    fn a_page_that_answers_keeps_the_app_open() {
        let state = QuitState::default();
        let at = Instant::now();
        state.request(1, at);
        state.claim();

        assert!(!state.is_unclaimed(at));
    }

    #[test]
    fn a_second_quit_asks_again_so_a_page_that_froze_later_is_left() {
        let state = QuitState::default();
        let first = Instant::now();
        state.request(1, first);
        state.claim();
        let second = first + Duration::from_secs(9);

        assert_eq!(state.request(1, second), QuitStep::Ask);
        assert!(!state.is_unclaimed(first));
        assert!(state.is_unclaimed(second));
    }

    #[test]
    fn waits_for_every_window_to_stop_its_agents() {
        let state = QuitState::default();
        assert!(state.start_stopping(labels(&["main", "win-harborline"])));
        state.stopped("main");
        assert!(!state.is_every_window_stopped());
        state.stopped("win-harborline");

        assert!(state.is_every_window_stopped());
    }

    #[test]
    fn a_quit_while_stopping_leaves_at_once() {
        let state = QuitState::default();
        state.start_stopping(labels(&["main"]));

        assert_eq!(state.request(2, Instant::now()), QuitStep::Leave);
        assert!(!state.start_stopping(labels(&["main"])));
    }

    #[test]
    fn only_the_windows_with_a_page_of_the_app_are_waited_for() {
        assert!(is_app_window("main"));
        assert!(is_app_window("win-0f1e"));
        assert!(!is_app_window("call-chip"));
    }

    #[test]
    fn sends_the_number_of_agents_to_the_page() {
        let payload = serde_json::to_value(QuitAsk { count: 3 }).unwrap();

        assert_eq!(payload, serde_json::json!({ "count": 3 }));
    }
}
