use std::io::Read;
use std::time::Duration;

use reqwest::header::{CONTENT_RANGE, RANGE};
use reqwest::{redirect::Policy, StatusCode, Url};

use crate::integrations::http::USER_AGENT;
use crate::meeting_recorder::download::{DownloadError, Fetched, ModelSource};

const CONNECT_TIMEOUT: Duration = Duration::from_secs(15);
const READ_TIMEOUT: Duration = Duration::from_secs(60);
const MAX_REDIRECTS: usize = 5;
const MODEL_HOST: &str = "github.com";
const MODEL_CDN_SUFFIX: &str = ".githubusercontent.com";

pub(crate) fn is_allowed_hop(url: &Url) -> bool {
    if url.scheme() != "https" {
        return false;
    }
    let Some(host) = url.host_str() else {
        return false;
    };
    host == MODEL_HOST || host.ends_with(MODEL_CDN_SUFFIX)
}

fn redirect_policy() -> Policy {
    Policy::custom(|attempt| {
        if attempt.previous().len() >= MAX_REDIRECTS || !is_allowed_hop(attempt.url()) {
            return attempt.stop();
        }
        attempt.follow()
    })
}

fn network(message: impl std::fmt::Display) -> DownloadError {
    DownloadError::Network(message.to_string())
}

fn started_at(range: &str) -> Option<u64> {
    range
        .strip_prefix("bytes ")?
        .split('-')
        .next()?
        .trim()
        .parse()
        .ok()
}

fn refusal_of(status: StatusCode) -> DownloadError {
    match status.as_u16() {
        401 | 403 | 410 => network(format!(
            "the download link expired or was refused (HTTP {})",
            status.as_u16()
        )),
        404 => network("the speech model was not found (HTTP 404)"),
        code => network(format!("the model server answered HTTP {code}")),
    }
}

pub(crate) struct HttpSource {
    client: reqwest::Client,
    is_https_only: bool,
}

struct ChunkReader {
    response: reqwest::Response,
    buffer: Vec<u8>,
    position: usize,
}

impl Read for ChunkReader {
    fn read(&mut self, out: &mut [u8]) -> std::io::Result<usize> {
        if self.position >= self.buffer.len() {
            match tauri::async_runtime::block_on(self.response.chunk()) {
                Ok(Some(chunk)) => {
                    self.buffer = chunk.to_vec();
                    self.position = 0;
                }
                Ok(None) => return Ok(0),
                Err(error) => return Err(std::io::Error::other(error.to_string())),
            }
        }
        let available = &self.buffer[self.position..];
        let count = available.len().min(out.len());
        out[..count].copy_from_slice(&available[..count]);
        self.position += count;
        Ok(count)
    }
}

impl HttpSource {
    pub(crate) fn new() -> Result<Self, String> {
        let client = reqwest::Client::builder()
            .redirect(redirect_policy())
            .connect_timeout(CONNECT_TIMEOUT)
            .read_timeout(READ_TIMEOUT)
            .user_agent(USER_AGENT)
            .https_only(true)
            .build()
            .map_err(|error| error.to_string())?;
        Ok(HttpSource {
            client,
            is_https_only: true,
        })
    }

    #[cfg(test)]
    pub(crate) fn plain_for_tests() -> Self {
        HttpSource {
            client: reqwest::Client::builder()
                .read_timeout(Duration::from_secs(5))
                .build()
                .expect("client"),
            is_https_only: false,
        }
    }
}

impl ModelSource for HttpSource {
    fn fetch(&self, url: &str, from: u64) -> Result<Fetched, DownloadError> {
        let parsed = Url::parse(url).map_err(|_| network("the model address is not valid"))?;
        if self.is_https_only && !is_allowed_hop(&parsed) {
            return Err(network("the model address is not an allowed host"));
        }
        let mut request = self.client.get(parsed);
        if from > 0 {
            request = request.header(RANGE, format!("bytes={from}-"));
        }
        let response = tauri::async_runtime::block_on(async move { request.send().await })
            .map_err(|error| network(format!("the model server could not be reached: {error}")))?;
        let status = response.status();
        let offset = match status {
            StatusCode::PARTIAL_CONTENT => {
                let range = response
                    .headers()
                    .get(CONTENT_RANGE)
                    .and_then(|value| value.to_str().ok())
                    .and_then(started_at);
                if range != Some(from) {
                    return Err(network("the server answered from an unexpected offset"));
                }
                from
            }
            StatusCode::OK => 0,
            other => return Err(refusal_of(other)),
        };
        Ok(Fetched {
            offset,
            body: Box::new(ChunkReader {
                response,
                buffer: Vec::new(),
                position: 0,
            }),
        })
    }
}

#[cfg(test)]
mod tests;
