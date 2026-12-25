use std::collections::HashMap;
use std::path::Path;
use std::sync::Mutex;
use std::time::Duration;

use reqwest::Url;
use serde::{Deserialize, Serialize};

use super::cache;
use super::domain::Domain;
use super::failure::SenderFailure;
use super::web::{Reply, Request, Web};
use crate::remote_image::{validate_image_url, Deadline};
use crate::util::{iso_to_ms, lock_or_recover};

const BOOTSTRAP: &str = "https://data.iana.org/rdap/dns.json";
const BOOTSTRAP_DIR: &str = "mail-rdap";
const BOOTSTRAP_KEY: &str = "bootstrap";
const BOOTSTRAP_LIFETIME_MS: i64 = 7 * 24 * 60 * 60 * 1000;
const MAX_BOOTSTRAP_BYTES: usize = 1024 * 1024;
const MAX_RECORD_BYTES: usize = 256 * 1024;
const MAX_REMEMBERED: usize = 1000;
const BUDGET: Duration = Duration::from_secs(8);
const ACCEPT_RDAP: &str = "application/rdap+json, application/json";

#[derive(Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct MailDomainAge {
    pub(super) domain: String,
    pub(super) registered_at: Option<i64>,
}

#[derive(Default)]
pub(super) struct AgeMemory(Mutex<Option<HashMap<String, Option<i64>>>>);

impl AgeMemory {
    pub(super) const fn new() -> Self {
        Self(Mutex::new(None))
    }

    fn recall(&self, domain: &Domain) -> Option<Option<i64>> {
        lock_or_recover(&self.0)
            .as_ref()?
            .get(domain.as_str())
            .copied()
    }

    fn remember(&self, domain: &Domain, registered_at: Option<i64>) {
        let mut guard = lock_or_recover(&self.0);
        let known = guard.get_or_insert_with(HashMap::new);
        if known.len() >= MAX_REMEMBERED {
            known.clear();
        }
        known.insert(domain.as_str().to_string(), registered_at);
    }
}

#[derive(Deserialize)]
struct Bootstrap {
    services: Vec<(Vec<String>, Vec<String>)>,
}

#[derive(Deserialize)]
struct RdapDomain {
    #[serde(default)]
    events: Vec<RdapEvent>,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct RdapEvent {
    event_action: Option<String>,
    event_date: Option<String>,
}

pub(super) struct AgeParams<'a, W: Web> {
    pub web: &'a W,
    pub domain: &'a Domain,
    pub memory: &'a AgeMemory,
    pub data_dir: &'a Path,
    pub now_ms: i64,
}

pub(super) async fn domain_age<W: Web>(
    params: AgeParams<'_, W>,
) -> Result<MailDomainAge, SenderFailure> {
    let organizational = params.domain.organizational();
    let answer = |registered_at| MailDomainAge {
        domain: params.domain.as_str().to_string(),
        registered_at,
    };
    if let Some(known) = params.memory.recall(&organizational) {
        return Ok(answer(known));
    }
    let registered_at = fetch(&params, &organizational).await?;
    params.memory.remember(&organizational, registered_at);
    Ok(answer(registered_at))
}

async fn fetch<W: Web>(
    params: &AgeParams<'_, W>,
    domain: &Domain,
) -> Result<Option<i64>, SenderFailure> {
    let deadline = Deadline::after(BUDGET);
    let bootstrap = bootstrap(params, deadline).await?;
    let Some(server) = server_of(&bootstrap, domain) else {
        return Ok(None);
    };
    let url = server
        .join(&format!("domain/{}", domain.as_str()))
        .map_err(|_| failed(domain))?;
    let mut reply = ask(params.web, url.clone(), deadline).await?;
    if is_redirect(&reply) {
        let target = redirect_target(&url, reply.location.as_deref()).ok_or_else(|| {
            SenderFailure::Refused(format!(
                "the registry of {} redirects somewhere that is not allowed",
                domain.as_str()
            ))
        })?;
        reply = ask(params.web, target, deadline).await?;
    }
    if reply.status == 404 {
        return Ok(None);
    }
    let body = reply
        .body
        .filter(|_| reply.status == 200)
        .ok_or_else(|| failed(domain))?;
    let record: RdapDomain = serde_json::from_slice(&body).map_err(|_| failed(domain))?;
    Ok(registration_of(&record))
}

fn failed(domain: &Domain) -> SenderFailure {
    SenderFailure::Network(format!(
        "no answer from the registry about {}",
        domain.as_str()
    ))
}

async fn ask<W: Web>(web: &W, url: Url, deadline: Deadline) -> Result<Reply, SenderFailure> {
    web.get(Request {
        url,
        accept: ACCEPT_RDAP,
        max_bytes: MAX_RECORD_BYTES,
        deadline,
    })
    .await
}

fn is_redirect(reply: &Reply) -> bool {
    (300..400).contains(&reply.status)
}

fn redirect_target(from: &Url, location: Option<&str>) -> Option<Url> {
    let joined = from.join(location?).ok()?;
    validate_image_url(joined.as_str()).ok()
}

async fn bootstrap<W: Web>(
    params: &AgeParams<'_, W>,
    deadline: Deadline,
) -> Result<Bootstrap, SenderFailure> {
    let dir = params.data_dir.join("cache").join(BOOTSTRAP_DIR);
    let kept = cache::read(cache::ReadParams {
        dir: &dir,
        key: BOOTSTRAP_KEY,
        now_ms: params.now_ms,
        lifetime_ms: BOOTSTRAP_LIFETIME_MS,
        max_bytes: MAX_BOOTSTRAP_BYTES * 2,
    })
    .flatten()
    .and_then(|text| serde_json::from_str(&text).ok());
    if let Some(bootstrap) = kept {
        return Ok(bootstrap);
    }
    let unreachable =
        || SenderFailure::Network("no answer from the list of registries".to_string());
    let url = Url::parse(BOOTSTRAP).map_err(|_| unreachable())?;
    let reply = params
        .web
        .get(Request {
            url,
            accept: "application/json",
            max_bytes: MAX_BOOTSTRAP_BYTES,
            deadline,
        })
        .await?;
    let text = reply
        .body
        .filter(|_| reply.status == 200)
        .and_then(|body| String::from_utf8(body).ok())
        .ok_or_else(unreachable)?;
    let bootstrap = serde_json::from_str(&text).map_err(|_| unreachable())?;
    let written = cache::write(cache::WriteParams {
        dir: &dir,
        key: BOOTSTRAP_KEY,
        value: Some(&text),
        now_ms: params.now_ms,
        budget: cache::Budget {
            entries: 1,
            bytes: MAX_BOOTSTRAP_BYTES as u64 * 2,
        },
    });
    if let Err(error) = written {
        log::warn!("the list of registries was not kept: {}", error.kind());
    }
    Ok(bootstrap)
}

fn server_of(bootstrap: &Bootstrap, domain: &Domain) -> Option<Url> {
    let (_, suffix) = domain.as_str().split_once('.')?;
    let ending = suffix.rsplit('.').next()?;
    [suffix, ending].iter().find_map(|wanted| {
        bootstrap
            .services
            .iter()
            .find(|(endings, _)| {
                endings
                    .iter()
                    .any(|entry| entry.eq_ignore_ascii_case(wanted))
            })
            .and_then(|(_, servers)| servers.iter().find_map(|server| server_url(server)))
    })
}

fn server_url(server: &str) -> Option<Url> {
    let with_slash = format!("{}/", server.trim_end_matches('/'));
    validate_image_url(&with_slash).ok()
}

fn registration_of(record: &RdapDomain) -> Option<i64> {
    record
        .events
        .iter()
        .find(|event| event.event_action.as_deref() == Some("registration"))
        .and_then(|event| iso_to_ms(event.event_date.as_deref()?))
}
