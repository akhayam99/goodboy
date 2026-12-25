use tauri::{AppHandle, Emitter, EventTarget, Manager, Rect, Runtime, Url, Webview};

use super::super::guard::AppOrigins;
use super::super::host::{attach, builder_for, close_tab, failed};
use super::super::passkey;
use super::super::reason::{self, INVALID_ADDRESS, TAB_GONE, WINDOW_GONE};
use super::super::registry::{BrowserRegistry, NewTab, PopupSeat, TabState};
use super::{end_popup, reserve_popup, target_of, tell_refused, TAB_OPENED_EVENT};
use crate::platform::web_popup::{self, GivenConfiguration, PopupAsk, PopupWatch, ViewHandle};
use crate::util::{now_ms, uuid_v4, MessageError};

const BLANK: &str = "about:blank";

struct Threaded {
    tab_id: String,
    view: ViewHandle,
}

pub(in crate::browser) fn watch<R: Runtime>(webview: &Webview<R>, tab_id: &str) {
    let ask_app = webview.app_handle().clone();
    let close_app = ask_app.clone();
    let asking = tab_id.to_string();
    let closing = tab_id.to_string();
    let watch = PopupWatch {
        on_ask: Box::new(move |ask| answer(&ask_app, &asking, ask)),
        on_close: Box::new(move || end_later(&close_app, &closing)),
    };
    let watched =
        webview.with_webview(move |platform| web_popup::watch_live_wk_web_view(platform, watch));
    if let Err(error) = watched {
        log::warn!("[browser] popup_watch_failed reason={error}");
    }
}

fn end_later<R: Runtime>(app: &AppHandle<R>, tab_id: &str) {
    let app = app.clone();
    let tab_id = tab_id.to_string();
    tauri::async_runtime::spawn_blocking(move || {
        if let Err(error) = end_popup(&app, &tab_id) {
            log::warn!("[browser] popup_end_failed reason={error}");
        }
    });
}

fn answer<R: Runtime>(app: &AppHandle<R>, opener_id: &str, ask: PopupAsk) -> Option<ViewHandle> {
    let address = match ask.address.as_str() {
        "" => BLANK,
        address => address,
    };
    let asked = Url::parse(address).ok()?;
    let url = target_of(app, opener_id, &asked)?;
    let opened = reserve_popup(app, opener_id).and_then(|seat| {
        let opened = open_threaded(app, &seat, &url, ask.configuration);
        app.state::<BrowserRegistry>().release_popup(&seat);
        opened.map(|opened| (opened, seat))
    });
    match opened {
        Ok((opened, seat)) => {
            settle_later(app, opened.tab_id, seat);
            Some(opened.view)
        }
        Err(error) => {
            tell_refused(app, opener_id, &error);
            None
        }
    }
}

fn open_threaded<R: Runtime>(
    app: &AppHandle<R>,
    seat: &PopupSeat,
    url: &Url,
    configuration: GivenConfiguration,
) -> Result<Threaded, MessageError> {
    let registry = app.state::<BrowserRegistry>();
    let window = app
        .get_window(&seat.window_label)
        .ok_or_else(|| reason::failed(WINDOW_GONE))?;
    let rect: Rect = registry
        .rect_of(&seat.opener_id)
        .ok_or_else(|| reason::failed(TAB_GONE))?;
    let blank = Url::parse(BLANK).map_err(|_| reason::refused(INVALID_ADDRESS))?;
    let tab_id = uuid_v4();
    let builder = builder_for(app, &tab_id, &blank, AppOrigins::of_app(app));
    let builder = web_popup::build_with_given(builder, configuration);
    let webview = attach(&window, builder, &tab_id, rect, false)?;
    let opened = view_of(&webview).and_then(|view| {
        registry
            .insert_popup(
                NewTab {
                    id: &tab_id,
                    session_id: &seat.session_id,
                    window_label: &seat.window_label,
                    profile: seat.profile,
                    url: url.as_str(),
                    rect,
                    is_shown: false,
                    opener_id: Some(&seat.opener_id),
                    now_ms: now_ms(),
                },
                seat.generation,
            )
            .map(|_| view)
            .map_err(|refusal| refusal.reason())
    });
    match opened {
        Ok(view) => Ok(Threaded { tab_id, view }),
        Err(error) => {
            let _ = webview.close();
            passkey::WATCHES.forget(&tab_id);
            Err(error)
        }
    }
}

fn view_of<R: Runtime>(webview: &Webview<R>) -> Result<ViewHandle, MessageError> {
    let (sender, receiver) = std::sync::mpsc::channel();
    webview
        .with_webview(move |platform| {
            let _ = sender.send(web_popup::handle_of(&platform));
        })
        .map_err(failed)?;
    receiver.try_recv().map_err(|_| reason::failed(TAB_GONE))
}

fn settle_later<R: Runtime>(app: &AppHandle<R>, tab_id: String, seat: PopupSeat) {
    let app = app.clone();
    tauri::async_runtime::spawn_blocking(move || {
        if let Err(error) = settle(&app, &tab_id, &seat) {
            log::warn!("[browser] popup_open_failed reason={error}");
        }
    });
}

fn settle<R: Runtime>(
    app: &AppHandle<R>,
    tab_id: &str,
    seat: &PopupSeat,
) -> Result<(), MessageError> {
    let registry = app.state::<BrowserRegistry>();
    let gate = registry.gate();
    if registry.state_of(&seat.opener_id) == Some(TabState::Closed) {
        drop(gate);
        return close_tab(app, tab_id);
    }
    drop(gate);
    let Some(facts) = registry.facts(tab_id) else {
        return Ok(());
    };
    let _ = app.emit_to(
        EventTarget::webview_window(&seat.window_label),
        TAB_OPENED_EVENT,
        &facts,
    );
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::super::super::tests::{app_with_windows, open, url};
    use super::super::fill_popup;
    use super::*;

    #[test]
    fn a_popup_stays_while_its_opener_lives() {
        let app = app_with_windows(&["main"]);
        let opener = open(&app, "main", "harborline");
        let seat = reserve_popup(app.handle(), &opener).expect("seat");
        let popup = fill_popup(app.handle(), &seat, url("https://example.com/")).expect("opens");

        settle(app.handle(), &popup.id, &seat).expect("settles");

        assert!(app.state::<BrowserRegistry>().facts(&popup.id).is_some());
    }

    #[test]
    fn a_popup_whose_opener_was_switched_out_meanwhile_closes() {
        let app = app_with_windows(&["main"]);
        let opener = open(&app, "main", "harborline");
        let seat = reserve_popup(app.handle(), &opener).expect("seat");
        let popup = fill_popup(app.handle(), &seat, url("https://example.com/")).expect("opens");
        let registry = app.state::<BrowserRegistry>();
        registry.mark_switched(&opener, now_ms());

        settle(app.handle(), &popup.id, &seat).expect("closes");

        assert!(registry.facts(&popup.id).is_none());
    }
}
