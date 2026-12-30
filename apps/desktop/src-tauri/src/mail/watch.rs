use std::collections::HashMap;
use std::sync::atomic::Ordering;
use std::sync::{Arc, Mutex};
use std::time::Duration;

use tokio::task::JoinHandle;
use tokio::time::{sleep, sleep_until, timeout, Instant};

use super::account::{checked_account, mac_id_of, open, Deps};
use super::cache::Slot;
use super::error::MailError;
use super::mac::news::{newest_of, News};
use super::sleeper::Sleeper;
use super::wire::{MailAccount, MailSource};
use crate::util::lock_or_recover;

const MAX_WATCHED: usize = 20;
const MAX_REFUSALS: u32 = 3;
const AFTER_A_FETCH: [Duration; 3] = [
    Duration::from_secs(5),
    Duration::from_secs(15),
    Duration::from_secs(30),
];

pub(crate) type Notify = Arc<dyn Fn(&str) + Send + Sync>;

#[derive(Debug, Clone, Copy)]
pub(crate) struct WatchTimings {
    pub renew: Duration,
    pub look_awake: Duration,
    pub noop: Duration,
    pub after_fetch: [Duration; 3],
    pub backoff_first: Duration,
    pub backoff_most: Duration,
    pub healthy_after: Duration,
    pub throttle: Duration,
    pub refused_pause: Duration,
}

impl Default for WatchTimings {
    fn default() -> Self {
        Self {
            renew: Duration::from_secs(4 * 60),
            look_awake: Duration::from_secs(15),
            noop: Duration::from_secs(60),
            after_fetch: AFTER_A_FETCH,
            backoff_first: Duration::from_secs(5),
            backoff_most: Duration::from_secs(10 * 60),
            healthy_after: Duration::from_secs(60),
            throttle: Duration::from_secs(2),
            refused_pause: Duration::from_secs(5 * 60),
        }
    }
}

impl WatchTimings {
    pub(crate) fn next_look(&self, looked: Instant, fetched: Option<Instant>) -> Instant {
        self.after_fetch
            .iter()
            .filter_map(|soon| Some(fetched? + *soon))
            .filter(|at| *at > looked)
            .chain([looked + self.noop])
            .min()
            .unwrap_or(looked)
    }
}

struct Pace {
    account_id: String,
    notify: Notify,
    slot: Arc<Slot>,
    every: Duration,
    last: Option<Instant>,
    is_waiting: bool,
}

impl Pace {
    fn ready_at(&self) -> Instant {
        self.last
            .map_or_else(Instant::now, |last| last + self.every)
    }

    fn fire(&mut self) {
        self.is_waiting = false;
        self.last = Some(Instant::now());
        (self.notify)(&self.account_id);
    }

    fn mark(&mut self, has_news: bool) {
        if !has_news {
            return;
        }
        self.slot.has_news.store(true, Ordering::SeqCst);
        self.is_waiting = true;
        if self.ready_at() <= Instant::now() {
            self.fire();
        }
    }

    async fn due(&self) {
        if !self.is_waiting {
            return std::future::pending().await;
        }
        sleep_until(self.ready_at()).await;
    }

    async fn rest(&mut self, until: Instant) {
        let pause = sleep_until(until);
        tokio::pin!(pause);
        loop {
            tokio::select! {
                _ = &mut pause => return,
                _ = self.due() => self.fire(),
            }
        }
    }
}

struct Watcher {
    account: MailAccount,
    deps: Deps,
    timings: WatchTimings,
    pace: Pace,
    has_failed: bool,
    has_signed_in: bool,
    refusals: u32,
    logged: Option<&'static str>,
}

impl Watcher {
    fn recovered(&mut self) {
        self.has_failed = false;
        self.logged = None;
    }

    async fn mac(&mut self) -> Result<(), MailError> {
        drop(self.pace.slot.state.lock().await);
        let mut seen = News::default();
        let mut fetched = self.pace.slot.fetched.subscribe();
        loop {
            match newest_of(&self.deps, &self.account).await? {
                None => self.has_failed = true,
                Some(next) => {
                    let has_news = seen.follow(next) || self.has_failed;
                    self.pace.mark(has_news);
                    self.recovered();
                }
            }
            let looked = Instant::now();
            loop {
                let next = self.timings.next_look(looked, *fetched.borrow_and_update());
                tokio::select! {
                    () = self.pace.rest(next) => break,
                    Ok(()) = fetched.changed() => {}
                }
            }
        }
    }

    async fn connection(&mut self) -> Result<(), MailError> {
        if self.account.source == MailSource::Mac {
            return self.mac().await;
        }
        let host = self.account.host.clone();
        let (mut session, has_idle) = timeout(self.deps.limits.account, async {
            let mut session = open(&self.deps, &self.account).await?;
            session.examine(b"INBOX").await?;
            let capabilities = session.capabilities().await?;
            let has_idle = capabilities.iter().any(|name| name == "IDLE");
            Ok::<_, MailError>((session, has_idle))
        })
        .await
        .map_err(|_| MailError::Timeout(host))??;
        self.has_signed_in = true;
        self.refusals = 0;
        self.pace.mark(self.has_failed);
        self.recovered();
        if !has_idle {
            loop {
                self.pace.rest(Instant::now() + self.timings.noop).await;
                let has_news = session.noop().await?;
                self.pace.mark(has_news);
            }
        }
        loop {
            let has_news = session.idle_start().await?;
            self.pace.mark(has_news);
            let renew = sleep(self.timings.renew);
            tokio::pin!(renew);
            let sleeper = Sleeper::new((self.deps.wall)());
            loop {
                tokio::select! {
                    _ = &mut renew => break,
                    () = sleeper.woken(&self.deps, self.timings.look_awake) => break,
                    _ = self.pace.due() => self.pace.fire(),
                    line = session.idle_line() => self.pace.mark(line?),
                }
            }
            let has_news = session.idle_done().await?;
            self.pace.mark(has_news);
        }
    }

    async fn run(mut self) {
        let mut delay = self.timings.backoff_first;
        loop {
            let started = Instant::now();
            let Err(error) = self.connection().await else {
                return;
            };
            if self.logged != Some(error.kind()) {
                log::warn!("[mail] {} while watching", error.kind());
                self.logged = Some(error.kind());
            }
            if matches!(error, MailError::Refused(_)) {
                return;
            }
            if error.is_sign_in_refusal() {
                if !self.has_signed_in || self.refusals >= MAX_REFUSALS {
                    return;
                }
                let pause = self.timings.refused_pause * (1 << self.refusals);
                self.refusals += 1;
                self.has_failed = true;
                self.pace.rest(Instant::now() + pause).await;
                continue;
            }
            if started.elapsed() >= self.timings.healthy_after {
                delay = self.timings.backoff_first;
            }
            self.has_failed = true;
            self.pace.rest(Instant::now() + delay).await;
            delay = delay.saturating_mul(2).min(self.timings.backoff_most);
        }
    }
}

struct Watched {
    account: MailAccount,
    task: JoinHandle<()>,
}

impl Drop for Watched {
    fn drop(&mut self) {
        self.task.abort();
    }
}

#[derive(Default)]
struct Shares {
    windows: HashMap<String, Vec<MailAccount>>,
    watched: HashMap<String, Watched>,
}

impl Shares {
    fn wants(&self, account: &MailAccount) -> bool {
        self.windows
            .values()
            .any(|accounts| accounts.contains(account))
    }

    fn drop_unwanted(&mut self) {
        let mut watched = std::mem::take(&mut self.watched);
        watched.retain(|_, current| !current.task.is_finished() && self.wants(&current.account));
        self.watched = watched;
    }
}

#[derive(Default)]
pub struct WatchSet {
    shares: Mutex<Shares>,
}

pub(crate) struct WatchPlan {
    pub window: String,
    pub is_restart: bool,
    pub accounts: Vec<MailAccount>,
    pub deps: Deps,
    pub timings: WatchTimings,
    pub notify: Notify,
}

impl WatchPlan {
    fn check(&self) -> Result<(), MailError> {
        if self.accounts.len() > MAX_WATCHED {
            return Err(MailError::Refused(
                "too many mail accounts to watch".to_string(),
            ));
        }
        for account in &self.accounts {
            match account.source {
                MailSource::Imap => checked_account(account).map(|_| ())?,
                MailSource::Mac => mac_id_of(account).map(|_| ())?,
            }
        }
        Ok(())
    }

    fn watcher_of(&self, account: &MailAccount) -> Watcher {
        Watcher {
            account: account.clone(),
            deps: self.deps.clone(),
            timings: self.timings,
            pace: Pace {
                account_id: account.id.clone(),
                notify: self.notify.clone(),
                slot: self.deps.cache.slot(&account.id),
                every: self.timings.throttle,
                last: None,
                is_waiting: false,
            },
            has_failed: false,
            has_signed_in: false,
            refusals: 0,
            logged: None,
        }
    }
}

impl WatchSet {
    pub(crate) fn replace(&self, plan: WatchPlan) -> Result<(), MailError> {
        plan.check()?;
        let mut shares = lock_or_recover(&self.shares);
        shares
            .windows
            .insert(plan.window.clone(), plan.accounts.clone());
        shares.drop_unwanted();
        for account in &plan.accounts {
            let is_watched = shares
                .watched
                .get(&account.id)
                .is_some_and(|current| current.account == *account);
            if is_watched && !plan.is_restart {
                continue;
            }
            let watched = Watched {
                account: account.clone(),
                task: tokio::spawn(plan.watcher_of(account).run()),
            };
            shares.watched.insert(account.id.clone(), watched);
        }
        Ok(())
    }

    pub(crate) fn leave(&self, window: &str) {
        let mut shares = lock_or_recover(&self.shares);
        shares.windows.remove(window);
        shares.drop_unwanted();
    }

    pub(crate) fn stop(&self, account_id: &str) {
        let mut shares = lock_or_recover(&self.shares);
        for accounts in shares.windows.values_mut() {
            accounts.retain(|account| account.id != account_id);
        }
        shares.drop_unwanted();
    }

    #[cfg(test)]
    pub(crate) fn running(&self) -> Vec<String> {
        let mut ids: Vec<String> = lock_or_recover(&self.shares)
            .watched
            .iter()
            .filter(|(_, watched)| !watched.task.is_finished())
            .map(|(id, _)| id.clone())
            .collect();
        ids.sort();
        ids
    }
}
