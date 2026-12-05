use serde::Deserialize;
use tauri::{Manager, Runtime, Webview};

use super::console::{self, ConsoleRead, Cursor};
use super::favicon::{self, BrowserFavicons, TabFavicon};
use super::find::{self, FindOutcome};
use super::guard::{self, AppOrigins};
use super::host::{self, OpenTab, SessionClosed, TabBounds};
use super::lifecycle;
use super::local::{self, LocalFile};
use super::page_keys::PageKeys;
use super::pick::{self, PickOp, PickRead, PickRect};
use super::profile::{self, Isolation, ProfileId};
use super::reason::{
    self, BROWSER_CALLER, HOST_UNKNOWN, INVALID_ADDRESS, INVALID_PRESET, NOT_WEB_ADDRESS,
    OTHER_SESSION, OTHER_WINDOW, PAGE_MOVED, PAGE_TEXT_UNAVAILABLE, PROFILE_SHARED, TAB_CLOSED,
    TAB_GONE,
};
use super::registry::{BrowserRegistry, TabFacts, TabState};
use super::site_data::{self, DataCleared, DataScope, RecordsCleared, SiteRecord};
use super::snapshot;
use crate::platform::web_history::{HistoryState, HistoryStep};
use crate::platform::web_text::{self, PageText};
use crate::platform::web_url;
use crate::platform::web_user_agent::DevicePreset;
use crate::util::{now_ms, MessageError};

const BLANK_ADDRESS: &str = "about:blank";

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct TabOpenArgs {
    session_id: String,
    workspace_id: String,
    url: String,
    bounds: TabBounds,
    is_shown: bool,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct TabOpenLocalArgs {
    session_id: String,
    workspace_id: String,
    path: String,
    bounds: TabBounds,
    is_shown: bool,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct TabNavigateLocalArgs {
    tab_id: String,
    path: String,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct TabPlaceArgs {
    tab_id: String,
    bounds: TabBounds,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct TabNavigateArgs {
    tab_id: String,
    url: String,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct TabArgs {
    tab_id: String,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct DataClearArgs {
    tab_id: String,
    scope: DataScope,
    #[serde(default)]
    host: String,
    #[serde(default)]
    extra_hosts: Vec<String>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct SiteRecordsArgs {
    tab_id: String,
    names: Vec<String>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct TabUserAgentArgs {
    tab_id: String,
    preset: String,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct TabFindArgs {
    tab_id: String,
    needle: String,
    is_backwards: bool,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct PageTextArgs {
    tab_id: String,
    session_id: String,
    host: String,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct ConsoleReadArgs {
    pub(super) tab_id: String,
    pub(super) session_id: String,
    pub(super) doc: Option<String>,
    pub(super) after: u64,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct PickArgs {
    tab_id: String,
    session_id: String,
    op: PickOp,
    round: u64,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct SnapshotArgs {
    tab_id: String,
    session_id: String,
    doc: String,
    rect: PickRect,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct PageKeysArgs {
    combos: Vec<String>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct SessionArgs {
    session_id: String,
}

fn refuse_browser_caller<R: Runtime>(caller: &Webview<R>) -> Result<(), MessageError> {
    if guard::is_browser_label(caller.label()) {
        return Err(reason::refused(BROWSER_CALLER));
    }
    Ok(())
}

fn check_owner<R: Runtime>(caller: &Webview<R>, tab_id: &str) -> Result<(), MessageError> {
    refuse_browser_caller(caller)?;
    let owner = caller
        .state::<BrowserRegistry>()
        .window_of(tab_id)
        .ok_or_else(|| reason::failed(TAB_GONE))?;
    if owner != caller.window().label() {
        return Err(reason::refused(OTHER_WINDOW));
    }
    Ok(())
}

pub(super) fn owned_tab<R: Runtime>(
    caller: &Webview<R>,
    tab_id: &str,
) -> Result<Webview<R>, MessageError> {
    check_owner(caller, tab_id)?;
    let app = caller.app_handle();
    if app.state::<BrowserRegistry>().state_of(tab_id) == Some(TabState::Closed) {
        return Err(reason::failed(TAB_CLOSED));
    }
    host::webview_of(app, tab_id)
}

fn web_address<R: Runtime>(caller: &Webview<R>, address: &str) -> Result<tauri::Url, MessageError> {
    let origins = AppOrigins::of_app(caller.app_handle());
    guard::parse_address(address)
        .filter(|url| guard::is_web_address(url, &origins))
        .ok_or_else(|| reason::refused(NOT_WEB_ADDRESS))
}

fn failed(error: tauri::Error) -> MessageError {
    MessageError::Failed(error.to_string())
}

#[tauri::command]
pub async fn browser_tab_open(
    webview: Webview,
    args: TabOpenArgs,
) -> Result<TabFacts, MessageError> {
    refuse_browser_caller(&webview)?;
    let profile = ProfileId::of_workspace(&args.workspace_id)?;
    let url = guard::parse_address(&args.url).ok_or_else(|| reason::refused(INVALID_ADDRESS))?;
    host::open_tab(
        &webview.window(),
        OpenTab::at(&args.session_id, profile, url, args.bounds, args.is_shown),
    )
}

fn local_file(path: &str) -> Result<LocalFile, MessageError> {
    local::resolve(path, dirs::home_dir().as_deref()).map_err(reason::refused)
}

#[tauri::command]
pub async fn browser_tab_open_local(
    webview: Webview,
    args: TabOpenLocalArgs,
) -> Result<TabFacts, MessageError> {
    refuse_browser_caller(&webview)?;
    let profile = ProfileId::of_workspace(&args.workspace_id)?;
    let file = local_file(&args.path)?;
    let blank =
        guard::parse_address(BLANK_ADDRESS).ok_or_else(|| reason::refused(INVALID_ADDRESS))?;
    let opened = host::open_tab(
        &webview.window(),
        OpenTab::at(&args.session_id, profile, blank, args.bounds, args.is_shown),
    )?;
    let app = webview.app_handle();
    host::load_local(app, &opened.id, &file).inspect_err(|_| {
        let _ = host::close_tab(app, &opened.id);
    })
}

#[tauri::command]
pub async fn browser_tab_navigate_local(
    webview: Webview,
    args: TabNavigateLocalArgs,
) -> Result<(), MessageError> {
    owned_tab(&webview, &args.tab_id)?;
    let file = local_file(&args.path)?;
    host::load_local(webview.app_handle(), &args.tab_id, &file).map(|_| ())
}

#[tauri::command]
pub async fn browser_profile_isolation(webview: Webview) -> Result<Isolation, MessageError> {
    refuse_browser_caller(&webview)?;
    Ok(profile::isolation())
}

#[tauri::command]
pub async fn browser_tab_place(webview: Webview, args: TabPlaceArgs) -> Result<(), MessageError> {
    check_owner(&webview, &args.tab_id)?;
    lifecycle::place_tab(webview.app_handle(), &args.tab_id, args.bounds.rect())
}

#[tauri::command]
pub async fn browser_tab_show(webview: Webview, args: TabArgs) -> Result<TabFacts, MessageError> {
    check_owner(&webview, &args.tab_id)?;
    lifecycle::show_tab(&webview.window(), &args.tab_id, now_ms())
}

#[tauri::command]
pub async fn browser_tab_hide(webview: Webview, args: TabArgs) -> Result<TabFacts, MessageError> {
    check_owner(&webview, &args.tab_id)?;
    lifecycle::hide_tab(webview.app_handle(), &args.tab_id, now_ms())
}

#[tauri::command]
pub async fn browser_tab_navigate(
    webview: Webview,
    args: TabNavigateArgs,
) -> Result<(), MessageError> {
    let tab = owned_tab(&webview, &args.tab_id)?;
    let url = web_address(&webview, &args.url)?;
    tab.navigate(url).map_err(failed)
}

#[tauri::command]
pub async fn browser_tab_reload(webview: Webview, args: TabArgs) -> Result<(), MessageError> {
    owned_tab(&webview, &args.tab_id)?.reload().map_err(failed)
}

#[tauri::command]
pub async fn browser_tab_reload_from_origin(
    webview: Webview,
    args: TabArgs,
) -> Result<(), MessageError> {
    host::reload_from_origin(&owned_tab(&webview, &args.tab_id)?)
}

fn reopen_targets<R: Runtime>(
    caller: &Webview<R>,
    open: &[String],
    names: &[String],
) -> Vec<String> {
    let app = caller.app_handle();
    open.iter()
        .filter(|id| {
            if names.is_empty() {
                return true;
            }
            let Ok(tab) = host::webview_of(app, id) else {
                return false;
            };
            let sites = sites_of(caller, &tab, id);
            site_data::touches_tab(names, sites.site.as_deref(), &sites.trail)
        })
        .cloned()
        .collect()
}

fn close_for_reopen<R: Runtime>(caller: &Webview<R>, targets: &[String]) -> Vec<String> {
    let app = caller.app_handle();
    let registry = app.state::<BrowserRegistry>();
    let label = caller.window().label().to_string();
    let was_shown: Vec<String> = targets
        .iter()
        .filter(|id| {
            registry.facts(id).is_some_and(|facts| facts.is_shown)
                && registry.window_of(id).as_deref() == Some(label.as_str())
        })
        .cloned()
        .collect();
    let gate = registry.gate();
    if let Err(error) = lifecycle::close_for_switch(app, targets, &gate) {
        log::warn!("[browser] data_clear_close_failed reason={error}");
    }
    drop(gate);
    was_shown
}

#[tauri::command]
pub async fn browser_data_clear(
    webview: Webview,
    args: DataClearArgs,
) -> Result<DataCleared, MessageError> {
    let tab = owned_tab(&webview, &args.tab_id)?;
    let scope = site_data::scope_here(args.scope);
    if scope == DataScope::Everything && profile::isolation() == Isolation::Shared {
        return Err(reason::refused(PROFILE_SHARED));
    }
    let mut names: Vec<String> = Vec::new();
    if scope == DataScope::Site {
        let live = web_url::live_url_of(&tab).ok_or_else(|| reason::failed(TAB_GONE))?;
        site_data::check_site(&live, &args.host, &AppOrigins::of_app(webview.app_handle()))?;
        let trail = site_data::trail_of(
            &webview.state::<BrowserRegistry>(),
            &args.tab_id,
            profile::isolation(),
        );
        let extra_hosts = site_data::check_trail(&trail, &args.host, &args.extra_hosts)?;
        names.push(site_data::host_key(&args.host));
        names.extend(extra_hosts);
    }
    let lease = profile::begin_site_clear(webview.app_handle(), &args.tab_id)?;
    let removed = site_data::clear_data(&tab, scope, &names).await?;
    let mut targets: Vec<String> = Vec::new();
    let mut was_shown: Vec<String> = Vec::new();
    if site_data::needs_reopen(removed) {
        targets = reopen_targets(&webview, &lease.open, &names);
        was_shown = close_for_reopen(&webview, &targets);
    }
    drop(lease);
    for id in &was_shown {
        if let Err(error) = lifecycle::show_tab(&webview.window(), id, now_ms()) {
            log::warn!("[browser] data_clear_reopen_failed reason={error}");
        }
    }
    Ok(DataCleared {
        scope,
        names,
        removed,
        reopened: targets.len(),
        is_dev_build: cfg!(debug_assertions),
    })
}

fn sites_of<R: Runtime>(caller: &Webview<R>, tab: &Webview<R>, tab_id: &str) -> TabSites {
    let site = web_url::live_url_of(tab)
        .map(|live| guard::host_of(&live))
        .filter(|host| !site_data::host_key(host).is_empty());
    let trail = site_data::trail_of(
        &caller.state::<BrowserRegistry>(),
        tab_id,
        profile::isolation(),
    );
    TabSites { site, trail }
}

struct TabSites {
    site: Option<String>,
    trail: Vec<String>,
}

#[tauri::command]
pub async fn browser_site_data_list(
    webview: Webview,
    args: TabArgs,
) -> Result<Vec<SiteRecord>, MessageError> {
    let tab = owned_tab(&webview, &args.tab_id)?;
    site_data::check_listable(profile::isolation())?;
    let found = site_data::read_records(&tab).await?;
    let sites = sites_of(&webview, &tab, &args.tab_id);
    Ok(site_data::listed_records(
        found,
        sites.site.as_deref(),
        &sites.trail,
    ))
}

#[tauri::command]
pub async fn browser_site_data_clear_records(
    webview: Webview,
    args: SiteRecordsArgs,
) -> Result<RecordsCleared, MessageError> {
    let tab = owned_tab(&webview, &args.tab_id)?;
    site_data::check_listable(profile::isolation())?;
    let names = site_data::checked_names(&args.names)?;
    let _lease = profile::begin_site_clear(webview.app_handle(), &args.tab_id)?;
    site_data::clear_records(&tab, names.clone()).await?;
    let sites = sites_of(&webview, &tab, &args.tab_id);
    let was_reloaded = site_data::touches_tab(&names, sites.site.as_deref(), &sites.trail);
    if was_reloaded {
        host::reload_from_origin(&tab)?;
    }
    Ok(RecordsCleared {
        names,
        was_reloaded,
    })
}

#[tauri::command]
pub async fn browser_tab_trail(
    webview: Webview,
    args: TabArgs,
) -> Result<Vec<String>, MessageError> {
    check_owner(&webview, &args.tab_id)?;
    Ok(site_data::trail_of(
        &webview.state::<BrowserRegistry>(),
        &args.tab_id,
        profile::isolation(),
    ))
}

#[tauri::command]
pub async fn browser_tab_stop(webview: Webview, args: TabArgs) -> Result<(), MessageError> {
    host::stop_load(&owned_tab(&webview, &args.tab_id)?)
}

#[tauri::command]
pub async fn browser_history_state(
    webview: Webview,
    args: TabArgs,
) -> Result<Option<HistoryState>, MessageError> {
    host::history_state(&owned_tab(&webview, &args.tab_id)?)
}

#[tauri::command]
pub async fn browser_find(
    webview: Webview,
    args: TabFindArgs,
) -> Result<FindOutcome, MessageError> {
    find::find_in_page(
        &owned_tab(&webview, &args.tab_id)?,
        &args.needle,
        args.is_backwards,
    )
}

#[tauri::command]
pub async fn browser_favicon(
    webview: Webview,
    args: TabArgs,
) -> Result<Option<TabFavicon>, MessageError> {
    let Some(page) = web_url::live_url_of(&owned_tab(&webview, &args.tab_id)?) else {
        return Ok(None);
    };
    let Some(origin) = favicon::host_key(&page) else {
        return Ok(None);
    };
    let cache = webview.state::<BrowserFavicons>();
    let src = favicon::favicon_of(&cache, &page, favicon::find_icon).await;
    Ok(Some(TabFavicon { origin, src }))
}

fn check_page_read(
    owner_session: &str,
    args: &PageTextArgs,
    live: &tauri::Url,
    origins: &AppOrigins,
) -> Result<(), MessageError> {
    if owner_session != args.session_id {
        return Err(reason::refused(OTHER_SESSION));
    }
    if !guard::is_web_address(live, origins) {
        return Err(reason::refused(NOT_WEB_ADDRESS));
    }
    if guard::host_of(live) != args.host.trim().trim_end_matches('.').to_ascii_lowercase() {
        return Err(reason::refused(HOST_UNKNOWN));
    }
    Ok(())
}

#[tauri::command]
pub async fn browser_page_text(
    webview: Webview,
    args: PageTextArgs,
) -> Result<PageText, MessageError> {
    let tab = owned_tab(&webview, &args.tab_id)?;
    let registry = webview.state::<BrowserRegistry>();
    let owner_session = registry
        .facts(&args.tab_id)
        .map(|facts| facts.session_id)
        .ok_or_else(|| reason::failed(TAB_GONE))?;
    let navigation = registry
        .navigation_of(&args.tab_id)
        .ok_or_else(|| reason::failed(TAB_GONE))?;
    let live = web_url::live_url_of(&tab).ok_or_else(|| reason::failed(PAGE_TEXT_UNAVAILABLE))?;
    check_page_read(
        &owner_session,
        &args,
        &live,
        &AppOrigins::of_app(webview.app_handle()),
    )?;
    let page = web_text::read_page_text(&tab, PAGE_TEXT_UNAVAILABLE)?;
    check_capture(
        navigation,
        registry.navigation_of(&args.tab_id),
        &args,
        &page,
    )?;
    Ok(page)
}

fn check_capture(
    checked: u64,
    now: Option<u64>,
    args: &PageTextArgs,
    page: &PageText,
) -> Result<(), MessageError> {
    check_navigation(checked, now)?;
    let host = guard::parse_address(&page.url).map(|url| guard::host_of(&url));
    if host.as_deref()
        != Some(
            args.host
                .trim()
                .trim_end_matches('.')
                .to_ascii_lowercase()
                .as_str(),
        )
    {
        return Err(reason::refused(HOST_UNKNOWN));
    }
    Ok(())
}

fn check_navigation(checked: u64, now: Option<u64>) -> Result<(), MessageError> {
    if now != Some(checked) {
        return Err(reason::refused(PAGE_MOVED));
    }
    Ok(())
}

fn session_tab<R: Runtime>(
    caller: &Webview<R>,
    tab_id: &str,
    session_id: &str,
) -> Result<Webview<R>, MessageError> {
    let tab = owned_tab(caller, tab_id)?;
    let owner_session = caller
        .state::<BrowserRegistry>()
        .facts(tab_id)
        .map(|facts| facts.session_id)
        .ok_or_else(|| reason::failed(TAB_GONE))?;
    if owner_session != session_id {
        return Err(reason::refused(OTHER_SESSION));
    }
    Ok(tab)
}

pub(super) fn console_tab<R: Runtime>(
    caller: &Webview<R>,
    args: &ConsoleReadArgs,
) -> Result<Webview<R>, MessageError> {
    session_tab(caller, &args.tab_id, &args.session_id)
}

#[tauri::command]
pub async fn browser_pick(webview: Webview, args: PickArgs) -> Result<PickRead, MessageError> {
    let tab = session_tab(&webview, &args.tab_id, &args.session_id)?;
    let read = pick::drive_pick(&tab, args.op)?;
    if pick::has_new_pick(&read, args.round) {
        let _ = webview.set_focus();
    }
    Ok(read)
}

#[tauri::command]
pub async fn browser_element_snapshot(
    webview: Webview,
    args: SnapshotArgs,
) -> Result<Option<String>, MessageError> {
    let tab = session_tab(&webview, &args.tab_id, &args.session_id)?;
    let registry = webview.state::<BrowserRegistry>();
    let navigation = registry
        .navigation_of(&args.tab_id)
        .ok_or_else(|| reason::failed(TAB_GONE))?;
    let read = pick::drive_pick(&tab, PickOp::Read)?;
    if read.doc.as_deref() != Some(args.doc.as_str()) {
        return Err(reason::refused(PAGE_MOVED));
    }
    let picture = snapshot::snapshot_element(&tab, args.rect)?;
    check_navigation(navigation, registry.navigation_of(&args.tab_id))?;
    Ok(picture)
}

#[tauri::command]
pub async fn browser_console_read(
    webview: Webview,
    args: ConsoleReadArgs,
) -> Result<ConsoleRead, MessageError> {
    let tab = console_tab(&webview, &args)?;
    console::read_console(&tab, Cursor::of(args.doc.as_deref(), args.after))
}

#[tauri::command]
pub async fn browser_tab_back(webview: Webview, args: TabArgs) -> Result<(), MessageError> {
    host::step_history(&owned_tab(&webview, &args.tab_id)?, HistoryStep::Back)
}

#[tauri::command]
pub async fn browser_tab_forward(webview: Webview, args: TabArgs) -> Result<(), MessageError> {
    host::step_history(&owned_tab(&webview, &args.tab_id)?, HistoryStep::Forward)
}

#[tauri::command]
pub async fn browser_tab_inspectable(webview: Webview, args: TabArgs) -> Result<(), MessageError> {
    host::make_inspectable(&owned_tab(&webview, &args.tab_id)?)
}

#[tauri::command]
pub async fn browser_user_agent(
    webview: Webview,
    args: TabUserAgentArgs,
) -> Result<(), MessageError> {
    let preset =
        DevicePreset::named(&args.preset).ok_or_else(|| reason::refused(INVALID_PRESET))?;
    host::apply_user_agent(&owned_tab(&webview, &args.tab_id)?, preset)
}

#[tauri::command]
pub async fn browser_tab_close(webview: Webview, args: TabArgs) -> Result<(), MessageError> {
    check_owner(&webview, &args.tab_id)?;
    host::close_tab(webview.app_handle(), &args.tab_id)
}

#[tauri::command]
pub async fn browser_tab_passkey_dismiss(
    webview: Webview,
    args: TabArgs,
) -> Result<TabFacts, MessageError> {
    check_owner(&webview, &args.tab_id)?;
    webview
        .state::<BrowserRegistry>()
        .set_passkey_blocked(&args.tab_id, false)
        .ok_or_else(|| reason::failed(TAB_GONE))
}

#[tauri::command]
pub async fn browser_tab_list(
    webview: Webview,
    args: SessionArgs,
) -> Result<Vec<TabFacts>, MessageError> {
    list_session(&webview, &args.session_id)
}

#[tauri::command]
pub async fn browser_session_close(
    webview: Webview,
    args: SessionArgs,
) -> Result<SessionClosed, MessageError> {
    close_session(&webview, &args.session_id)
}

#[tauri::command]
pub async fn browser_page_keys(
    webview: Webview,
    args: PageKeysArgs,
) -> Result<usize, MessageError> {
    set_page_keys(&webview, &args.combos)
}

pub(super) fn set_page_keys<R: Runtime>(
    caller: &Webview<R>,
    combos: &[String],
) -> Result<usize, MessageError> {
    refuse_browser_caller(caller)?;
    Ok(caller.state::<PageKeys>().replace(combos))
}

pub(super) fn list_session<R: Runtime>(
    caller: &Webview<R>,
    session_id: &str,
) -> Result<Vec<TabFacts>, MessageError> {
    refuse_browser_caller(caller)?;
    let tabs = caller
        .state::<BrowserRegistry>()
        .list(session_id, caller.window().label());
    Ok(host::refresh_urls(caller.app_handle(), tabs))
}

pub(super) fn close_session<R: Runtime>(
    caller: &Webview<R>,
    session_id: &str,
) -> Result<SessionClosed, MessageError> {
    refuse_browser_caller(caller)?;
    Ok(host::close_session(caller.app_handle(), session_id))
}

#[cfg(test)]
mod tests {
    use serde_json::json;

    use super::*;
    use crate::util::wire_shape::assert_wire_reads;

    #[test]
    fn wire_shape_tab_open_args() {
        assert_wire_reads::<TabOpenArgs>(json!({
            "sessionId": "harborline",
            "workspaceId": "northwind",
            "url": "http://localhost:5173/",
            "bounds": { "x": 963.5, "y": 36.5, "width": 477.5, "height": 864.5 },
            "isShown": true,
        }));
    }

    #[test]
    fn wire_shape_tab_open_local_args() {
        assert_wire_reads::<TabOpenLocalArgs>(json!({
            "sessionId": "harborline",
            "workspaceId": "northwind",
            "path": "~/harborline/plan.html",
            "bounds": { "x": 963.5, "y": 36.5, "width": 477.5, "height": 864.5 },
            "isShown": false,
        }));
    }

    #[test]
    fn wire_shape_tab_navigate_local_args() {
        assert_wire_reads::<TabNavigateLocalArgs>(json!({
            "tabId": "0f1e",
            "path": "/work/harborline/plan.html",
        }));
    }

    #[test]
    fn wire_shape_tab_place_args() {
        assert_wire_reads::<TabPlaceArgs>(json!({
            "tabId": "0f1e",
            "bounds": { "x": 247.5, "y": 36.5, "width": 1193.5, "height": 864.5 },
        }));
    }

    #[test]
    fn wire_shape_tab_navigate_args() {
        assert_wire_reads::<TabNavigateArgs>(json!({
            "tabId": "0f1e",
            "url": "https://example.com/",
        }));
    }

    #[test]
    fn wire_shape_tab_args() {
        assert_wire_reads::<TabArgs>(json!({ "tabId": "0f1e" }));
    }

    #[test]
    fn wire_shape_tab_find_args() {
        assert_wire_reads::<TabFindArgs>(json!({
            "tabId": "0f1e",
            "needle": "retry",
            "isBackwards": false,
        }));
    }

    #[test]
    fn wire_shape_console_read_args() {
        assert_wire_reads::<ConsoleReadArgs>(json!({
            "tabId": "0f1e",
            "sessionId": "harborline",
            "doc": "k3x9",
            "after": 12,
        }));
        assert_wire_reads::<ConsoleReadArgs>(json!({
            "tabId": "0f1e",
            "sessionId": "harborline",
            "doc": null,
            "after": 0,
        }));
    }

    #[test]
    fn wire_shape_session_args() {
        assert_wire_reads::<SessionArgs>(json!({ "sessionId": "harborline" }));
    }

    #[test]
    fn wire_shape_page_text_args() {
        assert_wire_reads::<PageTextArgs>(json!({
            "tabId": "0f1e",
            "sessionId": "harborline",
            "host": "localhost",
        }));
    }

    fn page_args(session_id: &str, host: &str) -> PageTextArgs {
        PageTextArgs {
            tab_id: "0f1e".into(),
            session_id: session_id.into(),
            host: host.into(),
        }
    }

    fn page_check(owner: &str, args: &PageTextArgs, address: &str) -> Result<(), String> {
        let live = guard::parse_address(address).expect("an address");
        check_page_read(owner, args, &live, &AppOrigins::with_dev_origin(None))
            .map_err(|error| error.to_string())
    }

    #[test]
    fn reads_a_page_whose_host_the_press_named() {
        let args = page_args("harborline", "acme.test");

        assert!(page_check("harborline", &args, "https://Acme.test/checkout").is_ok());
        assert!(page_check("harborline", &args, "https://acme.test./checkout").is_ok());
    }

    #[test]
    fn refuses_a_page_that_moved_to_another_host_after_the_press() {
        let args = page_args("harborline", "acme.test");

        assert_eq!(
            page_check("harborline", &args, "https://northwind.test/"),
            Err(HOST_UNKNOWN.to_string())
        );
        assert_eq!(
            page_check("harborline", &args, "https://acme.test.northwind.test/"),
            Err(HOST_UNKNOWN.to_string())
        );
    }

    #[test]
    fn refuses_a_tab_that_belongs_to_another_session() {
        let args = page_args("harborline", "acme.test");

        assert_eq!(
            page_check("cascadia", &args, "https://acme.test/"),
            Err(OTHER_SESSION.to_string())
        );
    }

    #[test]
    fn refuses_a_page_that_is_not_a_web_address() {
        let args = page_args("harborline", "");

        for address in ["about:blank", "file:///work/harborline/plan.html"] {
            assert_eq!(
                page_check("harborline", &args, address),
                Err(NOT_WEB_ADDRESS.to_string()),
                "{address}"
            );
        }
    }

    fn captured(url: &str) -> PageText {
        PageText {
            title: "Checkout".into(),
            url: url.into(),
            text: "Total".into(),
            is_cut: false,
        }
    }

    fn capture_check(checked: u64, now: Option<u64>, url: &str) -> Result<(), String> {
        let args = page_args("harborline", "acme.test");
        check_capture(checked, now, &args, &captured(url)).map_err(|error| error.to_string())
    }

    #[test]
    fn keeps_a_capture_from_the_navigation_it_checked() {
        assert!(capture_check(4, Some(4), "https://acme.test/checkout").is_ok());
    }

    #[test]
    fn refuses_a_capture_when_the_tab_navigated_after_the_check() {
        assert_eq!(
            capture_check(4, Some(5), "https://acme.test/checkout"),
            Err(PAGE_MOVED.to_string())
        );
        assert_eq!(
            capture_check(4, None, "https://acme.test/checkout"),
            Err(PAGE_MOVED.to_string())
        );
    }

    #[test]
    fn refuses_a_capture_whose_page_names_another_host() {
        for url in ["https://northwind.test/", "not an address", ""] {
            assert_eq!(
                capture_check(4, Some(4), url),
                Err(HOST_UNKNOWN.to_string()),
                "{url}"
            );
        }
    }

    #[test]
    fn a_page_load_moves_the_navigation_the_capture_is_bound_to() {
        let source = include_str!("load.rs");
        let started = source
            .find("if phase == LoadPhase::Started {")
            .expect("a started branch");
        let branch = &source[started..started + source[started..].find('}').expect("end")];
        assert!(
            branch.contains("registry.mark_navigated(tab_id)"),
            "{branch}"
        );

        let command = include_str!("commands.rs");
        let start = command
            .find("pub async fn browser_page_text")
            .expect("the command");
        let body = &command[start..start + command[start..].find("\n}\n").expect("end")];
        let checked = body.find("navigation_of(&args.tab_id)").expect("read");
        let live = body.find("live_url_of(&tab)").expect("live");
        let read = body.find("read_page_text(&tab").expect("capture");
        let bound = body.find("check_capture(").expect("bound");
        assert!(checked < live && live < read && read < bound, "{body}");
    }

    #[test]
    fn an_element_picture_is_bound_to_the_navigation_read_before_it() {
        let command = include_str!("commands.rs");
        let start = command
            .find("pub async fn browser_element_snapshot")
            .expect("the command");
        let body = &command[start..start + command[start..].find("\n}\n").expect("end")];
        let checked = body.find("navigation_of(&args.tab_id)").expect("read");
        let read = body.find("drive_pick(&tab").expect("page");
        let taken = body.find("snapshot_element(&tab").expect("picture");
        let bound = body.find("check_navigation(").expect("bound");
        assert!(checked < read && read < taken && taken < bound, "{body}");
    }

    #[test]
    fn wire_shape_data_clear_args() {
        let site: DataClearArgs = serde_json::from_value(json!({
            "tabId": "0f1e",
            "scope": "site",
            "host": "app.harborline.dev",
            "extraHosts": ["login.cascadia-id.com"],
        }))
        .expect("a site clear reads");
        assert_eq!(site.scope, DataScope::Site);
        assert_eq!(site.host, "app.harborline.dev");
        assert_eq!(site.extra_hosts, ["login.cascadia-id.com"]);
        let everything: DataClearArgs =
            serde_json::from_value(json!({ "tabId": "0f1e", "scope": "everything" }))
                .expect("an everything clear needs no host");
        assert_eq!(everything.scope, DataScope::Everything);
        assert!(everything.host.is_empty() && everything.extra_hosts.is_empty());
    }

    #[test]
    fn a_data_clear_checks_the_site_and_trail_before_the_lease_and_counts_before_closing() {
        let body = command_body("browser_data_clear");
        let site = body.find("check_site(").expect("site");
        let trail = body
            .find("check_trail(&trail, &args.host, &args.extra_hosts)")
            .expect("trail");
        let shared = body.find("PROFILE_SHARED").expect("shared store");
        let leased = body
            .find("let lease = profile::begin_site_clear(")
            .expect("lease");
        let cleared = body.find("clear_data(&tab").expect("clear");
        let closed = body.find("close_for_reopen(").expect("close");
        let released = body.find("drop(lease)").expect("release");
        let reopened = body.find("lifecycle::show_tab(").expect("reopen");
        assert!(
            shared < site
                && site < trail
                && trail < leased
                && leased < cleared
                && cleared < closed
                && closed < released
                && released < reopened,
            "{body}"
        );
        assert!(!body.contains("reload_from_origin"), "{body}");
        let read = command_body("browser_tab_trail");
        assert!(!read.contains("begin_"), "{read}");
    }

    fn command_body(name: &str) -> &'static str {
        let command = include_str!("commands.rs");
        let start = command
            .find(&format!("pub async fn {name}("))
            .expect("the command");
        &command[start..start + command[start..].find("\n}\n").expect("end")]
    }

    #[test]
    fn wire_shape_site_records_args() {
        assert_wire_reads::<SiteRecordsArgs>(json!({
            "tabId": "0f1e",
            "names": ["harborline.dev", "cascadia-id.com"],
        }));
    }

    #[test]
    fn a_records_clear_needs_no_live_host_and_holds_the_lease_until_the_reload() {
        let body = command_body("browser_site_data_clear_records");
        assert!(!body.contains("check_site("), "{body}");
        assert!(!body.contains("check_trail("), "{body}");
        let owned = body
            .find("owned_tab(&webview, &args.tab_id)")
            .expect("owner");
        let listable = body.find("check_listable(").expect("store");
        let named = body.find("checked_names(&args.names)").expect("names");
        let leased = body
            .find("let _lease = profile::begin_site_clear(")
            .expect("lease");
        let cleared = body.find("clear_records(&tab").expect("clear");
        let touched = body.find("touches_tab(").expect("touch");
        let reloaded = body.find("reload_from_origin(&tab)").expect("reload");
        assert!(
            owned < listable
                && listable < named
                && named < leased
                && leased < cleared
                && cleared < touched
                && touched < reloaded,
            "{body}"
        );
    }

    #[test]
    fn a_site_list_takes_no_lease() {
        let body = command_body("browser_site_data_list");
        assert!(!body.contains("begin_"), "{body}");
        let owned = body
            .find("owned_tab(&webview, &args.tab_id)")
            .expect("owner");
        let listable = body.find("check_listable(").expect("store");
        let read = body.find("read_records(&tab)").expect("read");
        assert!(owned < listable && listable < read, "{body}");
    }
}
