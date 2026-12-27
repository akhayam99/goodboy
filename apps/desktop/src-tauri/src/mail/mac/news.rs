use std::time::Duration;

use super::accounts::access_with;
use super::boxes::{mailboxes, pick};
use super::bridge::{denied, exposed, MacAccess, MacAsk, MacScript};
use super::records::Mark;
use crate::mail::account::{mac_id_of, mac_run, Deps};
use crate::mail::error::MailError;
use crate::mail::wire::{MailAccount, MailBoxName};

const LIMIT: Duration = Duration::from_secs(30);

pub(crate) async fn newest_of(
    deps: &Deps,
    account: &MailAccount,
) -> Result<Option<String>, MailError> {
    match access_with(deps).await? {
        MacAccess::Ready => {}
        MacAccess::Exposed => return Err(exposed()),
        MacAccess::Denied | MacAccess::Unasked => return Err(denied()),
        MacAccess::Closed | MacAccess::Unsupported => return Ok(None),
    }
    let mac_id = mac_id_of(account)?;
    let names = mailboxes(deps, mac_id).await?;
    let mut newest = Vec::new();
    for mailbox in [MailBoxName::Inbox, MailBoxName::Sent] {
        let Some(name) = pick(&names, mailbox) else {
            continue;
        };
        let mark = Mark::fresh();
        let ask = MacAsk {
            script: MacScript::Newest,
            args: vec![mark.word(), mac_id.to_string(), name, "1".to_string()],
            limit: LIMIT,
        };
        let answer = mac_run(deps, ask).await?;
        newest.push(answer.replace(&mark.word(), " "));
    }
    Ok((!newest.is_empty()).then(|| newest.join("\n")))
}
