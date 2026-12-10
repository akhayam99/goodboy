use serde::{Deserialize, Serialize};
use tauri::{AppHandle, LogicalSize, Manager, Monitor, WebviewUrl, WebviewWindowBuilder};

use super::alerts_place::{is_on_a_screen, place_file_in, ChipPlace, Place};
use super::alerts_runner::CallAlerts;
use super::error::CalendarError;
use crate::meeting_recorder::state::RecorderState;

pub(crate) const CHIP_LABEL: &str = "call-chip";
pub(crate) const CHIP_WIDTH: f64 = 384.0;
const MAIN_LABEL: &str = "main";
const CHIP_EDGE_INSET: f64 = 16.0;
const MIN_HEIGHT: f64 = 48.0;
const MAX_HEIGHT: f64 = 480.0;

#[derive(Debug, Clone, Copy, PartialEq)]
pub(crate) struct Screen {
    pub x: f64,
    pub y: f64,
    pub width: f64,
    pub height: f64,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct ChipDecision {
    pub key: String,
    pub can_close: bool,
    #[serde(default, skip_serializing_if = "std::ops::Not::not")]
    pub is_reminder: bool,
}

#[derive(Debug, Clone, Copy)]
pub(crate) struct DueParams<'a> {
    pub has_view: bool,
    pub decision: Option<&'a ChipDecision>,
    pub dismissed: Option<&'a str>,
    pub state: RecorderState,
    pub is_main_frontmost: bool,
}

pub(crate) fn chip_origin(screen: Screen, height: f64) -> (f64, f64) {
    let left = screen.x + (screen.width - CHIP_WIDTH - CHIP_EDGE_INSET).max(0.0);
    let top = screen.y + (screen.height - chip_height(height) - CHIP_EDGE_INSET).max(0.0);
    (left.round(), top.round())
}

pub(crate) fn is_reminder_in_front(
    decision: Option<&ChipDecision>,
    is_main_frontmost: bool,
) -> bool {
    is_main_frontmost && decision.is_some_and(|decision| decision.is_reminder)
}

pub(crate) fn chip_height(height: f64) -> f64 {
    if !height.is_finite() {
        return MIN_HEIGHT;
    }
    height.clamp(MIN_HEIGHT, MAX_HEIGHT).round()
}

pub(crate) fn is_indicator_required(state: RecorderState) -> bool {
    matches!(
        state,
        RecorderState::Recording | RecorderState::Paused | RecorderState::Stopping
    )
}

pub(crate) fn is_indicator_needed(state: RecorderState, is_main_frontmost: bool) -> bool {
    is_indicator_required(state) && !is_main_frontmost
}

pub(crate) fn is_chip_wanted(state: RecorderState, is_main_frontmost: bool) -> bool {
    state == RecorderState::Consenting || is_indicator_needed(state, is_main_frontmost)
}

pub(crate) fn is_chip_due(due: DueParams) -> bool {
    if !due.has_view {
        return false;
    }
    if is_indicator_needed(due.state, due.is_main_frontmost) {
        return true;
    }
    let Some(decision) = due.decision else {
        return false;
    };
    due.dismissed != Some(decision.key.as_str())
}

pub(crate) fn can_close_chip(
    decision: &ChipDecision,
    state: RecorderState,
    is_main_frontmost: bool,
) -> bool {
    decision.can_close && !is_chip_wanted(state, is_main_frontmost)
}

pub(crate) fn is_chip_focusable() -> bool {
    false
}

pub(crate) fn is_window_frontmost(is_visible: bool, is_minimized: bool, is_focused: bool) -> bool {
    is_visible && !is_minimized && is_focused
}

pub(crate) fn is_main_frontmost(app: &AppHandle) -> bool {
    app.get_window(MAIN_LABEL).is_some_and(|window| {
        is_window_frontmost(
            window.is_visible().unwrap_or(false),
            window.is_minimized().unwrap_or(false),
            window.is_focused().unwrap_or(false),
        )
    })
}

pub(crate) fn is_chip_open(app: &AppHandle) -> bool {
    app.get_window(CHIP_LABEL).is_some()
}

fn screen_of(monitor: &Monitor) -> Screen {
    let scale = match monitor.scale_factor() {
        factor if factor > 0.0 => factor,
        _ => 1.0,
    };
    Screen {
        x: f64::from(monitor.position().x) / scale,
        y: f64::from(monitor.position().y) / scale,
        width: f64::from(monitor.size().width) / scale,
        height: f64::from(monitor.size().height) / scale,
    }
}

pub(crate) fn work_screen_of(monitor: &Monitor) -> Screen {
    let scale = match monitor.scale_factor() {
        factor if factor > 0.0 => factor,
        _ => 1.0,
    };
    let area = monitor.work_area();
    Screen {
        x: f64::from(area.position.x) / scale,
        y: f64::from(area.position.y) / scale,
        width: f64::from(area.size.width) / scale,
        height: f64::from(area.size.height) / scale,
    }
}

fn active_screen(app: &AppHandle) -> Option<Screen> {
    let under_pointer = app
        .cursor_position()
        .ok()
        .and_then(|point| app.monitor_from_point(point.x, point.y).ok().flatten());
    under_pointer
        .or_else(|| app.primary_monitor().ok().flatten())
        .map(|monitor| work_screen_of(&monitor))
}

fn all_screens(app: &AppHandle) -> Vec<Screen> {
    app.available_monitors()
        .map(|monitors| monitors.iter().map(screen_of).collect())
        .unwrap_or_default()
}

fn failed(error: tauri::Error) -> CalendarError {
    CalendarError::Failed(error.to_string())
}

fn place_file_of(app: &AppHandle) -> Option<std::path::PathBuf> {
    app.path()
        .app_data_dir()
        .ok()
        .map(|dir| place_file_in(&dir))
}

pub(crate) fn chip_spot(kept: Option<Place>, screens: &[Screen], fallback: Place) -> Place {
    kept.filter(|place| is_on_a_screen(*place, screens))
        .unwrap_or(fallback)
}

pub(crate) fn logical_place(x: i32, y: i32, scale: f64) -> Place {
    let scale = match scale {
        value if value > 0.0 => value,
        _ => 1.0,
    };
    Place {
        x: f64::from(x) / scale,
        y: f64::from(y) / scale,
    }
}

pub(crate) fn on_main_focus_changed(window: &tauri::Window) {
    if window.label() != MAIN_LABEL {
        return;
    }
    if let Some(alerts) = window.app_handle().try_state::<CallAlerts>() {
        alerts.wake_chip();
    }
}

pub(crate) fn on_chip_moved(window: &tauri::Window, position: &tauri::PhysicalPosition<i32>) {
    let scale = window.scale_factor().unwrap_or(1.0);
    remember_move(
        window.app_handle(),
        logical_place(position.x, position.y, scale),
        crate::util::now_ms(),
    );
}

fn remember_move(app: &AppHandle, place: Place, now_ms: i64) {
    let Some(book) = app.try_state::<ChipPlace>() else {
        return;
    };
    let Some(to_write) = book.moved(place, now_ms) else {
        return;
    };
    let Some(file) = place_file_of(app) else {
        return;
    };
    if let Err(error) = super::alerts_place::write_place(&file, to_write) {
        log::warn!("[calendar] chip_place_not_kept reason={error}");
    }
}

pub(crate) fn show_chip(app: &AppHandle, height: f64) -> Result<bool, CalendarError> {
    if app.get_window(CHIP_LABEL).is_some() {
        return Ok(false);
    }
    let default = active_screen(app)
        .map(|screen| chip_origin(screen, height))
        .unwrap_or((0.0, CHIP_EDGE_INSET));
    let fallback = Place {
        x: default.0,
        y: default.1,
    };
    let book = app.try_state::<ChipPlace>();
    if let (Some(book), Some(file)) = (book.as_ref(), place_file_of(app)) {
        book.load_once(&file);
    }
    let kept = book.as_ref().and_then(|book| book.kept());
    let spot = chip_spot(kept, &all_screens(app), fallback);
    if let Some(book) = book.as_ref() {
        book.ask(spot);
    }
    let (x, y) = (spot.x, spot.y);
    WebviewWindowBuilder::new(app, CHIP_LABEL, WebviewUrl::App("index.html".into()))
        .title("Goodboy call")
        .inner_size(CHIP_WIDTH, chip_height(height))
        .position(x, y)
        .resizable(false)
        .maximizable(false)
        .minimizable(false)
        .decorations(false)
        .always_on_top(true)
        .content_protected(true)
        .visible_on_all_workspaces(true)
        .skip_taskbar(true)
        .shadow(true)
        .focused(false)
        .focusable(is_chip_focusable())
        .accept_first_mouse(true)
        .visible(false)
        .build()
        .map_err(failed)?;
    Ok(true)
}

fn keep_default_corner(app: &AppHandle, window: &tauri::Window, height: f64) {
    let Some(book) = app.try_state::<ChipPlace>() else {
        return;
    };
    if book
        .kept()
        .is_some_and(|kept| is_on_a_screen(kept, &all_screens(app)))
    {
        return;
    }
    let Some(screen) = active_screen(app) else {
        return;
    };
    let (x, y) = chip_origin(screen, height);
    book.ask(Place { x, y });
    if let Err(error) = window.set_position(tauri::LogicalPosition::new(x, y)) {
        log::warn!("[calendar] chip_corner_not_kept reason={error}");
    }
}

pub(crate) fn resize_chip(app: &AppHandle, height: f64) -> Result<(), CalendarError> {
    let Some(window) = app.get_window(CHIP_LABEL) else {
        return Ok(());
    };
    window
        .set_size(LogicalSize::new(CHIP_WIDTH, chip_height(height)))
        .map_err(failed)?;
    keep_default_corner(app, &window, height);
    window.show().map_err(failed)?;
    if let Some(book) = app.try_state::<ChipPlace>() {
        book.settle();
    }
    Ok(())
}

pub(crate) fn hide_chip(app: &AppHandle) -> Result<(), CalendarError> {
    let Some(window) = app.get_window(CHIP_LABEL) else {
        return Ok(());
    };
    keep_place(app);
    window.destroy().map_err(failed)
}

pub(crate) fn keep_place(app: &AppHandle) {
    let Some(place) = app
        .try_state::<ChipPlace>()
        .and_then(|book| book.take_unwritten())
    else {
        return;
    };
    let Some(file) = place_file_of(app) else {
        return;
    };
    if let Err(error) = super::alerts_place::write_place(&file, place) {
        log::warn!("[calendar] chip_place_not_kept reason={error}");
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_chip_sits_in_the_bottom_right_corner_of_the_screen() {
        let origin = chip_origin(
            Screen {
                x: 0.0,
                y: 0.0,
                width: 1440.0,
                height: 900.0,
            },
            120.0,
        );
        assert_eq!(origin, (1040.0, 764.0));
    }

    #[test]
    fn a_work_area_smaller_than_the_screen_keeps_the_corner_clear_of_the_dock() {
        let work = Screen {
            x: 0.0,
            y: 25.0,
            width: 1440.0,
            height: 800.0,
        };
        let full = Screen {
            x: 0.0,
            y: 0.0,
            width: 1440.0,
            height: 900.0,
        };
        assert_eq!(chip_origin(work, 120.0), (1040.0, 689.0));
        assert!(chip_origin(work, 120.0).1 < chip_origin(full, 120.0).1);
        assert!(is_on_a_screen(
            Place {
                x: 1040.0,
                y: 689.0
            },
            &[full]
        ));
    }

    #[test]
    fn a_taller_chip_grows_upward_from_the_corner() {
        let screen = Screen {
            x: 0.0,
            y: 0.0,
            width: 1440.0,
            height: 900.0,
        };
        assert_eq!(chip_origin(screen, 200.0).1, 684.0);
        assert_eq!(chip_origin(screen, 200.0).0, chip_origin(screen, 120.0).0);
    }

    #[test]
    fn a_reminder_gives_way_to_the_toast_only_while_goodboy_is_in_front() {
        let reminder = ChipDecision {
            is_reminder: true,
            ..decision("soon:1000", true)
        };
        let offer = decision("offered:acme-sync", true);
        assert!(is_reminder_in_front(Some(&reminder), true));
        assert!(!is_reminder_in_front(Some(&reminder), false));
        assert!(!is_reminder_in_front(Some(&offer), true));
        assert!(!is_reminder_in_front(None, true));
    }

    #[test]
    fn the_chip_follows_a_screen_to_the_left_of_the_main_one() {
        let origin = chip_origin(
            Screen {
                x: -1920.0,
                y: -120.0,
                width: 1920.0,
                height: 1080.0,
            },
            120.0,
        );
        assert_eq!(origin, (-400.0, 824.0));
    }

    #[test]
    fn the_chip_stays_on_a_screen_narrower_than_itself() {
        let origin = chip_origin(
            Screen {
                x: 100.0,
                y: 0.0,
                width: 300.0,
                height: 600.0,
            },
            120.0,
        );
        assert_eq!(origin.0, 100.0);
    }

    #[test]
    fn the_indicator_is_required_from_the_first_captured_second_to_the_last_written_one() {
        for (state, is_required) in [
            (RecorderState::Idle, false),
            (RecorderState::Consenting, false),
            (RecorderState::Recording, true),
            (RecorderState::Paused, true),
            (RecorderState::Stopping, true),
            (RecorderState::Failed, false),
        ] {
            assert_eq!(is_indicator_required(state), is_required);
        }
    }

    #[test]
    fn the_notice_step_always_wants_a_chip_and_a_recording_wants_one_when_goodboy_is_not_in_front()
    {
        assert!(is_chip_wanted(RecorderState::Consenting, true));
        assert!(is_chip_wanted(RecorderState::Consenting, false));
        assert!(is_chip_wanted(RecorderState::Recording, false));
        assert!(!is_chip_wanted(RecorderState::Recording, true));
        assert!(is_chip_wanted(RecorderState::Paused, false));
        assert!(!is_chip_wanted(RecorderState::Paused, true));
        assert!(!is_chip_wanted(RecorderState::Idle, false));
        assert!(!is_chip_wanted(RecorderState::Failed, false));
    }

    fn decision(key: &str, can_close: bool) -> ChipDecision {
        ChipDecision {
            key: key.to_string(),
            can_close,
            is_reminder: false,
        }
    }

    #[test]
    fn a_quiet_view_shows_only_when_goodboy_is_not_in_front_and_a_capture_runs() {
        let quiet = |state, is_main_frontmost| {
            is_chip_due(DueParams {
                has_view: true,
                decision: None,
                dismissed: None,
                state,
                is_main_frontmost,
            })
        };
        assert!(!quiet(RecorderState::Recording, true));
        assert!(quiet(RecorderState::Recording, false));
        assert!(quiet(RecorderState::Paused, false));
        assert!(quiet(RecorderState::Stopping, false));
        assert!(!quiet(RecorderState::Idle, false));
    }

    #[test]
    fn a_decision_shows_over_other_apps_even_when_goodboy_is_in_front() {
        let offer = decision("offered:acme-sync", true);
        let due = |dismissed| {
            is_chip_due(DueParams {
                has_view: true,
                decision: Some(&offer),
                dismissed,
                state: RecorderState::Idle,
                is_main_frontmost: true,
            })
        };
        assert!(due(None));
        assert!(due(Some("offered:northwind-standup")));
    }

    #[test]
    fn a_closed_decision_stays_closed_until_the_next_decision() {
        let cut = decision("cut:harborline-sync:1000", true);
        let due = |dismissed| {
            is_chip_due(DueParams {
                has_view: true,
                decision: Some(&cut),
                dismissed,
                state: RecorderState::Recording,
                is_main_frontmost: true,
            })
        };
        assert!(!due(Some("cut:harborline-sync:1000")));
        assert!(due(Some("ended:harborline-sync:900")));
    }

    #[test]
    fn a_closed_decision_comes_back_when_it_is_the_only_indicator() {
        let cut = decision("cut:harborline-sync:1000", true);
        assert!(is_chip_due(DueParams {
            has_view: true,
            decision: Some(&cut),
            dismissed: Some("cut:harborline-sync:1000"),
            state: RecorderState::Recording,
            is_main_frontmost: false,
        }));
    }

    #[test]
    fn no_view_means_no_chip() {
        let offer = decision("offered:acme-sync", true);
        assert!(!is_chip_due(DueParams {
            has_view: false,
            decision: Some(&offer),
            dismissed: None,
            state: RecorderState::Recording,
            is_main_frontmost: false,
        }));
    }

    #[test]
    fn only_a_closable_decision_closes_and_never_while_it_is_the_indicator() {
        let offer = decision("offered:acme-sync", true);
        let notice = decision("notice:acme-sync", false);
        assert!(can_close_chip(&offer, RecorderState::Idle, true));
        assert!(can_close_chip(&offer, RecorderState::Recording, true));
        assert!(!can_close_chip(&offer, RecorderState::Recording, false));
        assert!(!can_close_chip(&offer, RecorderState::Consenting, true));
        assert!(!can_close_chip(&notice, RecorderState::Idle, true));
    }

    #[test]
    fn the_chip_never_takes_focus_from_the_window_in_front() {
        assert!(!is_chip_focusable());
    }

    #[test]
    fn goodboy_is_in_front_only_when_its_window_is_visible_not_minimized_and_focused() {
        assert!(is_window_frontmost(true, false, true));
        assert!(!is_window_frontmost(false, false, true));
        assert!(!is_window_frontmost(true, true, true));
        assert!(!is_window_frontmost(true, false, false));
    }

    #[test]
    fn a_visible_window_behind_another_app_gets_the_chip_and_cannot_close_it() {
        let is_main_frontmost = is_window_frontmost(true, false, false);
        let offer = decision("offered:acme-sync", true);
        assert!(is_chip_due(DueParams {
            has_view: true,
            decision: None,
            dismissed: None,
            state: RecorderState::Recording,
            is_main_frontmost,
        }));
        assert!(!can_close_chip(
            &offer,
            RecorderState::Recording,
            is_main_frontmost
        ));
        assert!(is_indicator_needed(
            RecorderState::Recording,
            is_main_frontmost
        ));
    }

    #[test]
    fn a_kept_spot_wins_only_while_it_is_on_a_screen() {
        let screens = [Screen {
            x: 0.0,
            y: 0.0,
            width: 1440.0,
            height: 900.0,
        }];
        let fallback = Place {
            x: 1040.0,
            y: 764.0,
        };
        let kept = Place { x: 100.0, y: 200.0 };
        assert_eq!(chip_spot(Some(kept), &screens, fallback), kept);
        assert_eq!(
            chip_spot(Some(Place { x: 9_000.0, y: 0.0 }), &screens, fallback),
            fallback
        );
        assert_eq!(chip_spot(None, &screens, fallback), fallback);
    }

    #[test]
    fn a_dragged_position_is_read_in_logical_pixels() {
        assert_eq!(logical_place(1056, 88, 2.0), Place { x: 528.0, y: 44.0 });
        assert_eq!(logical_place(300, 40, 0.0), Place { x: 300.0, y: 40.0 });
    }

    #[test]
    fn a_decision_reads_its_wire_shape() {
        let wire = serde_json::json!({ "key": "offered:acme-sync", "canClose": true });
        let parsed: ChipDecision = serde_json::from_value(wire.clone()).unwrap();
        assert_eq!(parsed, decision("offered:acme-sync", true));
        assert_eq!(serde_json::to_value(&parsed).unwrap(), wire);
    }

    #[test]
    fn a_reminder_decision_reads_its_flag() {
        let wire = serde_json::json!({ "key": "soon:1000", "canClose": true, "isReminder": true });
        let parsed: ChipDecision = serde_json::from_value(wire.clone()).unwrap();
        assert!(parsed.is_reminder);
        assert_eq!(serde_json::to_value(&parsed).unwrap(), wire);
    }

    #[test]
    fn the_height_stays_between_one_row_and_a_short_list() {
        assert_eq!(chip_height(20.0), 48.0);
        assert_eq!(chip_height(132.4), 132.0);
        assert_eq!(chip_height(2_000.0), 480.0);
        assert_eq!(chip_height(f64::NAN), 48.0);
    }
}
