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
pub(crate) mod page_read;
#[cfg(any(target_os = "macos", test))]
mod passkey;
mod pick;
mod profile;
mod reason;
mod registry;
mod scope;
mod site_data;
mod snapshot;
pub(crate) mod tab_rows;
pub(crate) mod visit_rows;

use tauri::ipc::Invoke;
use tauri::{AppHandle, Manager, Runtime};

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
    forget_passkey_watches(&removed);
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
