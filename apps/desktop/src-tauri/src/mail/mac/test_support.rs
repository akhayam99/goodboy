use std::sync::atomic::{AtomicI64, AtomicUsize, Ordering};
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};

use super::bridge::{fault_of, MacAccess, MacAsk, MacMail, MacScript};
use super::line::MacLine;
use crate::mail::account::{Deps, Limits, Wall};
use crate::mail::cache::MailCache;
use crate::mail::dial::TlsDialer;
use crate::mail::error::MailError;
use crate::mail::vault::test_support::FakeVault;
use crate::mail::wire::{MailAccount, MailSource};
use crate::util::now_ms;

pub(crate) type Answer = Box<dyn Fn(&MacAsk) -> Result<String, MailError> + Send + Sync>;

pub(crate) type Cost = fn(&MacAsk) -> Duration;

pub(crate) struct FakeMail {
    pub access: Mutex<MacAccess>,
    pub after_wake: MacAccess,
    pub wakes: Mutex<usize>,
    pub looks: AtomicUsize,
    pub asked: Mutex<Vec<(MacScript, Vec<String>)>>,
    pub answer: Answer,
    pub paths: Mutex<Vec<String>>,
    pub cost: Mutex<Option<Cost>>,
    pub started: Instant,
    pub passed: Mutex<Duration>,
}

impl FakeMail {
    pub(crate) fn new(access: MacAccess, answer: Answer) -> Arc<Self> {
        Arc::new(Self {
            access: Mutex::new(access),
            after_wake: MacAccess::Ready,
            wakes: Mutex::new(0),
            looks: AtomicUsize::new(0),
            asked: Mutex::new(Vec::new()),
            answer,
            paths: Mutex::new(Vec::new()),
            cost: Mutex::new(None),
            started: Instant::now(),
            passed: Mutex::new(Duration::ZERO),
        })
    }

    pub(crate) fn pass(&self, time: Duration) {
        *self.passed.lock().unwrap() += time;
    }

    fn is_a_folder_mail_does_not_know(&self, ask: &MacAsk) -> bool {
        let has_folder = !matches!(
            ask.script,
            MacScript::Alive | MacScript::Accounts | MacScript::Boxes | MacScript::Fetch
        );
        let paths = self.paths.lock().unwrap();
        has_folder && !ask.args[2].is_empty() && !paths.contains(&ask.args[2])
    }

    pub(crate) fn count(&self, script: MacScript) -> usize {
        self.asked
            .lock()
            .unwrap()
            .iter()
            .filter(|(found, _)| *found == script)
            .count()
    }
}

impl MacMail for FakeMail {
    fn access(&self) -> Result<MacAccess, MailError> {
        let access = *self.access.lock().unwrap();
        self.looks.fetch_add(1, Ordering::SeqCst);
        Ok(access)
    }

    fn wake(&self) -> Result<bool, MailError> {
        let mut access = self.access.lock().unwrap();
        if *access == MacAccess::Closed {
            *self.wakes.lock().unwrap() += 1;
            *access = self.after_wake;
            return Ok(true);
        }
        Ok(false)
    }

    fn now(&self) -> Instant {
        match *self.cost.lock().unwrap() {
            Some(_) => self.started + *self.passed.lock().unwrap(),
            None => Instant::now(),
        }
    }

    fn run(&self, ask: &MacAsk) -> Result<String, MailError> {
        let cost = *self.cost.lock().unwrap();
        if let Some(cost) = cost {
            self.pass(cost(ask));
        }
        self.asked
            .lock()
            .unwrap()
            .push((ask.script, ask.args.clone()));
        if self.is_a_folder_mail_does_not_know(ask) {
            return Err(fault_of(ask.script, -1728));
        }
        let said = (self.answer)(ask)?;
        if ask.script == MacScript::Boxes {
            *self.paths.lock().unwrap() = paths_in(ask, &said);
        }
        Ok(said)
    }
}

fn paths_in(ask: &MacAsk, said: &str) -> Vec<String> {
    let mark = &ask.args[0];
    said.split(&format!("{mark}r"))
        .filter_map(|record| record.split_once(&format!("{mark}f")))
        .map(|(_, parts)| parts.replace(&format!("{mark}f"), "/"))
        .collect()
}

#[derive(Clone)]
pub(crate) struct FakeWall(Arc<AtomicI64>);

impl FakeWall {
    pub(crate) fn at(ms: i64) -> Self {
        Self(Arc::new(AtomicI64::new(ms)))
    }

    pub(crate) fn pass(&self, time: Duration) {
        let ms = i64::try_from(time.as_millis()).unwrap();
        self.0.fetch_add(ms, Ordering::SeqCst);
    }

    pub(crate) fn wall(&self) -> Wall {
        let now = self.0.clone();
        Arc::new(move || now.load(Ordering::SeqCst))
    }
}

pub(crate) fn deps_of(mac: Arc<FakeMail>) -> Deps {
    Deps {
        vault: Arc::new(FakeVault::default()),
        dialer: Arc::new(TlsDialer),
        mac,
        mac_line: MacLine::default(),
        limits: Limits::default(),
        cache: Arc::new(MailCache::default()),
        wall: Arc::new(now_ms),
    }
}

pub(crate) fn mac_account(address: &str) -> MailAccount {
    MailAccount {
        id: "0123456789abcdef0123456789abcdef".to_string(),
        address: address.to_string(),
        host: "imap.gmail.com".to_string(),
        port: 0,
        created_at: 1,
        source: MailSource::Mac,
        mac_id: Some("AAAA-1".to_string()),
    }
}

pub(crate) fn joined(ask: &MacAsk, records: &[&[&str]]) -> String {
    let mark = &ask.args[0];
    records
        .iter()
        .map(|fields| fields.join(&format!("{mark}f")))
        .collect::<Vec<_>>()
        .join(&format!("{mark}r"))
}
