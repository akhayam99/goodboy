use super::cache::{forget_logos, logo_dir};
use super::dns::Resolver;
use super::domain::Domain;
use super::failure::SenderFailure;
use super::logo::{sender_logo, LogoParams, MailSenderLogo};
use super::rdap::{domain_age, AgeMemory, AgeParams, MailDomainAge};
use super::roots::mark_roots;
use super::web::LiveWeb;
use crate::app_paths;
use crate::util::now_ms;

static AGES: AgeMemory = AgeMemory::new();

fn data_dir() -> Result<std::path::PathBuf, SenderFailure> {
    app_paths::data_dir().map_err(|error| SenderFailure::Failed(error.to_string()))
}

fn logged<T>(result: Result<T, SenderFailure>) -> Result<T, SenderFailure> {
    result.inspect_err(|failure| log::warn!("mail sender check failed: {}", failure.kind()))
}

#[tauri::command]
pub async fn mail_sender_logo(domain: String) -> Result<MailSenderLogo, SenderFailure> {
    let domain = Domain::parse(&domain)?;
    let roots = mark_roots();
    let cache_dir = logo_dir(&data_dir()?);
    let result = sender_logo(LogoParams {
        resolver: &Resolver::system(),
        web: &LiveWeb,
        domain: &domain,
        roots: &roots,
        cache_dir: &cache_dir,
        now_ms: now_ms(),
    })
    .await;
    logged(result)
}

#[tauri::command]
pub async fn mail_domain_age(domain: String) -> Result<MailDomainAge, SenderFailure> {
    let domain = Domain::parse(&domain)?;
    let data_dir = data_dir()?;
    let result = domain_age(AgeParams {
        web: &LiveWeb,
        domain: &domain,
        memory: &AGES,
        data_dir: &data_dir,
        now_ms: now_ms(),
    })
    .await;
    logged(result)
}

#[tauri::command]
pub async fn mail_forget_logos() -> Result<(), SenderFailure> {
    forget_logos(&logo_dir(&data_dir()?))
        .map_err(|_| SenderFailure::Failed("the sender logos were not removed".to_string()))
}
