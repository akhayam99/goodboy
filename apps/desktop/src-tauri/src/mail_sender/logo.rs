use std::path::Path;
use std::time::Duration;

use reqwest::Url;
use rustls_pki_types::CertificateDer;
use serde::Serialize;

use super::cache;
use super::certificate::{certified_leaf, CertifyParams};
use super::dns::{Lookup, Resolve};
use super::domain::Domain;
use super::failure::SenderFailure;
use super::logotype::embedded_logo;
use super::record::{record_of, BimiRecord};
use super::svg::certified_data_url;
use super::web::{Request, Web};
use crate::remote_image::{validate_image_url, Deadline};

const BUDGET: Duration = Duration::from_secs(12);
const MAX_PEM_BYTES: usize = 256 * 1024;

#[derive(Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct MailSenderLogo {
    pub(super) domain: String,
    pub(super) logo: Option<String>,
}

pub(super) struct LogoParams<'a, R: Resolve, W: Web> {
    pub resolver: &'a R,
    pub web: &'a W,
    pub domain: &'a Domain,
    pub roots: &'a [CertificateDer<'static>],
    pub cache_dir: &'a Path,
    pub now_ms: i64,
}

struct Fetched {
    logo: Option<String>,
    should_keep: bool,
}

impl Fetched {
    fn kept(logo: Option<String>) -> Self {
        Self {
            logo,
            should_keep: true,
        }
    }
}

enum Evidence {
    At(Url),
    Nowhere,
    Unsupported,
}

pub(super) async fn sender_logo<R: Resolve, W: Web>(
    params: LogoParams<'_, R, W>,
) -> Result<MailSenderLogo, SenderFailure> {
    let domain = params.domain.as_str();
    let cached = cache::read(cache::ReadParams {
        dir: params.cache_dir,
        key: domain,
        now_ms: params.now_ms,
        lifetime_ms: cache::LOGO_LIFETIME_MS,
        max_bytes: cache::MAX_LOGO_ENTRY_BYTES,
    });
    if let Some(logo) = cached {
        return Ok(MailSenderLogo {
            domain: domain.to_string(),
            logo,
        });
    }
    let Fetched { logo, should_keep } = fetch(&params).await?;
    if !should_keep {
        return Ok(MailSenderLogo {
            domain: domain.to_string(),
            logo,
        });
    }
    let written = cache::write(cache::WriteParams {
        dir: params.cache_dir,
        key: domain,
        value: logo.as_deref(),
        now_ms: params.now_ms,
        budget: cache::LOGO_BUDGET,
    });
    if let Err(error) = written {
        log::warn!(
            "mail sender logo of {domain} was not kept: {}",
            error.kind()
        );
    }
    Ok(MailSenderLogo {
        domain: domain.to_string(),
        logo,
    })
}

async fn fetch<R: Resolve, W: Web>(
    params: &LogoParams<'_, R, W>,
) -> Result<Fetched, SenderFailure> {
    let deadline = Deadline::after(BUDGET);
    let url = match evidence_of(params, deadline).await? {
        Evidence::At(url) => url,
        Evidence::Nowhere => return Ok(Fetched::kept(None)),
        Evidence::Unsupported => {
            return Ok(Fetched {
                logo: None,
                should_keep: false,
            })
        }
    };
    let domain = params.domain.as_str();
    let reply = params
        .web
        .get(Request {
            url,
            accept: "application/pem-certificate-chain, */*",
            max_bytes: MAX_PEM_BYTES,
            deadline,
        })
        .await?;
    if reply.status == 429 || reply.status >= 500 {
        return Err(SenderFailure::Network(format!(
            "could not load the certificate of {domain}"
        )));
    }
    let Some(pem) = reply.body.filter(|_| reply.status == 200) else {
        return Ok(Fetched::kept(None));
    };
    let leaf = certified_leaf(CertifyParams {
        pem: &pem,
        domain: params.domain,
        roots: params.roots,
        now_secs: u64::try_from(params.now_ms / 1000).unwrap_or(0),
    });
    let leaf = match leaf {
        Ok(leaf) => leaf,
        Err(refusal) => {
            log::info!("mail sender logo of {domain} refused: {refusal:?}");
            return Ok(Fetched::kept(None));
        }
    };
    Ok(Fetched::kept(
        embedded_logo(leaf.as_ref()).and_then(certified_data_url),
    ))
}

async fn evidence_of<R: Resolve, W: Web>(
    params: &LogoParams<'_, R, W>,
    deadline: Deadline,
) -> Result<Evidence, SenderFailure> {
    let organizational = params.domain.organizational();
    let mut names = vec![params.domain];
    if organizational != *params.domain {
        names.push(&organizational);
    }
    for domain in names {
        let name = format!("default._bimi.{}", domain.as_str());
        let Lookup::Texts(texts) = params.resolver.txt(&name, deadline).await? else {
            return Ok(Evidence::Unsupported);
        };
        if let BimiRecord::Present { evidence } = record_of(&texts) {
            return Ok(evidence
                .and_then(|address| validate_image_url(&address).ok())
                .map_or(Evidence::Nowhere, Evidence::At));
        }
    }
    Ok(Evidence::Nowhere)
}
