use std::sync::Arc;
use std::time::Duration;

use tokio::time::timeout;

use super::dial::{BoxStream, Dialer, TlsDialer};
use super::endpoint::{checked_endpoint, Endpoint};
use super::error::MailError;
use super::imap::session::Session;
use super::vault::{key_of, read_secret, Keychain, PasswordVault};
use super::wire::MailAccount;

const STEP: Duration = Duration::from_secs(10);
const ACCOUNT: Duration = Duration::from_secs(30);

#[derive(Debug, Clone, Copy)]
pub(crate) struct Limits {
    pub step: Duration,
    pub account: Duration,
}

impl Default for Limits {
    fn default() -> Self {
        Self {
            step: STEP,
            account: ACCOUNT,
        }
    }
}

#[derive(Clone)]
pub(crate) struct Deps {
    pub vault: Arc<dyn PasswordVault>,
    pub dialer: Arc<dyn Dialer>,
    pub limits: Limits,
}

impl Deps {
    pub(crate) fn native() -> Self {
        Self {
            vault: Arc::new(Keychain),
            dialer: Arc::new(TlsDialer),
            limits: Limits::default(),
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

pub(crate) async fn sign_in(
    deps: &Deps,
    endpoint: &Endpoint,
    address: &str,
    password: &str,
) -> Result<Session<BoxStream>, MailError> {
    let step = deps.limits.step;
    let stream = timeout(step, deps.dialer.dial(endpoint))
        .await
        .map_err(|_| MailError::Timeout(endpoint.host.clone()))??;
    let mut session = Session::greet(stream, &endpoint.host, step).await?;
    session.login(address, password).await?;
    Ok(session)
}

pub(crate) fn checked_account(account: &MailAccount) -> Result<Endpoint, MailError> {
    key_of(&account.id)?;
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
    sign_in(deps, &endpoint, &secret.address, &secret.password).await
}
