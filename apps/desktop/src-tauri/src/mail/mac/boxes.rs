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

#[derive(Debug, Clone, Default, PartialEq, Eq)]
pub(crate) struct Folders {
    all: Vec<Vec<String>>,
    inboxes: Vec<Vec<String>>,
    sent: Vec<Vec<String>>,
    pub is_cut: bool,
}

fn depth_of(parts: &[String]) -> usize {
    let is_shell = parts
        .first()
        .is_some_and(|first| first.starts_with('[') || first.eq_ignore_ascii_case("inbox"));
    match is_shell {
        true => parts.len().saturating_sub(2),
        false => parts.len().saturating_sub(1),
    }
}

fn order_of(parts: &[String], known: &[&str]) -> Option<usize> {
    let leaf = parts.last()?.to_lowercase();
    known.iter().position(|known| *known == leaf)
}

impl Folders {
    pub(crate) fn of(records: &[Vec<&str>]) -> Self {
        let mut folders = Self::default();
        for fields in records {
            let [role, parts @ ..] = fields.as_slice() else {
                continue;
            };
            let parts: Vec<String> = parts.iter().map(ToString::to_string).collect();
            match *role {
                "cut" => folders.is_cut = true,
                _ if parts.is_empty() => {}
                "inbox" => folders.inboxes.push(parts),
                "sent" => folders.sent.push(parts),
                "box" => folders.all.push(parts),
                _ => {}
            }
        }
        folders
    }

    pub(crate) fn is_empty(&self) -> bool {
        self.all.is_empty()
    }

    pub(crate) fn path_of(&self, wanted: MailBoxName) -> Option<String> {
        let (told, known): (&[Vec<String>], &[&str]) = match wanted {
            MailBoxName::Inbox => (&self.inboxes, &INBOX_NAMES),
            MailBoxName::Sent => (&self.sent, &SENT_NAMES),
        };
        let by_mail = told
            .iter()
            .filter(|parts| self.all.contains(parts))
            .min_by_key(|parts| (order_of(parts, known).is_none(), depth_of(parts)));
        let by_name = || {
            self.all
                .iter()
                .filter(|parts| wanted == MailBoxName::Sent || parts.len() == 1)
                .filter_map(|parts| Some(((depth_of(parts), order_of(parts, known)?), parts)))
                .min_by_key(|(rank, _)| *rank)
                .map(|(_, parts)| parts)
        };
        by_mail.or_else(by_name).map(|parts| parts.join("/"))
    }
}

pub(crate) async fn folders_of(deps: &Deps, mac_id: &str) -> Result<Folders, MailError> {
    let mark = Mark::fresh();
    let ask = MacAsk {
        script: MacScript::Boxes,
        args: vec![mark.word(), mac_id.to_string()],
        limit: LIMIT,
    };
    let answer = mac_run(deps, ask).await?;
    Ok(Folders::of(&mark.records(&answer)))
}
