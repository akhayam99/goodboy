use tokio::time::timeout;

use super::account::{checked_account, open, Deps};
use super::boxes::find_boxes;
use super::error::MailError;
use super::imap::bodystructure::{formatted_leaf, leaves, text_leaf};
use super::imap::fetch::fetch;
use super::mac::line::MacLine;
use super::mac::text::mac_text;
use super::whole::{whole_of, Body};
use super::wire::{MailAccount, MailBoxName, MailSource, MailWhole};

const MAX_TEXT_BYTES: usize = 200 * 1024;
const MAX_PART_BYTES: usize = 1024 * 1024;

fn gone() -> MailError {
    MailError::Failed("this mail is no longer on the server".to_string())
}

async fn read(
    account: &MailAccount,
    mailbox: MailBoxName,
    uid: u32,
    deps: &Deps,
) -> Result<MailWhole, MailError> {
    let mut session = open(deps, account).await?;
    let name = match mailbox {
        MailBoxName::Inbox => b"INBOX".to_vec(),
        MailBoxName::Sent => find_boxes(&mut session).await?.sent.ok_or_else(gone)?,
    };
    session.examine(&name).await?;
    let head = fetch(&mut session, &[uid], "UID BODYSTRUCTURE").await?;
    let structure = head
        .first()
        .and_then(|found| found.structure.as_ref())
        .ok_or_else(gone)?;
    let found = leaves(structure);
    let Some(leaf) = text_leaf(&found) else {
        return Ok(MailWhole::default());
    };
    let formatted = formatted_leaf(&found);
    let items: Vec<String> = [Some(leaf), formatted]
        .into_iter()
        .flatten()
        .map(|leaf| format!("BODY.PEEK[{}]<0.{MAX_PART_BYTES}>", leaf.section))
        .collect();
    let parts = fetch(&mut session, &[uid], &format!("UID {}", items.join(" "))).await?;
    let part = parts.first().ok_or_else(gone)?;
    let bytes = part.section(&leaf.section).ok_or_else(gone)?;
    let formatted = formatted.and_then(|leaf| {
        Some(Body {
            leaf,
            bytes: part.section(&leaf.section)?,
        })
    });
    Ok(whole_of(&Body { leaf, bytes }, formatted, MAX_TEXT_BYTES))
}

pub(crate) async fn text_with(
    account: &MailAccount,
    mailbox: MailBoxName,
    uid: u32,
    deps: &Deps,
) -> Result<MailWhole, MailError> {
    if uid == 0 {
        return Err(gone());
    }
    if account.source == MailSource::Mac {
        return mac_text(
            &deps.on(MacLine::press()),
            account,
            mailbox,
            uid,
            MAX_TEXT_BYTES,
        )
        .await;
    }
    let endpoint = checked_account(account)?;
    timeout(deps.limits.account, read(account, mailbox, uid, deps))
        .await
        .map_err(|_| MailError::Timeout(endpoint.host))?
}
