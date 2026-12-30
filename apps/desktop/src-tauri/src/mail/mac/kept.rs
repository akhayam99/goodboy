use std::time::{Duration, Instant};

use super::boxes::Folders;
use super::read::Row;
use crate::mail::wire::MailBoxName;

pub(crate) struct Moment {
    pub now: Instant,
    pub wall: i64,
}

impl Moment {
    pub(crate) fn is_within(&self, at: &Self, limit: Duration) -> bool {
        let awake = at.now.saturating_duration_since(self.now);
        let passed = u64::try_from(at.wall.saturating_sub(self.wall)).unwrap_or_default();
        awake.max(Duration::from_millis(passed)) < limit
    }
}

pub(crate) struct Kept {
    since: Moment,
    pub folders: Folders,
    inbox: Option<Vec<Row>>,
    sent: Option<Vec<Row>>,
}

impl Kept {
    pub(crate) fn new(since: Moment, folders: Folders) -> Self {
        Self {
            since,
            folders,
            inbox: None,
            sent: None,
        }
    }

    pub(crate) fn is_recent(&self, at: &Moment, limit: Duration) -> bool {
        self.since.is_within(at, limit)
    }

    pub(crate) fn rows(&mut self, mailbox: MailBoxName) -> &mut Option<Vec<Row>> {
        match mailbox {
            MailBoxName::Inbox => &mut self.inbox,
            MailBoxName::Sent => &mut self.sent,
        }
    }
}
