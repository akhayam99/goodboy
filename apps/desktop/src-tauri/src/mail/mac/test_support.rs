use std::sync::{Arc, Mutex};

use super::bridge::{MacAccess, MacAsk, MacMail, MacScript};
use super::line::MacLine;
use crate::mail::account::{Deps, Limits};
use crate::mail::cache::MailCache;
use crate::mail::dial::TlsDialer;
use crate::mail::error::MailError;
use crate::mail::vault::test_support::FakeVault;
use crate::mail::wire::{MailAccount, MailSource};

pub(crate) type Answer = Box<dyn Fn(&MacAsk) -> Result<String, MailError> + Send + Sync>;

pub(crate) struct FakeMail {
    pub access: Mutex<MacAccess>,
    pub after_wake: MacAccess,
    pub wakes: Mutex<usize>,
    pub asked: Mutex<Vec<(MacScript, Vec<String>)>>,
    pub answer: Answer,
}

impl FakeMail {
    pub(crate) fn new(access: MacAccess, answer: Answer) -> Arc<Self> {
        Arc::new(Self {
            access: Mutex::new(access),
            after_wake: MacAccess::Ready,
            wakes: Mutex::new(0),
            asked: Mutex::new(Vec::new()),
            answer,
        })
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
        Ok(*self.access.lock().unwrap())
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

    fn run(&self, ask: &MacAsk) -> Result<String, MailError> {
        self.asked
            .lock()
            .unwrap()
            .push((ask.script, ask.args.clone()));
        (self.answer)(ask)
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
