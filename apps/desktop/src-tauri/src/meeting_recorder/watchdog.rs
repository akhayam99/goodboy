use std::time::Duration;

use tauri::{AppHandle, Manager};

use super::recorder::Recorder;
use crate::util::now_ms;

const TICK: Duration = Duration::from_secs(5);

fn is_any_window_visible(app: &AppHandle) -> bool {
    app.webview_windows()
        .values()
        .any(|window| window.is_visible().unwrap_or(false))
}

pub(crate) fn spawn(app: AppHandle, recorder: Recorder) {
    let spawned = std::thread::Builder::new()
        .name("meeting-recorder-watch".to_string())
        .spawn(move || loop {
            std::thread::sleep(TICK);
            recorder.watch(is_any_window_visible(&app), now_ms());
        });
    if let Err(error) = spawned {
        log::warn!("meeting recorder watchdog did not start: {error}");
    }
}
