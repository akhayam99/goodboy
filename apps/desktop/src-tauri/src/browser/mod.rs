pub(crate) mod act;
pub(crate) mod commands;
mod console;
mod console_text;
mod favicon;
mod find;
mod guard;
mod host;
pub(crate) mod lend;
pub(crate) mod lend_bridge;
pub(crate) mod lend_read;
mod lifecycle;
mod load;
pub(crate) mod local;
mod media;
mod page_keys;
mod page_links;
pub(crate) mod page_read;
#[cfg_attr(not(target_os = "macos"), allow(dead_code))]
mod passkey;
#[cfg_attr(not(target_os = "macos"), allow(dead_code))]
mod passkey_bytes;
#[cfg_attr(not(target_os = "macos"), allow(dead_code))]
mod passkey_ceremony;
#[cfg_attr(not(target_os = "macos"), allow(dead_code))]
mod passkey_desk;
#[cfg_attr(not(target_os = "macos"), allow(dead_code))]
mod passkey_end;
#[cfg_attr(not(target_os = "macos"), allow(dead_code))]
mod passkey_host;
#[cfg_attr(not(target_os = "macos"), allow(dead_code))]
mod passkey_offer;
#[cfg_attr(not(target_os = "macos"), allow(dead_code))]
mod passkey_rp;
#[cfg_attr(not(target_os = "macos"), allow(dead_code))]
mod passkey_store;
mod pick;
mod popup;
mod profile;
mod reason;
mod registry;
mod scope;
mod site_answers;
mod site_data;
mod snapshot;
pub(crate) mod tab_rows;
pub(crate) mod visit_rows;

use tauri::ipc::Invoke;
use tauri::{AppHandle, Manager, Runtime};

pub(crate) use act::handed::sweep_old_copies;
pub(crate) use favicon::BrowserFavicons;
pub(crate) use lifecycle::start as start_lifecycle;
pub(crate) use media::answer_of as capture_answer_of;
pub(crate) use page_keys::start as start_page_keys;
pub(crate) use page_keys::PageKeys;
pub(crate) use profile::BrowserProfiles;
pub(crate) use registry::BrowserRegistry;

pub(crate) fn forget_window<R: Runtime>(app: &AppHandle<R>, window_label: &str) {
    let removed = app.state::<BrowserRegistry>().remove_window(window_label);
    lend::announce_ends(app);
    for tab_id in &removed {
        passkey_host::closed_tab(app, tab_id);
    }
    forget_passkey_watches(&removed);
}

#[cfg(target_os = "macos")]
pub(crate) fn passkey_desk_of<R: Runtime>(app: &AppHandle<R>) -> Option<passkey_desk::PasskeyDesk> {
    let folder = crate::app_paths::data_dir().ok()?;
    let windows = app.clone();
    Some(passkey_desk::PasskeyDesk::of(passkey_desk::DeskParts {
        store: passkey_store::PasskeyStore::at(folder.join(passkey_store::STORE_FILE)),
        authenticator: std::sync::Arc::new(passkey_desk::ChipAuthenticator),
        is_public_suffix: crate::platform::public_suffix::is_public_suffix,
        is_front: Box::new(move |label| {
            windows
                .get_window(label)
                .is_some_and(|window| window.is_focused().unwrap_or(false))
        }),
        pace: passkey_desk::Pace::real(),
    }))
}

#[cfg(target_os = "macos")]
fn forget_passkey_watches(tab_ids: &[String]) {
    for tab_id in tab_ids {
        passkey::WATCHES.forget(tab_id);
    }
}

#[cfg(not(target_os = "macos"))]
fn forget_passkey_watches(_tab_ids: &[String]) {}

pub(crate) fn refuse_browser_pages<R, F>(commands: F) -> impl Fn(Invoke<R>) -> bool + Send + Sync
where
    R: Runtime,
    F: Fn(Invoke<R>) -> bool + Send + Sync,
{
    move |invoke| {
        if guard::is_browser_label(invoke.message.webview_ref().label()) {
            invoke
                .resolver
                .reject(reason::refused(reason::BROWSER_CALLER));
            return true;
        }
        commands(invoke)
    }
}

#[cfg(test)]
mod tests;
