use std::collections::{HashMap, VecDeque};
use std::time::Duration;

use chrono::{Local, NaiveDateTime, TimeZone};

use super::accounts::{access_with, wake_with};
use super::boxes::{folders_of, Folders};
use super::bridge::{
    blocked_by, closed, folder_gone, loading, silent, MacAccess, MacAsk, MacScript,
};
use super::fetch::ask_to_fetch;
use super::kept::{Kept, Moment};
use super::pace::Taken;
use super::records::Mark;
use crate::mail::account::{mac_id_of, mac_run, Deps};
use crate::mail::cache::AccountCache;
use crate::mail::error::MailError;
use crate::mail::imap::bodystructure::{text_leaf, Leaf};
use crate::mail::message::{message_of, RawMail};
use crate::mail::mime::parts::{parts_of, Part};
use crate::mail::wire::{MailAccount, MailBoxName, MailMessage};

const LIMIT: Duration = Duration::from_secs(40);
const MAX_PER_BOX: usize = 500;
const FIRST_LOOK: usize = 12;
const BATCH_BYTES: u64 = 2_000_000;
const SOURCE_BYTES: u64 = 3_000_000;
const PART_BYTES: usize = 16 * 1024;
const HEAVY_BYTES: usize = 3_000_000;
const LISTED_CHARS: usize = 20 * 1000;
const SLOW: &str = "slow";
const LATE: &str = "late";

#[derive(Default)]
pub(crate) struct Gained {
    pub count: usize,
    pub is_complete: bool,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(crate) struct Row {
    pub uid: u32,
    pub at: i64,
    pub size: u64,
}

struct Listed {
    rows: Vec<Row>,
    total: usize,
    is_cut: bool,
}

pub(crate) struct Place<'a> {
    pub mac_id: &'a str,
    pub name: &'a str,
    pub script: MacScript,
}

fn local_ms(moment: &str) -> Option<i64> {
    let naive = NaiveDateTime::parse_from_str(moment.trim(), "%Y-%m-%dT%H:%M:%S").ok()?;
    Local
        .from_local_datetime(&naive)
        .earliest()
        .map(|found| found.timestamp_millis())
}

pub(crate) fn receiver_of(host: &str) -> &str {
    if host.ends_with(".mail.me.com") || host.ends_with("-imap.mail.me.com") {
        return "imap.mail.me.com";
    }
    host
}

fn listed_of(records: &[Vec<&str>], since: i64) -> Result<Listed, MailError> {
    let total: usize = records
        .first()
        .and_then(|fields| fields.first())
        .and_then(|count| count.trim().parse().ok())
        .ok_or_else(silent)?;
    let mut rows: Vec<Row> = records
        .iter()
        .skip(1)
        .filter_map(|fields| {
            let [uid, moment, size] = fields.as_slice() else {
                return None;
            };
            Some(Row {
                uid: uid.trim().parse().ok()?,
                at: local_ms(moment)?,
                size: size.trim().parse().unwrap_or(SOURCE_BYTES),
            })
        })
        .collect();
    if rows.is_empty() && total > 0 {
        return Err(loading());
    }
    let is_cut = total > rows.len() && rows.iter().all(|row| row.at >= since);
    rows.retain(|row| row.at >= since);
    rows.sort_by_key(|row| std::cmp::Reverse((row.at, row.uid)));
    Ok(Listed {
        rows,
        total,
        is_cut,
    })
}

pub(super) fn next_batch(rows: &mut VecDeque<Row>, most: usize) -> Vec<Row> {
    let mut batch: Vec<Row> = Vec::new();
    let mut weight = 0;
    while let Some(row) = rows.front().copied() {
        weight += row.size;
        let is_full = batch.len() >= most || weight > BATCH_BYTES;
        if is_full && !batch.is_empty() {
            break;
        }
        batch.push(row);
        rows.pop_front();
    }
    batch
}

async fn newest(deps: &Deps, place: &Place<'_>, since: i64) -> Result<Listed, MailError> {
    let mark = Mark::fresh();
    let ask = MacAsk {
        script: MacScript::Newest,
        args: vec![
            mark.word(),
            place.mac_id.to_string(),
            place.name.to_string(),
            MAX_PER_BOX.to_string(),
        ],
        limit: LIMIT,
    };
    let answer = mac_run(deps, ask).await?;
    listed_of(&mark.records(&answer), since)
}

fn is_given(text: &str) -> bool {
    !matches!(text.trim(), "" | "missing value")
}

fn capped(part: &Part) -> &[u8] {
    &part.bytes[..part.bytes.len().min(PART_BYTES)]
}

fn plain_leaf(size: usize) -> Leaf {
    Leaf {
        section: "1".to_string(),
        mime_type: "text/plain".to_string(),
        params: vec![("charset".to_string(), b"utf-8".to_vec())],
        encoding: "8bit".to_string(),
        size: size as u64,
        is_attached: false,
        disposition_params: Vec::new(),
        version_of: None,
    }
}

fn file_leaf(index: usize, name: &str) -> Leaf {
    Leaf {
        section: format!("{}", index + 2),
        mime_type: "application/octet-stream".to_string(),
        params: Vec::new(),
        encoding: "8bit".to_string(),
        size: 0,
        is_attached: true,
        disposition_params: vec![("filename".to_string(), name.as_bytes().to_vec())],
        version_of: None,
    }
}

pub(crate) fn parts_from(fields: &[&str]) -> Option<(Vec<u8>, Vec<Part>)> {
    match fields {
        [_, "source", source] if is_given(source) => {
            let (header, parts) = parts_of(source.as_bytes());
            Some((header.to_vec(), parts))
        }
        [_, kind @ ("parts" | "heavy"), header, text, files @ ..] if is_given(header) => {
            let text = match is_given(text) {
                true => *text,
                false => "",
            };
            let size = match *kind {
                "heavy" => HEAVY_BYTES,
                _ => text.len(),
            };
            let mut parts = vec![Part {
                leaf: plain_leaf(size),
                bytes: text.as_bytes().to_vec(),
            }];
            parts.extend(files.iter().enumerate().map(|(index, name)| Part {
                leaf: file_leaf(index, name),
                bytes: Vec::new(),
            }));
            Some((header.as_bytes().to_vec(), parts))
        }
        _ => None,
    }
}

struct Frame<'a> {
    account: &'a MailAccount,
    mailbox: MailBoxName,
    uid: u32,
    at: i64,
}

fn mail_of(frame: &Frame<'_>, fields: &[&str]) -> Option<MailMessage> {
    let (header, parts) = parts_from(fields)?;
    let leaves: Vec<Leaf> = parts.iter().map(|part| part.leaf.clone()).collect();
    let bytes_of = |section: &str| {
        parts
            .iter()
            .find(|part| part.leaf.section == section)
            .map(capped)
    };
    let body = text_leaf(&leaves).and_then(|leaf| Some((leaf, bytes_of(&leaf.section)?)));
    let calendar = leaves
        .iter()
        .find(|leaf| leaf.is_calendar())
        .and_then(|leaf| bytes_of(&leaf.section));
    let raw = RawMail {
        account_id: &frame.account.id,
        imap_host: receiver_of(&frame.account.host),
        mailbox: frame.mailbox,
        uid: frame.uid,
        at: frame.at,
        header: &header,
        leaves: &leaves,
        body,
        calendar,
    };
    Some(message_of(raw, PART_BYTES))
}

pub(crate) async fn mails_ask(
    deps: &Deps,
    place: &Place<'_>,
    uids: &[u32],
    text_chars: usize,
) -> Result<(Mark, String), MailError> {
    let mark = Mark::fresh();
    let mut args = vec![
        mark.word(),
        place.mac_id.to_string(),
        place.name.to_string(),
        SOURCE_BYTES.to_string(),
        text_chars.to_string(),
    ];
    args.extend(uids.iter().map(u32::to_string));
    let ask = MacAsk {
        script: place.script,
        args,
        limit: LIMIT,
    };
    let answer = mac_run(deps, ask).await?;
    Ok((mark, answer))
}

struct Plan {
    mailbox: MailBoxName,
    name: String,
    rows: VecDeque<Row>,
}

pub(crate) struct Reading<'a> {
    pub deps: &'a Deps,
    pub account: &'a MailAccount,
    pub cache: &'a mut AccountCache,
    pub gained: &'a mut Gained,
    pub since: i64,
    pub can_open_mail: bool,
    pub is_pressed: bool,
    pub inbox_trouble: Option<MailError>,
}

impl Reading<'_> {
    fn rows_kept(&mut self, mailbox: MailBoxName) -> Option<Vec<Row>> {
        self.cache.kept.as_mut()?.rows(mailbox).clone()
    }

    async fn folders(&mut self, mac_id: &str) -> Result<Folders, MailError> {
        let at = Moment {
            now: self.deps.mac.now(),
            wall: (self.deps.wall)(),
        };
        let kept = self
            .cache
            .kept
            .take()
            .filter(|kept| kept.is_recent(&at, self.deps.limits.recent));
        if let Some(kept) = kept {
            return Ok(self.cache.kept.insert(kept).folders.clone());
        }
        let folders = folders_of(self.deps, mac_id).await?;
        self.cache.kept = Some(Kept::new(at, folders.clone()));
        Ok(folders)
    }

    async fn list(
        &mut self,
        mac_id: &str,
        name: &str,
        mailbox: MailBoxName,
    ) -> Result<Vec<Row>, MailError> {
        let place = Place {
            mac_id,
            name,
            script: MacScript::Newest,
        };
        let listed = newest(self.deps, &place, self.since).await?;
        if mailbox == MailBoxName::Inbox {
            self.cache.looked(listed.total == 0);
            self.cache.listed_at = Some((self.deps.wall)());
        }
        let cache = self.cache.mailbox(mailbox);
        cache.renew(Some(1));
        cache.succeed();
        let uids: Vec<u32> = listed.rows.iter().map(|row| row.uid).collect();
        cache.retain(&uids);
        cache.is_cut = listed.is_cut;
        if let Some(kept) = self.cache.kept.as_mut() {
            *kept.rows(mailbox) = Some(listed.rows.clone());
        }
        Ok(listed.rows)
    }

    async fn plan(
        &mut self,
        mac_id: &str,
        folders: &Folders,
        mailbox: MailBoxName,
    ) -> Result<Option<Plan>, MailError> {
        let is_inbox = mailbox == MailBoxName::Inbox;
        let Some(name) = folders.path_of(mailbox) else {
            if folders.is_empty() || folders.is_cut {
                return Err(loading());
            }
            if is_inbox {
                return Err(folder_gone());
            }
            self.cache.mailbox(mailbox).renew(None);
            return Ok(None);
        };
        if self.can_open_mail {
            self.cache.mailbox(mailbox).succeed();
        }
        if !is_inbox && self.cache.mailbox(mailbox).is_resting() {
            return Ok(None);
        }
        let rows = match self.rows_kept(mailbox) {
            Some(rows) => rows,
            None => self.list(mac_id, &name, mailbox).await?,
        };
        let cache = self.cache.mailbox(mailbox);
        let mut wanted: VecDeque<Row> = rows
            .into_iter()
            .filter(|row| cache.is_due(row.uid))
            .collect();
        wanted
            .make_contiguous()
            .sort_by_key(|row| cache.tries_of(row.uid));
        Ok(Some(Plan {
            mailbox,
            name,
            rows: wanted,
        }))
    }

    fn set_aside(&mut self, mailbox: MailBoxName, error: MailError) -> Result<(), MailError> {
        if matches!(error, MailError::Timeout(_)) && mailbox == MailBoxName::Sent {
            self.cache.mailbox(mailbox).run_out();
        }
        if !error.is_of_one_folder() {
            return Err(error);
        }
        match mailbox {
            MailBoxName::Inbox => self.inbox_trouble = Some(error),
            MailBoxName::Sent => self.cache.mailbox(mailbox).fail(),
        }
        if let Some(kept) = self.cache.kept.as_mut() {
            *kept.rows(mailbox) = None;
        }
        Ok(())
    }

    async fn take(&mut self, mac_id: &str, plan: &Plan, batch: &[Row]) -> Result<bool, MailError> {
        let place = Place {
            mac_id,
            name: &plan.name,
            script: MacScript::Mails,
        };
        let uids: Vec<u32> = batch.iter().map(|row| row.uid).collect();
        let before = self.deps.mac_line.spent();
        let (mark, answer) = mails_ask(self.deps, &place, &uids, LISTED_CHARS).await?;
        let time = self.deps.mac_line.spent().saturating_sub(before);
        let mut waiting: HashMap<u32, i64> = batch.iter().map(|row| (row.uid, row.at)).collect();
        let mut is_slow = false;
        let mut has_run_out = false;
        for fields in mark.records(&answer) {
            if fields == [SLOW] {
                is_slow = true;
                continue;
            }
            let uid = fields.first().and_then(|uid| uid.trim().parse().ok());
            let Some((uid, at)) = uid.and_then(|uid| Some((uid, waiting.remove(&uid)?))) else {
                continue;
            };
            let frame = Frame {
                account: self.account,
                mailbox: plan.mailbox,
                uid,
                at,
            };
            let cache = self.cache.mailbox(plan.mailbox);
            if fields.get(1) == Some(&LATE) {
                has_run_out = true;
                cache.leave_for_later(uid);
                continue;
            }
            match mail_of(&frame, &fields) {
                Some(mail) => cache.keep(mail),
                None => cache.skip(uid),
            }
        }
        let is_silent = waiting.len() == batch.len();
        if is_silent {
            for uid in uids {
                self.cache.mailbox(plan.mailbox).skip(uid);
            }
        }
        self.gained.count += 1;
        let now = self.deps.mac.now();
        let taken = Taken {
            mails: batch.len() - waiting.len(),
            time,
            is_slow: is_slow || has_run_out,
        };
        self.deps.cache.pace().follow(&taken, now);
        if has_run_out {
            self.deps.cache.busy().ran_out(now);
        }
        Ok(is_silent || waiting.is_empty())
    }

    fn next_of(&self, plan: &mut Plan) -> Vec<Row> {
        next_batch(&mut plan.rows, self.deps.cache.pace().most())
    }

    fn must_rest(&self) -> bool {
        !self.deps.cache.mac_wait(self.deps.mac.now()).is_zero()
    }

    async fn reach_mail(&mut self) -> Result<bool, MailError> {
        if !self.can_open_mail {
            return match access_with(self.deps).await? {
                MacAccess::Closed => Err(closed()),
                access => blocked_by(access).map(|()| false),
            };
        }
        let has_opened = wake_with(self.deps).await?;
        if has_opened {
            self.cache.forget_tries();
            self.cache.kept = None;
        }
        Ok(has_opened)
    }

    pub(crate) async fn run(&mut self) -> Result<(), MailError> {
        let mac_id = mac_id_of(self.account)?;
        let has_opened = self.reach_mail().await?;
        if self.is_pressed && !has_opened {
            ask_to_fetch(self.deps, self.account, mac_id, self.cache).await;
        }
        let folders = self.folders(mac_id).await?;
        let is_opening = self.cache.is_empty() && self.rows_kept(MailBoxName::Inbox).is_none();
        let mut plans = Vec::new();
        for mailbox in [MailBoxName::Inbox, MailBoxName::Sent] {
            match self.plan(mac_id, &folders, mailbox).await {
                Ok(plan) => plans.extend(plan),
                Err(error) => self.set_aside(mailbox, error)?,
            }
            if !is_opening || mailbox != MailBoxName::Inbox {
                continue;
            }
            let is_long = |plan: &&mut Plan| plan.rows.len() > FIRST_LOOK;
            if let Some(plan) = plans.first_mut().filter(is_long) {
                plan.rows.truncate(FIRST_LOOK);
                let batch = self.next_of(plan);
                if self.must_rest() {
                    return Ok(());
                }
                let Err(error) = self.take(mac_id, plan, &batch).await else {
                    return Ok(());
                };
                plan.rows.clear();
                self.set_aside(mailbox, error)?;
            }
        }
        self.rounds(mac_id, plans).await?;
        if self.cache.is_waking(self.deps.cache.is_mail_waking()) {
            self.cache.kept = None;
        }
        self.inbox_trouble.take().map_or(Ok(()), Err)
    }

    async fn rounds(&mut self, mac_id: &str, mut plans: Vec<Plan>) -> Result<(), MailError> {
        let before = self.deps.mac_line.spent();
        let mut has_all = true;
        while plans.iter().any(|plan| !plan.rows.is_empty()) {
            for plan in &mut plans {
                if plan.rows.is_empty() {
                    continue;
                }
                if self.must_rest() {
                    return Ok(());
                }
                let spent = self.deps.mac_line.spent();
                if self.gained.count == 0 && spent >= self.deps.limits.mac_account {
                    return Err(MailError::Timeout("Mail".to_string()));
                }
                if self.gained.count > 0 && spent.saturating_sub(before) >= self.deps.limits.slice {
                    return Ok(());
                }
                let batch = self.next_of(plan);
                match self.take(mac_id, plan, &batch).await {
                    Ok(is_done) => has_all &= is_done,
                    Err(error) => {
                        self.set_aside(plan.mailbox, error)?;
                        plan.rows.clear();
                    }
                }
                self.cache.trim(self.deps.limits.cache_bytes);
            }
        }
        self.gained.is_complete = has_all;
        Ok(())
    }
}
