use std::future::Future;

use reqwest::header::{ACCEPT, LOCATION, USER_AGENT};
use reqwest::Url;

use super::failure::SenderFailure;
use crate::integrations::http;
use crate::remote_image::{build_media_client, resolve_public_addrs, Deadline};

pub(super) struct Request {
    pub url: Url,
    pub accept: &'static str,
    pub max_bytes: usize,
    pub deadline: Deadline,
}

pub(super) struct Reply {
    pub status: u16,
    pub location: Option<String>,
    pub body: Option<Vec<u8>>,
}

pub(super) trait Web: Sync {
    fn get(&self, request: Request) -> impl Future<Output = Result<Reply, SenderFailure>> + Send;
}

pub(super) struct LiveWeb;

impl Web for LiveWeb {
    async fn get(&self, request: Request) -> Result<Reply, SenderFailure> {
        let host = request
            .url
            .host_str()
            .ok_or_else(|| SenderFailure::Refused("that address names no host".to_string()))?
            .to_string();
        tokio::time::timeout(request.deadline.remaining(), read(&host, request))
            .await
            .map_err(|_| SenderFailure::Timeout(format!("{host} took too long")))?
    }
}

async fn read(host: &str, request: Request) -> Result<Reply, SenderFailure> {
    let unreachable = || SenderFailure::Network(format!("could not reach {host}"));
    let addresses = resolve_public_addrs(host, request.deadline)
        .await
        .map_err(|_| unreachable())?;
    let client = build_media_client(host, &addresses, request.deadline)
        .map_err(|_| SenderFailure::Failed("could not start a request".to_string()))?;
    let mut response = client
        .get(request.url)
        .header(ACCEPT, request.accept)
        .header(USER_AGENT, http::USER_AGENT)
        .send()
        .await
        .map_err(|_| unreachable())?;
    let status = response.status().as_u16();
    let location = response
        .headers()
        .get(LOCATION)
        .and_then(|value| value.to_str().ok())
        .map(str::to_string);
    let mut body = Vec::new();
    while let Some(chunk) = response.chunk().await.map_err(|_| unreachable())? {
        if body.len() + chunk.len() > request.max_bytes {
            return Ok(Reply {
                status,
                location,
                body: None,
            });
        }
        body.extend_from_slice(&chunk);
    }
    Ok(Reply {
        status,
        location,
        body: Some(body),
    })
}
