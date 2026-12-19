use std::collections::HashSet;

use serde::{Deserialize, Serialize};
use tauri::webview::NewWindowResponse;
use tauri::{
    AppHandle, Emitter, EventTarget, LogicalPosition, LogicalSize, Manager, Position, Rect,
    Runtime, Size, Url, Webview, WebviewBuilder, WebviewUrl, Window,
};

use super::console;
use super::guard::{self, AppOrigins};
use super::lifecycle;
use super::load;
use super::local::{self, LocalFile};
use super::page_keys;
#[cfg(target_os = "macos")]
use super::passkey;
use super::profile::{self, ProfileId};
#[cfg(target_os = "macos")]
use super::reason::HISTORY_UNAVAILABLE;
use super::reason::{
    self, INVALID_ADDRESS, NOT_WEB_ADDRESS, SESSION_CLOSING, TAB_GONE, TOO_MANY_POPUPS,
    UNSUPPORTED_PLATFORM, WINDOW_GONE,
};
use super::registry::{BrowserRegistry, NewTab, PopupSeat, SeatRefusal, TabFacts, TabState};
use super::visit_rows;
use crate::platform::web_history::{HistoryState, HistoryStep};
use crate::platform::web_user_agent::DevicePreset;
use crate::util::{now_ms, uuid_v4, MessageError};

const MIN_SIDE: f64 = 1.0;

#[cfg(target_os = "macos")]
const HISTORY_READ_TIMEOUT: std::time::Duration = std::time::Duration::from_secs(1);

pub(crate) const MAX_HIDDEN_POPUPS: usize = 4;
pub(crate) const TAB_OPENED_EVENT: &str = "browser://tab-opened";

#[cfg(target_os = "macos")]
pub(crate) const TAB_USER_AGENT: &str = crate::platform::web_user_agent::DESKTOP_AGENT;

#[cfg(not(target_os = "macos"))]
const STOP_SCRIPT: &str = "window.stop()";
#[cfg(not(target_os = "macos"))]
const BACK_SCRIPT: &str = "history.back()";
#[cfg(not(target_os = "macos"))]
const FORWARD_SCRIPT: &str = "history.forward()";

#[derive(Clone, Copy, Debug, PartialEq, Deserialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct TabBounds {
    pub(crate) x: f64,
    pub(crate) y: f64,
    pub(crate) width: f64,
    pub(crate) height: f64,
}

impl TabBounds {
    fn position(&self) -> Position {
        LogicalPosition::new(self.x, self.y).into()
    }

    fn size(&self) -> Size {
        LogicalSize::new(self.width.max(MIN_SIDE), self.height.max(MIN_SIDE)).into()
    }

    pub(crate) fn rect(&self) -> Rect {
        Rect {
            position: self.position(),
            size: self.size(),
        }
    }
}

pub(crate) struct OpenTab<'a> {
    pub(crate) session_id: &'a str,
    pub(crate) profile: ProfileId,
    pub(crate) url: Url,
    pub(crate) position: Position,
    pub(crate) size: Size,
    pub(crate) is_shown: bool,
    pub(crate) opener_id: Option<&'a str>,
    pub(crate) generation: Option<u64>,
}

impl<'a> OpenTab<'a> {
    pub(crate) fn at(
        session_id: &'a str,
        profile: ProfileId,
        url: Url,
        bounds: TabBounds,
        is_shown: bool,
    ) -> Self {
        Self {
            session_id,
            profile,
            url,
            position: bounds.position(),
            size: bounds.size(),
            is_shown,
            opener_id: None,
            generation: None,
        }
    }
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct TabCloseFailure {
    pub(crate) tab_id: String,
    pub(crate) reason: String,
}

#[derive(Clone, Debug, Default, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct SessionClosed {
    pub(crate) closed: usize,
    pub(crate) failed: Vec<TabCloseFailure>,
}

fn failed(error: tauri::Error) -> MessageError {
    MessageError::Failed(error.to_string())
}

pub(crate) fn open_tab<R: Runtime>(
    window: &Window<R>,
    tab: OpenTab<'_>,
) -> Result<TabFacts, MessageError> {
    let app = window.app_handle().clone();
    let origins = AppOrigins::of_app(&app);
    if !guard::may_open(&tab.url, &origins) {
        return Err(reason::refused(NOT_WEB_ADDRESS));
    }
    let registry = app.state::<BrowserRegistry>();
    let generation = tab
        .generation
        .unwrap_or_else(|| registry.generation(tab.session_id, window.label()));
    let gate = registry.gate();
    if registry.generation(tab.session_id, window.label()) != generation {
        return Err(reason::refused(SESSION_CLOSING));
    }
    if let Some(opener_id) = tab.opener_id {
        if matches!(registry.state_of(opener_id), None | Some(TabState::Closed)) {
            return Err(reason::failed(TAB_GONE));
        }
    }
    let id = uuid_v4();
    let rect = Rect {
        position: tab.position,
        size: tab.size,
    };
    profile::prepare(&app, &tab.profile)?;
    profile::activate(&app, &tab.profile, &gate)?;
    let webview = spawn_webview(window, &id, &tab.profile, &tab.url, rect, tab.is_shown)?;
    let registered = registry.insert_in_generation(
        NewTab {
            id: &id,
            session_id: tab.session_id,
            window_label: window.label(),
            profile: tab.profile,
            url: tab.url.as_str(),
            rect,
            is_shown: tab.is_shown,
            opener_id: tab.opener_id,
            now_ms: now_ms(),
        },
        generation,
    );
    match registered {
        Some(facts) => {
            lifecycle::enforce_cap(&app, window.label(), &gate);
            Ok(registry.facts(&id).unwrap_or(facts))
        }
        None => {
            let _ = webview.close();
            registry.remove(&id);
            #[cfg(target_os = "macos")]
            passkey::WATCHES.forget(&id);
            Err(reason::refused(SESSION_CLOSING))
        }
    }
}

pub(crate) fn load_local<R: Runtime>(
    app: &AppHandle<R>,
    tab_id: &str,
    file: &LocalFile,
) -> Result<TabFacts, MessageError> {
    let registry = app.state::<BrowserRegistry>();
    let token = registry
        .grant_local(tab_id, file)
        .ok_or_else(|| reason::failed(TAB_GONE))?;
    let live = local::live_url(&token, &file.path)
        .map(|live| local::routed(live, file.query.as_deref(), file.fragment.as_deref()))
        .ok_or_else(|| reason::refused(INVALID_ADDRESS))?;
    let shown = local::shown_address(&live);
    webview_of(app, tab_id)?.navigate(live).map_err(failed)?;
    registry
        .set_url(tab_id, &shown)
        .ok_or_else(|| reason::failed(TAB_GONE))
}

pub(super) fn spawn_webview<R: Runtime>(
    window: &Window<R>,
    id: &str,
    profile: &ProfileId,
    url: &Url,
    rect: Rect,
    is_shown: bool,
) -> Result<Webview<R>, MessageError> {
    let app = window.app_handle();
    let builder = builder_for(app, id, url, AppOrigins::of_app(app));
    let builder = profile::scope(app, builder, profile)?;
    let webview = window
        .add_child(builder, rect.position, rect.size)
        .map_err(failed)?;
    #[cfg(target_os = "macos")]
    watch_passkeys(&webview, id);
    #[cfg(target_os = "macos")]
    round_corners(&webview);
    page_keys::mark_tab_view(&webview);
    if !is_shown {
        if let Err(error) = webview.hide() {
            let _ = webview.close();
            return Err(failed(error));
        }
    }
    Ok(webview)
}

#[cfg(target_os = "macos")]
fn round_corners<R: Runtime>(webview: &Webview<R>) {
    if let Err(error) = webview.with_webview(crate::platform::web_corners::round_live_wk_web_view) {
        log::warn!("[browser] round_corners_failed reason={error}");
    }
}

#[cfg(target_os = "macos")]
fn watch_passkeys<R: Runtime>(webview: &Webview<R>, tab_id: &str) {
    let app = webview.app_handle().clone();
    let asked_tab = tab_id.to_string();
    let on_ask: passkey::OnAsk = std::sync::Arc::new(move || {
        let blocked = app
            .state::<BrowserRegistry>()
            .mark_passkey_blocked(&asked_tab);
        if let Some(facts) = blocked {
            lifecycle::announce(&app, &facts);
        }
    });
    let watched_tab = tab_id.to_string();
    let watched = webview.with_webview(move |platform| {
        passkey::watch_wk_web_view(platform, &watched_tab, on_ask);
    });
    if let Err(error) = watched {
        log::warn!("[browser] passkey_watch_failed reason={error}");
    }
}

pub(crate) fn refresh_urls<R: Runtime>(app: &AppHandle<R>, tabs: Vec<TabFacts>) -> Vec<TabFacts> {
    let registry = app.state::<BrowserRegistry>();
    refresh_with(&registry, tabs, |id| {
        webview_of(app, id)
            .ok()
            .and_then(|webview| crate::platform::web_url::live_url_of(&webview))
    })
}

pub(crate) fn refresh_with(
    registry: &BrowserRegistry,
    tabs: Vec<TabFacts>,
    read: impl Fn(&str) -> Option<Url>,
) -> Vec<TabFacts> {
    tabs.into_iter()
        .map(|facts| {
            if facts.state != TabState::Live {
                return facts;
            }
            let Some(live) = read(&facts.id) else {
                return facts;
            };
            let shown = local::shown_address(&live);
            if shown == facts.url {
                return facts;
            }
            registry.set_url(&facts.id, &shown).unwrap_or(facts)
        })
        .collect()
}

fn builder_for<R: Runtime>(
    app: &AppHandle<R>,
    id: &str,
    url: &Url,
    origins: AppOrigins,
) -> WebviewBuilder<R> {
    let navigation_origins = origins.clone();
    let navigation_app = app.clone();
    let navigation_tab = id.to_string();
    let popup_app = app.clone();
    let popup_opener = id.to_string();
    let load_tab = id.to_string();
    let title_tab = id.to_string();
    let builder = WebviewBuilder::new(guard::label_of(id), WebviewUrl::External(url.clone()));
    #[cfg(target_os = "macos")]
    let builder = builder.user_agent(TAB_USER_AGENT);
    builder
        .initialization_script_for_all_frames(console::tab_script())
        .on_navigation(move |target| {
            if guard::navigation_refusal(target, &navigation_origins).is_none() {
                return true;
            }
            let is_local = local::may_load(
                &navigation_app.state::<BrowserRegistry>(),
                &navigation_tab,
                target,
            );
            if is_local {
                return true;
            }
            guard::check_navigation(target, &navigation_origins)
        })
        .on_new_window(move |target, _features| {
            if let Some(target) = guard::popup_target(&target, &origins) {
                open_popup(&popup_app, &popup_opener, target);
            }
            NewWindowResponse::Deny
        })
        .on_download(|_webview, _event| false)
        .on_page_load(move |webview, payload| {
            load::report_load(
                webview.app_handle(),
                &load_tab,
                load::phase_of(payload.event()),
                &local::shown_address(payload.url()),
            );
        })
        .on_document_title_changed(move |webview, title| {
            let app = webview.app_handle();
            let registry = app.state::<BrowserRegistry>();
            let Some(facts) = registry.set_title(&title_tab, &title) else {
                return;
            };
            lifecycle::announce(app, &facts);
            let Some(navigation) = registry.navigation_of(&title_tab) else {
                return;
            };
            let webview = webview.clone();
            let tab_id = title_tab.clone();
            tauri::async_runtime::spawn_blocking(move || {
                let live = crate::platform::web_url::live_url_of(&webview);
                let app = webview.app_handle();
                let Some(address) =
                    titled_address(&app.state::<BrowserRegistry>(), &tab_id, navigation, live)
                else {
                    return;
                };
                visit_rows::save_visit_title(app, &facts.session_id, &address, &title);
            });
        })
}

pub(crate) fn titled_address(
    registry: &BrowserRegistry,
    tab_id: &str,
    navigation: u64,
    live: Option<Url>,
) -> Option<String> {
    if registry.navigation_of(tab_id) != Some(navigation) {
        return None;
    }
    live.map(|url| local::shown_address(&url))
}

fn open_popup<R: Runtime>(app: &AppHandle<R>, opener_id: &str, url: Url) {
    let seat = match reserve_popup(app, opener_id) {
        Ok(seat) => seat,
        Err(error) => {
            log::warn!("[browser] popup_refused reason={error}");
            return;
        }
    };
    let app = app.clone();
    tauri::async_runtime::spawn(async move {
        if let Err(error) = fill_popup(&app, &seat, url) {
            log::warn!("[browser] popup_open_failed reason={error}");
        }
    });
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

pub(crate) fn webview_of<R: Runtime>(
    app: &AppHandle<R>,
    tab_id: &str,
) -> Result<Webview<R>, MessageError> {
    app.get_webview(&guard::label_of(tab_id))
        .ok_or_else(|| reason::failed(TAB_GONE))
}

#[cfg(target_os = "macos")]
pub(crate) fn step_history<R: Runtime>(
    webview: &Webview<R>,
    step: HistoryStep,
) -> Result<(), MessageError> {
    webview
        .with_webview(move |platform| {
            crate::platform::web_history::step_live_wk_web_view(platform, step)
        })
        .map_err(failed)
}

#[cfg(not(target_os = "macos"))]
pub(crate) fn step_history<R: Runtime>(
    webview: &Webview<R>,
    step: HistoryStep,
) -> Result<(), MessageError> {
    let script = match step {
        HistoryStep::Back => BACK_SCRIPT,
        HistoryStep::Forward => FORWARD_SCRIPT,
    };
    webview.eval(script).map_err(failed)
}

#[cfg(target_os = "macos")]
pub(crate) fn stop_load<R: Runtime>(webview: &Webview<R>) -> Result<(), MessageError> {
    webview
        .with_webview(crate::platform::web_history::stop_live_wk_web_view)
        .map_err(failed)
}

#[cfg(not(target_os = "macos"))]
pub(crate) fn stop_load<R: Runtime>(webview: &Webview<R>) -> Result<(), MessageError> {
    webview.eval(STOP_SCRIPT).map_err(failed)
}

#[cfg(target_os = "macos")]
pub(crate) fn reload_from_origin<R: Runtime>(webview: &Webview<R>) -> Result<(), MessageError> {
    webview
        .with_webview(crate::platform::web_site_data::reload_from_origin)
        .map_err(failed)
}

#[cfg(not(target_os = "macos"))]
pub(crate) fn reload_from_origin<R: Runtime>(webview: &Webview<R>) -> Result<(), MessageError> {
    webview.reload().map_err(failed)
}

#[cfg(target_os = "macos")]
pub(crate) fn history_state<R: Runtime>(
    webview: &Webview<R>,
) -> Result<Option<HistoryState>, MessageError> {
    let (sender, receiver) = std::sync::mpsc::channel();
    webview
        .with_webview(move |platform| {
            let _ = sender.send(crate::platform::web_history::read_live_wk_web_view(
                platform,
            ));
        })
        .map_err(failed)?;
    receiver
        .recv_timeout(HISTORY_READ_TIMEOUT)
        .map(Some)
        .map_err(|_| reason::failed(HISTORY_UNAVAILABLE))
}

#[cfg(not(target_os = "macos"))]
pub(crate) fn history_state<R: Runtime>(
    _webview: &Webview<R>,
) -> Result<Option<HistoryState>, MessageError> {
    Ok(None)
}

pub(crate) fn make_inspectable<R: Runtime>(webview: &Webview<R>) -> Result<(), MessageError> {
    if !crate::platform::web_inspect::is_inspect_supported() {
        return Err(reason::refused(UNSUPPORTED_PLATFORM));
    }
    set_inspectable(webview)
}

#[cfg(target_os = "macos")]
fn set_inspectable<R: Runtime>(webview: &Webview<R>) -> Result<(), MessageError> {
    webview
        .with_webview(|platform| {
            crate::platform::web_inspect::make_live_wk_web_view_inspectable(platform)
        })
        .map_err(failed)
}

#[cfg(not(target_os = "macos"))]
fn set_inspectable<R: Runtime>(_webview: &Webview<R>) -> Result<(), MessageError> {
    Err(reason::refused(UNSUPPORTED_PLATFORM))
}

#[cfg(target_os = "macos")]
pub(crate) fn apply_user_agent<R: Runtime>(
    webview: &Webview<R>,
    preset: DevicePreset,
) -> Result<(), MessageError> {
    webview
        .with_webview(move |platform| {
            crate::platform::web_user_agent::set_live_wk_web_view_user_agent(platform, preset)
        })
        .map_err(failed)?;
    webview.reload().map_err(failed)
}

#[cfg(not(target_os = "macos"))]
pub(crate) fn apply_user_agent<R: Runtime>(
    _webview: &Webview<R>,
    _preset: DevicePreset,
) -> Result<(), MessageError> {
    Err(reason::refused(UNSUPPORTED_PLATFORM))
}

pub(crate) fn close_tab<R: Runtime>(app: &AppHandle<R>, tab_id: &str) -> Result<(), MessageError> {
    let registry = app.state::<BrowserRegistry>();
    let _gate = registry.gate();
    registry.revoke_local(tab_id);
    if let Some(webview) = app.get_webview(&guard::label_of(tab_id)) {
        webview.close().map_err(failed)?;
    }
    registry.remove(tab_id);
    super::lend::announce_ends(app);
    #[cfg(target_os = "macos")]
    passkey::WATCHES.forget(tab_id);
    Ok(())
}

pub(crate) fn close_each(
    ids: &[String],
    mut close: impl FnMut(&str) -> Result<(), MessageError>,
) -> SessionClosed {
    let mut result = SessionClosed::default();
    for id in ids {
        match close(id) {
            Ok(()) => result.closed += 1,
            Err(error) => result.failed.push(TabCloseFailure {
                tab_id: id.clone(),
                reason: error.to_string(),
            }),
        }
    }
    result
}

pub(crate) fn close_session<R: Runtime>(app: &AppHandle<R>, session_id: &str) -> SessionClosed {
    let labels: Vec<String> = app.windows().keys().cloned().collect();
    let registry = app.state::<BrowserRegistry>();
    let mut seen: HashSet<String> = HashSet::new();
    let mut result = SessionClosed::default();
    let mut ids = registry.close_session(session_id, &labels);
    super::lend::announce_ends(app);
    loop {
        ids.retain(|id| seen.insert(id.clone()));
        if ids.is_empty() {
            return result;
        }
        let round = close_each(&ids, |id| close_tab(app, id));
        result.closed += round.closed;
        result.failed.extend(round.failed);
        ids = registry.session_tab_ids(session_id);
    }
}

#[cfg(test)]
mod tests {
    use serde_json::json;

    use super::*;
    use crate::util::wire_shape::assert_wire_value;

    fn registry_with_tab() -> BrowserRegistry {
        let registry = BrowserRegistry::default();
        registry.insert(NewTab {
            id: "0f1e",
            session_id: "harborline",
            window_label: "main",
            profile: ProfileId::of_workspace("harborline").expect("workspace id is valid"),
            url: "https://example.com/",
            rect: Rect {
                position: LogicalPosition::new(0.0, 0.0).into(),
                size: LogicalSize::new(100.0, 100.0).into(),
            },
            is_shown: true,
            opener_id: None,
            now_ms: 0,
        });
        registry
    }

    fn page(address: &str) -> Option<Url> {
        Some(Url::parse(address).expect("address"))
    }

    #[test]
    fn saves_a_title_on_the_page_that_reported_it() {
        let registry = registry_with_tab();
        let navigation = registry.navigation_of("0f1e").expect("a tab");

        assert_eq!(
            titled_address(
                &registry,
                "0f1e",
                navigation,
                page("https://example.com/docs")
            ),
            Some("https://example.com/docs".to_string())
        );
        assert_eq!(titled_address(&registry, "0f1e", navigation, None), None);
        assert_eq!(
            titled_address(&registry, "gone", navigation, page("https://example.com/")),
            None
        );
    }

    #[test]
    fn drops_a_title_when_the_tab_moved_before_its_address_was_read() {
        let registry = registry_with_tab();
        let navigation = registry.navigation_of("0f1e").expect("a tab");

        registry.mark_navigated("0f1e");

        assert_eq!(
            titled_address(
                &registry,
                "0f1e",
                navigation,
                page("https://example.com/pricing")
            ),
            None
        );
    }

    #[test]
    fn binds_the_title_to_the_navigation_it_was_reported_on() {
        let source = include_str!("host.rs");
        let start = source
            .find(".on_document_title_changed(")
            .expect("the title handler");
        let body = &source[start..start + source[start..].find("\n}\n").expect("end")];
        let checked = body.find("navigation_of(&title_tab)").expect("captured");
        let spawned = body.find("spawn_blocking").expect("spawned");
        let live = body.find("live_url_of(&webview)").expect("live");
        let bound = body.find("titled_address(").expect("bound");
        let saved = body.find("save_visit_title(").expect("saved");
        assert!(
            checked < spawned && spawned < live && live < bound && bound < saved,
            "{body}"
        );
    }

    #[test]
    fn wire_shape_session_closed() {
        assert_wire_value(
            &SessionClosed {
                closed: 2,
                failed: vec![TabCloseFailure {
                    tab_id: "0f1e".to_string(),
                    reason: "tab-gone".to_string(),
                }],
            },
            json!({
                "closed": 2,
                "failed": [{ "tabId": "0f1e", "reason": "tab-gone" }],
            }),
        );
    }
}
