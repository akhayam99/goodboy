use std::time::Duration;

use tokio::time::Instant;

use super::bridge::{MacAsk, MacScript};
use super::kept::Moment;
use crate::mail::account::{mac_run, Deps};
use crate::mail::cache::AccountCache;
use crate::mail::error::MailError;
use crate::mail::wire::MailAccount;

const LIMIT: Duration = Duration::from_secs(10);
const ONCE_IN: Duration = Duration::from_secs(60);

pub(crate) async fn ask_to_fetch(
    deps: &Deps,
    account: &MailAccount,
    mac_id: &str,
    cache: &mut AccountCache,
) {
    let at = Moment {
        now: deps.mac.now(),
        wall: (deps.wall)(),
    };
    let was_just_asked = cache
        .fetched_at
        .as_ref()
        .is_some_and(|last| last.is_within(&at, ONCE_IN));
    if was_just_asked || !deps.cache.mac_wait(at.now).is_zero() {
        return;
    }
    let ask = MacAsk {
        script: MacScript::Fetch,
        args: vec![mac_id.to_string()],
        limit: LIMIT,
    };
    let answer = mac_run(deps, ask).await;
    if matches!(answer, Err(MailError::MacBusy(_))) {
        return;
    }
    cache.fetched_at = Some(at);
    if answer.is_ok() {
        let slot = deps.cache.slot(&account.id);
        slot.fetched.send_replace(Some(Instant::now()));
    }
}
