use std::time::Duration;

use super::accounts::access_with;
use super::boxes::folders_of;
use super::bridge::{denied, exposed, MacAccess, MacAsk, MacScript};
use super::records::Mark;
use crate::mail::account::{mac_id_of, mac_run, Deps};
use crate::mail::error::MailError;
use crate::mail::wire::{MailAccount, MailBoxName};

const LIMIT: Duration = Duration::from_secs(30);
const ONLY_THE_ENDS: usize = 0;

#[derive(Debug, Clone, Default, PartialEq, Eq)]
enum Look {
    #[default]
    Never,
    Lost,
    Read(String),
}

impl Look {
    fn follow(&mut self, next: Self) -> bool {
        let has_news = match (&*self, &next) {
            (Self::Read(before), Self::Read(now)) => before != now,
            (Self::Lost, Self::Read(_)) => true,
            _ => false,
        };
        let is_worth_keeping = matches!(next, Self::Read(_)) || *self == Self::Never;
        if is_worth_keeping {
            *self = next;
        }
        has_news
    }
}

#[derive(Debug, Clone, Default, PartialEq, Eq)]
pub(crate) struct News {
    inbox: Look,
    sent: Look,
}

impl News {
    pub(crate) fn follow(&mut self, next: Self) -> bool {
        let has_inbox_news = self.inbox.follow(next.inbox);
        let has_sent_news = self.sent.follow(next.sent);
        has_inbox_news || has_sent_news
    }
}

async fn look_at(deps: &Deps, mac_id: &str, name: String) -> Result<String, MailError> {
    let mark = Mark::fresh();
    let ask = MacAsk {
        script: MacScript::Newest,
        args: vec![
            mark.word(),
            mac_id.to_string(),
            name,
            ONLY_THE_ENDS.to_string(),
        ],
        limit: LIMIT,
    };
    let answer = mac_run(deps, ask).await?;
    Ok(answer.replace(&mark.word(), " "))
}

pub(crate) async fn newest_of(
    deps: &Deps,
    account: &MailAccount,
) -> Result<Option<News>, MailError> {
    match access_with(deps).await? {
        MacAccess::Ready => {}
        MacAccess::Exposed => return Err(exposed()),
        MacAccess::Denied | MacAccess::Unasked => return Err(denied()),
        MacAccess::Closed | MacAccess::Unsupported => return Ok(None),
    }
    let mac_id = mac_id_of(account)?;
    let folders = folders_of(deps, mac_id).await?;
    let mut news = News::default();
    let mut trouble = None;
    let slot = deps.cache.slot(&account.id);
    for mailbox in [MailBoxName::Inbox, MailBoxName::Sent] {
        let Some(name) = folders.path_of(mailbox) else {
            continue;
        };
        let is_sent = mailbox == MailBoxName::Sent;
        if is_sent && slot.state.lock().await.mailbox(mailbox).is_resting() {
            news.sent = Look::Lost;
            continue;
        }
        let has_inbox = matches!(news.inbox, Look::Read(_));
        let look = match look_at(deps, mac_id, name).await {
            Ok(answer) => Look::Read(answer),
            Err(error) if error.is_of_one_folder() => {
                trouble = trouble.or(Some(error));
                Look::Lost
            }
            Err(MailError::Timeout(_)) if is_sent && has_inbox => {
                slot.state.lock().await.mailbox(mailbox).run_out();
                Look::Lost
            }
            Err(error) => return Err(error),
        };
        match mailbox {
            MailBoxName::Inbox => news.inbox = look,
            MailBoxName::Sent => news.sent = look,
        }
    }
    let has_read = [&news.inbox, &news.sent]
        .into_iter()
        .any(|look| matches!(look, Look::Read(_)));
    match trouble {
        Some(error) if !has_read => Err(error),
        _ => Ok(has_read.then_some(news)),
    }
}
