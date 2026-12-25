#![cfg_attr(not(target_os = "macos"), allow(dead_code))]

use std::sync::Mutex;

use serde::Serialize;
use tauri::{AppHandle, Emitter, Manager};

use crate::platform::fn_hold::{FnHold, Input, Phase};
use crate::util::lock_or_recover;

pub(crate) const FN_HOLD_EVENT: &str = "voice-fn-hold";

#[derive(Clone, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct FnHoldPayload {
    pub(crate) phase: &'static str,
}

pub(crate) struct FnKey {
    hold: Mutex<FnHold>,
}

fn phase_name(phase: Phase) -> &'static str {
    match phase {
        Phase::Down => "down",
        Phase::Up => "up",
        Phase::Broken => "broken",
    }
}

fn step(app: &AppHandle, input: Input, target: Option<&str>) {
    let Some(key) = app.try_state::<FnKey>() else {
        return;
    };
    let Some(phase) = lock_or_recover(&key.hold).step(input) else {
        return;
    };
    let payload = FnHoldPayload {
        phase: phase_name(phase),
    };
    let label = match target {
        Some(label) => Some(label.to_string()),
        None => front_window_label(app),
    };
    let Some(label) = label else {
        return;
    };
    if let Err(error) = app.emit_to(label.as_str(), FN_HOLD_EVENT, payload) {
        log::warn!("[voice] fn_hold_event_failed reason={error}");
    }
}

fn front_window_label(app: &AppHandle) -> Option<String> {
    app.windows()
        .into_iter()
        .find(|(_, window)| window.is_focused().unwrap_or(false))
        .map(|(label, _)| label)
}

#[cfg(target_os = "macos")]
fn flags_now() -> usize {
    crate::platform::key_monitor::current_flags()
}

#[cfg(not(target_os = "macos"))]
fn flags_now() -> usize {
    0
}

pub(crate) fn on_focus_changed(app: &AppHandle, window_label: &str, is_focused: bool) {
    let input = match is_focused {
        true => Input::FocusGained { flags: flags_now() },
        false => Input::FocusLost,
    };
    step(app, input, Some(window_label));
}

#[cfg(target_os = "macos")]
pub(crate) fn start(app: &AppHandle) {
    use crate::platform::key_monitor;
    app.manage(FnKey {
        hold: Mutex::new(FnHold::new(key_monitor::current_flags())),
    });
    let app = app.clone();
    key_monitor::install_fn_hold(move |input| step(&app, input, None));
}

#[cfg(not(target_os = "macos"))]
pub(crate) fn start(_app: &AppHandle) {}

#[cfg(test)]
mod tests {
    use serde_json::json;

    use super::*;
    use crate::util::wire_shape::assert_wire_value;

    #[test]
    fn wire_shape_fn_hold() {
        assert_wire_value(
            &FnHoldPayload {
                phase: phase_name(Phase::Broken),
            },
            json!({ "phase": "broken" }),
        );
    }

    #[test]
    fn names_every_phase_for_the_window() {
        assert_eq!(phase_name(Phase::Down), "down");
        assert_eq!(phase_name(Phase::Up), "up");
    }
}
