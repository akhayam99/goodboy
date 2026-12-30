#![cfg_attr(not(target_os = "macos"), allow(dead_code, unused_imports))]

use std::collections::{HashMap, HashSet};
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

#[derive(Debug, PartialEq, Eq)]
struct Asked {
    id: u64,
    label: String,
}

#[derive(Default, Debug)]
struct Quit {
    last_id: u64,
    asked: Option<Asked>,
    stopping: Option<HashSet<String>>,
    held: HashMap<String, usize>,
}

#[derive(Default, Clone)]
pub struct QuitState(Arc<Mutex<Quit>>);

#[derive(Clone, Serialize)]
struct QuitAsk {
    id: u64,
    count: usize,
}

#[derive(Debug, PartialEq, Eq)]
enum QuitStep {
    Leave,
    Ask(u64),
}

impl QuitState {
    fn request(&self, live: usize, label: &str) -> QuitStep {
        let mut quit = lock_or_recover(&self.0);
        if live == 0 || quit.stopping.is_some() {
            return QuitStep::Leave;
        }
        quit.last_id += 1;
        let id = quit.last_id;
        quit.asked = Some(Asked {
            id,
            label: label.to_string(),
        });
        QuitStep::Ask(id)
    }

    fn hold(&self, label: &str, count: usize) {
        let mut quit = lock_or_recover(&self.0);
        if count == 0 {
            quit.held.remove(label);
            return;
        }
        quit.held.insert(label.to_string(), count);
    }

    fn held(&self, windows: &HashSet<String>) -> usize {
        lock_or_recover(&self.0)
            .held
            .iter()
            .filter(|(label, _)| windows.contains(*label))
            .map(|(_, count)| count)
            .sum()
    }

    fn claim(&self, id: u64, label: &str) {
        let mut quit = lock_or_recover(&self.0);
        let is_the_asked_page = quit
            .asked
            .as_ref()
            .is_some_and(|asked| asked.id == id && asked.label == label);
        if is_the_asked_page {
            quit.asked = None;
        }
    }

    fn is_unclaimed(&self, id: u64) -> bool {
        lock_or_recover(&self.0)
            .asked
            .as_ref()
            .is_some_and(|asked| asked.id == id)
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

pub(crate) fn is_app_window(label: &str) -> bool {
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
    let state = app.state::<QuitState>().inner().clone();
    let live = app
        .state::<crate::turn::TurnRegistry>()
        .live_turns()
        .count()
        + state.held(&app_window_labels(app));
    let Some(label) = front_window_label(app) else {
        app.exit(0);
        return;
    };
    let QuitStep::Ask(id) = state.request(live, &label) else {
        app.exit(0);
        return;
    };
    if label == MAIN_WINDOW {
        crate::window_close::reveal_main(app);
    }
    let ask = QuitAsk { id, count: live };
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
        if !state.is_unclaimed(id) {
            return;
        }
        log::warn!("[quit] fallback label={label}");
        app.exit(0);
    });
}

#[tauri::command]
pub fn app_quit_claim(window: Window, state: State<'_, QuitState>, id: u64) {
    state.claim(id, window.label());
}

#[tauri::command]
pub fn app_quit_held(window: Window, state: State<'_, QuitState>, count: usize) {
    state.hold(window.label(), count);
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

    fn asked(state: &QuitState, label: &str) -> u64 {
        match state.request(1, label) {
            QuitStep::Ask(id) => id,
            QuitStep::Leave => panic!("the page is asked"),
        }
    }

    #[test]
    fn leaves_at_once_when_no_agent_works() {
        let state = QuitState::default();

        assert_eq!(state.request(0, "main"), QuitStep::Leave);
    }

    #[test]
    fn counts_the_answers_that_wait_in_the_windows_still_open() {
        let state = QuitState::default();
        state.hold("main", 1);
        state.hold("win-harborline", 1);

        assert_eq!(state.held(&labels(&["main", "win-harborline"])), 2);
        assert_eq!(state.held(&labels(&["main"])), 1);
        state.hold("main", 0);
        assert_eq!(state.held(&labels(&["main"])), 0);
    }

    #[test]
    fn asks_when_an_agent_works_in_any_window() {
        let state = QuitState::default();

        assert!(matches!(state.request(3, "main"), QuitStep::Ask(_)));
    }

    #[test]
    fn a_page_that_never_answers_is_due_for_the_fallback() {
        let state = QuitState::default();
        let id = asked(&state, "main");

        assert!(state.is_unclaimed(id));
    }

    #[test]
    fn a_page_that_answers_keeps_the_app_open() {
        let state = QuitState::default();
        let id = asked(&state, "main");
        state.claim(id, "main");

        assert!(!state.is_unclaimed(id));
    }

    #[test]
    fn a_second_quit_asks_again_so_a_page_that_froze_later_is_left() {
        let state = QuitState::default();
        let first = asked(&state, "main");
        state.claim(first, "main");
        let second = asked(&state, "main");

        assert!(!state.is_unclaimed(first));
        assert!(state.is_unclaimed(second));
    }

    #[test]
    fn a_late_answer_to_the_first_quit_never_holds_the_second() {
        let state = QuitState::default();
        let first = asked(&state, "main");
        let second = asked(&state, "win-harborline");

        state.claim(first, "main");
        assert!(state.is_unclaimed(second));
        state.claim(second, "main");
        assert!(state.is_unclaimed(second));
        state.claim(second, "win-harborline");

        assert!(!state.is_unclaimed(second));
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

        assert_eq!(state.request(2, "main"), QuitStep::Leave);
        assert!(!state.start_stopping(labels(&["main"])));
    }

    #[test]
    fn only_the_windows_with_a_page_of_the_app_are_waited_for() {
        assert!(is_app_window("main"));
        assert!(is_app_window("win-0f1e"));
        assert!(!is_app_window("call-chip"));
    }

    #[test]
    fn sends_the_number_of_agents_and_the_id_to_the_page() {
        let payload = serde_json::to_value(QuitAsk { id: 7, count: 3 }).unwrap();

        assert_eq!(payload, serde_json::json!({ "id": 7, "count": 3 }));
    }
}
