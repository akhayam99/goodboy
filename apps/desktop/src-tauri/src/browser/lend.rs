use serde::Serialize;
use tauri::{AppHandle, Emitter, EventTarget, Manager, Runtime, Webview};

use super::act::desk::{DeskRef, Pending};
use super::act::rule::typed_after;
use super::act::wire::ActView;
use super::commands::{check_owner, owned_tab, refuse_browser_caller};
use super::guard::AppOrigins;
use super::page_read::origin_of;
use super::reason::{
    self, LEND_UNAVAILABLE, NOT_WEB_ADDRESS, OTHER_SESSION, PAGE_MOVED, PAGE_TEXT_UNAVAILABLE,
    SITE_REFUSED, TAB_GONE, TAB_NOT_LIVE,
};
use super::registry::{BrowserRegistry, LendRefusal, LendRequest, SiteLend, TabState};
use super::site_answers::{LendStart, StartAs};
use crate::platform::{web_act, web_url};
use crate::util::{now_ms, MessageError};

pub(crate) const TAB_LEND_EVENT: &str = "browser://tab-lend";

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) enum LendWhat {
    Page,
    Console,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct LendRead {
    pub(crate) at: i64,
    pub(crate) what: LendWhat,
    pub(crate) role: String,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct TabLend {
    pub(crate) tab_id: String,
    pub(crate) session_id: String,
    pub(crate) origin: String,
    pub(crate) lent_at: i64,
    pub(crate) generation: u64,
    pub(crate) last_read: Option<LendRead>,
    #[serde(flatten)]
    pub(crate) act: ActView,
    #[serde(skip)]
    pub(crate) pending: Option<Pending>,
    #[serde(skip)]
    pub(crate) typed: usize,
    pub(crate) is_covered: bool,
}

impl TabLend {
    pub(crate) fn is_asking(&self) -> bool {
        super::act::desk::is_open(&self.pending)
    }

    pub(crate) fn count_typed(&mut self, chars: usize, is_asked: bool) {
        self.typed = typed_after(self.typed, chars, is_asked);
    }

    pub(crate) fn desk(&mut self) -> DeskRef<'_> {
        DeskRef {
            generation: self.generation,
            view: &mut self.act,
            pending: &mut self.pending,
        }
    }
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) enum EndReason {
    Taken,
    Closed,
    Session,
    Window,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
enum LendState {
    Lent,
    Ended,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct LendChange {
    tab_id: String,
    session_id: String,
    origin: String,
    generation: u64,
    state: LendState,
    end_reason: Option<EndReason>,
    last_read: Option<LendRead>,
    is_covered: bool,
    #[serde(flatten)]
    act: ActView,
}

impl LendChange {
    pub(crate) fn lent(lend: &TabLend) -> Self {
        Self {
            tab_id: lend.tab_id.clone(),
            session_id: lend.session_id.clone(),
            origin: lend.origin.clone(),
            generation: lend.generation,
            state: LendState::Lent,
            end_reason: None,
            last_read: lend.last_read.clone(),
            is_covered: lend.is_covered,
            act: lend.act.clone(),
        }
    }

    pub(crate) fn ended(lend: &TabLend, reason: EndReason) -> Self {
        Self {
            state: LendState::Ended,
            end_reason: Some(reason),
            ..Self::lent(lend)
        }
    }
}

struct Tell<'a, R: Runtime> {
    app: &'a AppHandle<R>,
    window_label: &'a str,
    change: &'a LendChange,
}

fn tell<R: Runtime>(
    Tell {
        app,
        window_label,
        change,
    }: Tell<'_, R>,
) {
    if window_label.is_empty() {
        return;
    }
    let _ = app.emit_to(
        EventTarget::webview_window(window_label),
        TAB_LEND_EVENT,
        change,
    );
}

pub(crate) fn announce_ends<R: Runtime>(app: &AppHandle<R>) {
    for (window_label, change) in app.state::<BrowserRegistry>().take_lend_ends() {
        tell(Tell {
            app,
            window_label: &window_label,
            change: &change,
        });
    }
    super::act::release_lost(app);
}

pub(crate) fn announce_lend<R: Runtime>(app: &AppHandle<R>, window_label: &str, lend: &TabLend) {
    tell(Tell {
        app,
        window_label,
        change: &LendChange::lent(lend),
    });
}

pub(crate) fn announce_read<R: Runtime>(app: &AppHandle<R>, noted: Option<(String, LendChange)>) {
    if let Some((window_label, change)) = noted {
        tell(Tell {
            app,
            window_label: &window_label,
            change: &change,
        });
    }
}

pub(super) struct LendParams<'a> {
    pub(super) tab_id: &'a str,
    pub(super) session_id: &'a str,
    pub(super) site: Option<&'a str>,
    pub(super) start: Option<LendStart>,
    pub(super) is_covered: bool,
    pub(super) is_serving: bool,
}

pub(super) fn lend_tab<R: Runtime>(
    caller: &Webview<R>,
    LendParams {
        tab_id,
        session_id,
        site,
        start,
        is_covered,
        is_serving,
    }: LendParams<'_>,
) -> Result<TabLend, MessageError> {
    let tab = owned_tab(caller, tab_id)?;
    if !is_serving {
        return Err(reason::refused(LEND_UNAVAILABLE));
    }
    let app = caller.app_handle();
    let registry = app.state::<BrowserRegistry>();
    let facts = registry
        .facts(tab_id)
        .ok_or_else(|| reason::failed(TAB_GONE))?;
    if facts.session_id != session_id {
        return Err(reason::refused(OTHER_SESSION));
    }
    if let Some(site) = site {
        let site = site_of(site, &AppOrigins::of_app(app))?;
        if !registry.may_start(session_id, &site, StartAs { start, is_covered }) {
            return Err(reason::refused(SITE_REFUSED));
        }
        let begun = registry.begin_site_lend(SiteLend {
            tab_id,
            session_id,
            site: &site,
            can_act: web_act::is_supported(),
            now_ms: now_ms(),
        });
        let begun = begun.map(|(lend, is_new)| {
            let noted = registry.note_start(&lend, StartAs { start, is_covered });
            (noted.unwrap_or(lend), is_new)
        });
        return told(caller, begun);
    }
    if let Some(existing) = registry.lend_of(tab_id) {
        return Ok(existing);
    }
    if facts.state != TabState::Live {
        return Err(reason::refused(TAB_NOT_LIVE));
    }
    let navigation = registry
        .navigation_of(tab_id)
        .ok_or_else(|| reason::failed(TAB_GONE))?;
    let live = web_url::live_url_of(&tab).ok_or_else(|| reason::failed(PAGE_TEXT_UNAVAILABLE))?;
    let origins = AppOrigins::of_app(app);
    let origin = origin_of(&live)
        .filter(|_| super::guard::is_web_address(&live, &origins))
        .ok_or_else(|| reason::refused(NOT_WEB_ADDRESS))?;
    let begun = registry.begin_lend(LendRequest {
        tab_id,
        session_id,
        origin: &origin,
        navigation,
        now_ms: now_ms(),
    });
    told(caller, begun)
}

fn site_of(site: &str, origins: &AppOrigins) -> Result<String, MessageError> {
    super::guard::parse_address(site)
        .filter(|url| super::guard::may_lend(url, origins))
        .and_then(|url| origin_of(&url))
        .ok_or_else(|| reason::refused(NOT_WEB_ADDRESS))
}

fn told<R: Runtime>(
    caller: &Webview<R>,
    begun: Result<(TabLend, bool), LendRefusal>,
) -> Result<TabLend, MessageError> {
    let app = caller.app_handle();
    match begun {
        Ok((lend, is_new)) => {
            super::passkey_host::end_tab(app, &lend.tab_id);
            if is_new {
                announce_ends(app);
                announce_lend(app, caller.window().label(), &lend);
            }
            super::act::follow(app, &lend);
            Ok(lend)
        }
        Err(LendRefusal::Gone) => Err(reason::failed(TAB_GONE)),
        Err(LendRefusal::OtherSession) => Err(reason::refused(OTHER_SESSION)),
        Err(LendRefusal::NotLive) => Err(reason::refused(TAB_NOT_LIVE)),
        Err(LendRefusal::Moved) => Err(reason::refused(PAGE_MOVED)),
    }
}

pub(super) fn take_back<R: Runtime>(caller: &Webview<R>, tab_id: &str) -> Result<(), MessageError> {
    refuse_browser_caller(caller)?;
    let app = caller.app_handle();
    let registry = app.state::<BrowserRegistry>();
    if registry.window_of(tab_id).is_none() {
        return Ok(());
    }
    check_owner(caller, tab_id)?;
    registry.end_lend(tab_id, EndReason::Taken);
    announce_ends(app);
    Ok(())
}

pub(super) fn lends_of<R: Runtime>(
    caller: &Webview<R>,
    session_id: &str,
) -> Result<Vec<TabLend>, MessageError> {
    refuse_browser_caller(caller)?;
    Ok(caller
        .state::<BrowserRegistry>()
        .lends_in(session_id, caller.window().label()))
}

#[cfg(test)]
mod tests {
    use serde_json::json;

    use super::*;
    use crate::util::wire_shape::assert_wire_value;

    fn lend() -> TabLend {
        TabLend {
            tab_id: "0f1e".to_string(),
            session_id: "harborline".to_string(),
            origin: "https://acme.test".to_string(),
            lent_at: 1_000,
            generation: 1,
            last_read: Some(LendRead {
                at: 2_000,
                what: LendWhat::Console,
                role: "scout".to_string(),
            }),
            act: ActView::fresh(),
            pending: None,
            typed: 0,
            is_covered: false,
        }
    }

    fn act_wire() -> serde_json::Value {
        json!({
            "canAct": false,
            "isCovered": false,
            "isActSupported": cfg!(target_os = "macos"),
            "lastAct": null,
            "now": null,
            "ask": null,
            "isAtSignIn": false,
            "isAway": false,
            "place": null,
            "isInsecure": false,
            "isReady": false,
            "generation": 1,
            "askEnd": null,
        })
    }

    fn with_act(mut wire: serde_json::Value) -> serde_json::Value {
        let extra = act_wire();
        wire.as_object_mut()
            .expect("an object")
            .extend(extra.as_object().expect("an object").clone());
        wire
    }

    #[test]
    fn wire_shape_tab_lend() {
        assert_wire_value(
            &lend(),
            with_act(json!({
                "tabId": "0f1e",
                "sessionId": "harborline",
                "origin": "https://acme.test",
                "lentAt": 1000,
                "lastRead": { "at": 2000, "what": "console", "role": "scout" },
            })),
        );
    }

    #[test]
    fn wire_shape_a_lend_that_was_never_read() {
        let unread = TabLend {
            last_read: None,
            ..lend()
        };

        assert_wire_value(
            &unread,
            with_act(json!({
                "tabId": "0f1e",
                "sessionId": "harborline",
                "origin": "https://acme.test",
                "lentAt": 1000,
                "lastRead": null,
            })),
        );
    }

    #[test]
    fn wire_shape_a_lend_event_and_its_end() {
        assert_wire_value(
            &LendChange::lent(&lend()),
            with_act(json!({
                "tabId": "0f1e",
                "sessionId": "harborline",
                "origin": "https://acme.test",
                "state": "lent",
                "endReason": null,
                "lastRead": { "at": 2000, "what": "console", "role": "scout" },
            })),
        );
        for (reason, word) in [
            (EndReason::Taken, "taken"),
            (EndReason::Closed, "closed"),
            (EndReason::Session, "session"),
            (EndReason::Window, "window"),
        ] {
            assert_wire_value(
                &LendChange::ended(&lend(), reason),
                with_act(json!({
                    "tabId": "0f1e",
                    "sessionId": "harborline",
                    "origin": "https://acme.test",
                    "state": "ended",
                    "endReason": word,
                    "lastRead": { "at": 2000, "what": "console", "role": "scout" },
                })),
            );
        }
    }
}
