use std::collections::HashSet;

use serde::{Deserialize, Serialize};
use serde_json::Value;
use tauri::State;
use thiserror::Error;

use crate::integration_credentials::{self, BoundValue, IntegrationCredentialError};
use crate::integrations::failure::{self, HostFailure, HostFailureKind};
use crate::integrations::http::{self, send_retrying, Paged, TransportFailure};
use crate::integrations::quote::quoted_literal;
use crate::integrations::request_state::RequestState;
use crate::secrets;
use crate::util::percent_encode;

const PROVIDER: &str = "bitbucket";

integration_credentials::token_cache!(BitbucketTokenCache);

const API_BASE: &str = "https://api.bitbucket.org/2.0";
use crate::util::limits::MAX_PAGES;

pub(crate) mod token_proof;
const PAGE_LEN: u32 = 50;

const AUTH_HINT: &str = "bitbucket rejected the credentials. every call is signed with http basic auth, your atlassian account email in the username slot and an atlassian api token with scopes in the password slot. check that you pasted that kind of token, not one without scopes, and that it grants the account, workspace, repository and pull request scopes";

#[derive(Debug, Error)]
pub enum BitbucketError {
    #[error("http error {status}: {body}")]
    Http { status: u16, body: String },
    #[error("http error 429: {body}")]
    RateLimited {
        retry_after_seconds: Option<u64>,
        body: String,
    },
    #[error("request timed out: {0}")]
    Timeout(String),
    #[error("authentication failed: {0}")]
    Auth(String),
    #[error("forbidden: {0}")]
    Forbidden(String),
    #[error("invalid request: {0}")]
    InvalidInput(String),
    #[error("not found: {0}")]
    NotFound(String),
    #[error("invalid response shape: {0}")]
    InvalidShape(String),
    #[error("no personal API key stored for workspace {0}")]
    NoToken(String),
    #[error("the branch changed after it was reviewed: {0}")]
    StaleHead(String),
    #[error("credential store error: {0}")]
    Credential(#[from] IntegrationCredentialError),
    #[error("secret store error: {0}")]
    Secret(#[from] secrets::SecretError),
}

crate::util::impl_error_serialize!(BitbucketError, failure);

impl BitbucketError {
    fn kind(&self) -> &'static str {
        match self {
            BitbucketError::Http { .. } => "http",
            BitbucketError::RateLimited { .. } => "rate_limited",
            BitbucketError::Timeout(_) => "timeout",
            BitbucketError::Auth(_) => "auth",
            BitbucketError::Forbidden(_) => "forbidden",
            BitbucketError::InvalidInput(_) => "invalid_input",
            BitbucketError::NotFound(_) => "not_found",
            BitbucketError::InvalidShape(_) => "shape",
            BitbucketError::NoToken(_) => "no_token",
            BitbucketError::StaleHead(_) => "stale_head",
            BitbucketError::Credential(_) => "credential",
            BitbucketError::Secret(_) => "secret",
        }
    }

    fn failure(&self) -> Option<HostFailure> {
        match self {
            BitbucketError::Http { status, body } => {
                Some(failure::failure_of_status(*status, None, body))
            }
            BitbucketError::RateLimited {
                retry_after_seconds,
                body,
            } => Some(failure::failure_of_status(429, *retry_after_seconds, body)),
            BitbucketError::Timeout(message) => {
                Some(HostFailure::of_kind(HostFailureKind::Timeout, message))
            }
            BitbucketError::Auth(detail) => Some(failure::failure_of_status(401, None, detail)),
            BitbucketError::Forbidden(detail) => {
                Some(failure::failure_of_status(403, None, detail))
            }
            BitbucketError::NotFound(detail) => Some(failure::failure_of_status(404, None, detail)),
            BitbucketError::NoToken(_) => Some(HostFailure::of_kind(
                HostFailureKind::BadCredentials,
                &self.to_string(),
            )),
            BitbucketError::StaleHead(_)
            | BitbucketError::InvalidInput(_)
            | BitbucketError::InvalidShape(_)
            | BitbucketError::Credential(_)
            | BitbucketError::Secret(_) => None,
        }
    }
}

impl From<reqwest::Error> for BitbucketError {
    fn from(e: reqwest::Error) -> Self {
        match TransportFailure::from(&e) {
            TransportFailure::Timeout(message) => BitbucketError::Timeout(message),
            TransportFailure::Network(body) => BitbucketError::Http { status: 0, body },
        }
    }
}

fn error_message(body: &str) -> Option<String> {
    let parsed: Value = serde_json::from_str(body).ok()?;
    let error = parsed.get("error")?;
    let message = error
        .get("message")
        .and_then(|value| value.as_str())
        .map(str::to_string);
    let detail = error
        .get("detail")
        .and_then(|value| value.as_str())
        .map(str::to_string);
    match (message, detail) {
        (Some(message), Some(detail)) => Some(format!("{message}: {detail}")),
        (Some(message), None) => Some(message),
        (None, Some(detail)) => Some(detail),
        (None, None) => None,
    }
}

fn error_for_status(status: u16, retry_after_seconds: Option<u64>, body: String) -> BitbucketError {
    let detail = error_message(&body).unwrap_or_else(|| body.clone());
    match status {
        401 => BitbucketError::Auth(format!("{AUTH_HINT} ({detail})")),
        403 => BitbucketError::Forbidden(format!("{AUTH_HINT} ({detail})")),
        404 => BitbucketError::NotFound(detail),
        429 => BitbucketError::RateLimited {
            retry_after_seconds,
            body,
        },
        _ => BitbucketError::Http { status, body },
    }
}

struct Credentials<'a> {
    email: &'a str,
    token: &'a str,
}

impl Credentials<'_> {
    fn sign(&self, request: reqwest::RequestBuilder) -> reqwest::RequestBuilder {
        if self.email.trim().is_empty() {
            return request.bearer_auth(self.token);
        }
        request.basic_auth(self.email, Some(self.token))
    }
}

fn repo_path(base: &str, workspace: &str, repo: &str) -> String {
    format!(
        "{}/repositories/{}/{}",
        base,
        percent_encode(workspace.trim().trim_matches('/')),
        percent_encode(repo.trim().trim_matches('/'))
    )
}

fn workspace_url(base: &str, workspace: &str) -> String {
    format!(
        "{}/workspaces/{}",
        base,
        percent_encode(workspace.trim().trim_matches('/'))
    )
}

fn current_user_url(base: &str) -> String {
    format!("{}/user", base)
}

fn pull_requests_path(base: &str, workspace: &str, repo: &str) -> String {
    format!("{}/pullrequests", repo_path(base, workspace, repo))
}

fn pull_request_path(base: &str, workspace: &str, repo: &str, id: u64) -> String {
    format!("{}/{}", pull_requests_path(base, workspace, repo), id)
}

fn pull_requests_url(base: &str, workspace: &str, repo: &str, state: Option<&str>) -> String {
    let selected = state
        .map(str::trim)
        .filter(|value| !value.is_empty())
        .unwrap_or("OPEN")
        .to_uppercase();
    format!(
        "{}?state={}&pagelen={}",
        pull_requests_path(base, workspace, repo),
        percent_encode(&selected),
        PAGE_LEN
    )
}

fn pull_requests_for_branch_url(base: &str, workspace: &str, repo: &str, branch: &str) -> String {
    let query = format!("source.branch.name={}", quoted_literal(branch.trim()));
    format!(
        "{}?state=OPEN&state=MERGED&state=DECLINED&state=SUPERSEDED&sort=-updated_on&pagelen={}&q={}",
        pull_requests_path(base, workspace, repo),
        PAGE_LEN,
        percent_encode(&query)
    )
}

fn pull_request_diff_url(base: &str, workspace: &str, repo: &str, id: u64) -> String {
    format!("{}/diff", pull_request_path(base, workspace, repo, id))
}

fn pull_request_comments_url(base: &str, workspace: &str, repo: &str, id: u64) -> String {
    format!(
        "{}/comments?pagelen={}",
        pull_request_path(base, workspace, repo, id),
        PAGE_LEN
    )
}

fn pull_request_statuses_url(base: &str, workspace: &str, repo: &str, id: u64) -> String {
    format!(
        "{}/statuses?pagelen={}",
        pull_request_path(base, workspace, repo, id),
        PAGE_LEN
    )
}

fn pull_request_commits_url(base: &str, workspace: &str, repo: &str, id: u64) -> String {
    format!(
        "{}/commits?pagelen={}",
        pull_request_path(base, workspace, repo, id),
        PAGE_LEN
    )
}

fn workspace_members_url(base: &str, workspace: &str) -> String {
    format!(
        "{}/members?pagelen={}",
        workspace_url(base, workspace),
        PAGE_LEN
    )
}

async fn get_json<T: serde::de::DeserializeOwned>(
    credentials: &Credentials<'_>,
    url: &str,
) -> Result<T, BitbucketError> {
    let res = send_retrying(|| {
        credentials
            .sign(http::client().get(url))
            .header("Accept", "application/json")
    })
    .await?;
    let status = res.status();
    let retry_after = failure::retry_after_of(res.headers());
    let body = res.text().await?;
    if !status.is_success() {
        return Err(error_for_status(status.as_u16(), retry_after, body));
    }
    serde_json::from_str(&body).map_err(|e| BitbucketError::InvalidShape(e.to_string()))
}

fn reads_as_absent(status: u16) -> bool {
    status == 404
}

async fn get_json_optional<T: serde::de::DeserializeOwned>(
    credentials: &Credentials<'_>,
    url: &str,
) -> Result<Option<T>, BitbucketError> {
    let res = send_retrying(|| {
        credentials
            .sign(http::client().get(url))
            .header("Accept", "application/json")
    })
    .await?;
    let status = res.status();
    let retry_after = failure::retry_after_of(res.headers());
    let body = res.text().await?;
    if reads_as_absent(status.as_u16()) {
        return Ok(None);
    }
    if !status.is_success() {
        return Err(error_for_status(status.as_u16(), retry_after, body));
    }
    serde_json::from_str(&body)
        .map(Some)
        .map_err(|e| BitbucketError::InvalidShape(e.to_string()))
}

async fn get_text(credentials: &Credentials<'_>, url: &str) -> Result<String, BitbucketError> {
    let res = credentials
        .sign(http::client().get(url))
        .header("Accept", "text/plain")
        .send()
        .await?;
    let status = res.status();
    let retry_after = failure::retry_after_of(res.headers());
    let body = res.text().await?;
    if !status.is_success() {
        return Err(error_for_status(status.as_u16(), retry_after, body));
    }
    Ok(body)
}

async fn send_json<T: serde::de::DeserializeOwned>(
    credentials: &Credentials<'_>,
    method: reqwest::Method,
    url: &str,
    body: Option<&Value>,
) -> Result<T, BitbucketError> {
    let mut request = credentials
        .sign(http::client().request(method, url))
        .header("Accept", "application/json");
    if let Some(payload) = body {
        request = request.json(payload);
    }
    let res = request.send().await?;
    let status = res.status();
    let retry_after = failure::retry_after_of(res.headers());
    let text = res.text().await?;
    if !status.is_success() {
        return Err(error_for_status(status.as_u16(), retry_after, text));
    }
    serde_json::from_str(&text).map_err(|e| BitbucketError::InvalidShape(e.to_string()))
}

async fn send_no_content(
    credentials: &Credentials<'_>,
    method: reqwest::Method,
    url: &str,
    body: Option<&Value>,
) -> Result<(), BitbucketError> {
    let mut request = credentials
        .sign(http::client().request(method, url))
        .header("Accept", "application/json");
    if let Some(payload) = body {
        request = request.json(payload);
    }
    let res = request.send().await?;
    let status = res.status();
    let retry_after = failure::retry_after_of(res.headers());
    let text = res.text().await?;
    if !status.is_success() {
        return Err(error_for_status(status.as_u16(), retry_after, text));
    }
    Ok(())
}

fn read_token(
    workspace_id: &str,
    project_id: Option<&str>,
    cache: &BitbucketTokenCache,
) -> Result<String, BitbucketError> {
    integration_credentials::read_for_binding(PROVIDER, workspace_id, project_id, cache.0)?
        .ok_or_else(|| BitbucketError::NoToken(workspace_id.to_string()))
}

fn read_bound_token(
    workspace_id: &str,
    project_id: Option<&str>,
    workspace_slug: &str,
    email: &str,
    cache: &BitbucketTokenCache,
) -> Result<String, BitbucketError> {
    integration_credentials::require_bound(
        PROVIDER,
        workspace_id,
        project_id,
        &[
            BoundValue {
                key: "workspaceSlug",
                supplied: workspace_slug,
            },
            BoundValue {
                key: "email",
                supplied: email,
            },
        ],
    )?;
    read_token(workspace_id, project_id, cache)
}

#[derive(Debug, Deserialize)]
struct BitbucketHref {
    #[serde(default)]
    href: Option<String>,
}

#[derive(Debug, Default, Deserialize)]
struct BitbucketLinks {
    #[serde(default)]
    avatar: Option<BitbucketHref>,
    #[serde(default)]
    html: Option<BitbucketHref>,
}

fn href_of(link: Option<&BitbucketHref>) -> Option<String> {
    link.and_then(|value| value.href.clone())
        .filter(|value| !value.is_empty())
}

#[derive(Debug, Deserialize)]
struct BitbucketUserRaw {
    #[serde(default)]
    uuid: Option<String>,
    #[serde(default)]
    account_id: Option<String>,
    #[serde(default)]
    nickname: Option<String>,
    #[serde(default)]
    display_name: Option<String>,
    #[serde(default)]
    links: Option<BitbucketLinks>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct BitbucketUser {
    pub uuid: String,
    pub account_id: Option<String>,
    pub nickname: String,
    pub display_name: String,
    pub avatar_url: Option<String>,
}

fn map_user(raw: BitbucketUserRaw) -> BitbucketUser {
    let links = raw.links.unwrap_or_default();
    let display_name = raw.display_name.unwrap_or_default();
    let nickname = raw.nickname.unwrap_or_else(|| display_name.clone());
    BitbucketUser {
        uuid: raw.uuid.unwrap_or_default(),
        account_id: raw.account_id,
        nickname,
        display_name,
        avatar_url: href_of(links.avatar.as_ref()),
    }
}

#[derive(Debug, Deserialize)]
struct BitbucketWorkspaceRaw {
    #[serde(default)]
    uuid: Option<String>,
    #[serde(default)]
    slug: Option<String>,
    #[serde(default)]
    name: Option<String>,
    #[serde(default)]
    links: Option<BitbucketLinks>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct BitbucketWorkspace {
    pub uuid: String,
    pub slug: String,
    pub name: String,
    pub web_url: Option<String>,
}

fn map_workspace(raw: BitbucketWorkspaceRaw) -> BitbucketWorkspace {
    let links = raw.links.unwrap_or_default();
    let slug = raw.slug.unwrap_or_default();
    let name = raw.name.unwrap_or_else(|| slug.clone());
    BitbucketWorkspace {
        uuid: raw.uuid.unwrap_or_default(),
        slug,
        name,
        web_url: href_of(links.html.as_ref()),
    }
}

#[derive(Debug, Serialize)]
pub struct BitbucketConnection {
    pub user: BitbucketUser,
    pub workspace: BitbucketWorkspace,
}

#[derive(Debug, Deserialize)]
struct BitbucketNamed {
    #[serde(default)]
    name: Option<String>,
}

#[derive(Debug, Deserialize)]
struct BitbucketCommitRef {
    #[serde(default)]
    hash: Option<String>,
}

#[derive(Debug, Default, Deserialize)]
struct BitbucketEndpointRaw {
    #[serde(default)]
    branch: Option<BitbucketNamed>,
    #[serde(default)]
    commit: Option<BitbucketCommitRef>,
}

#[derive(Debug, Deserialize)]
struct BitbucketParticipantRaw {
    #[serde(default)]
    user: Option<BitbucketUserRaw>,
    #[serde(default)]
    role: Option<String>,
    #[serde(default)]
    approved: bool,
    #[serde(default)]
    state: Option<String>,
}

#[derive(Debug, Serialize)]
pub struct BitbucketParticipant {
    pub user: Option<BitbucketUser>,
    pub role: String,
    pub approved: bool,
    pub state: Option<String>,
}

fn map_participant(raw: BitbucketParticipantRaw) -> BitbucketParticipant {
    BitbucketParticipant {
        user: raw.user.map(map_user),
        role: raw.role.unwrap_or_default(),
        approved: raw.approved,
        state: raw.state,
    }
}

#[derive(Debug, Deserialize)]
struct BitbucketPullRequestRaw {
    id: u64,
    #[serde(default)]
    title: Option<String>,
    #[serde(default)]
    description: Option<String>,
    #[serde(default)]
    state: Option<String>,
    #[serde(default)]
    created_on: Option<String>,
    #[serde(default)]
    updated_on: Option<String>,
    #[serde(default)]
    source: Option<BitbucketEndpointRaw>,
    #[serde(default)]
    destination: Option<BitbucketEndpointRaw>,
    #[serde(default)]
    author: Option<BitbucketUserRaw>,
    #[serde(default)]
    reviewers: Vec<BitbucketUserRaw>,
    #[serde(default)]
    participants: Vec<BitbucketParticipantRaw>,
    #[serde(default)]
    close_source_branch: bool,
    #[serde(default)]
    merge_commit: Option<BitbucketCommitRef>,
    #[serde(default)]
    comment_count: u64,
    #[serde(default)]
    task_count: u64,
    #[serde(default)]
    links: Option<BitbucketLinks>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct BitbucketPullRequest {
    pub id: u64,
    pub title: String,
    pub description: String,
    pub state: String,
    pub request_state: RequestState,
    pub created_on: String,
    pub updated_on: String,
    pub source_branch: String,
    pub source_commit: Option<String>,
    pub destination_branch: String,
    pub destination_commit: Option<String>,
    pub author: Option<BitbucketUser>,
    pub reviewers: Vec<BitbucketUser>,
    pub participants: Vec<BitbucketParticipant>,
    pub close_source_branch: bool,
    pub merge_commit: Option<String>,
    pub comment_count: u64,
    pub task_count: u64,
    pub web_url: Option<String>,
}

fn branch_name(endpoint: Option<&BitbucketEndpointRaw>) -> String {
    endpoint
        .and_then(|value| value.branch.as_ref())
        .and_then(|branch| branch.name.clone())
        .unwrap_or_default()
}

fn commit_hash(endpoint: Option<&BitbucketEndpointRaw>) -> Option<String> {
    endpoint
        .and_then(|value| value.commit.as_ref())
        .and_then(|commit| commit.hash.clone())
}

fn request_state_of(host_state: &str) -> RequestState {
    match host_state {
        "OPEN" => RequestState::Open,
        "MERGED" => RequestState::Merged,
        "DECLINED" | "SUPERSEDED" => RequestState::Closed,
        _ => RequestState::Unknown,
    }
}

fn map_pull_request(raw: BitbucketPullRequestRaw) -> BitbucketPullRequest {
    let links = raw.links.unwrap_or_default();
    let state = raw.state.unwrap_or_default();
    BitbucketPullRequest {
        id: raw.id,
        title: raw.title.unwrap_or_default(),
        description: raw.description.unwrap_or_default(),
        request_state: request_state_of(&state),
        state,
        created_on: raw.created_on.unwrap_or_default(),
        updated_on: raw.updated_on.unwrap_or_default(),
        source_branch: branch_name(raw.source.as_ref()),
        source_commit: commit_hash(raw.source.as_ref()),
        destination_branch: branch_name(raw.destination.as_ref()),
        destination_commit: commit_hash(raw.destination.as_ref()),
        author: raw.author.map(map_user),
        reviewers: raw.reviewers.into_iter().map(map_user).collect(),
        participants: raw.participants.into_iter().map(map_participant).collect(),
        close_source_branch: raw.close_source_branch,
        merge_commit: raw.merge_commit.and_then(|commit| commit.hash),
        comment_count: raw.comment_count,
        task_count: raw.task_count,
        web_url: href_of(links.html.as_ref()),
    }
}

#[derive(Debug, Deserialize)]
struct BitbucketContentRaw {
    #[serde(default)]
    raw: Option<String>,
}

#[derive(Debug, Deserialize)]
struct BitbucketParentRaw {
    #[serde(default)]
    id: Option<u64>,
}

#[derive(Debug, Deserialize)]
struct BitbucketInlineRaw {
    #[serde(default)]
    path: Option<String>,
    #[serde(default)]
    from: Option<u64>,
    #[serde(default)]
    to: Option<u64>,
}

#[derive(Debug, Serialize)]
pub struct BitbucketInline {
    pub path: String,
    pub from: Option<u64>,
    pub to: Option<u64>,
}

#[derive(Debug, Deserialize)]
struct BitbucketCommentRaw {
    id: u64,
    #[serde(default)]
    content: Option<BitbucketContentRaw>,
    #[serde(default)]
    user: Option<BitbucketUserRaw>,
    #[serde(default)]
    created_on: Option<String>,
    #[serde(default)]
    updated_on: Option<String>,
    #[serde(default)]
    deleted: bool,
    #[serde(default)]
    parent: Option<BitbucketParentRaw>,
    #[serde(default)]
    inline: Option<BitbucketInlineRaw>,
    #[serde(default)]
    links: Option<BitbucketLinks>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct BitbucketComment {
    pub id: u64,
    pub body: String,
    pub user: Option<BitbucketUser>,
    pub created_on: String,
    pub updated_on: String,
    pub deleted: bool,
    pub parent_id: Option<u64>,
    pub inline: Option<BitbucketInline>,
    pub web_url: Option<String>,
}

fn map_comment(raw: BitbucketCommentRaw) -> BitbucketComment {
    let links = raw.links.unwrap_or_default();
    BitbucketComment {
        id: raw.id,
        body: raw
            .content
            .and_then(|content| content.raw)
            .unwrap_or_default(),
        user: raw.user.map(map_user),
        created_on: raw.created_on.unwrap_or_default(),
        updated_on: raw.updated_on.unwrap_or_default(),
        deleted: raw.deleted,
        parent_id: raw.parent.and_then(|parent| parent.id),
        inline: raw.inline.map(|inline| BitbucketInline {
            path: inline.path.unwrap_or_default(),
            from: inline.from,
            to: inline.to,
        }),
        web_url: href_of(links.html.as_ref()),
    }
}

#[derive(Debug, Deserialize)]
struct BitbucketStatusRaw {
    #[serde(default)]
    key: Option<String>,
    #[serde(default)]
    name: Option<String>,
    #[serde(default)]
    state: Option<String>,
    #[serde(default)]
    url: Option<String>,
    #[serde(default)]
    description: Option<String>,
    #[serde(default)]
    refname: Option<String>,
    #[serde(default)]
    created_on: Option<String>,
    #[serde(default)]
    updated_on: Option<String>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct BitbucketStatus {
    pub key: String,
    pub name: String,
    pub state: String,
    pub url: Option<String>,
    pub description: Option<String>,
    pub refname: Option<String>,
    pub created_on: String,
    pub updated_on: String,
}

fn map_status(raw: BitbucketStatusRaw) -> BitbucketStatus {
    let key = raw.key.unwrap_or_default();
    BitbucketStatus {
        name: raw.name.unwrap_or_else(|| key.clone()),
        key,
        state: raw.state.unwrap_or_default(),
        url: raw.url,
        description: raw.description,
        refname: raw.refname,
        created_on: raw.created_on.unwrap_or_default(),
        updated_on: raw.updated_on.unwrap_or_default(),
    }
}

#[derive(Debug, Deserialize)]
struct BitbucketMembershipRaw {
    #[serde(default)]
    user: Option<BitbucketUserRaw>,
}

fn filter_members(query: &str, members: Vec<BitbucketUser>) -> Vec<BitbucketUser> {
    let needle = query.trim().to_lowercase();
    members
        .into_iter()
        .filter(|member| !member.uuid.is_empty())
        .filter(|member| {
            needle.is_empty()
                || member.nickname.to_lowercase().contains(&needle)
                || member.display_name.to_lowercase().contains(&needle)
        })
        .collect()
}

#[derive(Debug, Default, Deserialize)]
struct BitbucketCommitAuthorRaw {
    #[serde(default)]
    raw: Option<String>,
    #[serde(default)]
    user: Option<BitbucketUserRaw>,
}

#[derive(Debug, Deserialize)]
struct BitbucketCommitRaw {
    #[serde(default)]
    hash: Option<String>,
    #[serde(default)]
    message: Option<String>,
    #[serde(default)]
    date: Option<String>,
    #[serde(default)]
    author: Option<BitbucketCommitAuthorRaw>,
}

#[derive(Debug, Serialize)]
pub struct BitbucketCommit {
    pub hash: String,
    pub message: String,
    pub date: String,
    pub author: Option<String>,
}

fn raw_author_name(raw: &str) -> Option<String> {
    let name = raw.split('<').next().unwrap_or("").trim();
    Some(name.to_string()).filter(|name| !name.is_empty())
}

fn map_commit(raw: BitbucketCommitRaw) -> BitbucketCommit {
    let author = raw.author.unwrap_or_default();
    let named = author
        .user
        .map(map_user)
        .map(|user| user.nickname)
        .filter(|name| !name.is_empty());
    BitbucketCommit {
        hash: raw.hash.unwrap_or_default(),
        message: raw
            .message
            .as_deref()
            .and_then(|text| text.lines().next())
            .unwrap_or("")
            .trim()
            .to_string(),
        date: raw.date.unwrap_or_default(),
        author: named.or_else(|| author.raw.as_deref().and_then(raw_author_name)),
    }
}

#[derive(Debug, Deserialize)]
struct BitbucketPage<T> {
    #[serde(default = "Vec::new")]
    values: Vec<T>,
    #[serde(default)]
    next: Option<String>,
}

struct Pager {
    seen: HashSet<String>,
    pages: u32,
    is_truncated: bool,
}

impl Pager {
    fn new() -> Self {
        Self {
            seen: HashSet::new(),
            pages: 0,
            is_truncated: false,
        }
    }

    fn absorb<T>(
        &mut self,
        page: BitbucketPage<T>,
        sink: &mut Vec<T>,
    ) -> Result<Option<String>, BitbucketError> {
        sink.extend(page.values);
        self.pages += 1;
        let next = page.next.filter(|value| !value.trim().is_empty());
        if self.pages >= MAX_PAGES {
            self.is_truncated = next.is_some();
            return Ok(None);
        }
        let Some(next) = next else {
            return Ok(None);
        };
        if !self.seen.insert(next.clone()) {
            return Err(BitbucketError::InvalidShape(format!(
                "bitbucket pagination looped on {next}"
            )));
        }
        Ok(Some(next))
    }
}

async fn get_json_paged<T: serde::de::DeserializeOwned>(
    credentials: &Credentials<'_>,
    first_url: &str,
) -> Result<Vec<T>, BitbucketError> {
    Ok(get_json_paged_marked(credentials, first_url)
        .await?
        .into_items(first_url))
}

async fn get_json_paged_marked<T: serde::de::DeserializeOwned>(
    credentials: &Credentials<'_>,
    first_url: &str,
) -> Result<Paged<T>, BitbucketError> {
    let mut pager = Pager::new();
    let mut collected: Vec<T> = Vec::new();
    let mut url = first_url.to_string();
    loop {
        let page: BitbucketPage<T> = get_json(credentials, &url).await?;
        let Some(next) = pager.absorb(page, &mut collected)? else {
            break;
        };
        url = next;
    }
    Ok(Paged {
        items: collected,
        is_truncated: pager.is_truncated,
    })
}

fn first_matching_branch(
    values: Vec<BitbucketPullRequestRaw>,
    branch: &str,
) -> Option<BitbucketPullRequestRaw> {
    let wanted = branch.trim();
    values
        .into_iter()
        .filter(|raw| branch_name(raw.source.as_ref()) == wanted)
        .max_by_key(|raw| {
            (
                raw.state.as_deref() == Some("OPEN"),
                raw.updated_on.clone().unwrap_or_default(),
            )
        })
}

struct BitbucketWrite {
    method: reqwest::Method,
    url: String,
    body: Option<Value>,
}

fn approve_url(base: &str, workspace: &str, repo: &str, id: u64) -> String {
    format!("{}/approve", pull_request_path(base, workspace, repo, id))
}

fn request_changes_url(base: &str, workspace: &str, repo: &str, id: u64) -> String {
    format!(
        "{}/request-changes",
        pull_request_path(base, workspace, repo, id)
    )
}

fn approve_write(base: &str, workspace: &str, repo: &str, id: u64) -> BitbucketWrite {
    BitbucketWrite {
        method: reqwest::Method::POST,
        url: approve_url(base, workspace, repo, id),
        body: Some(Value::Object(serde_json::Map::new())),
    }
}

fn unapprove_write(base: &str, workspace: &str, repo: &str, id: u64) -> BitbucketWrite {
    BitbucketWrite {
        method: reqwest::Method::DELETE,
        url: approve_url(base, workspace, repo, id),
        body: None,
    }
}

fn request_changes_write(base: &str, workspace: &str, repo: &str, id: u64) -> BitbucketWrite {
    BitbucketWrite {
        method: reqwest::Method::POST,
        url: request_changes_url(base, workspace, repo, id),
        body: Some(Value::Object(serde_json::Map::new())),
    }
}

fn unrequest_changes_write(base: &str, workspace: &str, repo: &str, id: u64) -> BitbucketWrite {
    BitbucketWrite {
        method: reqwest::Method::DELETE,
        url: request_changes_url(base, workspace, repo, id),
        body: None,
    }
}

fn decline_write(base: &str, workspace: &str, repo: &str, id: u64) -> BitbucketWrite {
    BitbucketWrite {
        method: reqwest::Method::POST,
        url: format!("{}/decline", pull_request_path(base, workspace, repo, id)),
        body: Some(Value::Object(serde_json::Map::new())),
    }
}

const MERGE_STRATEGIES: [&str; 3] = ["merge_commit", "squash", "rebase_merge"];

fn merge_strategy_of(strategy: Option<&str>) -> Result<Option<&'static str>, BitbucketError> {
    let Some(raw) = strategy.map(str::trim).filter(|value| !value.is_empty()) else {
        return Ok(None);
    };
    MERGE_STRATEGIES
        .iter()
        .find(|known| **known == raw)
        .map(|known| Some(*known))
        .ok_or_else(|| {
            BitbucketError::InvalidInput(format!(
                "{raw} is not a bitbucket merge strategy, use one of {}",
                MERGE_STRATEGIES.join(", ")
            ))
        })
}

const MIN_PINNED_HEAD_LEN: usize = 7;

fn head_matches(expected: &str, actual: &str) -> bool {
    let expected = expected.trim().to_lowercase();
    let actual = actual.trim().to_lowercase();
    let mut pair = [expected, actual];
    pair.sort_by_key(String::len);
    let [short, long] = pair;
    short.len() >= MIN_PINNED_HEAD_LEN && long.starts_with(short.as_str())
}

fn guard_head(expected: Option<&str>, current: Option<&str>) -> Result<(), BitbucketError> {
    let Some(expected) = expected.map(str::trim).filter(|value| !value.is_empty()) else {
        return Ok(());
    };
    let Some(current) = current else {
        return Err(BitbucketError::StaleHead(format!(
            "bitbucket did not report the source commit, the reviewed {expected} cannot be confirmed"
        )));
    };
    if head_matches(expected, current) {
        return Ok(());
    }
    Err(BitbucketError::StaleHead(format!(
        "reviewed {expected}, the pull request is now at {current}"
    )))
}

fn merge_write(
    base: &str,
    workspace: &str,
    repo: &str,
    id: u64,
    close_source_branch: Option<bool>,
    message: Option<&str>,
    merge_strategy: Option<&str>,
) -> Result<BitbucketWrite, BitbucketError> {
    let strategy = merge_strategy_of(merge_strategy)?;
    let mut body = serde_json::Map::new();
    if let Some(flag) = close_source_branch {
        body.insert("close_source_branch".to_string(), Value::Bool(flag));
    }
    if let Some(text) = message.map(str::trim).filter(|text| !text.is_empty()) {
        body.insert("message".to_string(), Value::String(text.to_string()));
    }
    if let Some(name) = strategy {
        body.insert(
            "merge_strategy".to_string(),
            Value::String(name.to_string()),
        );
    }
    Ok(BitbucketWrite {
        method: reqwest::Method::POST,
        url: format!("{}/merge", pull_request_path(base, workspace, repo, id)),
        body: Some(Value::Object(body)),
    })
}

fn update_write(
    base: &str,
    workspace: &str,
    repo: &str,
    id: u64,
    title: Option<&str>,
    description: Option<&str>,
    reviewer_uuids: Option<&[String]>,
) -> Result<BitbucketWrite, BitbucketError> {
    let mut body = serde_json::Map::new();
    if let Some(text) = title {
        body.insert("title".to_string(), Value::String(text.to_string()));
    }
    if let Some(text) = description {
        body.insert("description".to_string(), Value::String(text.to_string()));
    }
    if let Some(uuids) = reviewer_uuids {
        let reviewers: Vec<Value> = uuids
            .iter()
            .map(|uuid| serde_json::json!({ "uuid": uuid }))
            .collect();
        body.insert("reviewers".to_string(), Value::Array(reviewers));
    }
    if body.is_empty() {
        return Err(BitbucketError::InvalidInput(
            "a pull request update needs a title, a description or reviewers".to_string(),
        ));
    }
    Ok(BitbucketWrite {
        method: reqwest::Method::PUT,
        url: pull_request_path(base, workspace, repo, id),
        body: Some(Value::Object(body)),
    })
}

fn comment_write(base: &str, workspace: &str, repo: &str, id: u64, text: &str) -> BitbucketWrite {
    BitbucketWrite {
        method: reqwest::Method::POST,
        url: format!("{}/comments", pull_request_path(base, workspace, repo, id)),
        body: Some(serde_json::json!({ "content": { "raw": text } })),
    }
}

fn reply_write(
    base: &str,
    workspace: &str,
    repo: &str,
    id: u64,
    parent_id: u64,
    text: &str,
) -> BitbucketWrite {
    BitbucketWrite {
        method: reqwest::Method::POST,
        url: format!("{}/comments", pull_request_path(base, workspace, repo, id)),
        body: Some(serde_json::json!({
            "content": { "raw": text },
            "parent": { "id": parent_id }
        })),
    }
}

#[tauri::command]
pub async fn bitbucket_validate_connection(
    credential_id: String,
    workspace_slug: String,
    email: String,
    api_token: Option<String>,
    cache: State<'_, BitbucketTokenCache>,
) -> Result<BitbucketConnection, BitbucketError> {
    let api_token =
        integration_credentials::secret_to_verify(PROVIDER, &credential_id, api_token, cache.0)?;
    let credentials = Credentials {
        email: &email,
        token: &api_token,
    };
    let user_raw: BitbucketUserRaw = get_json(&credentials, &current_user_url(API_BASE)).await?;
    let workspace_raw: Option<BitbucketWorkspaceRaw> =
        get_json_optional(&credentials, &workspace_url(API_BASE, &workspace_slug)).await?;
    let Some(workspace_raw) = workspace_raw else {
        return Err(BitbucketError::NotFound(format!(
            "the credentials are valid but no bitbucket workspace answers to the slug {}. the slug is the segment right after bitbucket.org in your repository url, not your display name",
            workspace_slug.trim()
        )));
    };
    Ok(BitbucketConnection {
        user: map_user(user_raw),
        workspace: map_workspace(workspace_raw),
    })
}

#[tauri::command]
pub async fn bitbucket_connect(
    credential_id: String,
    api_token: Option<String>,
    cache: State<'_, BitbucketTokenCache>,
) -> Result<(), BitbucketError> {
    let api_token =
        integration_credentials::secret_to_verify(PROVIDER, &credential_id, api_token, cache.0)?;
    integration_credentials::store_secret(&credential_id, &api_token, cache.0)?;
    Ok(())
}

#[tauri::command]
pub async fn bitbucket_list_pull_requests(
    workspace_id: String,
    project_id: Option<String>,
    workspace_slug: String,
    repo_slug: String,
    email: String,
    state: Option<String>,
    cache: State<'_, BitbucketTokenCache>,
) -> Result<Vec<BitbucketPullRequest>, BitbucketError> {
    let token = read_bound_token(
        &workspace_id,
        project_id.as_deref(),
        &workspace_slug,
        &email,
        &cache,
    )?;
    let credentials = Credentials {
        email: &email,
        token: &token,
    };
    let url = pull_requests_url(API_BASE, &workspace_slug, &repo_slug, state.as_deref());
    let raw: Vec<BitbucketPullRequestRaw> = get_json_paged(&credentials, &url).await?;
    Ok(raw.into_iter().map(map_pull_request).collect())
}

#[tauri::command]
pub async fn bitbucket_get_pull_request(
    workspace_id: String,
    project_id: Option<String>,
    workspace_slug: String,
    repo_slug: String,
    email: String,
    pull_request_id: u64,
    cache: State<'_, BitbucketTokenCache>,
) -> Result<BitbucketPullRequest, BitbucketError> {
    let token = read_bound_token(
        &workspace_id,
        project_id.as_deref(),
        &workspace_slug,
        &email,
        &cache,
    )?;
    let credentials = Credentials {
        email: &email,
        token: &token,
    };
    let url = pull_request_path(API_BASE, &workspace_slug, &repo_slug, pull_request_id);
    let raw: BitbucketPullRequestRaw = get_json(&credentials, &url).await?;
    Ok(map_pull_request(raw))
}

#[tauri::command]
pub async fn bitbucket_pull_request_diff(
    workspace_id: String,
    project_id: Option<String>,
    workspace_slug: String,
    repo_slug: String,
    email: String,
    pull_request_id: u64,
    cache: State<'_, BitbucketTokenCache>,
) -> Result<String, BitbucketError> {
    let token = read_bound_token(
        &workspace_id,
        project_id.as_deref(),
        &workspace_slug,
        &email,
        &cache,
    )?;
    let credentials = Credentials {
        email: &email,
        token: &token,
    };
    let url = pull_request_diff_url(API_BASE, &workspace_slug, &repo_slug, pull_request_id);
    get_text(&credentials, &url).await
}

#[tauri::command]
pub async fn bitbucket_list_pull_request_comments(
    workspace_id: String,
    project_id: Option<String>,
    workspace_slug: String,
    repo_slug: String,
    email: String,
    pull_request_id: u64,
    cache: State<'_, BitbucketTokenCache>,
) -> Result<Vec<BitbucketComment>, BitbucketError> {
    let token = read_bound_token(
        &workspace_id,
        project_id.as_deref(),
        &workspace_slug,
        &email,
        &cache,
    )?;
    let credentials = Credentials {
        email: &email,
        token: &token,
    };
    let url = pull_request_comments_url(API_BASE, &workspace_slug, &repo_slug, pull_request_id);
    let raw: Vec<BitbucketCommentRaw> = get_json_paged(&credentials, &url).await?;
    Ok(raw.into_iter().map(map_comment).collect())
}

#[tauri::command]
pub async fn bitbucket_list_pull_request_statuses(
    workspace_id: String,
    project_id: Option<String>,
    workspace_slug: String,
    repo_slug: String,
    email: String,
    pull_request_id: u64,
    cache: State<'_, BitbucketTokenCache>,
) -> Result<Vec<BitbucketStatus>, BitbucketError> {
    let token = read_bound_token(
        &workspace_id,
        project_id.as_deref(),
        &workspace_slug,
        &email,
        &cache,
    )?;
    let credentials = Credentials {
        email: &email,
        token: &token,
    };
    let url = pull_request_statuses_url(API_BASE, &workspace_slug, &repo_slug, pull_request_id);
    let raw: Vec<BitbucketStatusRaw> = get_json_paged(&credentials, &url).await?;
    Ok(raw.into_iter().map(map_status).collect())
}

#[tauri::command]
pub async fn bitbucket_pull_request_for_branch(
    workspace_id: String,
    project_id: Option<String>,
    workspace_slug: String,
    repo_slug: String,
    email: String,
    source_branch: String,
    cache: State<'_, BitbucketTokenCache>,
) -> Result<Option<BitbucketPullRequest>, BitbucketError> {
    let token = read_bound_token(
        &workspace_id,
        project_id.as_deref(),
        &workspace_slug,
        &email,
        &cache,
    )?;
    let credentials = Credentials {
        email: &email,
        token: &token,
    };
    let url = pull_requests_for_branch_url(API_BASE, &workspace_slug, &repo_slug, &source_branch);
    let raw: Vec<BitbucketPullRequestRaw> = get_json_paged(&credentials, &url).await?;
    Ok(first_matching_branch(raw, &source_branch).map(map_pull_request))
}

#[tauri::command]
pub async fn bitbucket_approve_pull_request(
    workspace_id: String,
    project_id: Option<String>,
    workspace_slug: String,
    repo_slug: String,
    email: String,
    pull_request_id: u64,
    cache: State<'_, BitbucketTokenCache>,
) -> Result<BitbucketParticipant, BitbucketError> {
    let token = read_bound_token(
        &workspace_id,
        project_id.as_deref(),
        &workspace_slug,
        &email,
        &cache,
    )?;
    let credentials = Credentials {
        email: &email,
        token: &token,
    };
    let write = approve_write(API_BASE, &workspace_slug, &repo_slug, pull_request_id);
    let raw: BitbucketParticipantRaw =
        send_json(&credentials, write.method, &write.url, write.body.as_ref()).await?;
    Ok(map_participant(raw))
}

#[tauri::command]
pub async fn bitbucket_unapprove_pull_request(
    workspace_id: String,
    project_id: Option<String>,
    workspace_slug: String,
    repo_slug: String,
    email: String,
    pull_request_id: u64,
    cache: State<'_, BitbucketTokenCache>,
) -> Result<(), BitbucketError> {
    let token = read_bound_token(
        &workspace_id,
        project_id.as_deref(),
        &workspace_slug,
        &email,
        &cache,
    )?;
    let credentials = Credentials {
        email: &email,
        token: &token,
    };
    let write = unapprove_write(API_BASE, &workspace_slug, &repo_slug, pull_request_id);
    send_no_content(&credentials, write.method, &write.url, write.body.as_ref()).await
}

#[tauri::command]
pub async fn bitbucket_request_changes(
    workspace_id: String,
    project_id: Option<String>,
    workspace_slug: String,
    repo_slug: String,
    email: String,
    pull_request_id: u64,
    cache: State<'_, BitbucketTokenCache>,
) -> Result<BitbucketParticipant, BitbucketError> {
    let token = read_bound_token(
        &workspace_id,
        project_id.as_deref(),
        &workspace_slug,
        &email,
        &cache,
    )?;
    let credentials = Credentials {
        email: &email,
        token: &token,
    };
    let write = request_changes_write(API_BASE, &workspace_slug, &repo_slug, pull_request_id);
    let raw: BitbucketParticipantRaw =
        send_json(&credentials, write.method, &write.url, write.body.as_ref()).await?;
    Ok(map_participant(raw))
}

#[tauri::command]
pub async fn bitbucket_unrequest_changes(
    workspace_id: String,
    project_id: Option<String>,
    workspace_slug: String,
    repo_slug: String,
    email: String,
    pull_request_id: u64,
    cache: State<'_, BitbucketTokenCache>,
) -> Result<(), BitbucketError> {
    let token = read_bound_token(
        &workspace_id,
        project_id.as_deref(),
        &workspace_slug,
        &email,
        &cache,
    )?;
    let credentials = Credentials {
        email: &email,
        token: &token,
    };
    let write = unrequest_changes_write(API_BASE, &workspace_slug, &repo_slug, pull_request_id);
    send_no_content(&credentials, write.method, &write.url, write.body.as_ref()).await
}

#[tauri::command]
#[allow(clippy::too_many_arguments)]
pub async fn bitbucket_merge_pull_request(
    workspace_id: String,
    project_id: Option<String>,
    workspace_slug: String,
    repo_slug: String,
    email: String,
    pull_request_id: u64,
    close_source_branch: Option<bool>,
    message: Option<String>,
    merge_strategy: Option<String>,
    expected_head_sha: Option<String>,
    cache: State<'_, BitbucketTokenCache>,
) -> Result<BitbucketPullRequest, BitbucketError> {
    let write = merge_write(
        API_BASE,
        &workspace_slug,
        &repo_slug,
        pull_request_id,
        close_source_branch,
        message.as_deref(),
        merge_strategy.as_deref(),
    )?;
    let token = read_bound_token(
        &workspace_id,
        project_id.as_deref(),
        &workspace_slug,
        &email,
        &cache,
    )?;
    let credentials = Credentials {
        email: &email,
        token: &token,
    };
    if expected_head_sha
        .as_deref()
        .is_some_and(|sha| !sha.trim().is_empty())
    {
        let current: BitbucketPullRequestRaw = get_json(
            &credentials,
            &pull_request_path(API_BASE, &workspace_slug, &repo_slug, pull_request_id),
        )
        .await?;
        guard_head(
            expected_head_sha.as_deref(),
            commit_hash(current.source.as_ref()).as_deref(),
        )?;
    }
    let raw: BitbucketPullRequestRaw =
        send_json(&credentials, write.method, &write.url, write.body.as_ref()).await?;
    Ok(map_pull_request(raw))
}

#[tauri::command]
#[allow(clippy::too_many_arguments)]
pub async fn bitbucket_update_pull_request(
    workspace_id: String,
    project_id: Option<String>,
    workspace_slug: String,
    repo_slug: String,
    email: String,
    pull_request_id: u64,
    title: Option<String>,
    description: Option<String>,
    reviewer_uuids: Option<Vec<String>>,
    cache: State<'_, BitbucketTokenCache>,
) -> Result<BitbucketPullRequest, BitbucketError> {
    let write = update_write(
        API_BASE,
        &workspace_slug,
        &repo_slug,
        pull_request_id,
        title.as_deref(),
        description.as_deref(),
        reviewer_uuids.as_deref(),
    )?;
    let token = read_bound_token(
        &workspace_id,
        project_id.as_deref(),
        &workspace_slug,
        &email,
        &cache,
    )?;
    let credentials = Credentials {
        email: &email,
        token: &token,
    };
    let raw: BitbucketPullRequestRaw =
        send_json(&credentials, write.method, &write.url, write.body.as_ref()).await?;
    Ok(map_pull_request(raw))
}

#[tauri::command]
pub async fn bitbucket_search_workspace_members(
    workspace_id: String,
    project_id: Option<String>,
    workspace_slug: String,
    email: String,
    query: String,
    cache: State<'_, BitbucketTokenCache>,
) -> Result<Vec<BitbucketUser>, BitbucketError> {
    let token = read_bound_token(
        &workspace_id,
        project_id.as_deref(),
        &workspace_slug,
        &email,
        &cache,
    )?;
    let credentials = Credentials {
        email: &email,
        token: &token,
    };
    let url = workspace_members_url(API_BASE, &workspace_slug);
    let raw: Vec<BitbucketMembershipRaw> = get_json_paged(&credentials, &url).await?;
    let members = raw
        .into_iter()
        .filter_map(|membership| membership.user)
        .map(map_user)
        .collect();
    Ok(filter_members(&query, members))
}

#[tauri::command]
pub async fn bitbucket_list_pull_request_commits(
    workspace_id: String,
    project_id: Option<String>,
    workspace_slug: String,
    repo_slug: String,
    email: String,
    pull_request_id: u64,
    cache: State<'_, BitbucketTokenCache>,
) -> Result<Vec<BitbucketCommit>, BitbucketError> {
    let token = read_bound_token(
        &workspace_id,
        project_id.as_deref(),
        &workspace_slug,
        &email,
        &cache,
    )?;
    let credentials = Credentials {
        email: &email,
        token: &token,
    };
    let url = pull_request_commits_url(API_BASE, &workspace_slug, &repo_slug, pull_request_id);
    let raw: Vec<BitbucketCommitRaw> = get_json_paged(&credentials, &url).await?;
    Ok(raw.into_iter().map(map_commit).collect())
}

#[tauri::command]
pub async fn bitbucket_decline_pull_request(
    workspace_id: String,
    project_id: Option<String>,
    workspace_slug: String,
    repo_slug: String,
    email: String,
    pull_request_id: u64,
    cache: State<'_, BitbucketTokenCache>,
) -> Result<BitbucketPullRequest, BitbucketError> {
    let token = read_bound_token(
        &workspace_id,
        project_id.as_deref(),
        &workspace_slug,
        &email,
        &cache,
    )?;
    let credentials = Credentials {
        email: &email,
        token: &token,
    };
    let write = decline_write(API_BASE, &workspace_slug, &repo_slug, pull_request_id);
    let raw: BitbucketPullRequestRaw =
        send_json(&credentials, write.method, &write.url, write.body.as_ref()).await?;
    Ok(map_pull_request(raw))
}

#[tauri::command]
#[allow(clippy::too_many_arguments)]
pub async fn bitbucket_create_pull_request_comment(
    workspace_id: String,
    project_id: Option<String>,
    workspace_slug: String,
    repo_slug: String,
    email: String,
    pull_request_id: u64,
    body: String,
    cache: State<'_, BitbucketTokenCache>,
) -> Result<BitbucketComment, BitbucketError> {
    let token = read_bound_token(
        &workspace_id,
        project_id.as_deref(),
        &workspace_slug,
        &email,
        &cache,
    )?;
    let credentials = Credentials {
        email: &email,
        token: &token,
    };
    let write = comment_write(
        API_BASE,
        &workspace_slug,
        &repo_slug,
        pull_request_id,
        &body,
    );
    let raw: BitbucketCommentRaw =
        send_json(&credentials, write.method, &write.url, write.body.as_ref()).await?;
    Ok(map_comment(raw))
}

#[tauri::command]
#[allow(clippy::too_many_arguments)]
pub async fn bitbucket_reply_to_pull_request_comment(
    workspace_id: String,
    project_id: Option<String>,
    workspace_slug: String,
    repo_slug: String,
    email: String,
    pull_request_id: u64,
    parent_comment_id: u64,
    body: String,
    cache: State<'_, BitbucketTokenCache>,
) -> Result<BitbucketComment, BitbucketError> {
    let token = read_bound_token(
        &workspace_id,
        project_id.as_deref(),
        &workspace_slug,
        &email,
        &cache,
    )?;
    let credentials = Credentials {
        email: &email,
        token: &token,
    };
    let write = reply_write(
        API_BASE,
        &workspace_slug,
        &repo_slug,
        pull_request_id,
        parent_comment_id,
        &body,
    );
    let raw: BitbucketCommentRaw =
        send_json(&credentials, write.method, &write.url, write.body.as_ref()).await?;
    Ok(map_comment(raw))
}

#[cfg(test)]
mod wire_shape;

#[cfg(test)]
mod tests {
    use super::*;

    const BASE: &str = "https://api.bitbucket.org/2.0";

    fn pr_page(next: Option<&str>, ids: &[u64]) -> BitbucketPage<BitbucketPullRequestRaw> {
        let values: Vec<Value> = ids
            .iter()
            .map(|id| serde_json::json!({ "id": id }))
            .collect();
        let mut envelope = serde_json::json!({
            "values": values,
            "page": 1,
            "pagelen": 50,
            "size": 120
        });
        if let Some(url) = next {
            envelope["next"] = Value::String(url.to_string());
        }
        serde_json::from_value(envelope).unwrap()
    }

    #[test]
    fn error_kind_maps_each_variant() {
        assert_eq!(
            BitbucketError::Http {
                status: 500,
                body: "x".into()
            }
            .kind(),
            "http"
        );
        assert_eq!(BitbucketError::Auth("x".into()).kind(), "auth");
        assert_eq!(BitbucketError::Forbidden("x".into()).kind(), "forbidden");
        assert_eq!(
            BitbucketError::InvalidInput("x".into()).kind(),
            "invalid_input"
        );
        assert_eq!(BitbucketError::NotFound("x".into()).kind(), "not_found");
        assert_eq!(BitbucketError::InvalidShape("x".into()).kind(), "shape");
        assert_eq!(BitbucketError::NoToken("ws".into()).kind(), "no_token");
        assert_eq!(BitbucketError::StaleHead("x".into()).kind(), "stale_head");
    }

    #[test]
    fn error_for_status_names_both_credential_schemes_on_a_401() {
        let err = error_for_status(
            401,
            None,
            r#"{"type":"error","error":{"message":"Access token expired."}}"#.into(),
        );
        let BitbucketError::Auth(detail) = err else {
            panic!("expected an auth error");
        };
        assert!(detail.contains("api token"));
        assert!(detail.contains("api token with scopes"));
        assert!(detail.contains("Access token expired."));
    }

    #[test]
    fn error_for_status_maps_403_to_forbidden_and_404_to_not_found() {
        assert!(matches!(
            error_for_status(401, None, "{}".into()),
            BitbucketError::Auth(_)
        ));
        let forbidden = error_for_status(
            403,
            None,
            r#"{"type":"error","error":{"message":"Your credentials lack one or more required privilege scopes.","detail":{"required":["pullrequest:write"]}}}"#.into(),
        );
        let BitbucketError::Forbidden(detail) = forbidden else {
            panic!("expected a forbidden error");
        };
        assert!(detail.contains("api token"));
        let err = error_for_status(
            404,
            None,
            r#"{"type":"error","error":{"message":"Repository not found"}}"#.into(),
        );
        assert!(matches!(err, BitbucketError::NotFound(ref m) if m == "Repository not found"));
    }

    #[test]
    fn error_for_status_keeps_a_400_as_http_with_the_raw_body() {
        let err = error_for_status(400, None, r#"{"error":{"message":"bad"}}"#.into());
        assert!(matches!(err, BitbucketError::Http { status: 400, .. }));
    }

    #[test]
    fn error_message_joins_the_message_and_the_detail() {
        let body =
            r#"{"type":"error","error":{"message":"Merge failed","detail":"branch is behind"}}"#;
        assert_eq!(
            error_message(body),
            Some("Merge failed: branch is behind".to_string())
        );
    }

    #[test]
    fn error_message_is_none_for_a_non_json_body() {
        assert!(error_message("<html>bad gateway</html>").is_none());
    }

    #[test]
    fn repo_path_percent_encodes_both_slugs() {
        assert_eq!(
            repo_path(BASE, "goodboy", "desktop-app"),
            "https://api.bitbucket.org/2.0/repositories/goodboy/desktop-app"
        );
        assert!(repo_path(BASE, "my team", "a/b").ends_with("/repositories/my%20team/a%2Fb"));
    }

    #[test]
    fn workspace_and_user_urls_target_the_two_validation_probes() {
        assert_eq!(
            workspace_url(BASE, "goodboy"),
            "https://api.bitbucket.org/2.0/workspaces/goodboy"
        );
        assert_eq!(current_user_url(BASE), "https://api.bitbucket.org/2.0/user");
    }

    #[test]
    fn pull_request_path_appends_the_numeric_id() {
        assert_eq!(
            pull_request_path(BASE, "goodboy", "desktop", 42),
            "https://api.bitbucket.org/2.0/repositories/goodboy/desktop/pullrequests/42"
        );
    }

    #[test]
    fn pull_requests_url_defaults_to_open_and_honours_an_explicit_state() {
        assert_eq!(
            pull_requests_url(BASE, "goodboy", "desktop", None),
            "https://api.bitbucket.org/2.0/repositories/goodboy/desktop/pullrequests?state=OPEN&pagelen=50"
        );
        assert!(
            pull_requests_url(BASE, "goodboy", "desktop", Some("merged"))
                .contains("?state=MERGED&")
        );
        assert!(pull_requests_url(BASE, "goodboy", "desktop", Some("  ")).contains("?state=OPEN&"));
    }

    #[test]
    fn pull_requests_for_branch_url_quotes_and_encodes_the_branch_query() {
        let url = pull_requests_for_branch_url(BASE, "goodboy", "desktop", " ak/feat-x ");
        assert!(url.starts_with(
            "https://api.bitbucket.org/2.0/repositories/goodboy/desktop/pullrequests?state=OPEN&state=MERGED&state=DECLINED&state=SUPERSEDED&sort=-updated_on&pagelen=50&q="
        ));
        assert!(url.ends_with("q=source.branch.name%3D%22ak%2Ffeat-x%22"));
    }

    #[test]
    fn diff_comments_and_statuses_urls_hang_off_the_pull_request() {
        assert_eq!(
            pull_request_diff_url(BASE, "goodboy", "desktop", 7),
            "https://api.bitbucket.org/2.0/repositories/goodboy/desktop/pullrequests/7/diff"
        );
        assert!(pull_request_comments_url(BASE, "goodboy", "desktop", 7)
            .starts_with("https://api.bitbucket.org/2.0/repositories/goodboy/desktop/pullrequests/7/comments?"));
        assert!(pull_request_statuses_url(BASE, "goodboy", "desktop", 7)
            .starts_with("https://api.bitbucket.org/2.0/repositories/goodboy/desktop/pullrequests/7/statuses?"));
    }

    fn body_of(write: &BitbucketWrite) -> &Value {
        write.body.as_ref().expect("the write carries a body")
    }

    #[test]
    fn approve_write_posts_to_the_approve_sub_resource_with_an_empty_body() {
        let write = approve_write(BASE, "goodboy", "desktop", 12);
        assert_eq!(write.method, reqwest::Method::POST);
        assert_eq!(
            write.url,
            "https://api.bitbucket.org/2.0/repositories/goodboy/desktop/pullrequests/12/approve"
        );
        assert_eq!(*body_of(&write), serde_json::json!({}));
    }

    #[test]
    fn unapprove_write_deletes_the_same_approve_sub_resource_without_a_body() {
        let write = unapprove_write(BASE, "goodboy", "desktop", 12);
        assert_eq!(write.method, reqwest::Method::DELETE);
        assert_eq!(write.url, approve_write(BASE, "goodboy", "desktop", 12).url);
        assert!(write.body.is_none());
    }

    #[test]
    fn request_changes_write_uses_the_hyphenated_sub_resource() {
        let write = request_changes_write(BASE, "goodboy", "desktop", 12);
        assert_eq!(write.method, reqwest::Method::POST);
        assert_eq!(
            write.url,
            "https://api.bitbucket.org/2.0/repositories/goodboy/desktop/pullrequests/12/request-changes"
        );
        assert_eq!(*body_of(&write), serde_json::json!({}));
    }

    #[test]
    fn unrequest_changes_write_deletes_the_same_sub_resource_without_a_body() {
        let write = unrequest_changes_write(BASE, "goodboy", "desktop", 12);
        assert_eq!(write.method, reqwest::Method::DELETE);
        assert_eq!(
            write.url,
            request_changes_write(BASE, "goodboy", "desktop", 12).url
        );
        assert!(write.body.is_none());
    }

    #[test]
    fn decline_write_targets_the_decline_sub_resource() {
        let write = decline_write(BASE, "goodboy", "desktop", 3);
        assert_eq!(write.method, reqwest::Method::POST);
        assert_eq!(
            write.url,
            "https://api.bitbucket.org/2.0/repositories/goodboy/desktop/pullrequests/3/decline"
        );
    }

    fn merge_body(strategy: Option<&str>) -> Value {
        let write = merge_write(BASE, "goodboy", "desktop", 5, None, None, strategy).unwrap();
        body_of(&write).clone()
    }

    #[test]
    fn merge_write_without_a_strategy_sends_none() {
        let bare = merge_write(BASE, "goodboy", "desktop", 5, None, None, None).unwrap();
        assert_eq!(bare.method, reqwest::Method::POST);
        assert_eq!(
            bare.url,
            "https://api.bitbucket.org/2.0/repositories/goodboy/desktop/pullrequests/5/merge"
        );
        assert_eq!(*body_of(&bare), serde_json::json!({}));
        let blank = merge_body(Some("  "));
        assert!(blank.get("merge_strategy").is_none());
    }

    #[test]
    fn merge_write_sends_each_known_strategy() {
        for strategy in ["merge_commit", "squash", "rebase_merge"] {
            assert_eq!(merge_body(Some(strategy))["merge_strategy"], strategy);
        }
    }

    #[test]
    fn merge_write_rejects_an_unknown_strategy_before_any_request() {
        let err = merge_write(
            BASE,
            "goodboy",
            "desktop",
            5,
            None,
            None,
            Some("fast_forward"),
        )
        .err()
        .expect("an unknown strategy is refused");
        assert_eq!(err.kind(), "invalid_input");
        assert!(err.to_string().contains("fast_forward"));
    }

    #[test]
    fn merge_write_carries_only_the_options_it_was_given() {
        let with_flag =
            merge_write(BASE, "goodboy", "desktop", 5, Some(false), None, None).unwrap();
        assert_eq!(
            body_of(&with_flag)["close_source_branch"],
            Value::Bool(false)
        );
        assert!(body_of(&with_flag).get("message").is_none());
        let with_message =
            merge_write(BASE, "goodboy", "desktop", 5, None, Some(" ship it "), None).unwrap();
        assert_eq!(body_of(&with_message)["message"], "ship it");
        assert!(body_of(&with_message).get("close_source_branch").is_none());
        let blank_message =
            merge_write(BASE, "goodboy", "desktop", 5, None, Some("   "), None).unwrap();
        assert!(body_of(&blank_message).get("message").is_none());
    }

    #[test]
    fn update_write_puts_only_the_supplied_fields() {
        let title_only = update_write(
            BASE,
            "goodboy",
            "desktop",
            42,
            Some("Stop the duplicate credit"),
            None,
            None,
        )
        .unwrap();
        assert_eq!(title_only.method, reqwest::Method::PUT);
        assert_eq!(
            title_only.url,
            "https://api.bitbucket.org/2.0/repositories/goodboy/desktop/pullrequests/42"
        );
        assert_eq!(
            *body_of(&title_only),
            serde_json::json!({ "title": "Stop the duplicate credit" })
        );
        let description_only =
            update_write(BASE, "goodboy", "desktop", 42, None, Some("Why"), None).unwrap();
        assert_eq!(
            *body_of(&description_only),
            serde_json::json!({ "description": "Why" })
        );
    }

    #[test]
    fn update_write_maps_reviewer_uuids_and_an_empty_list_clears_them() {
        let uuids = vec!["{a-1}".to_string(), "{b-2}".to_string()];
        let set = update_write(BASE, "goodboy", "desktop", 42, None, None, Some(&uuids)).unwrap();
        assert_eq!(
            *body_of(&set),
            serde_json::json!({ "reviewers": [{ "uuid": "{a-1}" }, { "uuid": "{b-2}" }] })
        );
        let cleared = update_write(BASE, "goodboy", "desktop", 42, None, None, Some(&[])).unwrap();
        assert_eq!(*body_of(&cleared), serde_json::json!({ "reviewers": [] }));
    }

    #[test]
    fn update_write_rejects_an_empty_update() {
        let err = update_write(BASE, "goodboy", "desktop", 42, None, None, None)
            .err()
            .expect("an empty update is refused");
        assert_eq!(err.kind(), "invalid_input");
    }

    #[test]
    fn members_and_commits_urls_hang_off_the_workspace_and_the_pull_request() {
        assert_eq!(
            workspace_members_url(BASE, "goodboy"),
            "https://api.bitbucket.org/2.0/workspaces/goodboy/members?pagelen=50"
        );
        assert_eq!(
            pull_request_commits_url(BASE, "goodboy", "desktop", 42),
            "https://api.bitbucket.org/2.0/repositories/goodboy/desktop/pullrequests/42/commits?pagelen=50"
        );
    }

    fn members_fixture() -> Vec<BitbucketUser> {
        let page: BitbucketPage<BitbucketMembershipRaw> = serde_json::from_str(
            r#"{ "values": [
                { "type": "workspace_membership",
                  "user": { "type": "user", "uuid": "{u-nadia}", "account_id": "70121:aa",
                            "nickname": "nadia-p", "display_name": "Nadia Petrova",
                            "links": { "avatar": { "href": "https://avatar.example/nadia" } } },
                  "workspace": { "slug": "harborline" } },
                { "type": "workspace_membership",
                  "user": { "type": "user", "uuid": "{u-kenji}", "nickname": "kenji-w",
                            "display_name": "Kenji Watanabe" } },
                { "type": "workspace_membership", "user": null }
            ], "pagelen": 50, "size": 3, "page": 1 }"#,
        )
        .unwrap();
        page.values
            .into_iter()
            .filter_map(|membership| membership.user)
            .map(map_user)
            .collect()
    }

    #[test]
    fn workspace_members_deserialize_from_the_membership_envelope() {
        let members = members_fixture();
        assert_eq!(members.len(), 2);
        assert_eq!(members[0].uuid, "{u-nadia}");
        assert_eq!(members[0].nickname, "nadia-p");
        assert_eq!(
            members[0].avatar_url.as_deref(),
            Some("https://avatar.example/nadia")
        );
    }

    #[test]
    fn filter_members_matches_nickname_or_display_name_case_insensitively() {
        assert_eq!(filter_members("NADIA", members_fixture()).len(), 1);
        assert_eq!(
            filter_members("watanabe", members_fixture())[0].uuid,
            "{u-kenji}"
        );
        assert_eq!(filter_members("  ", members_fixture()).len(), 2);
        assert!(filter_members("zed", members_fixture()).is_empty());
    }

    #[test]
    fn commits_deserialize_with_the_first_message_line_and_the_author() {
        let page: BitbucketPage<BitbucketCommitRaw> = serde_json::from_str(
            r#"{ "values": [
                { "hash": "6c20f48a9e1b", "date": "2026-10-03T12:00:00+00:00",
                  "message": "Key the credit guard on the event id\n\nLonger body.\n",
                  "author": { "raw": "Nadia Petrova <nadia@harborline.test>",
                              "user": { "uuid": "{u-nadia}", "nickname": "nadia-p",
                                        "display_name": "Nadia Petrova" } } },
                { "hash": "a41c9e2b7d3f", "date": "2026-10-04T08:00:00+00:00",
                  "message": "Drop the seenEvents read",
                  "author": { "raw": "Kenji Watanabe <kenji@harborline.test>" } },
                { "hash": "f00" }
            ], "pagelen": 50 }"#,
        )
        .unwrap();
        let commits: Vec<BitbucketCommit> = page.values.into_iter().map(map_commit).collect();
        assert_eq!(commits[0].message, "Key the credit guard on the event id");
        assert_eq!(commits[0].author.as_deref(), Some("nadia-p"));
        assert_eq!(commits[1].author.as_deref(), Some("Kenji Watanabe"));
        assert_eq!(commits[2].message, "");
        assert!(commits[2].author.is_none());
    }

    #[test]
    fn the_new_commands_are_registered_as_tauri_commands() {
        let lib = include_str!("lib.rs");
        for name in [
            "bitbucket::bitbucket_update_pull_request",
            "bitbucket::bitbucket_search_workspace_members",
            "bitbucket::bitbucket_list_pull_request_commits",
            "bitbucket::bitbucket_merge_pull_request",
        ] {
            assert!(
                lib.contains(name),
                "{name} is missing from the generate_handler block"
            );
        }
    }

    #[test]
    fn a_short_or_full_hash_of_the_reviewed_head_still_matches() {
        assert!(head_matches(
            "6c20f48a9e1d4b7a8f0c3e5d2b1a9c8e7f6d5c4b",
            "6c20f48a9e1d"
        ));
        assert!(head_matches(
            "6C20F48A9E1D",
            "6c20f48a9e1d4b7a8f0c3e5d2b1a9c8e7f6d5c4b"
        ));
        assert!(!head_matches("6c20f48a9e1d", "9f3e2d1c0b8a"));
        assert!(!head_matches("6c20", "6c20"));
    }

    #[test]
    fn an_unpinned_merge_needs_no_head_check() {
        assert!(guard_head(None, Some("9f3e2d1c0b8a")).is_ok());
        assert!(guard_head(Some("  "), None).is_ok());
    }

    #[test]
    fn a_moved_head_reads_as_stale_head() {
        assert!(guard_head(Some("6c20f48a9e1d"), Some("6c20f48a9e1d")).is_ok());
        let error = guard_head(Some("6c20f48a9e1d"), Some("9f3e2d1c0b8a")).unwrap_err();
        assert!(matches!(
            &error,
            BitbucketError::StaleHead(message)
                if message.contains("6c20f48a9e1d") && message.contains("9f3e2d1c0b8a")
        ));
        assert_eq!(error.kind(), "stale_head");
    }

    #[test]
    fn a_head_the_host_does_not_report_cannot_confirm_the_review() {
        let error = guard_head(Some("6c20f48a9e1d"), None).unwrap_err();
        assert!(matches!(error, BitbucketError::StaleHead(_)));
    }

    #[test]
    fn comment_write_nests_the_text_under_content_raw() {
        let write = comment_write(BASE, "goodboy", "desktop", 9, "looks good");
        assert_eq!(write.method, reqwest::Method::POST);
        assert_eq!(
            write.url,
            "https://api.bitbucket.org/2.0/repositories/goodboy/desktop/pullrequests/9/comments"
        );
        assert_eq!(body_of(&write)["content"]["raw"], "looks good");
        assert!(body_of(&write).get("parent").is_none());
        assert!(body_of(&write).get("body").is_none());
    }

    #[test]
    fn reply_write_adds_the_parent_id_beside_the_content() {
        let write = reply_write(BASE, "goodboy", "desktop", 9, 4242, "agreed");
        assert_eq!(write.method, reqwest::Method::POST);
        assert_eq!(
            write.url,
            "https://api.bitbucket.org/2.0/repositories/goodboy/desktop/pullrequests/9/comments"
        );
        assert_eq!(body_of(&write)["content"]["raw"], "agreed");
        assert_eq!(body_of(&write)["parent"]["id"], 4242);
    }

    #[test]
    fn only_a_404_reads_as_an_absent_resource() {
        assert!(reads_as_absent(404));
        assert!(!reads_as_absent(403));
        assert!(!reads_as_absent(401));
        assert!(!reads_as_absent(200));
        assert!(!reads_as_absent(500));
    }

    #[test]
    fn user_parses_and_falls_back_to_the_display_name_for_the_nickname() {
        let raw: BitbucketUserRaw = serde_json::from_str(
            r#"{ "uuid": "{abc}", "account_id": "acc-1", "display_name": "Amin K",
                 "links": { "avatar": { "href": "https://avatar/x.png" } } }"#,
        )
        .unwrap();
        let user = map_user(raw);
        assert_eq!(user.uuid, "{abc}");
        assert_eq!(user.account_id.as_deref(), Some("acc-1"));
        assert_eq!(user.nickname, "Amin K");
        assert_eq!(user.avatar_url.as_deref(), Some("https://avatar/x.png"));
    }

    #[test]
    fn workspace_parses_and_falls_back_to_the_slug_for_the_name() {
        let raw: BitbucketWorkspaceRaw =
            serde_json::from_str(r#"{ "uuid": "{ws}", "slug": "goodboy" }"#).unwrap();
        let workspace = map_workspace(raw);
        assert_eq!(workspace.slug, "goodboy");
        assert_eq!(workspace.name, "goodboy");
        assert!(workspace.web_url.is_none());
    }

    #[test]
    fn pull_request_parses_the_full_documented_shape() {
        let raw: BitbucketPullRequestRaw = serde_json::from_str(
            r#"{
                "id": 42,
                "title": "Ship bitbucket",
                "description": "the backend",
                "state": "OPEN",
                "created_on": "2026-08-01T09:00:00+00:00",
                "updated_on": "2026-08-02T09:00:00+00:00",
                "close_source_branch": true,
                "comment_count": 3,
                "task_count": 1,
                "source": { "branch": { "name": "ak/feat-bb" }, "commit": { "hash": "aaa111" } },
                "destination": { "branch": { "name": "main" }, "commit": { "hash": "bbb222" } },
                "author": { "uuid": "{u1}", "display_name": "Amin", "nickname": "amin" },
                "reviewers": [{ "uuid": "{u2}", "display_name": "Rev" }],
                "participants": [
                  { "role": "REVIEWER", "approved": true, "state": "approved",
                    "user": { "uuid": "{u2}", "display_name": "Rev" } }
                ],
                "links": { "html": { "href": "https://bitbucket.org/goodboy/desktop/pull-requests/42" } }
            }"#,
        )
        .unwrap();
        let pr = map_pull_request(raw);
        assert_eq!(pr.id, 42);
        assert_eq!(pr.source_branch, "ak/feat-bb");
        assert_eq!(pr.destination_branch, "main");
        assert_eq!(pr.source_commit.as_deref(), Some("aaa111"));
        assert_eq!(pr.comment_count, 3);
        assert!(pr.close_source_branch);
        assert_eq!(pr.participants.len(), 1);
        assert!(pr.participants[0].approved);
        assert_eq!(
            pr.web_url.as_deref(),
            Some("https://bitbucket.org/goodboy/desktop/pull-requests/42")
        );
    }

    #[test]
    fn pull_request_parses_when_every_optional_branch_is_absent() {
        let raw: BitbucketPullRequestRaw = serde_json::from_str(r#"{ "id": 1 }"#).unwrap();
        let pr = map_pull_request(raw);
        assert_eq!(pr.id, 1);
        assert_eq!(pr.source_branch, "");
        assert!(pr.author.is_none());
        assert!(pr.merge_commit.is_none());
        assert!(pr.web_url.is_none());
        assert!(pr.reviewers.is_empty());
    }

    #[test]
    fn a_merged_pull_request_carries_its_merge_commit_hash() {
        let raw: BitbucketPullRequestRaw = serde_json::from_str(
            r#"{ "id": 8, "state": "MERGED", "merge_commit": { "hash": "ccc333" } }"#,
        )
        .unwrap();
        let pr = map_pull_request(raw);
        assert_eq!(pr.state, "MERGED");
        assert_eq!(pr.merge_commit.as_deref(), Some("ccc333"));
    }

    #[test]
    fn comment_parses_an_inline_reply() {
        let raw: BitbucketCommentRaw = serde_json::from_str(
            r#"{
                "id": 91,
                "content": { "raw": "rename this", "markup": "markdown", "html": "<p>rename this</p>" },
                "user": { "uuid": "{u1}", "display_name": "Amin" },
                "created_on": "2026-08-01T09:00:00+00:00",
                "updated_on": "2026-08-01T09:30:00+00:00",
                "deleted": false,
                "parent": { "id": 90 },
                "inline": { "path": "src/lib.rs", "from": null, "to": 12 },
                "links": { "html": { "href": "https://bitbucket.org/c/91" } }
            }"#,
        )
        .unwrap();
        let comment = map_comment(raw);
        assert_eq!(comment.body, "rename this");
        assert_eq!(comment.parent_id, Some(90));
        let inline = comment.inline.unwrap();
        assert_eq!(inline.path, "src/lib.rs");
        assert_eq!(inline.to, Some(12));
        assert!(inline.from.is_none());
    }

    #[test]
    fn comment_parses_a_top_level_note_without_inline_or_parent() {
        let raw: BitbucketCommentRaw =
            serde_json::from_str(r#"{ "id": 5, "content": { "raw": "lgtm" } }"#).unwrap();
        let comment = map_comment(raw);
        assert_eq!(comment.id, 5);
        assert_eq!(comment.body, "lgtm");
        assert!(comment.parent_id.is_none());
        assert!(comment.inline.is_none());
        assert!(!comment.deleted);
    }

    #[test]
    fn statuses_parse_and_fall_back_to_the_key_for_the_name() {
        let raw: BitbucketPage<BitbucketStatusRaw> = serde_json::from_str(
            r#"{ "values": [
                  { "key": "PIPELINE", "name": "Pipeline #12", "state": "SUCCESSFUL",
                    "url": "https://bitbucket.org/p/12", "refname": "ak/feat-bb",
                    "created_on": "2026-08-01T09:00:00+00:00", "updated_on": "2026-08-01T09:10:00+00:00" },
                  { "key": "codecov", "state": "FAILED" }
                ], "page": 1, "pagelen": 50, "size": 2 }"#,
        )
        .unwrap();
        let statuses: Vec<BitbucketStatus> = raw.values.into_iter().map(map_status).collect();
        assert_eq!(statuses.len(), 2);
        assert_eq!(statuses[0].name, "Pipeline #12");
        assert_eq!(statuses[0].state, "SUCCESSFUL");
        assert_eq!(statuses[1].name, "codecov");
        assert!(statuses[1].url.is_none());
    }

    #[test]
    fn participant_parses_the_changes_requested_state() {
        let raw: BitbucketParticipantRaw = serde_json::from_str(
            r#"{ "role": "REVIEWER", "approved": false, "state": "changes_requested",
                 "user": { "uuid": "{u3}", "display_name": "Rev" } }"#,
        )
        .unwrap();
        let participant = map_participant(raw);
        assert_eq!(participant.role, "REVIEWER");
        assert!(!participant.approved);
        assert_eq!(participant.state.as_deref(), Some("changes_requested"));
    }

    #[test]
    fn the_page_envelope_ignores_the_counters_it_does_not_model() {
        let page = pr_page(Some("https://api.bitbucket.org/2.0/x?page=2"), &[1, 2]);
        assert_eq!(page.values.len(), 2);
        assert_eq!(
            page.next.as_deref(),
            Some("https://api.bitbucket.org/2.0/x?page=2")
        );
    }

    #[test]
    fn the_page_envelope_tolerates_a_missing_values_array() {
        let page: BitbucketPage<BitbucketPullRequestRaw> =
            serde_json::from_str(r#"{ "page": 1, "pagelen": 50, "size": 0 }"#).unwrap();
        assert!(page.values.is_empty());
        assert!(page.next.is_none());
    }

    #[test]
    fn the_pager_follows_the_absolute_next_url_and_stops_when_it_is_gone() {
        let mut pager = Pager::new();
        let mut sink: Vec<BitbucketPullRequestRaw> = Vec::new();
        let next = pager
            .absorb(
                pr_page(Some("https://api.bitbucket.org/2.0/x?page=2"), &[1]),
                &mut sink,
            )
            .unwrap();
        assert_eq!(
            next.as_deref(),
            Some("https://api.bitbucket.org/2.0/x?page=2")
        );
        let done = pager.absorb(pr_page(None, &[2, 3]), &mut sink).unwrap();
        assert!(done.is_none());
        assert_eq!(sink.len(), 3);
    }

    #[test]
    fn the_pager_bails_when_the_next_url_repeats() {
        let mut pager = Pager::new();
        let mut sink: Vec<BitbucketPullRequestRaw> = Vec::new();
        let looping = "https://api.bitbucket.org/2.0/x?page=2";
        pager
            .absorb(pr_page(Some(looping), &[1]), &mut sink)
            .unwrap();
        let err = pager
            .absorb(pr_page(Some(looping), &[1]), &mut sink)
            .unwrap_err();
        assert!(matches!(err, BitbucketError::InvalidShape(ref m) if m.contains("looped")));
    }

    #[test]
    fn the_pager_stops_at_the_page_cap_even_while_next_keeps_coming() {
        let mut pager = Pager::new();
        let mut sink: Vec<BitbucketPullRequestRaw> = Vec::new();
        for page in 0..MAX_PAGES {
            let next = format!("https://api.bitbucket.org/2.0/x?page={}", page + 2);
            let outcome = pager
                .absorb(pr_page(Some(&next), &[page as u64]), &mut sink)
                .unwrap();
            if page + 1 == MAX_PAGES {
                assert!(outcome.is_none());
            }
        }
        assert_eq!(sink.len() as u32, MAX_PAGES);
        assert!(pager.is_truncated);
    }

    #[test]
    fn the_pager_treats_a_blank_next_url_as_the_end() {
        let mut pager = Pager::new();
        let mut sink: Vec<BitbucketPullRequestRaw> = Vec::new();
        let next = pager.absorb(pr_page(Some("   "), &[1]), &mut sink).unwrap();
        assert!(next.is_none());
    }

    #[test]
    fn the_branch_lookup_rejects_a_server_side_query_that_returned_the_wrong_branch() {
        let values: Vec<BitbucketPullRequestRaw> = serde_json::from_str(
            r#"[
                { "id": 1, "source": { "branch": { "name": "ak/other" } } },
                { "id": 2, "source": { "branch": { "name": "ak/feat-bb" } } }
            ]"#,
        )
        .unwrap();
        let found = first_matching_branch(values, " ak/feat-bb ").unwrap();
        assert_eq!(found.id, 2);
    }

    #[test]
    fn the_branch_lookup_is_none_when_no_open_pull_request_matches() {
        let values: Vec<BitbucketPullRequestRaw> =
            serde_json::from_str(r#"[{ "id": 1, "source": { "branch": { "name": "main" } } }]"#)
                .unwrap();
        assert!(first_matching_branch(values, "ak/feat-bb").is_none());
    }

    #[tokio::test]
    async fn a_silent_server_times_out_on_every_request_path() {
        use crate::integrations::http::test_support::{
            assert_error_shape, silent_server, within_bound,
        };
        let server = silent_server();
        let credentials = Credentials {
            email: "dev@acme.test",
            token: "token",
        };
        let url = format!("{}/user", server.base);
        let body = serde_json::json!({});
        let (read, optional, text, write, no_content) = within_bound(async {
            tokio::join!(
                get_json::<Value>(&credentials, &url),
                get_json_optional::<Value>(&credentials, &url),
                get_text(&credentials, &url),
                send_json::<Value>(&credentials, reqwest::Method::POST, &url, Some(&body)),
                send_no_content(&credentials, reqwest::Method::DELETE, &url, None),
            )
        })
        .await;
        assert_error_shape(&read.unwrap_err(), "timeout");
        assert_error_shape(&optional.unwrap_err(), "timeout");
        assert_error_shape(&text.unwrap_err(), "timeout");
        assert_error_shape(&write.unwrap_err(), "timeout");
        assert_error_shape(&no_content.unwrap_err(), "timeout");
    }

    #[tokio::test]
    async fn a_refused_connection_keeps_the_http_kind() {
        use crate::integrations::http::test_support::{
            assert_error_shape, closed_base, within_bound,
        };
        let base = closed_base();
        let credentials = Credentials {
            email: "dev@acme.test",
            token: "token",
        };
        let error = within_bound(get_json::<Value>(&credentials, &base))
            .await
            .unwrap_err();
        assert_error_shape(&error, "http");
    }

    #[test]
    fn every_http_status_reads_as_one_failure_kind_on_the_wire() {
        for (status, kind) in [
            (401, "bad_credentials"),
            (403, "denied"),
            (404, "not_found"),
            (409, "failed"),
            (500, "failed"),
            (502, "failed"),
        ] {
            let wire = serde_json::to_value(error_for_status(status, None, "{}".into())).unwrap();
            assert_eq!(wire["failureKind"], kind, "status {status}");
            assert_eq!(wire["status"], status, "status {status}");
        }
        let network = serde_json::to_value(BitbucketError::Http {
            status: 0,
            body: "refused".into(),
        })
        .unwrap();
        assert_eq!(network["failureKind"], "network");
        let limited = serde_json::to_value(error_for_status(429, Some(9), "slow".into())).unwrap();
        assert_eq!(limited["kind"], "rate_limited");
        assert_eq!(limited["failureKind"], "rate_limited");
        assert_eq!(limited["retryAfterSeconds"], 9);
    }

    #[test]
    fn local_failures_carry_a_failure_kind_and_input_errors_carry_none() {
        let timeout = serde_json::to_value(BitbucketError::Timeout("deadline".into())).unwrap();
        assert_eq!(timeout["failureKind"], "timeout");
        let input = serde_json::to_value(BitbucketError::InvalidInput("x".into())).unwrap();
        assert!(input.get("failureKind").is_none());
    }

    #[tokio::test]
    async fn a_rate_limited_read_is_retried_and_keeps_the_retry_hint() {
        use crate::integrations::http::test_support::{
            http_response, serve_sequence, within_bound,
        };
        use crate::integrations::http::MAX_ATTEMPTS;
        let answer = http_response(
            "429 Too Many Requests",
            &[("Retry-After", "0")],
            "slow down",
        );
        let (base, server) = serve_sequence(vec![answer; MAX_ATTEMPTS as usize]).await;
        let credentials = Credentials {
            email: "nadia@harborline.test",
            token: "token",
        };
        let error = within_bound(get_json::<Value>(&credentials, &base))
            .await
            .unwrap_err();
        assert!(matches!(
            error,
            BitbucketError::RateLimited { retry_after_seconds: Some(0), ref body } if body == "slow down"
        ));
        assert_eq!(server.await.unwrap().len(), MAX_ATTEMPTS as usize);
    }

    #[test]
    fn every_host_state_maps_to_one_request_state() {
        for (host_state, expected) in [
            ("OPEN", RequestState::Open),
            ("MERGED", RequestState::Merged),
            ("DECLINED", RequestState::Closed),
            ("SUPERSEDED", RequestState::Closed),
        ] {
            assert_eq!(request_state_of(host_state), expected, "{host_state}");
        }
    }

    #[test]
    fn a_state_the_adapter_does_not_know_stays_visible_as_unknown() {
        assert_eq!(request_state_of(""), RequestState::Unknown);
        assert_eq!(request_state_of("DRAFT"), RequestState::Unknown);
        assert_eq!(request_state_of("open"), RequestState::Unknown);
    }

    #[test]
    fn a_hostile_branch_name_cannot_close_the_query_literal() {
        let url = pull_requests_for_branch_url(BASE, "goodboy", "desktop", "a/b \" OR x = \"y");
        assert!(
            url.ends_with("q=source.branch.name%3D%22a%2Fb%20%5C%22%20OR%20x%20%3D%20%5C%22y%22")
        );
    }

    #[test]
    fn a_pager_that_reaches_the_end_exactly_at_the_cap_is_not_truncated() {
        let mut pager = Pager::new();
        let mut sink: Vec<BitbucketPullRequestRaw> = Vec::new();
        for page in 0..MAX_PAGES {
            let last = page + 1 == MAX_PAGES;
            let next = format!("https://api.bitbucket.org/2.0/x?page={}", page + 2);
            pager
                .absorb(
                    pr_page((!last).then_some(next.as_str()), &[page as u64]),
                    &mut sink,
                )
                .unwrap();
        }
        assert!(!pager.is_truncated);
    }

    #[test]
    fn a_pager_that_ends_early_is_not_truncated() {
        let mut pager = Pager::new();
        let mut sink: Vec<BitbucketPullRequestRaw> = Vec::new();
        pager.absorb(pr_page(None, &[1]), &mut sink).unwrap();
        assert!(!pager.is_truncated);
    }

    fn raw_request(id: u64, state: &str, updated_on: &str) -> BitbucketPullRequestRaw {
        serde_json::from_str(&format!(
            r#"{{ "id": {id}, "state": "{state}", "updated_on": "{updated_on}",
                 "source": {{ "branch": {{ "name": "ak/feat-bb" }} }} }}"#
        ))
        .unwrap()
    }

    #[test]
    fn the_branch_lookup_asks_for_every_state_newest_first() {
        let url = pull_requests_for_branch_url(BASE, "goodboy", "desktop", "ak/feat-bb");
        for state in ["OPEN", "MERGED", "DECLINED", "SUPERSEDED"] {
            assert!(url.contains(&format!("state={state}")), "{state}");
        }
        assert!(url.contains("sort=-updated_on"));
    }

    #[test]
    fn the_request_for_a_branch_prefers_an_open_one_then_the_newest() {
        let values = vec![
            raw_request(3, "MERGED", "2026-09-03T00:00:00Z"),
            raw_request(2, "OPEN", "2026-09-01T00:00:00Z"),
            raw_request(1, "DECLINED", "2026-09-02T00:00:00Z"),
        ];
        assert_eq!(first_matching_branch(values, "ak/feat-bb").unwrap().id, 2);
    }

    #[test]
    fn after_a_merge_the_branch_still_finds_its_request() {
        let values = vec![
            raw_request(1, "DECLINED", "2026-09-01T00:00:00Z"),
            raw_request(2, "MERGED", "2026-09-03T00:00:00Z"),
        ];
        assert_eq!(first_matching_branch(values, "ak/feat-bb").unwrap().id, 2);
    }

    #[test]
    fn two_open_requests_resolve_to_the_most_recently_updated() {
        let values = vec![
            raw_request(1, "OPEN", "2026-09-01T00:00:00Z"),
            raw_request(2, "OPEN", "2026-09-02T00:00:00Z"),
        ];
        assert_eq!(first_matching_branch(values, "ak/feat-bb").unwrap().id, 2);
    }
}
