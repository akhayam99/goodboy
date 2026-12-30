use std::sync::Arc;
use std::time::Duration;

use tokio::time::timeout;

use super::cache::MailCache;
use super::dial::{BoxStream, Dialer, TlsDialer};
use super::endpoint::{checked_endpoint, Endpoint};
use super::error::MailError;
use super::imap::session::Session;
use super::mac::bridge::{blocked_by, busy, denied, MacAccess, MacAsk, MacMail, MacScript};
use super::mac::line::MacLine;
use super::mac::native::NativeMail;
use super::vault::{key_of, read_secret, Keychain, PasswordVault};
use super::wire::{MailAccount, MailSource};
use crate::util::now_ms;

const STEP: Duration = Duration::from_secs(10);
const ACCOUNT: Duration = Duration::from_secs(30);
const MAC_ACCOUNT: Duration = Duration::from_secs(60);
const MAC_WAIT: Duration = Duration::from_secs(90);
const MAC_ALIVE: Duration = Duration::from_secs(10);
const RECENT: Duration = Duration::from_secs(2 * 60);
const SLICE: Duration = Duration::from_millis(2_000);
const CACHE_BYTES: usize = 48 * 1024 * 1024;

#[derive(Debug, Clone, Copy)]
pub(crate) struct Limits {
    pub step: Duration,
    pub account: Duration,
    pub mac_account: Duration,
    pub mac_wait: Duration,
    pub recent: Duration,
    pub slice: Duration,
    pub cache_bytes: usize,
}

impl Default for Limits {
    fn default() -> Self {
        Self {
            step: STEP,
            account: ACCOUNT,
            mac_account: MAC_ACCOUNT,
            mac_wait: MAC_WAIT,
            recent: RECENT,
            slice: SLICE,
            cache_bytes: CACHE_BYTES,
        }
    }
}

pub(crate) type Wall = Arc<dyn Fn() -> i64 + Send + Sync>;

#[derive(Clone)]
pub(crate) struct Deps {
    pub vault: Arc<dyn PasswordVault>,
    pub dialer: Arc<dyn Dialer>,
    pub mac: Arc<dyn MacMail>,
    pub mac_line: MacLine,
    pub limits: Limits,
    pub cache: Arc<MailCache>,
    pub wall: Wall,
}

impl Deps {
    pub(crate) fn on(&self, mac_line: MacLine) -> Self {
        Self {
            mac_line,
            ..self.clone()
        }
    }

    pub(crate) fn native() -> Self {
        Self {
            vault: Arc::new(Keychain),
            dialer: Arc::new(TlsDialer),
            mac: Arc::new(NativeMail),
            mac_line: MacLine::default(),
            limits: Limits::default(),
            cache: MailCache::shared(),
            wall: Arc::new(now_ms),
        }
    }
}

pub(crate) async fn blocking<T, Work>(work: Work) -> Result<T, MailError>
where
    T: Send + 'static,
    Work: FnOnce() -> Result<T, MailError> + Send + 'static,
{
    tauri::async_runtime::spawn_blocking(work)
        .await
        .map_err(|_| MailError::Failed("the mail task stopped".to_string()))?
}

fn knock(mac: &dyn MacMail, cache: &MailCache) -> Result<(), MailError> {
    let Some(wait) = cache.busy().wait(mac.now()) else {
        return Ok(());
    };
    if !wait.is_zero() {
        return Err(busy());
    }
    let ask = MacAsk {
        script: MacScript::Alive,
        args: Vec::new(),
        limit: MAC_ALIVE,
    };
    match mac.run(&ask) {
        Ok(_) => {
            cache.busy().answered();
            Ok(())
        }
        Err(MailError::Timeout(_)) => {
            cache.busy().ran_out(mac.now());
            Err(busy())
        }
        Err(error) => Err(error),
    }
}

pub(crate) async fn mac_run(deps: &Deps, ask: MacAsk) -> Result<String, MailError> {
    let turn = deps.mac_line.turn().await?;
    let mac = deps.mac.clone();
    let line = deps.mac_line.clone();
    let cache = deps.cache.clone();
    blocking(move || {
        let _turn = turn;
        let is_asking = ask.script == MacScript::Accounts;
        let access = mac.access()?;
        blocked_by(access)?;
        if !is_asking && access == MacAccess::Unasked {
            return Err(denied());
        }
        if access == MacAccess::Closed {
            cache.mail_was_closed();
        }
        let is_ready = access == MacAccess::Ready;
        if is_ready {
            knock(mac.as_ref(), &cache)?;
        }
        let started = mac.now();
        let answer = mac.run(&ask);
        line.add(mac.now().saturating_duration_since(started));
        if is_ready && matches!(answer, Err(MailError::Timeout(_))) {
            cache.busy().ran_out(mac.now());
        }
        answer
    })
    .await
}

pub(crate) fn mac_id_of(account: &MailAccount) -> Result<&str, MailError> {
    key_of(&account.id)?;
    account
        .mac_id
        .as_deref()
        .filter(|id| account.source == MailSource::Mac && !id.is_empty())
        .ok_or_else(|| MailError::Refused("this account is not one of the Mail app".to_string()))
}

pub(crate) async fn sign_in(
    deps: &Deps,
    endpoint: &Endpoint,
    user: &str,
    password: &str,
) -> Result<Session<BoxStream>, MailError> {
    let step = deps.limits.step;
    let stream = timeout(step, deps.dialer.dial(endpoint))
        .await
        .map_err(|_| MailError::Timeout(endpoint.host.clone()))??;
    let mut session = Session::greet(stream, &endpoint.host, step).await?;
    session.login(user, password).await?;
    Ok(session)
}

pub(crate) fn checked_account(account: &MailAccount) -> Result<Endpoint, MailError> {
    key_of(&account.id)?;
    if account.source == MailSource::Mac {
        return Err(MailError::Refused(
            "this account is read through the Mail app".to_string(),
        ));
    }
    checked_endpoint(&account.host, account.port)
}

pub(crate) async fn open(
    deps: &Deps,
    account: &MailAccount,
) -> Result<Session<BoxStream>, MailError> {
    let endpoint = checked_account(account)?;
    let vault = deps.vault.clone();
    let id = account.id.clone();
    let secret = blocking(move || read_secret(vault.as_ref(), &id)).await?;
    let is_the_same_mailbox = secret.host == endpoint.host
        && secret.port == endpoint.port
        && secret.address == account.address;
    if !is_the_same_mailbox {
        return Err(MailError::Refused(
            "this account does not match the one that was connected".to_string(),
        ));
    }
    sign_in(deps, &endpoint, secret.user(), &secret.password).await
}
