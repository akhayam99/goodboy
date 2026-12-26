use std::time::Duration;

use super::bridge::{MacAsk, MacScript};
use super::records::Mark;
use crate::mail::account::{mac_run, Deps};
use crate::mail::boxes::SENT_NAMES;
use crate::mail::error::MailError;
use crate::mail::wire::MailBoxName;

const LIMIT: Duration = Duration::from_secs(30);
const INBOX_NAMES: [&str; 14] = [
    "inbox",
    "posta in arrivo",
    "in arrivo",
    "posteingang",
    "boîte de réception",
    "bandeja de entrada",
    "entrada",
    "caixa de entrada",
    "postvak in",
    "inkorg",
    "inkorgen",
    "indbakke",
    "innboks",
    "odebrane",
];

fn leaf_of(name: &str) -> String {
    name.rsplit('/').next().unwrap_or_default().to_lowercase()
}

pub(crate) fn pick(names: &[String], wanted: MailBoxName) -> Option<String> {
    let known: &[&str] = match wanted {
        MailBoxName::Inbox => &INBOX_NAMES,
        MailBoxName::Sent => &SENT_NAMES,
    };
    known
        .iter()
        .find_map(|known| names.iter().find(|name| leaf_of(name) == *known))
        .cloned()
}

pub(crate) async fn mailboxes(deps: &Deps, mac_id: &str) -> Result<Vec<String>, MailError> {
    let mark = Mark::fresh();
    let ask = MacAsk {
        script: MacScript::Boxes,
        args: vec![mark.word(), mac_id.to_string()],
        limit: LIMIT,
    };
    let answer = mac_run(deps, ask).await?;
    Ok(mark
        .records(&answer)
        .into_iter()
        .filter_map(|fields| fields.first().map(|name| name.to_string()))
        .collect())
}
