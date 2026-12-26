use std::collections::HashMap;

use tokio::io::{AsyncRead, AsyncWrite};

use super::error::MailError;
use super::imap::bodystructure::{leaves, text_leaf, Leaf};
use super::imap::date::internal_date_ms;
use super::imap::fetch::{fetch_all, Ask, Fetched};
use super::imap::session::Session;
use super::message::{message_of, RawMail};
use super::wire::{MailBoxName, MailMessage};

const PART_BYTES: usize = 16 * 1024;
const HEAD_ITEMS: &str = "UID INTERNALDATE RFC822.SIZE BODY.PEEK[HEADER]<0.65536> BODYSTRUCTURE";

pub(crate) struct Chunk<'a> {
    pub account_id: &'a str,
    pub mailbox: MailBoxName,
    pub since: i64,
    pub uids: &'a [u32],
    pub is_last_try: bool,
}

pub(crate) struct Loaded {
    pub mails: Vec<MailMessage>,
    pub is_refused: bool,
}

struct Found {
    head: Fetched,
    leaves: Vec<Leaf>,
}

impl Found {
    fn sections(&self) -> Vec<&str> {
        let text = text_leaf(&self.leaves);
        let calendar = self.leaves.iter().find(|leaf| leaf.is_calendar());
        [text, calendar]
            .into_iter()
            .flatten()
            .map(|leaf| leaf.section.as_str())
            .collect()
    }
}

fn part_asks(found: &[Found]) -> Vec<Ask> {
    let mut groups: HashMap<String, Vec<u32>> = HashMap::new();
    for mail in found {
        let items: Vec<String> = mail
            .sections()
            .iter()
            .map(|section| format!("BODY.PEEK[{section}]<0.{PART_BYTES}>"))
            .collect();
        if items.is_empty() {
            continue;
        }
        groups
            .entry(format!("UID {}", items.join(" ")))
            .or_default()
            .push(mail.head.uid);
    }
    groups
        .into_iter()
        .map(|(items, uids)| Ask { uids, items })
        .collect()
}

fn capped<'a>(part: Option<&'a Fetched>, leaf: &Leaf) -> Option<&'a [u8]> {
    part?
        .section(&leaf.section)
        .map(|bytes| &bytes[..bytes.len().min(PART_BYTES)])
}

pub(crate) async fn load<S: AsyncRead + AsyncWrite + Unpin>(
    session: &mut Session<S>,
    chunk: Chunk<'_>,
) -> Result<Loaded, MailError> {
    let head_ask = Ask {
        uids: chunk.uids.to_vec(),
        items: HEAD_ITEMS.to_string(),
    };
    let heads = fetch_all(session, &[head_ask]).await?;
    let found: Vec<Found> = heads
        .found
        .into_iter()
        .map(|head| Found {
            leaves: head.structure.as_ref().map(leaves).unwrap_or_default(),
            head,
        })
        .collect();
    let answer = fetch_all(session, &part_asks(&found)).await?;
    let parts: HashMap<u32, Fetched> = answer
        .found
        .into_iter()
        .map(|part| (part.uid, part))
        .collect();
    let host = session.host().to_string();
    let mails = found
        .iter()
        .filter_map(|mail| {
            let part = parts.get(&mail.head.uid);
            let text = text_leaf(&mail.leaves);
            let body = text.and_then(|leaf| Some((leaf, capped(part, leaf)?)));
            let is_lost = text.is_some_and(|leaf| leaf.size > 0) && body.is_none();
            if is_lost && !chunk.is_last_try {
                return None;
            }
            let calendar = mail
                .leaves
                .iter()
                .find(|leaf| leaf.is_calendar())
                .and_then(|leaf| capped(part, leaf));
            let raw = RawMail {
                account_id: chunk.account_id,
                imap_host: &host,
                mailbox: chunk.mailbox,
                uid: mail.head.uid,
                at: mail
                    .head
                    .internal_date
                    .as_deref()
                    .and_then(internal_date_ms)
                    .unwrap_or(chunk.since),
                header: mail.head.section("HEADER").unwrap_or_default(),
                leaves: &mail.leaves,
                body,
                calendar,
            };
            let mut message = message_of(raw, PART_BYTES);
            message.is_text_cut = message.is_text_cut || is_lost;
            Some(message)
        })
        .collect();
    Ok(Loaded {
        mails,
        is_refused: heads.is_refused || answer.is_refused,
    })
}
