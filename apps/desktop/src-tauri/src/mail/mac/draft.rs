use std::time::Duration;

use super::accounts::wake_with;
use super::boxes::folders_of;
use super::bridge::{silent, MacAsk, MacScript};
use super::records::Mark;
use crate::mail::account::{mac_id_of, mac_run, Deps};
use crate::mail::error::MailError;
use crate::mail::wire::{MailBoxName, MailDraftRequest};

const LIMIT: Duration = Duration::from_secs(30);
const NO_MESSAGE_ID: &str = "uid:";
const INBOX_UID: &str = "uid:inbox:";

fn gone() -> MailError {
    MailError::MacMail("the mail this answers is no longer in Mail".to_string())
}

fn uid_in(id: &str) -> Option<u32> {
    id.strip_prefix(INBOX_UID)?.parse().ok()
}

async fn answered_uid(deps: &Deps, request: &MailDraftRequest) -> u32 {
    let Some(id) = request.in_reply_to.as_deref() else {
        return 0;
    };
    if let Some(uid) = uid_in(id) {
        return uid;
    }
    let slot = deps.cache.slot(&request.account.id);
    let mut cache = slot.state.lock().await;
    cache.mailbox(MailBoxName::Inbox).uid_of(id).unwrap_or(0)
}

pub(crate) async fn put_draft(deps: &Deps, request: &MailDraftRequest) -> Result<(), MailError> {
    wake_with(deps).await?;
    let mac_id = mac_id_of(&request.account)?;
    let folders = folders_of(deps, mac_id).await?;
    let inbox = folders.path_of(MailBoxName::Inbox).unwrap_or_default();
    let answered = request.in_reply_to.clone().unwrap_or_default();
    if inbox.is_empty() && !answered.is_empty() {
        return Err(gone());
    }
    let uid = answered_uid(deps, request).await;
    if uid == 0 && answered.starts_with(NO_MESSAGE_ID) {
        return Err(gone());
    }
    let ask = MacAsk {
        script: MacScript::Draft,
        args: vec![
            Mark::fresh().word(),
            mac_id.to_string(),
            inbox,
            uid.to_string(),
            request.to.trim().to_string(),
            request.account.address.clone(),
            request.subject.clone(),
            request.text.replace("\r\n", "\n"),
            answered,
        ],
        limit: LIMIT,
    };
    let said = mac_run(deps, ask).await.map_err(|error| match error {
        MailError::Timeout(_) => {
            MailError::MacMail("Mail is slow. Look in your drafts before you retry".to_string())
        }
        MailError::MacFolder(_) | MailError::MacLoading(_) => gone(),
        other => other,
    })?;
    match said.as_str() {
        "saved" => Ok(()),
        "gone" => Err(gone()),
        "other" => Err(MailError::MacMail(
            "Mail addresses this reply to someone else, or to more than one person".to_string(),
        )),
        _ => Err(silent()),
    }
}
