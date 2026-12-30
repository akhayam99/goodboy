use std::sync::Arc;

use tauri::{Emitter, Manager, State, Window};

use super::account::{blocking, Deps};
use super::connect::{connect_with, forget_with};
use super::draft::put_draft_with;
use super::error::MailError;
use super::list::list_with;
use super::mac::accounts::{access_with, mac_accounts_with};
use super::mac::bridge::MacAccess;
use super::mac::native::open_settings;
use super::text::text_with;
use super::watch::{Notify, WatchPlan, WatchSet, WatchTimings};
use super::wire::{
    MailAccount, MailBoxName, MailChanged, MailConnectRequest, MailDraftRequest, MailList,
    MailListRequest, MailMacAccount, MailMacPane, MailWhole,
};

const CHANGED_EVENT: &str = "mail://changed";
const ACCOUNTS_PANE: &str =
    "x-apple.systempreferences:com.apple.Internet-Accounts-Settings.extension";
const AUTOMATION_PANE: &str =
    "x-apple.systempreferences:com.apple.preference.security?Privacy_Automation";

#[tauri::command]
pub async fn mail_mac_state() -> Result<MacAccess, MailError> {
    access_with(&Deps::native()).await
}

#[tauri::command]
pub async fn mail_mac_accounts() -> Result<Vec<MailMacAccount>, MailError> {
    mac_accounts_with(&Deps::native()).await
}

#[tauri::command]
pub async fn mail_mac_settings(pane: MailMacPane) -> Result<(), MailError> {
    if !cfg!(target_os = "macos") {
        return Err(MailError::Refused(
            "these settings exist on macOS only".to_string(),
        ));
    }
    let target = match pane {
        MailMacPane::Accounts => ACCOUNTS_PANE,
        MailMacPane::Automation => AUTOMATION_PANE,
    };
    blocking(move || open_settings(target)).await
}

#[tauri::command]
pub async fn mail_connect(request: MailConnectRequest) -> Result<MailAccount, MailError> {
    connect_with(request, &Deps::native()).await
}

#[tauri::command]
pub async fn mail_forget(
    account_id: String,
    watches: State<'_, WatchSet>,
) -> Result<(), MailError> {
    watches.stop(&account_id);
    forget_with(&account_id, &Deps::native()).await
}

#[tauri::command]
pub async fn mail_list(request: MailListRequest) -> Result<MailList, MailError> {
    Ok(list_with(request, &Deps::native()).await)
}

#[tauri::command]
pub async fn mail_text(
    account: MailAccount,
    r#box: MailBoxName,
    uid: u32,
) -> Result<MailWhole, MailError> {
    text_with(&account, r#box, uid, &Deps::native()).await
}

#[tauri::command]
pub async fn mail_watch(
    accounts: Vec<MailAccount>,
    is_restart: bool,
    window: Window,
    watches: State<'_, WatchSet>,
) -> Result<(), MailError> {
    let app = window.app_handle().clone();
    let notify: Notify = Arc::new(move |account_id: &str| {
        let payload = MailChanged {
            account_id: account_id.to_string(),
        };
        if app.emit(CHANGED_EVENT, payload).is_err() {
            log::warn!("[mail] the change event was not sent");
        }
    });
    watches.replace(WatchPlan {
        window: window.label().to_string(),
        is_restart,
        accounts,
        deps: Deps::native(),
        timings: WatchTimings::default(),
        notify,
    })
}

#[tauri::command]
pub async fn mail_put_draft(request: MailDraftRequest) -> Result<(), MailError> {
    put_draft_with(request, &Deps::native()).await
}
