use std::collections::{BTreeMap, HashSet};

use super::authres::verdict_of;
use super::imap::bodystructure::{formatted_leaf, Leaf};
use super::mime::address::{domain_of, parse_addresses, Mailbox};
use super::mime::charset::{decode_charset, decode_unlabelled};
use super::mime::headers::Headers;
use super::mime::html::text_of_html;
use super::mime::invite::{invite_of, method_of};
use super::mime::links::LinkHosts;
use super::mime::spans::{spans_within, TextSpan};
use super::mime::transfer::decode_transfer;
use super::mime::words::{decode_words, is_hidden_mark, tidy_line};
use super::wire::{MailAttachment, MailBoxName, MailFrom, MailInvite, MailMessage, MailText};

const HEADER_NAMES: [&str; 9] = [
    "list-id",
    "list-unsubscribe",
    "precedence",
    "auto-submitted",
    "x-github-reason",
    "feedback-id",
    "x-auto-response-suppress",
    "x-campaign-id",
    "x-campaignid",
];
const HOST_PREFIX: &str = "x-gitlab-";
const HOST_SECRET: &str = "x-gitlab-reply-key";
const MAX_HEADER_CHARS: usize = 500;
const MAX_HEADERS: usize = 50;
const MAX_ID_CHARS: usize = 500;
const MAX_REFS: usize = 50;
const MAX_ATTACHMENTS: usize = 50;

pub(crate) struct RawMail<'a> {
    pub account_id: &'a str,
    pub imap_host: &'a str,
    pub mailbox: MailBoxName,
    pub uid: u32,
    pub at: i64,
    pub header: &'a [u8],
    pub leaves: &'a [Leaf],
    pub body: Option<(&'a Leaf, &'a [u8])>,
    pub calendar: Option<&'a [u8]>,
}

pub(crate) struct BodyText {
    pub text: String,
    pub spans: Option<Vec<TextSpan>>,
    pub is_cut: bool,
    pub hosts: Vec<String>,
}

impl From<BodyText> for MailText {
    fn from(body: BodyText) -> Self {
        Self {
            text: body.text,
            spans: body.spans,
            is_text_cut: body.is_cut,
        }
    }
}

pub(crate) fn clip(mut text: String, max_bytes: usize) -> (String, bool) {
    if text.len() <= max_bytes {
        return (text, false);
    }
    let end = (0..=max_bytes)
        .rev()
        .find(|index| text.is_char_boundary(*index))
        .unwrap_or_default();
    text.truncate(end);
    (text, true)
}

fn plain_text(decoded: String) -> String {
    decoded
        .replace("\r\n", "\n")
        .chars()
        .filter(|character| !character.is_control() || matches!(character, '\n' | '\t'))
        .filter(|character| !is_hidden_mark(*character))
        .collect::<String>()
        .trim_end()
        .to_string()
}

pub(crate) fn decoded_body(leaf: &Leaf, bytes: &[u8]) -> String {
    let raw = decode_transfer(bytes, &leaf.encoding);
    let mut decoded = match leaf.param("charset") {
        Some(label) => decode_charset(&raw, &label),
        None => decode_unlabelled(&raw),
    };
    if is_partial(leaf, bytes) {
        let whole = decoded.trim_end_matches('\u{fffd}').len();
        decoded.truncate(whole);
    }
    decoded
}

pub(crate) fn is_partial(leaf: &Leaf, bytes: &[u8]) -> bool {
    leaf.size > bytes.len() as u64
}

pub(crate) fn body_text(leaf: &Leaf, bytes: &[u8], max_bytes: usize) -> BodyText {
    let decoded = decoded_body(leaf, bytes);
    let (text, hosts, spans) = match leaf.mime_type == "text/html" {
        true => {
            let page = text_of_html(&decoded);
            (page.text, page.hosts, Some(page.spans))
        }
        false => {
            let text = plain_text(decoded);
            let mut hosts = LinkHosts::default();
            hosts.scan(&text);
            (text, hosts, None)
        }
    };
    let (text, is_clipped) = clip(text, max_bytes);
    BodyText {
        spans: spans.map(|spans| spans_within(spans, &text)),
        text,
        is_cut: is_partial(leaf, bytes) || is_clipped,
        hosts: hosts.into_hosts(),
    }
}

fn bare_id(text: &str) -> Option<String> {
    let id: String = text
        .chars()
        .filter(|character| !character.is_whitespace() && !character.is_control())
        .take(MAX_ID_CHARS)
        .collect();
    (!id.is_empty()).then_some(id)
}

fn bracketed_ids(value: &[u8]) -> Vec<String> {
    String::from_utf8_lossy(value)
        .split('<')
        .skip(1)
        .filter_map(|part| bare_id(part.split_once('>')?.0))
        .collect()
}

fn message_id(headers: &Headers) -> Option<String> {
    let value = headers.first("message-id")?;
    bracketed_ids(value)
        .into_iter()
        .next()
        .or_else(|| bare_id(&String::from_utf8_lossy(value)))
}

fn refs_of(headers: &Headers) -> Vec<String> {
    let mut seen = HashSet::new();
    let mut refs: Vec<String> = ["references", "in-reply-to"]
        .into_iter()
        .flat_map(|name| headers.all(name))
        .flat_map(bracketed_ids)
        .filter(|id| seen.insert(id.clone()))
        .collect();
    if refs.len() > MAX_REFS {
        refs.drain(1..=refs.len() - MAX_REFS);
    }
    refs
}

fn kept_headers(headers: &Headers) -> BTreeMap<String, String> {
    let mut kept = BTreeMap::new();
    for (name, value) in headers.entries() {
        let is_wanted =
            HEADER_NAMES.contains(&name) || (name.starts_with(HOST_PREFIX) && name != HOST_SECRET);
        if !is_wanted || kept.len() >= MAX_HEADERS || kept.contains_key(name) {
            continue;
        }
        let value: String = tidy_line(&decode_words(value))
            .chars()
            .take(MAX_HEADER_CHARS)
            .collect();
        kept.insert(name.to_string(), value);
    }
    kept
}

fn mailboxes(headers: &Headers, name: &str) -> Vec<Mailbox> {
    headers.all(name).flat_map(parse_addresses).collect()
}

fn addresses(headers: &Headers, name: &str) -> Vec<String> {
    mailboxes(headers, name)
        .into_iter()
        .map(|mailbox| mailbox.address)
        .collect()
}

fn attachments_of(leaves: &[Leaf], body: Option<&Leaf>) -> Vec<MailAttachment> {
    leaves
        .iter()
        .filter(|leaf| body.is_none_or(|body| body.section != leaf.section))
        .filter_map(|leaf| {
            let name = leaf.filename();
            if name.is_none() && !leaf.is_attached {
                return None;
            }
            let size = match leaf.encoding.as_str() {
                "base64" => leaf.size.saturating_mul(57) / 78,
                _ => leaf.size,
            };
            Some(MailAttachment {
                name: name.unwrap_or_else(|| "attachment".to_string()),
                mime_type: leaf.mime_type.clone(),
                size,
            })
        })
        .take(MAX_ATTACHMENTS)
        .collect()
}

fn invite(leaves: &[Leaf], calendar: Option<&[u8]>) -> Option<MailInvite> {
    let leaf = leaves.iter().find(|leaf| leaf.is_calendar())?;
    let raw = decode_transfer(calendar?, &leaf.encoding);
    let declared = leaf.param("method").and_then(|value| method_of(&value));
    invite_of(&decode_unlabelled(&raw), declared)
}

fn box_word(mailbox: MailBoxName) -> &'static str {
    match mailbox {
        MailBoxName::Inbox => "inbox",
        MailBoxName::Sent => "sent",
    }
}

pub(crate) fn message_of(raw: RawMail<'_>, max_text_bytes: usize) -> MailMessage {
    let headers = Headers::parse(raw.header);
    let senders = mailboxes(&headers, "from");
    let is_one_sender = senders.len() == 1 && headers.all("from").count() == 1;
    let from = senders.into_iter().next().unwrap_or_default();
    let from_domain = domain_of(&from.address)
        .filter(|_| is_one_sender)
        .unwrap_or_default();
    let verdict = verdict_of(&headers, raw.imap_host, &from_domain);
    let body = raw
        .body
        .map(|(leaf, bytes)| body_text(leaf, bytes, max_text_bytes));
    let (text, spans, is_text_cut, link_hosts) = match body {
        Some(body) => (body.text, body.spans, body.is_cut, body.hosts),
        None => (String::new(), None, false, Vec::new()),
    };
    MailMessage {
        id: message_id(&headers)
            .unwrap_or_else(|| format!("uid:{}:{}", box_word(raw.mailbox), raw.uid)),
        account_id: raw.account_id.to_string(),
        mailbox: raw.mailbox,
        uid: raw.uid,
        from: MailFrom {
            name: from.name,
            address: from.address,
        },
        to: addresses(&headers, "to"),
        cc: addresses(&headers, "cc"),
        reply_to: addresses(&headers, "reply-to").into_iter().next(),
        subject: headers.text("subject"),
        at: raw.at,
        text,
        spans,
        is_text_cut,
        has_formatted: formatted_leaf(raw.leaves).is_some(),
        headers: kept_headers(&headers),
        refs: refs_of(&headers),
        invite: invite(raw.leaves, raw.calendar),
        is_reported: verdict.is_reported,
        is_verified: verdict.is_verified,
        signed_by: verdict.signed_by,
        link_hosts,
        attachments: attachments_of(raw.leaves, raw.body.map(|(leaf, _)| leaf)),
    }
}

#[cfg(test)]
mod tests;
