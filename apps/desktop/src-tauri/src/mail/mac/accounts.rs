use std::collections::HashSet;
use std::time::Duration;

use super::bridge::{blocked_by, MacAccess, MacAsk, MacScript};
use super::line::MacLine;
use super::records::Mark;
use crate::mail::account::{blocking, mac_run, Deps};
use crate::mail::endpoint::{checked_address, checked_endpoint};
use crate::mail::error::MailError;
use crate::mail::wire::MailMacAccount;

const LIMIT: Duration = Duration::from_secs(110);
const MAX_ACCOUNTS: usize = 20;
const ANY_PORT: u16 = 993;

pub(crate) async fn access_with(deps: &Deps) -> Result<MacAccess, MailError> {
    let mac = deps.mac.clone();
    let access = blocking(move || mac.access()).await?;
    if access == MacAccess::Closed {
        deps.cache.mail_was_closed();
    }
    Ok(access)
}

pub(crate) async fn wake_with(deps: &Deps) -> Result<bool, MailError> {
    let mac = deps.mac.clone();
    let cache = deps.cache.clone();
    blocking(move || {
        let has_opened = mac.wake()?;
        if has_opened {
            cache.mail_was_opened();
        }
        blocked_by(mac.access()?)?;
        Ok(has_opened)
    })
    .await
}

fn account_of(fields: &[&str]) -> Option<MailMacAccount> {
    let [mac_id, address, host] = fields else {
        return None;
    };
    let address = checked_address(address).ok()?;
    let host = checked_endpoint(host, ANY_PORT)
        .map(|endpoint| endpoint.host)
        .unwrap_or_default();
    (!mac_id.is_empty()).then(|| MailMacAccount {
        mac_id: mac_id.to_string(),
        address,
        host,
    })
}

pub(crate) async fn mac_accounts_with(deps: &Deps) -> Result<Vec<MailMacAccount>, MailError> {
    wake_with(deps).await?;
    let deps = &deps.on(MacLine::press());
    let mark = Mark::fresh();
    let ask = MacAsk {
        script: MacScript::Accounts,
        args: vec![mark.word()],
        limit: LIMIT,
    };
    let answer = mac_run(deps, ask).await?;
    let mut seen = HashSet::new();
    Ok(mark
        .records(&answer)
        .iter()
        .filter_map(|fields| account_of(fields))
        .filter(|account| seen.insert(account.address.to_lowercase()))
        .take(MAX_ACCOUNTS)
        .collect())
}
