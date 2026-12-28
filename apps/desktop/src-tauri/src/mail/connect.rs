use tokio::time::timeout;

use super::account::{blocking, sign_in, Deps};
use super::endpoint::{checked_address, checked_endpoint};
use super::error::MailError;
use super::vault::{key_of, new_account_id, save_secret, Secret};
use super::wire::{MailAccount, MailConnectRequest, MailSource};
use crate::util::now_ms;

const INBOX: &[u8] = b"INBOX";
const SHORT_NAME_HOST: &str = "imap.mail.me.com";

fn short_name_of<'a>(host: &str, address: &'a str) -> Option<&'a str> {
    let (name, _) = address.split_once('@')?;
    (host == SHORT_NAME_HOST).then_some(name)
}

pub(crate) async fn connect_with(
    request: MailConnectRequest,
    deps: &Deps,
) -> Result<MailAccount, MailError> {
    let address = checked_address(&request.address)?;
    let endpoint = checked_endpoint(&request.host, request.port)?;
    if request.password.is_empty() {
        return Err(MailError::Refused("type the mail password".to_string()));
    }
    let user = timeout(deps.limits.account, async {
        let whole = sign_in(deps, &endpoint, &address, &request.password).await;
        let (mut session, user) = match (whole, short_name_of(&endpoint.host, &address)) {
            (Err(MailError::SignInRefused(_)), Some(name)) => {
                let session = sign_in(deps, &endpoint, name, &request.password).await?;
                (session, Some(name.to_string()))
            }
            (whole, _) => (whole?, None),
        };
        session.examine(INBOX).await?;
        Ok::<_, MailError>(user)
    })
    .await
    .map_err(|_| MailError::Timeout(endpoint.host.clone()))??;
    let id = new_account_id();
    let secret = Secret {
        address: address.clone(),
        user,
        host: endpoint.host.clone(),
        port: endpoint.port,
        password: request.password,
    };
    let vault = deps.vault.clone();
    let saved_id = id.clone();
    blocking(move || save_secret(vault.as_ref(), &saved_id, &secret)).await?;
    Ok(MailAccount {
        id,
        address,
        host: endpoint.host,
        port: endpoint.port,
        created_at: now_ms(),
        source: MailSource::Imap,
        mac_id: None,
    })
}

pub(crate) async fn forget_with(id: &str, deps: &Deps) -> Result<(), MailError> {
    let key = key_of(id)?;
    deps.cache.forget(id);
    let vault = deps.vault.clone();
    blocking(move || vault.forget(&key)).await
}
