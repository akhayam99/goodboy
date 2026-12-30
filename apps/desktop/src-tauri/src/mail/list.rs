use std::collections::{BTreeMap, HashSet};
use std::sync::atomic::Ordering;
use std::time::Duration;

use tokio::task::JoinSet;
use tokio::time::error::Elapsed;
use tokio::time::{timeout, Instant};

use super::account::{checked_account, mac_id_of, open, Deps};
use super::boxes::find_boxes;
use super::cache::{AccountCache, LastRead};
use super::dial::BoxStream;
use super::error::MailError;
use super::imap::date::search_date;
use super::imap::fetch::search_since;
use super::imap::session::Session;
use super::load::{load, Chunk, Loaded};
use super::mac::bridge::loading;
use super::mac::line::MacLine;
use super::mac::read::{Gained, Reading as MacReading};
use super::wire::{
    MailAccount, MailAccountFailure, MailBoxName, MailList, MailListRequest, MailMessage,
    MailSource,
};

const MAX_ACCOUNTS: usize = 20;
const MAX_PER_BOX: usize = 500;
const BATCH: usize = 100;
const MAX_CONNECTIONS: usize = 8;
const SAME_SINCE_MS: u64 = 60 * 1000;
const REFUSED_REST: Duration = Duration::from_secs(60 * 60);

struct Plan {
    mailbox: MailBoxName,
    name: Vec<u8>,
    wanted: Vec<u32>,
}

#[derive(Default)]
struct Progress {
    gained: usize,
    is_complete: bool,
    trouble: Option<MailError>,
}

struct Link<'a> {
    deps: &'a Deps,
    account: &'a MailAccount,
    session: Option<Session<BoxStream>>,
    selected: Vec<u8>,
    connections: usize,
}

impl Link<'_> {
    async fn session(&mut self) -> Result<&mut Session<BoxStream>, MailError> {
        let session = match self.session.take() {
            Some(session) => session,
            None => {
                self.connections += 1;
                self.selected.clear();
                open(self.deps, self.account).await?
            }
        };
        Ok(self.session.insert(session))
    }

    async fn examine(&mut self, name: &[u8]) -> Result<(), MailError> {
        self.session().await?;
        if self.selected == name {
            return Ok(());
        }
        self.session().await?.examine(name).await?;
        self.selected = name.to_vec();
        Ok(())
    }

    async fn load(
        &mut self,
        name: &[u8],
        chunk: Chunk<'_>,
    ) -> Result<Result<Loaded, MailError>, MailError> {
        self.examine(name).await?;
        let found = load(self.session().await?, chunk).await;
        let Err(error) = found else {
            return Ok(found);
        };
        self.session = None;
        if self.connections >= MAX_CONNECTIONS {
            return Err(error);
        }
        Ok(Err(error))
    }
}

struct Reading<'a> {
    link: Link<'a>,
    cache: &'a mut AccountCache,
    progress: &'a mut Progress,
    since: i64,
}

impl Reading<'_> {
    async fn plan(&mut self) -> Result<Vec<Plan>, MailError> {
        let boxes = find_boxes(self.link.session().await?).await?;
        let listed = [
            (Some(b"INBOX".to_vec()), MailBoxName::Inbox),
            (boxes.sent, MailBoxName::Sent),
        ];
        let mut plans = Vec::new();
        for (name, mailbox) in listed {
            let Some(name) = name else {
                self.cache.mailbox(mailbox).renew(None);
                continue;
            };
            let session = self.link.session().await?;
            let validity = session.examine(&name).await?;
            let search = search_since(session, &search_date(self.since), MAX_PER_BOX).await?;
            self.link.selected.clone_from(&name);
            let cache = self.cache.mailbox(mailbox);
            cache.renew(validity);
            cache.retain(&search.uids);
            cache.is_cut = search.is_cut;
            let wanted = search
                .uids
                .into_iter()
                .rev()
                .filter(|uid| cache.is_wanted(*uid))
                .collect();
            plans.push(Plan {
                mailbox,
                name,
                wanted,
            });
        }
        Ok(plans)
    }

    async fn take(
        &mut self,
        plan: &Plan,
        uids: &[u32],
        is_last_try: bool,
    ) -> Result<Vec<u32>, MailError> {
        let chunk = Chunk {
            account_id: &self.link.account.id,
            mailbox: plan.mailbox,
            since: self.since,
            uids,
            is_last_try,
        };
        let mails: Vec<MailMessage> = match self.link.load(&plan.name, chunk).await? {
            Ok(loaded) => {
                if loaded.is_refused {
                    let session = self.link.session().await?;
                    self.progress.trouble = Some(session.refused());
                }
                loaded.mails
            }
            Err(error) => {
                self.progress.trouble = Some(error);
                Vec::new()
            }
        };
        let found: HashSet<u32> = mails.iter().map(|mail| mail.uid).collect();
        let cache = self.cache.mailbox(plan.mailbox);
        for mail in mails {
            cache.keep(mail);
        }
        self.progress.gained += found.len();
        Ok(uids
            .iter()
            .copied()
            .filter(|uid| !found.contains(uid))
            .collect())
    }

    async fn chunk(&mut self, plan: &Plan, uids: &[u32]) -> Result<(), MailError> {
        let is_alone = uids.len() == 1;
        let missing = self.take(plan, uids, is_alone).await?;
        for uid in missing {
            if !is_alone && self.take(plan, &[uid], true).await?.is_empty() {
                continue;
            }
            self.cache.mailbox(plan.mailbox).skip(uid);
            self.progress.gained += 1;
        }
        Ok(())
    }

    async fn run(&mut self) -> Result<(), MailError> {
        let started = Instant::now();
        let plans = self.plan().await?;
        self.cache.listed_at = Some((self.link.deps.wall)());
        let most = plans
            .iter()
            .map(|plan| plan.wanted.len().div_ceil(BATCH))
            .max()
            .unwrap_or_default();
        for round in 0..most {
            for plan in &plans {
                let Some(uids) = plan.wanted.chunks(BATCH).nth(round) else {
                    continue;
                };
                if self.progress.gained > 0 && started.elapsed() >= self.link.deps.limits.slice {
                    return Ok(());
                }
                self.chunk(plan, uids).await?;
                self.cache.trim(self.link.deps.limits.cache_bytes);
            }
        }
        self.progress.is_complete = true;
        Ok(())
    }
}

struct AccountRead {
    items: Vec<MailMessage>,
    failure: Option<MailError>,
    is_partial: bool,
    is_cut: bool,
    missed: usize,
    is_waking: bool,
    is_sent_missing: bool,
    is_busy: bool,
    wait: Duration,
    listed_at: Option<i64>,
}

fn snapshot(
    deps: &Deps,
    cache: &AccountCache,
    last: &LastRead,
    want: Want,
    source: MailSource,
) -> AccountRead {
    let is_waiting = source == MailSource::Mac && last.is_partial;
    let is_busy = is_waiting && deps.cache.busy().is_set();
    let now = deps.mac.now();
    AccountRead {
        items: cache.items(want.since),
        failure: last.failure.clone(),
        is_partial: last.is_partial,
        is_cut: cache.is_cut(),
        missed: match source {
            MailSource::Imap => 0,
            MailSource::Mac => cache.missed(),
        },
        is_waking: last.failure.is_none() && cache.is_waking(deps.cache.is_mail_waking()),
        is_sent_missing: cache.is_sent_missing(),
        is_busy,
        wait: match is_waiting {
            true => deps.cache.mac_wait(now),
            false => Duration::ZERO,
        },
        listed_at: cache.listed_at.filter(|_| last.failure.is_none()),
    }
}

#[derive(Debug, Clone, Copy)]
struct Want {
    since: i64,
    can_open_mail: bool,
    is_fresh: bool,
    is_pressed: bool,
}

struct Outcome {
    ended: Result<Result<(), MailError>, Elapsed>,
    gained: usize,
    is_complete: bool,
    trouble: Option<MailError>,
    server: String,
}

async fn read_imap(
    deps: &Deps,
    account: &MailAccount,
    cache: &mut AccountCache,
    since: i64,
) -> Outcome {
    let mut progress = Progress::default();
    let mut reading = Reading {
        link: Link {
            deps,
            account,
            session: None,
            selected: Vec::new(),
            connections: 0,
        },
        cache,
        progress: &mut progress,
        since,
    };
    let ended = timeout(deps.limits.account, reading.run()).await;
    Outcome {
        ended,
        gained: progress.gained,
        is_complete: progress.is_complete,
        trouble: progress.trouble,
        server: account.host.clone(),
    }
}

async fn read_mac(
    deps: &Deps,
    account: &MailAccount,
    cache: &mut AccountCache,
    want: Want,
) -> Outcome {
    let mut gained = Gained::default();
    let deps = deps.on(MacLine::default());
    let mut reading = MacReading {
        deps: &deps,
        account,
        cache,
        gained: &mut gained,
        since: want.since,
        can_open_mail: want.can_open_mail,
        is_pressed: want.is_pressed,
        inbox_trouble: None,
    };
    let ended = timeout(deps.limits.mac_wait, reading.run()).await;
    let trouble = (cache.missed() > 0).then(loading);
    Outcome {
        ended,
        gained: gained.count,
        is_complete: gained.is_complete,
        trouble,
        server: "Mail".to_string(),
    }
}

async fn refresh(
    deps: &Deps,
    account: &MailAccount,
    cache: &mut AccountCache,
    want: Want,
) -> LastRead {
    let since = want.since;
    let read = match account.source {
        MailSource::Imap => read_imap(deps, account, cache, since).await,
        MailSource::Mac => read_mac(deps, account, cache, want).await,
    };
    let has_run_out = matches!(
        read.ended,
        Ok(Err(MailError::Timeout(_) | MailError::MacBusy(_)))
    );
    let is_busy = account.source == MailSource::Mac && deps.cache.busy().is_set();
    let has_script_run_out = matches!(read.ended, Ok(Err(MailError::Timeout(_))));
    if has_script_run_out && is_busy {
        cache.count_fault(read.gained > 0);
    }
    let has_given_up = has_script_run_out && cache.has_too_many_faults();
    if has_run_out && is_busy && !has_given_up {
        return LastRead {
            since,
            is_partial: true,
            failure: None,
        };
    }
    let has_ended = account.source == MailSource::Imap || read.is_complete;
    let is_nothing_read = cache.is_empty() && has_ended && read.trouble.is_some();
    let failure = match read.ended {
        Ok(Err(error)) => Some(error),
        Ok(Ok(())) if is_nothing_read => read.trouble.clone(),
        Ok(Ok(())) => None,
        Err(_) if read.gained > 0 && !is_nothing_read => None,
        Err(_) => Some(MailError::Timeout(read.server)),
    };
    if is_nothing_read && (want.can_open_mail || account.source == MailSource::Imap) {
        cache.forget_tries();
    }
    let Some(error) = failure else {
        cache.went_well();
        return LastRead {
            since,
            is_partial: !read.is_complete,
            failure: None,
        };
    };
    cache.kept = None;
    let can_go_on =
        account.source == MailSource::Mac && cache.can_go_on_after(&error, read.gained > 0);
    LastRead {
        since,
        is_partial: can_go_on,
        failure: (!can_go_on).then_some(error),
    }
}

fn check(account: &MailAccount) -> Result<(), MailError> {
    match account.source {
        MailSource::Imap => checked_account(account).map(|_| ()),
        MailSource::Mac => mac_id_of(account).map(|_| ()),
    }
}

fn is_within(wall: i64, since: Option<i64>, limit: Duration) -> bool {
    since
        .and_then(|since| u64::try_from(wall.checked_sub(since)?).ok())
        .is_some_and(|passed| Duration::from_millis(passed) < limit)
}

fn can_wait(deps: &Deps, cache: &AccountCache, last: &LastRead, want: Want) -> bool {
    if want.can_open_mail {
        return false;
    }
    let wall = (deps.wall)();
    if last.failure.is_some() {
        return is_within(wall, cache.refused_at, REFUSED_REST);
    }
    !want.is_fresh
        && !last.is_partial
        && want.since >= last.since
        && is_within(wall, cache.listed_at, deps.limits.recent)
}

async fn read_account(
    deps: Deps,
    account: MailAccount,
    want: Want,
) -> Result<AccountRead, MailError> {
    check(&account)?;
    let slot = deps.cache.slot(&account.id);
    let seen = slot.finished.load(Ordering::SeqCst);
    let mut cache = slot.state.lock().await;
    cache.belongs_to(&account);
    let shared = cache
        .last
        .as_ref()
        .filter(|_| slot.finished.load(Ordering::SeqCst) != seen)
        .filter(|last| last.since.abs_diff(want.since) < SAME_SINCE_MS)
        .filter(|last| !want.can_open_mail || !last.found_mail_closed())
        .filter(|_| !want.is_fresh || cache.was_fresh)
        .filter(|_| !want.is_pressed || cache.was_pressed);
    if let Some(last) = shared {
        return Ok(snapshot(&deps, &cache, last, want, account.source));
    }
    let has_news = slot.has_news.swap(false, Ordering::SeqCst);
    let waiting = cache
        .last
        .as_ref()
        .filter(|_| account.source == MailSource::Imap && !has_news)
        .filter(|last| can_wait(&deps, &cache, last, want));
    if let Some(last) = waiting {
        return Ok(snapshot(&deps, &cache, last, want, account.source));
    }
    if has_news || want.is_fresh || (want.can_open_mail && !cache.is_filling()) {
        cache.kept = None;
    }
    let last = refresh(&deps, &account, &mut cache, want).await;
    let read = snapshot(&deps, &cache, &last, want, account.source);
    cache.refused_at = last
        .failure
        .as_ref()
        .filter(|error| error.is_sign_in_refusal())
        .map(|_| (deps.wall)());
    cache.was_fresh = want.is_fresh;
    cache.was_pressed = want.is_pressed;
    cache.last = Some(last);
    slot.finished.fetch_add(1, Ordering::SeqCst);
    Ok(read)
}

fn failure_of(account: &MailAccount, error: &MailError) -> MailAccountFailure {
    log::warn!("[mail] {} while reading", error.kind());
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
    let want = Want {
        since: request.since,
        can_open_mail: request.can_open_mail,
        is_fresh: request.is_fresh,
        is_pressed: request.is_pressed,
    };
    let mut tasks = JoinSet::new();
    for (index, account) in accounts.iter().enumerate() {
        let read = read_account(deps.clone(), account.clone(), want);
        tasks.spawn(async move { (index, read.await) });
    }
    let mut results = BTreeMap::new();
    while let Some(done) = tasks.join_next().await {
        let Ok((index, result)) = done else {
            continue;
        };
        results.insert(index, result);
    }
    let mut list = MailList {
        items: Vec::new(),
        failed_accounts: Vec::new(),
        sent_missing: Vec::new(),
        is_cut: false,
        is_partial: false,
        missed: 0,
        is_waking: false,
        is_busy: false,
        wait_ms: 0,
        listed_at: None,
    };
    let mut waits = Vec::new();
    for (index, account) in accounts.iter().enumerate() {
        let lost = || Err(MailError::Failed("the mail task stopped".to_string()));
        match results.remove(&index).unwrap_or_else(lost) {
            Ok(read) => {
                list.items.extend(read.items);
                list.is_cut = list.is_cut || read.is_cut;
                list.is_partial = list.is_partial || read.is_partial;
                list.missed += read.missed;
                list.is_waking = list.is_waking || read.is_waking;
                list.is_busy = list.is_busy || read.is_busy;
                if read.is_partial {
                    waits.push(read.wait);
                }
                let oldest = list.listed_at.into_iter().chain(read.listed_at).min();
                list.listed_at = oldest;
                if let Some(error) = read.failure {
                    list.failed_accounts.push(failure_of(account, &error));
                    continue;
                }
                if read.is_sent_missing {
                    list.sent_missing.push(account.id.clone());
                }
            }
            Err(error) => list.failed_accounts.push(failure_of(account, &error)),
        }
    }
    let wait = waits.into_iter().min().unwrap_or_default();
    list.wait_ms = u64::try_from(wait.as_millis()).unwrap_or(u64::MAX);
    list.items
        .sort_by(|left, right| right.at.cmp(&left.at).then(right.uid.cmp(&left.uid)));
    list
}
