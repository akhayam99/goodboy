use std::collections::{BTreeMap, HashMap, HashSet};
use std::sync::atomic::{AtomicBool, AtomicU64};
use std::sync::{Arc, LazyLock, Mutex};
use std::time::{Duration, Instant};

use super::error::MailError;
use super::mac::kept::Kept;
use super::wire::{MailAccount, MailBoxName, MailMessage};
use crate::util::lock_or_recover;

const MAX_TRIES: u8 = 2;
const QUICK_TRIES: u8 = 3;
const WAKING: Duration = Duration::from_secs(60);
const TRUSTED_LOOKS: u8 = 2;
const TRY_AGAIN: Duration = Duration::from_secs(5 * 60);
const REST: Duration = Duration::from_secs(60);
const MAX_FAULTS: u8 = 3;
const FIXED_WEIGHT: usize = 256;

static SHARED: LazyLock<Arc<MailCache>> = LazyLock::new(Arc::default);

#[derive(Default)]
pub(crate) struct MailCache {
    slots: Mutex<HashMap<String, Arc<Slot>>>,
    mac_opened: Mutex<Option<Instant>>,
}

#[derive(Default)]
pub(crate) struct Slot {
    pub finished: AtomicU64,
    pub has_news: AtomicBool,
    pub state: tokio::sync::Mutex<AccountCache>,
}

impl MailCache {
    pub(crate) fn shared() -> Arc<Self> {
        SHARED.clone()
    }

    pub(crate) fn slot(&self, account_id: &str) -> Arc<Slot> {
        lock_or_recover(&self.slots)
            .entry(account_id.to_string())
            .or_default()
            .clone()
    }

    pub(crate) fn mail_was_opened(&self) {
        *lock_or_recover(&self.mac_opened) = Some(Instant::now());
    }

    pub(crate) fn is_mail_waking(&self) -> bool {
        lock_or_recover(&self.mac_opened).is_some_and(|opened| opened.elapsed() < WAKING)
    }

    pub(crate) fn forget(&self, account_id: &str) {
        lock_or_recover(&self.slots).remove(account_id);
    }
}

#[derive(Clone)]
pub(crate) struct LastRead {
    pub since: i64,
    pub failure: Option<MailError>,
    pub is_partial: bool,
}

impl LastRead {
    pub(crate) fn found_mail_closed(&self) -> bool {
        matches!(self.failure, Some(MailError::MacClosed(_)))
    }
}

struct Tried {
    count: u8,
    last: Instant,
}

#[derive(Default)]
pub(crate) struct BoxCache {
    validity: Option<u32>,
    mails: BTreeMap<u32, MailMessage>,
    over: HashSet<u32>,
    tries: HashMap<u32, Tried>,
    unread_since: Option<Instant>,
    pub is_cut: bool,
}

impl BoxCache {
    pub(crate) fn renew(&mut self, validity: Option<u32>) {
        if validity.is_some() && validity == self.validity {
            return;
        }
        *self = Self {
            validity,
            ..Self::default()
        };
    }

    pub(crate) fn fail(&mut self) {
        self.unread_since = Some(Instant::now());
    }

    pub(crate) fn succeed(&mut self) {
        self.unread_since = None;
    }

    pub(crate) fn is_unread(&self) -> bool {
        self.unread_since.is_some()
    }

    pub(crate) fn is_resting(&self) -> bool {
        self.unread_since
            .is_some_and(|since| since.elapsed() < REST)
    }

    pub(crate) fn retain(&mut self, uids: &[u32]) {
        let found: HashSet<u32> = uids.iter().copied().collect();
        self.mails.retain(|uid, _| found.contains(uid));
        self.over.retain(|uid| found.contains(uid));
        self.tries.retain(|uid, _| found.contains(uid));
    }

    pub(crate) fn is_wanted(&self, uid: u32) -> bool {
        !self.mails.contains_key(&uid)
            && !self.over.contains(&uid)
            && self
                .tries
                .get(&uid)
                .is_none_or(|tried| tried.count < MAX_TRIES)
    }

    pub(crate) fn is_due(&self, uid: u32) -> bool {
        !self.mails.contains_key(&uid)
            && !self.over.contains(&uid)
            && self
                .tries
                .get(&uid)
                .is_none_or(|tried| tried.count < QUICK_TRIES || tried.last.elapsed() >= TRY_AGAIN)
    }

    pub(crate) fn tries_of(&self, uid: u32) -> u8 {
        self.tries.get(&uid).map_or(0, |tried| tried.count)
    }

    pub(crate) fn uid_of(&self, id: &str) -> Option<u32> {
        self.mails
            .values()
            .find(|mail| mail.id == id)
            .map(|mail| mail.uid)
    }

    pub(crate) fn keep(&mut self, message: MailMessage) {
        self.tries.remove(&message.uid);
        self.mails.insert(message.uid, message);
    }

    pub(crate) fn skip(&mut self, uid: u32) {
        let count = self.tries_of(uid).saturating_add(1);
        let last = Instant::now();
        self.tries.insert(uid, Tried { count, last });
    }
}

#[derive(PartialEq, Eq)]
struct Identity {
    address: String,
    host: String,
    port: u16,
    mac_id: Option<String>,
}

#[derive(Default)]
pub(crate) struct AccountCache {
    identity: Option<Identity>,
    inbox: BoxCache,
    sent: BoxCache,
    pub last: Option<LastRead>,
    pub kept: Option<Kept>,
    faults: u8,
    empty_looks: u8,
}

fn weight_of(mail: &MailMessage) -> usize {
    let lists = [&mail.to, &mail.cc, &mail.refs, &mail.link_hosts];
    FIXED_WEIGHT
        + mail.id.len()
        + mail.from.name.len()
        + mail.from.address.len()
        + mail.subject.len()
        + mail.text.len()
        + lists
            .iter()
            .flat_map(|list| list.iter())
            .map(String::len)
            .sum::<usize>()
        + mail
            .headers
            .iter()
            .map(|(name, value)| name.len() + value.len())
            .sum::<usize>()
        + mail
            .attachments
            .iter()
            .map(|file| file.name.len() + file.mime_type.len())
            .sum::<usize>()
}

impl AccountCache {
    pub(crate) fn belongs_to(&mut self, account: &MailAccount) {
        let identity = Identity {
            address: account.address.clone(),
            host: account.host.clone(),
            port: account.port,
            mac_id: account.mac_id.clone(),
        };
        if self.identity.as_ref() == Some(&identity) {
            return;
        }
        *self = Self {
            identity: Some(identity),
            ..Self::default()
        };
    }

    pub(crate) fn mailbox(&mut self, name: MailBoxName) -> &mut BoxCache {
        match name {
            MailBoxName::Inbox => &mut self.inbox,
            MailBoxName::Sent => &mut self.sent,
        }
    }

    pub(crate) fn is_empty(&self) -> bool {
        self.inbox.mails.is_empty() && self.sent.mails.is_empty()
    }

    pub(crate) fn is_filling(&self) -> bool {
        self.last.as_ref().is_some_and(|last| last.is_partial)
    }

    pub(crate) fn went_well(&mut self) {
        self.faults = 0;
    }

    pub(crate) fn can_go_on_after(&mut self, error: &MailError, has_gained: bool) -> bool {
        if !self.is_filling() || self.is_empty() || !error.is_of_one_folder() {
            return false;
        }
        self.faults = match has_gained {
            true => 1,
            false => self.faults.saturating_add(1),
        };
        self.faults < MAX_FAULTS
    }

    pub(crate) fn forget_tries(&mut self) {
        self.inbox.tries.clear();
        self.sent.tries.clear();
    }

    pub(crate) fn trim(&mut self, max_bytes: usize) {
        let mut oldest: Vec<(i64, u32, MailBoxName, usize)> = [&self.inbox, &self.sent]
            .into_iter()
            .flat_map(|cache| cache.mails.values())
            .map(|mail| (mail.at, mail.uid, mail.mailbox, weight_of(mail)))
            .collect();
        let mut total: usize = oldest.iter().map(|(_, _, _, weight)| weight).sum();
        if total <= max_bytes {
            return;
        }
        oldest.sort_by_key(|(at, uid, _, _)| (*at, *uid));
        for (_, uid, name, weight) in oldest {
            if total <= max_bytes {
                return;
            }
            let cache = self.mailbox(name);
            cache.mails.remove(&uid);
            cache.over.insert(uid);
            total = total.saturating_sub(weight);
        }
    }

    pub(crate) fn items(&self, since: i64) -> Vec<MailMessage> {
        [&self.inbox, &self.sent]
            .into_iter()
            .flat_map(|cache| cache.mails.values())
            .filter(|mail| mail.at >= since)
            .cloned()
            .collect()
    }

    pub(crate) fn looked(&mut self, is_inbox_empty: bool) {
        self.empty_looks = match is_inbox_empty {
            true => self.empty_looks.saturating_add(1),
            false => 0,
        };
    }

    pub(crate) fn is_waking(&self, is_mail_waking: bool) -> bool {
        self.empty_looks > 0 && (is_mail_waking || self.empty_looks < TRUSTED_LOOKS)
    }

    pub(crate) fn is_sent_missing(&self) -> bool {
        self.sent.is_unread()
    }

    pub(crate) fn missed(&self) -> usize {
        self.inbox.tries.len() + self.sent.tries.len()
    }

    pub(crate) fn is_cut(&self) -> bool {
        [&self.inbox, &self.sent]
            .into_iter()
            .any(|cache| cache.is_cut || !cache.over.is_empty())
    }
}
