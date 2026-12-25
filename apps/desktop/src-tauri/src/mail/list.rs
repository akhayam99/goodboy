use std::collections::{BTreeMap, HashMap, HashSet};

use tokio::io::{AsyncRead, AsyncWrite};
use tokio::task::JoinSet;
use tokio::time::timeout;

use super::account::{checked_account, open, Deps};
use super::boxes::find_boxes;
use super::error::MailError;
use super::imap::bodystructure::{leaves, text_leaf, Leaf};
use super::imap::date::{internal_date_ms, search_date};
use super::imap::fetch::{fetch, search_since, Fetched};
use super::imap::session::Session;
use super::message::{message_of, RawMail};
use super::wire::{
    MailAccount, MailAccountFailure, MailBoxName, MailList, MailListRequest, MailMessage,
};

const MAX_ACCOUNTS: usize = 20;
const MAX_PER_BOX: usize = 500;
const BATCH: usize = 50;
const PART_BYTES: usize = 16 * 1024;
const HEAD_ITEMS: &str = "UID INTERNALDATE RFC822.SIZE BODY.PEEK[HEADER]<0.65536> BODYSTRUCTURE";

struct Found {
    head: Fetched,
    at: i64,
    leaves: Vec<Leaf>,
}

async fn parts<S: AsyncRead + AsyncWrite + Unpin>(
    session: &mut Session<S>,
    wanted: BTreeMap<String, Vec<u32>>,
) -> Result<HashMap<u32, Vec<u8>>, MailError> {
    let mut found = HashMap::new();
    for (section, uids) in wanted {
        let items = format!("UID BODY.PEEK[{section}]<0.{PART_BYTES}>");
        for part in fetch(session, &uids, &items).await? {
            let Some(bytes) = part.section(&section) else {
                continue;
            };
            found.insert(part.uid, bytes[..bytes.len().min(PART_BYTES)].to_vec());
        }
    }
    Ok(found)
}

struct BoxRead<'a> {
    account: &'a MailAccount,
    mailbox: MailBoxName,
    since: i64,
}

impl BoxRead<'_> {
    async fn read<S: AsyncRead + AsyncWrite + Unpin>(
        &self,
        session: &mut Session<S>,
    ) -> Result<Vec<MailMessage>, MailError> {
        let uids = search_since(session, &search_date(self.since), MAX_PER_BOX).await?;
        let mut items = Vec::new();
        for batch in uids.chunks(BATCH) {
            items.extend(self.batch(session, batch).await?);
        }
        Ok(items)
    }

    async fn batch<S: AsyncRead + AsyncWrite + Unpin>(
        &self,
        session: &mut Session<S>,
        uids: &[u32],
    ) -> Result<Vec<MailMessage>, MailError> {
        let found: Vec<Found> = fetch(session, uids, HEAD_ITEMS)
            .await?
            .into_iter()
            .map(|head| Found {
                at: head
                    .internal_date
                    .as_deref()
                    .and_then(internal_date_ms)
                    .unwrap_or(self.since),
                leaves: head.structure.as_ref().map(leaves).unwrap_or_default(),
                head,
            })
            .filter(|found| found.at >= self.since)
            .collect();
        let mut texts: BTreeMap<String, Vec<u32>> = BTreeMap::new();
        let mut calendars: BTreeMap<String, Vec<u32>> = BTreeMap::new();
        for mail in &found {
            if let Some(leaf) = text_leaf(&mail.leaves) {
                texts
                    .entry(leaf.section.clone())
                    .or_default()
                    .push(mail.head.uid);
            }
            if let Some(leaf) = mail.leaves.iter().find(|leaf| leaf.is_calendar()) {
                calendars
                    .entry(leaf.section.clone())
                    .or_default()
                    .push(mail.head.uid);
            }
        }
        let texts = parts(session, texts).await?;
        let calendars = parts(session, calendars).await?;
        let host = session.host().to_string();
        Ok(found
            .iter()
            .map(|mail| {
                let body =
                    text_leaf(&mail.leaves).zip(texts.get(&mail.head.uid).map(Vec::as_slice));
                let raw = RawMail {
                    account_id: &self.account.id,
                    imap_host: &host,
                    mailbox: self.mailbox,
                    uid: mail.head.uid,
                    at: mail.at,
                    header: mail.head.section("HEADER").unwrap_or_default(),
                    leaves: &mail.leaves,
                    body,
                    calendar: calendars.get(&mail.head.uid).map(Vec::as_slice),
                };
                message_of(raw, PART_BYTES)
            })
            .collect())
    }
}

async fn read_account(
    deps: &Deps,
    account: &MailAccount,
    since: i64,
) -> Result<Vec<MailMessage>, MailError> {
    let mut session = open(deps, account).await?;
    let boxes = find_boxes(&mut session).await?;
    let wanted = [
        (Some(b"INBOX".to_vec()), MailBoxName::Inbox),
        (boxes.sent, MailBoxName::Sent),
    ];
    let mut items = Vec::new();
    for (name, mailbox) in wanted {
        let Some(name) = name else {
            continue;
        };
        session.examine(&name).await?;
        let read = BoxRead {
            account,
            mailbox,
            since,
        };
        items.extend(read.read(&mut session).await?);
    }
    Ok(items)
}

async fn read_in_time(
    deps: Deps,
    account: MailAccount,
    since: i64,
) -> Result<Vec<MailMessage>, MailError> {
    let endpoint = checked_account(&account)?;
    timeout(deps.limits.account, read_account(&deps, &account, since))
        .await
        .map_err(|_| MailError::Timeout(endpoint.host))?
}

fn failure_of(account: &MailAccount, error: &MailError) -> MailAccountFailure {
    log::warn!(
        "[mail] {} while reading {}",
        error.kind(),
        account.host.escape_default()
    );
    MailAccountFailure {
        account_id: account.id.clone(),
        kind: error.kind().to_string(),
        message: error.to_string(),
    }
}

pub(crate) async fn list_with(request: MailListRequest, deps: &Deps) -> MailList {
    let mut seen = HashSet::new();
    let accounts: Vec<MailAccount> = request
        .accounts
        .into_iter()
        .filter(|account| seen.insert(account.id.clone()))
        .take(MAX_ACCOUNTS)
        .collect();
    let mut tasks = JoinSet::new();
    for (index, account) in accounts.iter().enumerate() {
        let read = read_in_time(deps.clone(), account.clone(), request.since);
        tasks.spawn(async move { (index, read.await) });
    }
    let mut results = BTreeMap::new();
    while let Some(done) = tasks.join_next().await {
        let Ok((index, result)) = done else {
            continue;
        };
        results.insert(index, result);
    }
    let mut items = Vec::new();
    let mut failed_accounts = Vec::new();
    for (index, account) in accounts.iter().enumerate() {
        let lost = || Err(MailError::Failed("the mail task stopped".to_string()));
        match results.remove(&index).unwrap_or_else(lost) {
            Ok(found) => items.extend(found),
            Err(error) => failed_accounts.push(failure_of(account, &error)),
        }
    }
    items.sort_by(|left, right| right.at.cmp(&left.at).then(right.uid.cmp(&left.uid)));
    MailList {
        items,
        failed_accounts,
    }
}
