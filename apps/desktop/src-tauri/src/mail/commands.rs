use std::sync::Arc;

use tauri::{AppHandle, Emitter, State};

use super::account::Deps;
use super::connect::{connect_with, forget_with};
use super::draft::put_draft_with;
use super::error::MailError;
use super::list::list_with;
use super::text::text_with;
use super::watch::{Notify, WatchPlan, WatchSet, WatchTimings};
use super::wire::{
    MailAccount, MailBoxName, MailChanged, MailConnectRequest, MailDraftRequest, MailList,
    MailListRequest,
};

const CHANGED_EVENT: &str = "mail://changed";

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
) -> Result<String, MailError> {
    text_with(&account, r#box, uid, &Deps::native()).await
}

#[tauri::command]
pub async fn mail_watch(
    accounts: Vec<MailAccount>,
    app: AppHandle,
    watches: State<'_, WatchSet>,
) -> Result<(), MailError> {
    let notify: Notify = Arc::new(move |account_id: &str| {
        let payload = MailChanged {
            account_id: account_id.to_string(),
        };
        if app.emit(CHANGED_EVENT, payload).is_err() {
            log::warn!("[mail] the change event was not sent");
        }
    });
    watches.replace(WatchPlan {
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
