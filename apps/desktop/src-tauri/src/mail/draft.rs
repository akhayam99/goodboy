use base64::Engine;
use chrono::DateTime;
use tokio::time::timeout;

use super::account::{checked_account, open, Deps};
use super::boxes::find_boxes;
use super::endpoint::checked_address;
use super::error::MailError;
use super::imap::session::{Part, Status};
use super::mac::draft::put_draft;
use super::mac::line::MacLine;
use super::mime::address::domain_of;
use super::wire::{MailAccount, MailDraftRequest, MailSource};
use crate::util::now_ms;

const MAX_TEXT_BYTES: usize = 200 * 1024;
const MAX_SUBJECT_BYTES: usize = 2_000;
const MAX_REFS: usize = 50;
const MAX_ID_BYTES: usize = 500;
const WORD_BYTES: usize = 39;
const LINE_CHARS: usize = 75;

fn refused(reason: &str) -> MailError {
    MailError::Refused(reason.to_string())
}

fn one_line(value: &str) -> Result<&str, MailError> {
    if value.contains(['\r', '\n', '\0']) {
        return Err(refused("a mail header takes no line break"));
    }
    Ok(value)
}

fn encoded_subject(subject: &str) -> String {
    let is_plain = subject.len() <= LINE_CHARS - 9
        && !subject.contains("=?")
        && subject
            .bytes()
            .all(|byte| byte == b' ' || byte.is_ascii_graphic());
    if is_plain {
        return subject.to_string();
    }
    let mut words = Vec::new();
    let mut chunk = String::new();
    for character in subject.chars() {
        if chunk.len() + character.len_utf8() > WORD_BYTES {
            words.push(std::mem::take(&mut chunk));
        }
        chunk.push(character);
    }
    words.push(chunk);
    words
        .iter()
        .map(|word| {
            let encoded = base64::engine::general_purpose::STANDARD.encode(word);
            format!("=?utf-8?B?{encoded}?=")
        })
        .collect::<Vec<_>>()
        .join("\r\n ")
}

fn quoted_line(line: &str, out: &mut String) {
    let bytes = line.as_bytes();
    let mut width = 0;
    for (index, &byte) in bytes.iter().enumerate() {
        let is_last = index + 1 == bytes.len();
        let is_plain = match byte {
            b' ' | b'\t' => !is_last,
            b'=' => false,
            other => other.is_ascii_graphic(),
        };
        let piece = match is_plain {
            true => char::from(byte).to_string(),
            false => format!("={byte:02X}"),
        };
        if width + piece.len() > LINE_CHARS {
            out.push_str("=\r\n");
            width = 0;
        }
        width += piece.len();
        out.push_str(&piece);
    }
}

fn quoted_printable(text: &str) -> String {
    let normal = text.replace("\r\n", "\n").replace('\r', "\n");
    let mut out = String::with_capacity(normal.len());
    for line in normal.split('\n') {
        quoted_line(line, &mut out);
        out.push_str("\r\n");
    }
    out
}

fn angled(id: &str) -> Result<Option<String>, MailError> {
    let id = one_line(id)?;
    let is_usable = !id.is_empty()
        && !id.starts_with("uid:")
        && id.len() <= MAX_ID_BYTES
        && id
            .bytes()
            .all(|byte| byte.is_ascii_graphic() && !matches!(byte, b'<' | b'>'));
    Ok(is_usable.then(|| format!("<{id}>")))
}

struct Stamp<'a> {
    id: &'a str,
    now: i64,
}

fn composed(
    from: &str,
    request: &MailDraftRequest,
    stamp: &Stamp<'_>,
) -> Result<Vec<u8>, MailError> {
    let from = checked_address(from)?;
    let to = checked_address(one_line(&request.to)?)?;
    let subject = one_line(&request.subject)?;
    if subject.len() > MAX_SUBJECT_BYTES || request.text.len() > MAX_TEXT_BYTES {
        return Err(refused("this draft is too long"));
    }
    if request.refs.len() > MAX_REFS {
        return Err(refused("this draft answers too many mails"));
    }
    let date = DateTime::from_timestamp_millis(stamp.now)
        .unwrap_or_default()
        .format("%a, %d %b %Y %H:%M:%S +0000");
    let domain = domain_of(&from).unwrap_or_default();
    let mut lines = vec![
        format!("Date: {date}"),
        format!("From: {from}"),
        format!("To: {to}"),
        format!("Subject: {}", encoded_subject(subject)),
        format!("Message-ID: <{}@{domain}>", stamp.id),
    ];
    if let Some(parent) = request.in_reply_to.as_deref() {
        lines.extend(angled(parent)?.map(|id| format!("In-Reply-To: {id}")));
    }
    let mut refs = Vec::new();
    for id in &request.refs {
        refs.extend(angled(id)?);
    }
    if !refs.is_empty() {
        lines.push(format!("References: {}", refs.join("\r\n ")));
    }
    lines.push("MIME-Version: 1.0".to_string());
    lines.push("Content-Type: text/plain; charset=utf-8".to_string());
    lines.push("Content-Transfer-Encoding: quoted-printable".to_string());
    let message = format!(
        "{}\r\n\r\n{}",
        lines.join("\r\n"),
        quoted_printable(&request.text)
    );
    Ok(message.into_bytes())
}

async fn append(account: &MailAccount, message: &[u8], deps: &Deps) -> Result<(), MailError> {
    let mut session = open(deps, account).await?;
    let drafts = find_boxes(&mut session)
        .await?
        .drafts
        .ok_or_else(|| MailError::Failed("this mailbox has no drafts folder".to_string()))?;
    let reply = session
        .command(&[
            Part::Text("APPEND "),
            Part::Literal(&drafts),
            Part::Text(" (\\Draft) "),
            Part::Literal(message),
        ])
        .await?;
    if reply.status != Status::Ok {
        return Err(MailError::Failed(format!(
            "{} did not keep the draft",
            session.host()
        )));
    }
    Ok(())
}

pub(crate) async fn put_draft_with(
    request: MailDraftRequest,
    deps: &Deps,
) -> Result<(), MailError> {
    let is_mac = request.account.source == MailSource::Mac;
    let id = format!("{:032x}", rand::random::<u128>());
    let stamp = Stamp {
        id: &id,
        now: now_ms(),
    };
    let message = composed(&request.account.address, &request, &stamp)?;
    if is_mac {
        return put_draft(&deps.on(MacLine::press()), &request).await;
    }
    let endpoint = checked_account(&request.account)?;
    timeout(
        deps.limits.account,
        append(&request.account, &message, deps),
    )
    .await
    .map_err(|_| MailError::Timeout(endpoint.host))?
}

#[cfg(test)]
mod tests;
