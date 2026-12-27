use std::time::Instant;

use super::boxes::Folders;
use super::read::Row;
use crate::mail::wire::MailBoxName;

pub(crate) struct Kept {
    pub since: Instant,
    pub folders: Folders,
    inbox: Option<Vec<Row>>,
    sent: Option<Vec<Row>>,
}

impl Kept {
    pub(crate) fn new(since: Instant, folders: Folders) -> Self {
        Self {
            since,
            folders,
            inbox: None,
            sent: None,
        }
    }

    pub(crate) fn rows(&mut self, mailbox: MailBoxName) -> &mut Option<Vec<Row>> {
        match mailbox {
            MailBoxName::Inbox => &mut self.inbox,
            MailBoxName::Sent => &mut self.sent,
        }
    }
}
