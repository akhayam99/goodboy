use serde::Serialize;
use tauri::{AppHandle, Emitter, EventTarget, Manager, Runtime, Url};

use super::guard::{self, AppOrigins};
use super::host::{failed, open_tab, webview_of, OpenTab};
use super::reason::{self, NOT_WEB_ADDRESS, TAB_GONE, TOO_MANY_POPUPS, WINDOW_GONE};
use super::registry::{BrowserRegistry, PopupSeat, SeatRefusal, TabFacts};
use crate::util::MessageError;

#[cfg(target_os = "macos")]
mod threaded;

#[cfg(target_os = "macos")]
pub(super) use threaded::watch;

pub(crate) const MAX_HIDDEN_POPUPS: usize = 4;
pub(crate) const TAB_OPENED_EVENT: &str = "browser://tab-opened";
#[cfg_attr(not(target_os = "macos"), allow(dead_code))]
pub(crate) const TAB_ENDED_EVENT: &str = "browser://tab-ended";
pub(crate) const POPUP_REFUSED_EVENT: &str = "browser://popup-refused";

#[cfg_attr(not(target_os = "macos"), allow(dead_code))]
#[derive(Clone, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct TabEnded {
    pub(crate) tab_id: String,
    pub(crate) session_id: String,
    pub(crate) opener_id: String,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct PopupRefused {
    pub(crate) opener_id: String,
    pub(crate) session_id: String,
    pub(crate) reason: String,
}

pub(super) fn open_apart<R: Runtime>(app: &AppHandle<R>, opener_id: &str, target: &Url) {
    let Some(url) = target_of(app, opener_id, target) else {
        return;
    };
    let seat = match reserve_popup(app, opener_id) {
        Ok(seat) => seat,
        Err(error) => {
            tell_refused(app, opener_id, &error);
            return;
        }
    };
    let app = app.clone();
    tauri::async_runtime::spawn(async move {
        if let Err(error) = fill_popup(&app, &seat, url) {
            tell_refused(&app, &seat.opener_id, &error);
        }
    });
}

pub(crate) fn target_of<R: Runtime>(
    app: &AppHandle<R>,
    opener_id: &str,
    target: &Url,
) -> Option<Url> {
    let allowed = guard::popup_target(target, &AppOrigins::of_app(app));
    if allowed.is_none() {
        log::warn!("{}", guard::refusal_note(target, NOT_WEB_ADDRESS));
        tell_refused(app, opener_id, &reason::refused(NOT_WEB_ADDRESS));
    }
    allowed
}

pub(crate) fn tell_refused<R: Runtime>(app: &AppHandle<R>, opener_id: &str, error: &MessageError) {
    log::warn!("[browser] popup_refused reason={error}");
    let registry = app.state::<BrowserRegistry>();
    let (Some(opener), Some(window_label)) =
        (registry.facts(opener_id), registry.window_of(opener_id))
    else {
        return;
    };
    let _ = app.emit_to(
        EventTarget::webview_window(&window_label),
        POPUP_REFUSED_EVENT,
        &PopupRefused {
            opener_id: opener.id,
            session_id: opener.session_id,
            reason: error.to_string(),
        },
    );
}

#[cfg_attr(not(target_os = "macos"), allow(dead_code))]
pub(crate) fn end_popup<R: Runtime>(
    app: &AppHandle<R>,
    tab_id: &str,
) -> Result<Option<TabEnded>, MessageError> {
    let registry = app.state::<BrowserRegistry>();
    let (Some(facts), Some(window_label)) = (registry.facts(tab_id), registry.window_of(tab_id))
    else {
        return Ok(None);
    };
    let Some(opener_id) = facts.opener_id else {
        return Ok(None);
    };
    super::host::close_tab(app, tab_id)?;
    let ended = TabEnded {
        tab_id: facts.id,
        session_id: facts.session_id,
        opener_id,
    };
    let _ = app.emit_to(
        EventTarget::webview_window(&window_label),
        TAB_ENDED_EVENT,
        &ended,
    );
    Ok(Some(ended))
}

pub(crate) fn reserve_popup<R: Runtime>(
    app: &AppHandle<R>,
    opener_id: &str,
) -> Result<PopupSeat, MessageError> {
    app.state::<BrowserRegistry>()
        .reserve_popup(opener_id, MAX_HIDDEN_POPUPS)
        .map_err(|refusal| match refusal {
            SeatRefusal::OpenerGone => reason::failed(TAB_GONE),
            SeatRefusal::Full => reason::refused(TOO_MANY_POPUPS),
        })
}

pub(crate) fn fill_popup<R: Runtime>(
    app: &AppHandle<R>,
    seat: &PopupSeat,
    url: Url,
) -> Result<TabFacts, MessageError> {
    let opened = open_beside(app, seat, url);
    app.state::<BrowserRegistry>().release_popup(seat);
    let facts = opened?;
    let _ = app.emit_to(
        EventTarget::webview_window(&seat.window_label),
        TAB_OPENED_EVENT,
        &facts,
    );
    Ok(facts)
}

fn open_beside<R: Runtime>(
    app: &AppHandle<R>,
    seat: &PopupSeat,
    url: Url,
) -> Result<TabFacts, MessageError> {
    let window = app
        .get_window(&seat.window_label)
        .ok_or_else(|| reason::failed(WINDOW_GONE))?;
    let bounds = webview_of(app, &seat.opener_id)?.bounds().map_err(failed)?;
    open_tab(
        &window,
        OpenTab {
            session_id: &seat.session_id,
            profile: seat.profile,
            url,
            position: bounds.position,
            size: bounds.size,
            is_shown: false,
            opener_id: Some(&seat.opener_id),
            generation: Some(seat.generation),
        },
    )
}

#[cfg(test)]
mod tests {
    #[cfg(target_os = "macos")]
    mod native_tests;

    use serde_json::json;

    use super::*;
    use crate::util::wire_shape::assert_wire_value;

    #[test]
    fn wire_shape_tab_ended() {
        assert_wire_value(
            &TabEnded {
                tab_id: "0f1e".to_string(),
                session_id: "harborline".to_string(),
                opener_id: "1a2b".to_string(),
            },
            json!({ "tabId": "0f1e", "sessionId": "harborline", "openerId": "1a2b" }),
        );
    }

    #[test]
    fn wire_shape_popup_refused() {
        assert_wire_value(
            &PopupRefused {
                opener_id: "1a2b".to_string(),
                session_id: "harborline".to_string(),
                reason: TOO_MANY_POPUPS.to_string(),
            },
            json!({
                "openerId": "1a2b",
                "sessionId": "harborline",
                "reason": "too-many-popups",
            }),
        );
    }
}
