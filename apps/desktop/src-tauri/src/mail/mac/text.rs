use super::accounts::wake_with;
use super::boxes::folders_of;
use super::bridge::MacScript;
use super::read::{mails_ask, parts_from, Place};
use crate::mail::account::{mac_id_of, Deps};
use crate::mail::error::MailError;
use crate::mail::imap::bodystructure::{text_leaf, Leaf};
use crate::mail::message::body_text;
use crate::mail::wire::{MailAccount, MailBoxName, MailText};

fn gone() -> MailError {
    MailError::MacMail("this mail is no longer in Mail".to_string())
}

fn not_here_yet() -> MailError {
    MailError::MacLoading(
        "Mail hasn't brought in this mail yet. Try again in a minute.".to_string(),
    )
}

pub(crate) async fn mac_text(
    deps: &Deps,
    account: &MailAccount,
    mailbox: MailBoxName,
    uid: u32,
    max_bytes: usize,
) -> Result<MailText, MailError> {
    wake_with(deps).await?;
    let mac_id = mac_id_of(account)?;
    let folders = folders_of(deps, mac_id).await?;
    let name = folders.path_of(mailbox).ok_or_else(gone)?;
    let place = Place {
        mac_id,
        name: &name,
        script: MacScript::Open,
    };
    let (mark, answer) = mails_ask(deps, &place, &[uid], max_bytes)
        .await
        .map_err(|error| match error {
            MailError::MacFolder(_) | MailError::MacLoading(_) => gone(),
            other => other,
        })?;
    let records = mark.records(&answer);
    let (_, parts) = records
        .first()
        .and_then(|fields| parts_from(fields))
        .ok_or_else(not_here_yet)?;
    let leaves: Vec<Leaf> = parts.iter().map(|part| part.leaf.clone()).collect();
    let Some(leaf) = text_leaf(&leaves) else {
        return Ok(MailText::default());
    };
    let part = parts
        .iter()
        .find(|part| part.leaf.section == leaf.section)
        .ok_or_else(gone)?;
    Ok(body_text(leaf, &part.bytes, max_bytes).into())
}
