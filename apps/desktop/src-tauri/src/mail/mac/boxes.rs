use std::time::Duration;

use super::bridge::{MacAsk, MacScript};
use super::records::Mark;
use crate::mail::account::{mac_run, Deps};
use crate::mail::boxes::SENT_NAMES;
use crate::mail::error::MailError;
use crate::mail::wire::MailBoxName;

const LIMIT: Duration = Duration::from_secs(30);
const INBOX_NAMES: [&str; 24] = [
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
    "doručená pošta",
    "saapuneet",
    "beérkezett üzenetek",
    "gelen kutusu",
    "входящие",
    "вхідні",
    "受信",
    "受信トレイ",
    "收件箱",
    "받은 편지함",
];

fn place_of(name: &str) -> (usize, String) {
    let name = name.to_lowercase();
    let inner = match name.split_once('/') {
        Some((first, rest)) if first.starts_with('[') || first == "inbox" => rest,
        _ => name.as_str(),
    };
    let leaf = inner.rsplit('/').next().unwrap_or_default().to_string();
    (inner.matches('/').count(), leaf)
}

pub(crate) fn pick(names: &[String], wanted: MailBoxName) -> Option<String> {
    let known: &[&str] = match wanted {
        MailBoxName::Inbox => &INBOX_NAMES,
        MailBoxName::Sent => &SENT_NAMES,
    };
    let is_inbox = wanted == MailBoxName::Inbox;
    names
        .iter()
        .filter(|name| !is_inbox || !name.contains('/'))
        .filter_map(|name| {
            let (depth, leaf) = place_of(name);
            let order = known.iter().position(|known| *known == leaf)?;
            Some(((depth, order), name))
        })
        .min_by_key(|(rank, _)| *rank)
        .map(|(_, name)| name.clone())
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
