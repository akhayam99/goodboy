use serde::{Deserialize, Serialize};
use tauri::{AppHandle, LogicalSize, Manager, Monitor, WebviewUrl, WebviewWindowBuilder};

use super::alerts_place::{is_on_a_screen, place_file_in, ChipPlace, Kept, Place, Size};
use super::alerts_runner::CallAlerts;
use super::error::CalendarError;
use crate::meeting_recorder::state::RecorderState;

pub(crate) const CHIP_LABEL: &str = "call-chip";
pub(crate) const CHIP_WIDTH: f64 = 448.0;
const MAIN_LABEL: &str = "main";
const CHIP_EDGE_INSET: f64 = 16.0;
const MIN_WIDTH: f64 = 96.0;
const MIN_HEIGHT: f64 = 32.0;
const MAX_HEIGHT: f64 = 480.0;
const LEGACY_WIDTH: f64 = 384.0;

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
    pub is_indicator_closed: bool,
}

#[derive(Debug, Clone, Copy, PartialEq)]
pub(crate) struct Frame {
    pub place: Place,
    pub size: Size,
}

pub(crate) fn chip_size(width: f64, height: f64) -> Size {
    Size {
        width: chip_width(width),
        height: chip_height(height),
    }
}

pub(crate) fn chip_origin(screen: Screen, size: Size) -> (f64, f64) {
    let left = screen.x + (screen.width - size.width - CHIP_EDGE_INSET).max(0.0);
    let top = screen.y + (screen.height - size.height - CHIP_EDGE_INSET).max(0.0);
    (left.round(), top.round())
}

fn kept_edge(start: f64, length: f64, next_length: f64, is_far_half: bool) -> f64 {
    match is_far_half {
        true => start + length - next_length,
        false => start,
    }
}

fn inside(start: f64, length: f64, low: f64, room: f64) -> f64 {
    start.min(low + room - length).max(low)
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct ChipAnchor {
    pub is_right: bool,
    pub is_bottom: bool,
}

pub(crate) fn chip_anchor(frame: Frame, work: Screen) -> ChipAnchor {
    let Frame { place, size } = frame;
    ChipAnchor {
        is_right: place.x + size.width / 2.0 > work.x + work.width / 2.0,
        is_bottom: place.y + size.height / 2.0 > work.y + work.height / 2.0,
    }
}

pub(crate) fn resized_place(frame: Frame, size: Size, work: Screen, anchor: ChipAnchor) -> Place {
    let Frame { place, size: old } = frame;
    let x = kept_edge(place.x, old.width, size.width, anchor.is_right);
    let y = kept_edge(place.y, old.height, size.height, anchor.is_bottom);
    Place {
        x: inside(x, size.width, work.x, work.width).round(),
        y: inside(y, size.height, work.y, work.height).round(),
    }
}

pub(crate) fn is_reminder_in_front(
    decision: Option<&ChipDecision>,
    is_main_frontmost: bool,
) -> bool {
    is_main_frontmost && decision.is_some_and(|decision| decision.is_reminder)
}

pub(crate) fn chip_width(width: f64) -> f64 {
    if !width.is_finite() {
        return CHIP_WIDTH;
    }
    width.clamp(MIN_WIDTH, CHIP_WIDTH).round()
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
    let is_decision_open = due
        .decision
        .is_some_and(|decision| due.dismissed != Some(decision.key.as_str()));
    if is_decision_open {
        return true;
    }
    is_indicator_needed(due.state, due.is_main_frontmost) && !due.is_indicator_closed
}

pub(crate) fn can_close_chip(decision: Option<&ChipDecision>, state: RecorderState) -> bool {
    if state == RecorderState::Consenting {
        return false;
    }
    match decision {
        Some(decision) => decision.can_close,
        None => is_indicator_required(state),
    }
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

#[derive(Debug, Clone, Copy, PartialEq)]
pub(crate) struct Opening {
    pub place: Place,
    pub size: Size,
    pub anchor: ChipAnchor,
}

const TOP_LEFT: ChipAnchor = ChipAnchor {
    is_right: false,
    is_bottom: false,
};

fn screen_of_frame(frame: Frame, screens: &[Screen]) -> Option<Screen> {
    let x = frame.place.x + frame.size.width / 2.0;
    let y = frame.place.y + frame.size.height / 2.0;
    screens.iter().copied().find(|screen| {
        x >= screen.x
            && x < screen.x + screen.width
            && y >= screen.y
            && y < screen.y + screen.height
    })
}

pub(crate) fn chip_opening(
    kept: Option<Kept>,
    screens: &[Screen],
    active: Option<Screen>,
) -> Opening {
    let size = match kept.and_then(|kept| kept.size) {
        Some(size) => chip_size(size.width, size.height),
        None => chip_size(MIN_WIDTH, MIN_HEIGHT),
    };
    let Some(kept) = kept.filter(|kept| is_on_a_screen(kept.place, screens)) else {
        let (x, y) = active
            .map(|screen| chip_origin(screen, size))
            .unwrap_or((0.0, CHIP_EDGE_INSET));
        let place = Place { x, y };
        let anchor = active.map(|screen| chip_anchor(Frame { place, size }, screen));
        return Opening {
            place,
            size,
            anchor: anchor.unwrap_or(TOP_LEFT),
        };
    };
    let last = Frame {
        place: kept.place,
        size: match kept.size {
            Some(_) => size,
            None => Size {
                width: LEGACY_WIDTH,
                height: size.height,
            },
        },
    };
    let screen = screen_of_frame(last, screens).or(active);
    let anchor = kept
        .anchor
        .or_else(|| screen.map(|screen| chip_anchor(last, screen)))
        .unwrap_or(TOP_LEFT);
    let place = match (kept.size, screen) {
        (None, Some(screen)) => resized_place(last, size, screen, anchor),
        _ => kept.place,
    };
    Opening {
        place,
        size,
        anchor,
    }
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
    let app = window.app_handle();
    let place = logical_place(position.x, position.y, scale);
    let anchor = frame_of_window(window)
        .zip(work_screen_of_window(app, window))
        .map(|(frame, work)| {
            chip_anchor(
                Frame {
                    place,
                    size: frame.size,
                },
                work,
            )
        });
    remember_move(app, place, anchor, crate::util::now_ms());
}

fn remember_move(app: &AppHandle, place: Place, anchor: Option<ChipAnchor>, now_ms: i64) {
    let Some(book) = app.try_state::<ChipPlace>() else {
        return;
    };
    let Some(to_write) = book.moved(place, anchor, now_ms) else {
        return;
    };
    let Some(file) = place_file_of(app) else {
        return;
    };
    if let Err(error) = super::alerts_place::write_place(&file, to_write) {
        log::warn!("[calendar] chip_place_not_kept reason={error}");
    }
}

fn frame_of_window(window: &tauri::Window) -> Option<Frame> {
    let scale = window.scale_factor().ok().filter(|scale| *scale > 0.0)?;
    let position = window.outer_position().ok()?;
    let size = window.outer_size().ok()?;
    Some(Frame {
        place: logical_place(position.x, position.y, scale),
        size: Size {
            width: f64::from(size.width) / scale,
            height: f64::from(size.height) / scale,
        },
    })
}

fn work_screen_of_window(app: &AppHandle, window: &tauri::Window) -> Option<Screen> {
    window
        .current_monitor()
        .ok()
        .flatten()
        .map(|monitor| work_screen_of(&monitor))
        .or_else(|| active_screen(app))
}

#[cfg(target_os = "macos")]
fn quiet_window(window: &tauri::WebviewWindow) {
    let handle = window.clone();
    let asked = window.run_on_main_thread(move || {
        let Ok(ns_window) = handle.ns_window() else {
            return;
        };
        let is_refused = unsafe { crate::platform::quiet_window::refuse_activation(ns_window) };
        unsafe { crate::platform::quiet_window::join_full_screen(ns_window) };
        if !is_refused {
            log::warn!("[calendar] chip_activates reason=no_selector");
        }
    });
    if let Err(error) = asked {
        log::warn!("[calendar] chip_activates reason={error}");
    }
}

#[cfg(not(target_os = "macos"))]
fn quiet_window(_window: &tauri::WebviewWindow) {}

#[cfg(target_os = "macos")]
fn refresh_shadow(window: &tauri::Window) {
    let handle = window.clone();
    let asked = window.run_on_main_thread(move || {
        if let Ok(ns_window) = handle.ns_window() {
            unsafe { crate::platform::quiet_window::refresh_shadow(ns_window) };
        }
    });
    if let Err(error) = asked {
        log::warn!("[calendar] chip_shadow_not_refreshed reason={error}");
    }
}

#[cfg(not(target_os = "macos"))]
fn refresh_shadow(_window: &tauri::Window) {}

pub(crate) fn show_chip(app: &AppHandle) -> Result<bool, CalendarError> {
    if app.get_window(CHIP_LABEL).is_some() {
        return Ok(false);
    }
    let book = app.try_state::<ChipPlace>();
    if let (Some(book), Some(file)) = (book.as_ref(), place_file_of(app)) {
        book.load_once(&file);
    }
    let kept = book.as_ref().and_then(|book| book.kept_now());
    let Opening {
        place: spot,
        size,
        anchor,
    } = chip_opening(kept, &all_screens(app), active_screen(app));
    if let Some(book) = book.as_ref() {
        book.ask(spot);
        book.anchor_or(anchor);
    }
    let window = WebviewWindowBuilder::new(app, CHIP_LABEL, WebviewUrl::App("index.html".into()))
        .title("Goodboy call")
        .inner_size(size.width, size.height)
        .position(spot.x, spot.y)
        .resizable(false)
        .maximizable(false)
        .minimizable(false)
        .decorations(false)
        .transparent(true)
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
    quiet_window(&window);
    Ok(true)
}

fn place_resized(
    app: &AppHandle,
    window: &tauri::Window,
    size: Size,
) -> Option<(Place, ChipAnchor)> {
    let frame = frame_of_window(window)?;
    let work = work_screen_of_window(app, window)?;
    let chosen = chip_anchor(frame, work);
    let anchor = match app.try_state::<ChipPlace>() {
        Some(book) => book.anchor_or(chosen),
        None => chosen,
    };
    Some((resized_place(frame, size, work, anchor), anchor))
}

pub(crate) fn resize_chip(
    app: &AppHandle,
    width: f64,
    height: f64,
) -> Result<Option<ChipAnchor>, CalendarError> {
    let Some(window) = app.get_window(CHIP_LABEL) else {
        return Ok(None);
    };
    let size = chip_size(width, height);
    let resized = place_resized(app, &window, size);
    let place = resized.map(|(place, _)| place);
    if let (Some(place), Some(book)) = (place, app.try_state::<ChipPlace>()) {
        book.resized(place, size, crate::util::now_ms());
    }
    window
        .set_size(LogicalSize::new(size.width, size.height))
        .map_err(failed)?;
    if let Some(place) = place {
        window
            .set_position(tauri::LogicalPosition::new(place.x, place.y))
            .map_err(failed)?;
    }
    window.show().map_err(failed)?;
    refresh_shadow(&window);
    if let Some(book) = app.try_state::<ChipPlace>() {
        book.settle();
    }
    Ok(resized.map(|(_, anchor)| anchor))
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

    const DESK: Screen = Screen {
        x: 0.0,
        y: 0.0,
        width: 1440.0,
        height: 900.0,
    };

    fn sized(width: f64, height: f64) -> Size {
        Size { width, height }
    }

    fn frame(x: f64, y: f64, width: f64, height: f64) -> Frame {
        Frame {
            place: Place { x, y },
            size: sized(width, height),
        }
    }

    fn anchored_once(frame: Frame, size: Size, work: Screen) -> Place {
        resized_place(frame, size, work, chip_anchor(frame, work))
    }

    fn dragged_file(x: f64, y: f64) -> Option<Kept> {
        Some(Kept {
            place: Place { x, y },
            size: None,
            anchor: None,
        })
    }

    #[test]
    fn the_chip_sits_in_the_bottom_right_corner_of_the_screen() {
        let origin = chip_origin(
            Screen {
                x: 0.0,
                y: 0.0,
                width: 1440.0,
                height: 900.0,
            },
            sized(384.0, 120.0),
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
        let size = sized(384.0, 120.0);
        assert_eq!(chip_origin(work, size), (1040.0, 689.0));
        assert!(chip_origin(work, size).1 < chip_origin(full, size).1);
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
        let (tall, short) = (sized(384.0, 200.0), sized(384.0, 120.0));
        assert_eq!(chip_origin(screen, tall).1, 684.0);
        assert_eq!(chip_origin(screen, tall).0, chip_origin(screen, short).0);
    }

    #[test]
    fn the_anchored_corner_is_the_screen_corner_nearest_to_the_chip() {
        let low_right = chip_anchor(frame(1040.0, 800.0, 384.0, 52.0), DESK);
        assert!(low_right.is_right && low_right.is_bottom);
        let high_left = chip_anchor(frame(40.0, 60.0, 170.0, 36.0), DESK);
        assert!(!high_left.is_right && !high_left.is_bottom);
    }

    #[test]
    fn a_card_that_shrinks_to_a_pill_keeps_its_anchored_corner() {
        let place = anchored_once(frame(1040.0, 800.0, 384.0, 52.0), sized(170.0, 36.0), DESK);
        assert_eq!((place.x + 170.0, place.y + 36.0), (1424.0, 852.0));
    }

    #[test]
    fn a_window_near_the_middle_comes_back_to_its_place_after_it_grows_and_shrinks() {
        let pill = frame(600.0, 400.0, 170.0, 36.0);
        let card = sized(448.0, 52.0);
        let anchor = chip_anchor(pill, DESK);
        let grown = resized_place(pill, card, DESK, anchor);
        let back = resized_place(
            Frame {
                place: grown,
                size: card,
            },
            pill.size,
            DESK,
            anchor,
        );
        assert_eq!(grown, pill.place);
        assert_eq!(back, pill.place);
    }

    #[test]
    fn a_window_anchored_right_keeps_its_right_edge_even_from_the_left_half() {
        let right = ChipAnchor {
            is_right: true,
            is_bottom: false,
        };
        let place = resized_place(
            frame(300.0, 100.0, 448.0, 52.0),
            sized(170.0, 36.0),
            DESK,
            right,
        );
        assert_eq!(place, Place { x: 578.0, y: 100.0 });
    }

    #[test]
    fn a_first_open_sits_in_the_default_corner_and_anchors_there() {
        let opening = chip_opening(None, &[DESK], Some(DESK));
        assert_eq!(opening.size, sized(MIN_WIDTH, MIN_HEIGHT));
        assert_eq!(
            (opening.place.x, opening.place.y),
            chip_origin(DESK, opening.size)
        );
        assert!(opening.anchor.is_right && opening.anchor.is_bottom);
    }

    #[test]
    fn an_old_place_file_with_no_size_opens_on_the_side_its_full_card_was_on() {
        let opening = chip_opening(dragged_file(700.0, 100.0), &[DESK], Some(DESK));
        assert!(opening.anchor.is_right);
        assert_eq!(opening.place.x + opening.size.width, 700.0 + LEGACY_WIDTH);
        let card = sized(448.0, 52.0);
        let grown = resized_place(
            Frame {
                place: opening.place,
                size: opening.size,
            },
            card,
            DESK,
            opening.anchor,
        );
        assert_eq!(grown.x + card.width, 700.0 + LEGACY_WIDTH);
        let left = chip_opening(dragged_file(40.0, 100.0), &[DESK], Some(DESK));
        assert!(!left.anchor.is_right);
        assert_eq!(left.place, Place { x: 40.0, y: 100.0 });
    }

    #[test]
    fn a_kept_anchor_and_size_open_as_they_were_left() {
        let kept = Kept {
            place: Place { x: 600.0, y: 400.0 },
            size: Some(sized(448.0, 52.0)),
            anchor: Some(ChipAnchor {
                is_right: false,
                is_bottom: false,
            }),
        };
        let opening = chip_opening(Some(kept), &[DESK], Some(DESK));
        assert_eq!(opening.place, kept.place);
        assert_eq!(opening.size, sized(448.0, 52.0));
        assert!(!opening.anchor.is_right);
    }

    #[test]
    fn a_kept_place_off_every_screen_opens_in_the_default_corner() {
        let opening = chip_opening(dragged_file(9_000.0, 0.0), &[DESK], Some(DESK));
        assert_eq!(
            (opening.place.x, opening.place.y),
            chip_origin(DESK, opening.size)
        );
    }

    #[test]
    fn a_narrow_chip_keeps_the_same_inset_from_the_right_edge() {
        assert_eq!(chip_origin(DESK, sized(200.0, 48.0)), (1224.0, 836.0));
    }

    #[test]
    fn a_window_in_the_right_half_keeps_its_right_edge_when_its_width_changes() {
        let place = anchored_once(
            frame(1040.0, 100.0, 384.0, 120.0),
            sized(200.0, 120.0),
            DESK,
        );
        assert_eq!(
            place,
            Place {
                x: 1224.0,
                y: 100.0
            }
        );
        let back = anchored_once(
            frame(1224.0, 100.0, 200.0, 120.0),
            sized(384.0, 120.0),
            DESK,
        );
        assert_eq!(
            back,
            Place {
                x: 1040.0,
                y: 100.0
            }
        );
    }

    #[test]
    fn a_window_in_the_left_half_keeps_its_left_edge_when_its_width_changes() {
        let place = anchored_once(frame(40.0, 100.0, 384.0, 120.0), sized(200.0, 120.0), DESK);
        assert_eq!(place, Place { x: 40.0, y: 100.0 });
    }

    #[test]
    fn a_window_in_the_bottom_half_keeps_its_bottom_edge_and_one_on_top_its_top() {
        let low = anchored_once(frame(40.0, 700.0, 384.0, 120.0), sized(384.0, 64.0), DESK);
        assert_eq!(low, Place { x: 40.0, y: 756.0 });
        let high = anchored_once(frame(40.0, 60.0, 384.0, 120.0), sized(384.0, 64.0), DESK);
        assert_eq!(high, Place { x: 40.0, y: 60.0 });
    }

    #[test]
    fn the_default_corner_stays_the_bottom_right_one_through_a_resize() {
        let first = sized(384.0, 120.0);
        let (x, y) = chip_origin(DESK, first);
        let next = sized(240.0, 64.0);
        let place = anchored_once(
            Frame {
                place: Place { x, y },
                size: first,
            },
            next,
            DESK,
        );
        let (corner_x, corner_y) = chip_origin(DESK, next);
        assert_eq!(
            place,
            Place {
                x: corner_x,
                y: corner_y
            }
        );
    }

    #[test]
    fn a_resize_never_leaves_the_window_outside_the_work_area() {
        let work = Screen {
            x: 0.0,
            y: 25.0,
            width: 1440.0,
            height: 800.0,
        };
        let grown = anchored_once(frame(1300.0, 40.0, 100.0, 48.0), sized(384.0, 480.0), work);
        assert_eq!(grown, Place { x: 1016.0, y: 40.0 });
        let dragged_off = anchored_once(
            frame(-200.0, 880.0, 384.0, 120.0),
            sized(384.0, 120.0),
            work,
        );
        assert_eq!(dragged_off, Place { x: 0.0, y: 705.0 });
        let above = anchored_once(frame(600.0, -30.0, 384.0, 120.0), sized(384.0, 120.0), work);
        assert_eq!(above.y, 25.0);
    }

    #[test]
    fn a_window_larger_than_a_tiny_screen_starts_at_its_corner() {
        let tiny = Screen {
            x: 100.0,
            y: 50.0,
            width: 300.0,
            height: 200.0,
        };
        let place = anchored_once(frame(120.0, 60.0, 200.0, 100.0), sized(384.0, 480.0), tiny);
        assert_eq!(place, Place { x: 100.0, y: 50.0 });
    }

    #[test]
    fn a_resize_on_a_screen_left_of_the_main_one_uses_that_screen() {
        let left = Screen {
            x: -1920.0,
            y: 0.0,
            width: 1920.0,
            height: 1080.0,
        };
        let place = anchored_once(frame(-500.0, 900.0, 384.0, 120.0), sized(200.0, 64.0), left);
        assert_eq!(
            place,
            Place {
                x: -316.0,
                y: 956.0
            }
        );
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
            sized(384.0, 120.0),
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
            sized(384.0, 120.0),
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
                is_indicator_closed: false,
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
                is_indicator_closed: false,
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
                is_indicator_closed: false,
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
            is_indicator_closed: false,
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
            is_indicator_closed: false,
        }));
    }

    #[test]
    fn a_closable_decision_closes_and_the_notice_step_never_does() {
        let offer = decision("offered:acme-sync", true);
        let notice = decision("notice:acme-sync", false);
        assert!(can_close_chip(Some(&offer), RecorderState::Idle));
        assert!(can_close_chip(Some(&offer), RecorderState::Recording));
        assert!(!can_close_chip(Some(&offer), RecorderState::Consenting));
        assert!(!can_close_chip(Some(&notice), RecorderState::Idle));
        assert!(!can_close_chip(Some(&notice), RecorderState::Recording));
    }

    #[test]
    fn the_running_indicator_closes_and_a_view_with_nothing_running_does_not() {
        for (state, can_close) in [
            (RecorderState::Recording, true),
            (RecorderState::Paused, true),
            (RecorderState::Stopping, true),
            (RecorderState::Idle, false),
            (RecorderState::Consenting, false),
            (RecorderState::Failed, false),
        ] {
            assert_eq!(can_close_chip(None, state), can_close);
        }
    }

    #[test]
    fn a_closed_indicator_is_not_due_until_a_decision_comes() {
        let closed = |decision, dismissed| {
            is_chip_due(DueParams {
                has_view: true,
                decision,
                dismissed,
                state: RecorderState::Recording,
                is_main_frontmost: false,
                is_indicator_closed: true,
            })
        };
        let ended = decision("ended:harborline-sync:900", true);
        assert!(!closed(None, None));
        assert!(closed(Some(&ended), None));
        assert!(!closed(Some(&ended), Some("ended:harborline-sync:900")));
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
    fn a_visible_window_behind_another_app_gets_the_chip_and_can_close_it() {
        let is_main_frontmost = is_window_frontmost(true, false, false);
        let offer = decision("offered:acme-sync", true);
        assert!(is_chip_due(DueParams {
            has_view: true,
            decision: None,
            dismissed: None,
            state: RecorderState::Recording,
            is_main_frontmost,
            is_indicator_closed: false,
        }));
        assert!(can_close_chip(Some(&offer), RecorderState::Recording));
        assert!(is_indicator_needed(
            RecorderState::Recording,
            is_main_frontmost
        ));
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
        assert_eq!(chip_height(20.0), 32.0);
        assert_eq!(chip_height(40.0), 40.0);
        assert_eq!(chip_height(132.4), 132.0);
        assert_eq!(chip_height(2_000.0), 480.0);
        assert_eq!(chip_height(f64::NAN), 32.0);
    }

    #[test]
    fn the_width_stays_between_a_small_pill_and_the_full_card() {
        assert_eq!(chip_width(20.0), 96.0);
        assert_eq!(chip_width(213.6), 214.0);
        assert_eq!(chip_width(2_000.0), 448.0);
        assert_eq!(chip_width(f64::INFINITY), 448.0);
        assert_eq!(chip_width(f64::NAN), 448.0);
        assert_eq!(chip_size(10.0, 10.0), sized(96.0, 32.0));
    }
}
