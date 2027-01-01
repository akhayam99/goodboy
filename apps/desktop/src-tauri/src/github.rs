use std::process::Command;
use std::time::Duration;

use serde::Serialize;
use thiserror::Error;

use crate::gh_allowlist;
use crate::integration_credentials;
use crate::proc::git::GitError;
use crate::secrets;

pub(crate) mod account_proof;
pub(crate) mod create_issue;
pub(crate) mod install;
pub(crate) mod sign_in;

const GITHUB_PROVIDER: &str = "github";

const EMPTY_TOKEN_MESSAGE: &str = "Paste a personal API key first.";
const BAD_CREDENTIALS_MESSAGE: &str =
    "GitHub rejected this personal API key. Check you pasted the whole value, then try again.";
const EXPIRED_MESSAGE: &str =
    "This personal API key has expired or was revoked. Create a new one on GitHub and paste it here.";
const MISSING_SCOPE_MESSAGE: &str = "This personal API key lacks the access it needs. Recreate it with the repo scope, and authorize it for your org if SSO is on.";
const NETWORK_MESSAGE: &str = "github.com is unreachable. Check your connection, then try again.";
const CERTIFICATE_MESSAGE: &str = "The certificate github.com presented is not trusted. Check your system clock and any proxy or VPN in the way, then try again.";
const RATE_LIMIT_MESSAGE: &str =
    "GitHub is rate limiting this personal API key. Wait a few minutes, then try again.";
const UNVERIFIED_MESSAGE: &str =
    "This personal API key was not verified. Check it, then try again.";
const TIMEOUT_MESSAGE: &str =
    "The gh CLI stopped responding, so the check timed out. Check your connection, then try again.";

const GH_BIN: &str = "gh";
const GH_TIMEOUT: Duration = Duration::from_secs(60);
const GH_PROBE_TIMEOUT: Duration = Duration::from_secs(10);

const CERTIFICATE_MARKERS: &[&str] = &["x509", "certificate", "unknown authority"];

const NETWORK_MARKERS: &[&str] = &[
    "dial tcp",
    "no such host",
    "could not resolve host",
    "temporary failure in name resolution",
    "network is unreachable",
    "network is down",
    "connection refused",
    "connection reset",
    "i/o timeout",
    "tls handshake",
    "proxyconnect",
    "error connecting to",
    "check your internet connection",
    "githubstatus.com",
];

const RATE_LIMIT_MARKERS: &[&str] = &[
    "rate limit",
    "abuse detection",
    "http 429",
    "429 too many requests",
];

const EXPIRED_MARKERS: &[&str] = &["expired", "revoked", "has been deleted"];

const MISSING_SCOPE_MARKERS: &[&str] = &[
    "missing required scopes",
    "insufficient scope",
    "resource not accessible",
    "saml enforcement",
    "must grant your",
];

const BAD_CREDENTIALS_MARKERS: &[&str] = &[
    "bad credentials",
    "http 401",
    "401 unauthorized",
    "requires authentication",
    "invalid token",
    "is invalid",
];

#[derive(Debug, PartialEq, Eq)]
enum TokenFailure {
    Certificate,
    Network,
    RateLimited,
    Expired,
    MissingScope,
    BadCredentials,
    Unverified,
}

fn classify_token_failure(stderr: &str) -> TokenFailure {
    let haystack = stderr.to_lowercase();
    let matches = |markers: &[&str]| markers.iter().any(|marker| haystack.contains(marker));
    if matches(CERTIFICATE_MARKERS) {
        return TokenFailure::Certificate;
    }
    if matches(NETWORK_MARKERS) {
        return TokenFailure::Network;
    }
    if matches(RATE_LIMIT_MARKERS) {
        return TokenFailure::RateLimited;
    }
    if matches(EXPIRED_MARKERS) {
        return TokenFailure::Expired;
    }
    if matches(MISSING_SCOPE_MARKERS) {
        return TokenFailure::MissingScope;
    }
    if matches(BAD_CREDENTIALS_MARKERS) {
        return TokenFailure::BadCredentials;
    }
    TokenFailure::Unverified
}

fn token_failure_message(stderr: &str, exit_code: i32) -> String {
    match classify_token_failure(stderr) {
        TokenFailure::Certificate => CERTIFICATE_MESSAGE.to_string(),
        TokenFailure::Network => NETWORK_MESSAGE.to_string(),
        TokenFailure::RateLimited => RATE_LIMIT_MESSAGE.to_string(),
        TokenFailure::Expired => EXPIRED_MESSAGE.to_string(),
        TokenFailure::MissingScope => MISSING_SCOPE_MESSAGE.to_string(),
        TokenFailure::BadCredentials => BAD_CREDENTIALS_MESSAGE.to_string(),
        TokenFailure::Unverified => match stderr.lines().map(str::trim).find(|l| !l.is_empty()) {
            Some(detail) => format!("{UNVERIFIED_MESSAGE} gh said: {detail}"),
            None => format!("{UNVERIFIED_MESSAGE} gh exited with {exit_code}."),
        },
    }
}

fn after_gh_is_installed() -> &'static str {
    match cfg!(windows) {
        true => "try again",
        false => "restart Goodboy",
    }
}

#[derive(Debug, Error)]
pub enum GithubError {
    #[error(
        "The gh CLI is missing. Install it from cli.github.com, then {}.",
        after_gh_is_installed()
    )]
    NotFound,
    #[error("gh command failed: {0}")]
    Spawn(#[from] std::io::Error),
    #[error("secret store error: {0}")]
    Secret(#[from] secrets::SecretError),
    #[error("{0}")]
    Credential(String),
    #[error("gh validation failed: {0}")]
    Validation(String),
    #[error("{0}")]
    TokenRejected(String),
    #[error("GitHub gave no code to sign in with.")]
    SignIn,
    #[error("{}", TIMEOUT_MESSAGE)]
    Timeout,
    #[error("{0}")]
    Git(String),
    #[error("Stopped before it finished.")]
    Cancelled,
}

impl From<GitError> for GithubError {
    fn from(error: GitError) -> Self {
        match error {
            GitError::Spawn(inner) => GithubError::Spawn(inner),
            GitError::Cancelled => GithubError::Cancelled,
            other => GithubError::Git(other.to_string()),
        }
    }
}

impl GithubError {
    fn kind(&self) -> &'static str {
        match self {
            GithubError::NotFound => "gh_missing",
            GithubError::Spawn(_) => "spawn",
            GithubError::Secret(_) => "secret",
            GithubError::Credential(_) => "credential",
            GithubError::Validation(_) => "validation",
            GithubError::TokenRejected(_) => "token_rejected",
            GithubError::SignIn => "no_code",
            GithubError::Timeout => "timeout",
            GithubError::Git(_) => "git",
            GithubError::Cancelled => "cancelled",
        }
    }
}

crate::util::impl_error_serialize!(GithubError);

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct GhStatus {
    pub available: bool,
    pub mode: String,
    pub version: Option<String>,
    pub user: Option<String>,
    pub scopes: Vec<String>,
    pub scoped: bool,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct GhRunResult {
    pub stdout: String,
    pub stderr: String,
    pub exit_code: i32,
}

fn command_succeeds(cmd: Command, timeout: Duration) -> bool {
    run_with_timeout(cmd, timeout)
        .map(|res| res.exit_code == 0)
        .unwrap_or(false)
}

pub(crate) fn gh_available() -> bool {
    let mut cmd = crate::path_env::command(GH_BIN);
    cmd.arg("--version");
    command_succeeds(cmd, GH_PROBE_TIMEOUT)
}

fn run_binary(
    binary: &str,
    timeout: Duration,
    args: &[&str],
    cwd: Option<&str>,
    token: Option<&str>,
) -> Result<GhRunResult, GithubError> {
    run_binary_cancellable(binary, timeout, args, cwd, token, None)
}

fn run_binary_cancellable(
    binary: &str,
    timeout: Duration,
    args: &[&str],
    cwd: Option<&str>,
    token: Option<&str>,
    cancel_id: Option<&str>,
) -> Result<GhRunResult, GithubError> {
    let mut cmd = crate::path_env::command(binary);
    cmd.args(args);
    if let Some(dir) = cwd {
        if !dir.is_empty() {
            cmd.current_dir(dir);
        }
    }
    if let Some(t) = token {
        if !t.is_empty() {
            cmd.env("GH_TOKEN", t);
            cmd.env("GITHUB_TOKEN", t);
        }
    }
    match run_with_timeout_cancellable(cmd, timeout, cancel_id) {
        Err(GithubError::Spawn(err)) if err.kind() == std::io::ErrorKind::NotFound => {
            Err(GithubError::NotFound)
        }
        outcome => outcome,
    }
}

pub(crate) fn run_gh(
    args: &[&str],
    cwd: Option<&str>,
    token: Option<&str>,
) -> Result<GhRunResult, GithubError> {
    run_binary(GH_BIN, GH_TIMEOUT, args, cwd, token)
}

fn run_with_timeout(cmd: Command, timeout: Duration) -> Result<GhRunResult, GithubError> {
    run_with_timeout_cancellable(cmd, timeout, None)
}

fn run_with_timeout_cancellable(
    cmd: Command,
    timeout: Duration,
    cancel_id: Option<&str>,
) -> Result<GhRunResult, GithubError> {
    match crate::proc::git::run_cancellable(cmd, timeout, cancel_id) {
        Ok(output) => Ok(GhRunResult {
            stdout: String::from_utf8_lossy(&output.stdout).to_string(),
            stderr: String::from_utf8_lossy(&output.stderr).to_string(),
            exit_code: output.status.code().unwrap_or(-1),
        }),
        Err(crate::proc::git::GitError::Timeout { .. }) => Err(GithubError::Timeout),
        Err(crate::proc::git::GitError::Cancelled) => Err(GithubError::Cancelled),
        Err(crate::proc::git::GitError::Spawn(error)) => Err(GithubError::Spawn(error)),
        Err(other) => Err(GithubError::Spawn(std::io::Error::other(other))),
    }
}

fn parse_version(stdout: &str) -> Option<String> {
    stdout
        .lines()
        .find_map(|l| l.strip_prefix("gh version "))
        .and_then(|rest| rest.split_whitespace().next().map(|s| s.to_string()))
}

fn read_token_with<F, G>(
    workspace_id: Option<&str>,
    project_id: Option<&str>,
    mut read_binding: F,
    mut read_global: G,
) -> Result<Option<String>, integration_credentials::IntegrationCredentialError>
where
    F: FnMut(
        &str,
        Option<&str>,
    ) -> Result<Option<String>, integration_credentials::IntegrationCredentialError>,
    G: FnMut() -> Result<Option<String>, integration_credentials::IntegrationCredentialError>,
{
    if let Some(workspace_id) = workspace_id.filter(|id| !id.is_empty()) {
        return read_binding(workspace_id, project_id.filter(|id| !id.is_empty()));
    }
    read_global()
}

pub(crate) fn read_token(
    workspace_id: Option<&str>,
    project_id: Option<&str>,
) -> Result<Option<String>, GithubError> {
    let cache = integration_credentials::shared_cache();
    read_token_with(
        workspace_id,
        project_id,
        |workspace_id, project_id| {
            integration_credentials::read_for_binding(
                GITHUB_PROVIDER,
                workspace_id,
                project_id,
                cache,
            )
        },
        || integration_credentials::read_global(GITHUB_PROVIDER, cache),
    )
    .map_err(|error| GithubError::Credential(error.to_string()))
}

pub(crate) fn token_for_workspace(workspace_id: Option<&str>) -> Option<String> {
    read_token(workspace_id, None)
        .ok()
        .flatten()
        .filter(|t| !t.is_empty())
}

fn absent_status() -> GhStatus {
    GhStatus {
        available: false,
        mode: "absent".to_string(),
        version: None,
        user: None,
        scopes: Vec::new(),
        scoped: false,
    }
}

fn status_blocking(workspace_id: Option<String>, project_id: Option<String>) -> GhStatus {
    let ws = workspace_id.as_deref();
    let version = match run_gh(&["--version"], None, None) {
        Ok(res) => parse_version(&res.stdout),
        Err(GithubError::NotFound) => return absent_status(),
        Err(_) => None,
    };

    let Ok(pat) = read_token(ws, project_id.as_deref()) else {
        return GhStatus {
            available: true,
            mode: "absent".to_string(),
            version,
            user: None,
            scopes: Vec::new(),
            scoped: ws
                .filter(|s| !s.is_empty())
                .map(integration_credentials::github_scoped)
                .unwrap_or(false),
        };
    };
    let token_ref = pat.as_deref();
    let scoped = ws
        .filter(|s| !s.is_empty())
        .map(integration_credentials::github_scoped)
        .unwrap_or(false);

    status_of_account(version, scoped, pat.is_some(), &|args| {
        run_gh(args, None, token_ref)
    })
}

fn status_of_account(
    version: Option<String>,
    scoped: bool,
    has_key: bool,
    ask: account_proof::Ask<'_>,
) -> GhStatus {
    let account = account_proof::signed_in(ask);
    let mode = match (&account, has_key) {
        (Some(_), true) => "pat",
        (Some(_), false) => "gh-cli",
        _ => "absent",
    };
    let (user, scopes) = account
        .map(|found| (Some(found.login), found.scopes))
        .unwrap_or_default();

    GhStatus {
        available: true,
        mode: mode.to_string(),
        version,
        user,
        scopes,
        scoped,
    }
}

#[tauri::command]
pub async fn gh_status(workspace_id: Option<String>, project_id: Option<String>) -> GhStatus {
    tauri::async_runtime::spawn_blocking(move || status_blocking(workspace_id, project_id))
        .await
        .unwrap_or_else(|_| absent_status())
}

fn validate_token_with<F>(token: &str, run: F) -> Result<(), GithubError>
where
    F: FnOnce(&str) -> Result<GhRunResult, GithubError>,
{
    if token.trim().is_empty() {
        return Err(GithubError::TokenRejected(EMPTY_TOKEN_MESSAGE.to_string()));
    }
    let res = run(token)?;
    if res.exit_code != 0 {
        return Err(GithubError::TokenRejected(token_failure_message(
            &res.stderr,
            res.exit_code,
        )));
    }
    Ok(())
}

#[tauri::command]
pub async fn gh_set_token(
    token: String,
    workspace_id: Option<String>,
) -> Result<GhStatus, GithubError> {
    tauri::async_runtime::spawn_blocking(move || {
        validate_token_with(&token, |candidate| {
            run_gh(&["api", "user", "-q", ".login"], None, Some(candidate))
        })?;
        integration_credentials::github_store_token(workspace_id.as_deref(), &token)
            .map_err(|e| GithubError::Credential(e.to_string()))?;
        Ok(status_blocking(workspace_id, None))
    })
    .await
    .map_err(|e| GithubError::Spawn(std::io::Error::other(e.to_string())))?
}

#[tauri::command]
pub async fn gh_clear_token(workspace_id: Option<String>) -> Result<(), GithubError> {
    tauri::async_runtime::spawn_blocking(move || {
        integration_credentials::github_clear_token(workspace_id.as_deref())
            .map_err(|e| GithubError::Credential(e.to_string()))
    })
    .await
    .map_err(|e| GithubError::Spawn(std::io::Error::other(e.to_string())))?
}

fn watched<T>(watch: Option<crate::proc::cancel::Watch>, work: impl FnOnce() -> T) -> T {
    let _watch = watch;
    work()
}

#[tauri::command]
pub async fn gh_run(
    state: tauri::State<'_, crate::db::Db>,
    args: Vec<String>,
    cwd: Option<String>,
    workspace_id: Option<String>,
    project_id: Option<String>,
    cancel_id: Option<String>,
) -> Result<GhRunResult, GithubError> {
    let watch = cancel_id.as_deref().map(crate::proc::cancel::watch);
    gh_allowlist::check_args(&args).map_err(GithubError::Validation)?;
    let roots = {
        let conn = state
            .0
            .lock()
            .map_err(|_| GithubError::Validation("the database is unavailable".to_string()))?;
        gh_allowlist::registered_roots(&conn)
            .map_err(|error| GithubError::Validation(error.to_string()))?
    };
    gh_allowlist::check_cwd(cwd.as_deref(), &roots).map_err(GithubError::Validation)?;
    tauri::async_runtime::spawn_blocking(move || {
        watched(watch, || {
            let token = read_token(workspace_id.as_deref(), project_id.as_deref())?;
            let arg_refs: Vec<&str> = args.iter().map(|s| s.as_str()).collect();
            run_binary_cancellable(
                GH_BIN,
                GH_TIMEOUT,
                &arg_refs,
                cwd.as_deref(),
                token.as_deref(),
                cancel_id.as_deref(),
            )
        })
    })
    .await
    .map_err(|e| GithubError::Spawn(std::io::Error::other(e.to_string())))?
}

pub(crate) fn push_args(branch: Option<&str>, sha: Option<&str>) -> Result<Vec<String>, String> {
    let branch = branch.filter(|b| !b.is_empty());
    let sha = sha.filter(|s| !s.is_empty());
    match (branch, sha) {
        (Some(b), Some(s)) => {
            if !is_commit_sha(s) {
                return Err(format!("{s} is not a commit sha"));
            }
            Ok(vec![
                "push".to_string(),
                "origin".to_string(),
                format!("{s}:refs/heads/{b}"),
            ])
        }
        (None, Some(_)) => Err("pushing one commit needs a branch".to_string()),
        (Some(b), None) => Ok(vec![
            "push".to_string(),
            "--set-upstream".to_string(),
            "origin".to_string(),
            b.to_string(),
        ]),
        (None, None) => Ok(vec!["push".to_string()]),
    }
}

#[tauri::command]
pub async fn git_push(
    cwd: String,
    branch: Option<String>,
    sha: Option<String>,
    workspace_id: Option<String>,
    project_id: Option<String>,
    cancel_id: Option<String>,
) -> Result<GhRunResult, GithubError> {
    let watch = cancel_id.as_deref().map(crate::proc::cancel::watch);
    tauri::async_runtime::spawn_blocking(move || {
        watched(watch, || {
            let token = read_token(workspace_id.as_deref(), project_id.as_deref())?;
            let owned =
                push_args(branch.as_deref(), sha.as_deref()).map_err(GithubError::Validation)?;
            let args: Vec<&str> = owned.iter().map(String::as_str).collect();
            let result = crate::remote_auth::run_git_authenticated_cancellable(
                &args,
                &cwd,
                token.as_deref(),
                None,
                cancel_id.as_deref(),
            )?;
            if result.exit_code == 0 {
                if let Some(pushed) = branch.as_deref() {
                    crate::branch_remote::ensure_upstream(std::path::Path::new(&cwd), pushed);
                }
            }
            Ok(redacted_push_result(result))
        })
    })
    .await
    .map_err(|e| GithubError::Spawn(std::io::Error::other(e.to_string())))?
}

pub(crate) fn redacted_push_result(result: GhRunResult) -> GhRunResult {
    GhRunResult {
        stdout: crate::util::redact::redact_output(&result.stdout),
        stderr: crate::util::redact::redact_output(&result.stderr),
        exit_code: result.exit_code,
    }
}

#[derive(Debug, Serialize, PartialEq, Eq)]
#[serde(tag = "kind", rename_all = "kebab-case")]
pub enum LeasePushOutcome {
    Pushed,
    Stale { message: String },
    Failed { message: String },
}

fn is_commit_sha(value: &str) -> bool {
    (7..=64).contains(&value.len()) && value.chars().all(|c| c.is_ascii_hexdigit())
}

fn checked_lease_argument(
    branch: &str,
    expected_remote_sha: Option<&str>,
) -> Result<String, String> {
    match expected_remote_sha.filter(|sha| !sha.is_empty()) {
        Some(sha) if is_commit_sha(sha) => Ok(lease_argument(branch, Some(sha))),
        Some(sha) => Err(format!("{sha} is not a commit sha")),
        None => Err("a lease push needs the commit it expects on origin".to_string()),
    }
}

pub(crate) fn lease_argument(branch: &str, expected_remote_sha: Option<&str>) -> String {
    format!(
        "--force-with-lease={}:{}",
        crate::remote::lease_ref(branch),
        expected_remote_sha.unwrap_or_default()
    )
}

const HOOK_OUTPUT_LINES: usize = 20;

fn with_hook_output(message: &str, stdout: &str) -> String {
    let redacted = crate::util::redact::redact_output(stdout);
    let lines: Vec<&str> = redacted
        .lines()
        .filter(|line| !line.trim().is_empty())
        .collect();
    if lines.is_empty() {
        return message.to_string();
    }
    let hook = lines[lines.len().saturating_sub(HOOK_OUTPUT_LINES)..].join("\n");
    format!("{hook}\n{message}")
}

pub(crate) fn lease_push_outcome(result: &GhRunResult) -> LeasePushOutcome {
    if result.exit_code == 0 {
        return LeasePushOutcome::Pushed;
    }
    let message = result.stderr.trim().to_string();
    if message.contains("stale info") || message.contains("[rejected]") {
        return LeasePushOutcome::Stale { message };
    }
    LeasePushOutcome::Failed {
        message: with_hook_output(&message, &result.stdout),
    }
}

pub(crate) fn lease_push_args(
    branch: &str,
    expected_remote_sha: Option<&str>,
    source_sha: Option<&str>,
) -> Result<Vec<String>, String> {
    if branch.trim().is_empty() {
        return Err("the branch name is empty".to_string());
    }
    let lease = checked_lease_argument(branch, expected_remote_sha)?;
    let source = match source_sha.filter(|sha| !sha.is_empty()) {
        Some(sha) if is_commit_sha(sha) => sha.to_string(),
        Some(sha) => return Err(format!("{sha} is not a commit sha")),
        None => format!("refs/heads/{branch}"),
    };
    Ok(vec![
        "push".to_string(),
        lease,
        "origin".to_string(),
        format!("{source}:refs/heads/{branch}"),
    ])
}

pub(crate) fn push_with_lease_blocking(
    cwd: &str,
    branch: &str,
    base_branches: &[String],
    expected_remote_sha: Option<&str>,
    source_sha: Option<&str>,
    token: Option<&str>,
) -> Result<LeasePushOutcome, GithubError> {
    crate::push_guard::lease_refusal(std::path::Path::new(cwd), branch, base_branches, token)
        .map_err(GithubError::Validation)?;
    let owned = lease_push_args(branch, expected_remote_sha, source_sha)
        .map_err(GithubError::Validation)?;
    let args: Vec<&str> = owned.iter().map(String::as_str).collect();
    let result = crate::remote_auth::run_git_authenticated(&args, cwd, token)?;
    if result.exit_code == 0 {
        crate::branch_remote::ensure_upstream(std::path::Path::new(cwd), branch);
    }
    Ok(lease_push_outcome(&result))
}

#[tauri::command]
pub async fn git_push_with_lease(
    db: tauri::State<'_, crate::db::Db>,
    cwd: String,
    branch: String,
    expected_remote_sha: Option<String>,
    source_sha: Option<String>,
    workspace_id: Option<String>,
    project_id: Option<String>,
) -> Result<LeasePushOutcome, GithubError> {
    let base_branches = {
        let conn =
            db.0.lock()
                .map_err(|_| GithubError::Validation("db mutex poisoned".to_string()))?;
        crate::push_guard::mount_bases(&conn, &cwd)
    };
    tauri::async_runtime::spawn_blocking(move || {
        let token = read_token(workspace_id.as_deref(), project_id.as_deref())?;
        push_with_lease_blocking(
            &cwd,
            &branch,
            &base_branches,
            expected_remote_sha.as_deref(),
            source_sha.as_deref(),
            token.as_deref(),
        )
    })
    .await
    .map_err(|e| GithubError::Spawn(std::io::Error::other(e.to_string())))?
}

#[tauri::command]
pub async fn gh_pr_diff(
    repo: String,
    pr: u32,
    cwd: Option<String>,
    workspace_id: Option<String>,
    project_id: Option<String>,
) -> Result<String, GithubError> {
    tauri::async_runtime::spawn_blocking(move || {
        let token = read_token(workspace_id.as_deref(), project_id.as_deref())?;
        let pr_str = pr.to_string();
        let res = run_gh(
            &["pr", "diff", &pr_str, "--repo", &repo],
            cwd.as_deref(),
            token.as_deref(),
        )?;
        if res.exit_code != 0 {
            return Err(GithubError::Validation(res.stderr.trim().to_string()));
        }
        Ok(res.stdout)
    })
    .await
    .map_err(|e| GithubError::Spawn(std::io::Error::other(e.to_string())))?
}

#[cfg(test)]
mod tests {
    use super::{
        command_succeeds, lease_push_args, lease_push_outcome, push_args, read_token_with,
        redacted_push_result, run_binary, run_with_timeout, status_of_account,
        token_failure_message, validate_token_with, GhRunResult, GithubError, LeasePushOutcome,
        BAD_CREDENTIALS_MESSAGE, CERTIFICATE_MESSAGE, EMPTY_TOKEN_MESSAGE, EXPIRED_MESSAGE,
        GH_PROBE_TIMEOUT, GH_TIMEOUT, MISSING_SCOPE_MESSAGE, NETWORK_MESSAGE, RATE_LIMIT_MESSAGE,
        UNVERIFIED_MESSAGE,
    };
    use crate::proc::play::{
        is_gone, player_args, player_argv, player_binary, player_command, player_env, ReadyFile,
    };
    use crate::util::test_time::at_most;
    use std::process::Command;
    use std::time::{Duration, Instant};

    const MISSING_BIN: &str = "goodboy-no-such-binary";

    fn gh_signed_in(args: &[&str]) -> Result<GhRunResult, GithubError> {
        let stdout = match args {
            ["api", "-i", "user"] => {
                "HTTP/2.0 200 OK\r\nX-Oauth-Scopes: repo, workflow\r\n\r\n{\"login\":\"robin-hale\"}"
            }
            ["api", "user", "-q", ".login"] => "robin-hale\n",
            _ => return Err(GithubError::Timeout),
        };
        Ok(GhRunResult {
            stdout: stdout.to_string(),
            stderr: String::new(),
            exit_code: 0,
        })
    }

    #[test]
    fn the_status_asks_gh_for_the_account_and_its_rights() {
        let status = status_of_account(None, false, false, &gh_signed_in);

        assert_eq!(status.mode, "gh-cli");
        assert_eq!(status.user.as_deref(), Some("robin-hale"));
        assert_eq!(status.scopes, ["repo", "workflow"]);
    }

    #[test]
    fn the_status_is_absent_when_gh_is_signed_out() {
        let signed_out = |_: &[&str]| {
            Ok(GhRunResult {
                stdout: String::new(),
                stderr: "gh: Bad credentials (HTTP 401)".to_string(),
                exit_code: 1,
            })
        };

        let status = status_of_account(None, false, true, &signed_out);

        assert_eq!(status.mode, "absent");
        assert_eq!(status.user, None);
    }

    #[test]
    fn a_failed_push_keeps_the_hook_output_with_credentials_and_home_paths_masked() {
        let result = redacted_push_result(GhRunResult {
            stdout: "$ yarn knip --cache\nUnused files (15)\n".to_string(),
            stderr: "sh: /Users/mara/work/payments-api/.husky/pre-push\nremote: https://u:ghp_abcdefghijklmnopqrstuvwx@github.com/acme/payments-api.git\nerror: failed to push some refs".to_string(),
            exit_code: 1,
        });

        assert_eq!(result.exit_code, 1);
        assert!(result.stdout.contains("Unused files (15)"));
        assert!(result
            .stderr
            .contains("~/work/payments-api/.husky/pre-push"));
        assert!(!result.stderr.contains("ghp_abcdefghijklmnopqrstuvwx"));
        assert!(result.stderr.contains("error: failed to push some refs"));
    }

    #[test]
    fn a_failed_git_run_is_labelled_git_and_never_the_gh_timeout() {
        use crate::proc::git::{GitClass, GitError};

        let failed = GithubError::from(GitError::Failed {
            message: "git push origin failed: remote rejected".to_string(),
        });
        let timed_out = GithubError::from(GitError::Timeout {
            args: "push origin".to_string(),
            secs: 1800,
            class: GitClass::Network,
        });

        assert_eq!(
            serde_json::to_value(&failed).unwrap(),
            serde_json::json!({"kind": "git", "message": "git push origin failed: remote rejected"})
        );
        assert_eq!(
            serde_json::to_value(&timed_out).unwrap(),
            serde_json::json!({"kind": "git", "message": "git push origin timed out after 1800s"})
        );
    }

    #[test]
    fn a_git_spawn_failure_stays_a_spawn_error() {
        use crate::proc::git::GitError;

        let error = GithubError::from(GitError::Spawn(std::io::Error::other("no git")));

        assert!(matches!(error, GithubError::Spawn(_)));
    }

    const STUCK: &str = "wait:90000";
    const FINISHES: &str = "say:out complain:err exit:3";
    const GIVEN_UP_IN_TIME: Duration = Duration::from_secs(10);
    const TIME_TO_LEAVE_AN_HEIR: Duration = match cfg!(windows) {
        true => Duration::from_secs(3),
        false => Duration::from_millis(400),
    };

    fn finished_as_told(result: &GhRunResult) {
        assert!(result.stdout.lines().any(|line| line == "out"));
        assert_eq!(result.stderr.trim(), "err");
        assert_eq!(result.exit_code, 3);
    }

    fn run_player(
        script: &str,
        timeout: Duration,
        cancel_id: Option<&str>,
    ) -> Result<GhRunResult, GithubError> {
        let argv = player_argv(script);
        let args: Vec<&str> = argv[1..].iter().map(String::as_str).collect();
        super::run_binary_cancellable(&argv[0], timeout, &args, None, Some("ghp_token"), cancel_id)
    }

    #[test]
    fn the_gh_call_path_gives_up_on_a_command_that_never_returns() {
        let started = Instant::now();
        let outcome = run_player(STUCK, Duration::from_millis(150), None);
        assert!(
            matches!(outcome, Err(GithubError::Timeout)),
            "every gh call runs under the timeout, not a bare wait"
        );
        assert!(started.elapsed() < at_most(GIVEN_UP_IN_TIME));
    }

    #[test]
    fn the_gh_call_path_still_returns_output_for_a_command_that_finishes() {
        let outcome = run_player(FINISHES, GH_TIMEOUT, None).expect("the command runs");
        finished_as_told(&outcome);
    }

    #[test]
    fn a_gh_binary_that_is_not_installed_reads_as_a_missing_binary() {
        let outcome = run_binary(MISSING_BIN, GH_TIMEOUT, &["--version"], None, None);
        assert!(matches!(outcome, Err(GithubError::NotFound)));
    }

    #[test]
    fn the_availability_probe_gives_up_rather_than_hanging_the_boot_path() {
        let started = Instant::now();
        assert!(!command_succeeds(
            player_command(STUCK),
            Duration::from_millis(150)
        ));
        assert!(started.elapsed() < at_most(GIVEN_UP_IN_TIME));
    }

    #[test]
    fn the_availability_probe_still_reports_a_binary_that_answers() {
        assert!(command_succeeds(
            player_command("exit:0"),
            at_most(GH_PROBE_TIMEOUT)
        ));
    }

    #[test]
    fn a_hanging_gh_call_is_killed_once_the_timeout_passes() {
        let started = Instant::now();
        let result = run_with_timeout(player_command(STUCK), Duration::from_millis(150));
        assert!(matches!(result, Err(GithubError::Timeout)));
        assert!(started.elapsed() < at_most(GIVEN_UP_IN_TIME));
    }

    #[test]
    fn a_gh_call_that_is_cancelled_is_killed_and_reports_cancelled() {
        let id = "github-cancel-create";
        let _watch = crate::proc::cancel::watch(id);
        let canceller = std::thread::spawn(move || {
            std::thread::sleep(Duration::from_millis(200));
            crate::proc::cancel::request(id)
        });
        let started = Instant::now();

        let result =
            super::run_with_timeout_cancellable(player_command(STUCK), GH_TIMEOUT, Some(id));

        assert!(canceller.join().unwrap());
        let error = result.unwrap_err();
        assert!(matches!(error, GithubError::Cancelled), "{error:?}");
        assert_eq!(error.kind(), "cancelled");
        assert!(started.elapsed() < at_most(GIVEN_UP_IN_TIME));
    }

    #[test]
    fn a_gh_call_run_through_the_binary_runner_honours_its_cancel_id() {
        let id = "github-cancel-binary";
        let watch = crate::proc::cancel::watch(id);
        let canceller = std::thread::spawn(move || {
            std::thread::sleep(Duration::from_millis(200));
            crate::proc::cancel::request(id)
        });
        let started = Instant::now();

        let result = super::watched(Some(watch), || run_player(STUCK, GH_TIMEOUT, Some(id)));

        assert!(canceller.join().unwrap());
        assert!(matches!(result, Err(GithubError::Cancelled)), "{result:?}");
        assert!(started.elapsed() < at_most(GIVEN_UP_IN_TIME));
        assert!(!crate::proc::cancel::request(id));
    }

    #[test]
    fn a_command_keeps_its_cancel_id_registered_until_its_work_ends() {
        let id = "github-cancel-watched";

        let seen_while_running = super::watched(Some(crate::proc::cancel::watch(id)), || {
            crate::proc::cancel::request(id)
        });

        assert!(seen_while_running);
        assert!(!crate::proc::cancel::request(id));
    }

    #[test]
    fn a_command_without_a_cancel_id_registers_nothing() {
        let ran = super::watched(None, || true);

        assert!(ran);
    }

    #[test]
    fn a_timed_out_call_reports_it_rather_than_pretending_the_command_ran() {
        let message = run_with_timeout(player_command(STUCK), Duration::from_millis(150))
            .err()
            .map(|err| err.to_string())
            .unwrap_or_default();
        assert!(message.contains("stopped responding"));
    }

    #[test]
    fn a_command_that_finishes_keeps_its_output_and_exit_code() {
        let result =
            run_with_timeout(player_command(FINISHES), GH_TIMEOUT).expect("command should run");
        finished_as_told(&result);
    }

    #[test]
    fn the_gh_timeout_is_bounded_so_a_stuck_call_cannot_wedge_a_card() {
        assert!(GH_TIMEOUT <= Duration::from_secs(120));
    }

    fn gh_failure(stderr: &str) -> GhRunResult {
        GhRunResult {
            stdout: String::new(),
            stderr: stderr.to_string(),
            exit_code: 1,
        }
    }

    #[test]
    fn bad_credentials_reads_as_a_mistyped_token() {
        let message = token_failure_message("gh: Bad credentials (HTTP 401)\n", 1);
        assert_eq!(message, BAD_CREDENTIALS_MESSAGE);
        assert!(!message.contains("HTTP 401"));
    }

    #[test]
    fn an_expired_or_revoked_token_asks_for_a_new_one() {
        let message = token_failure_message("gh: Token expired, create a new one (HTTP 401)\n", 1);
        assert_eq!(message, EXPIRED_MESSAGE);
    }

    #[test]
    fn a_token_without_the_needed_scopes_names_the_scope() {
        let message = token_failure_message(
            "error: your authentication token is missing required scopes [repo]\n",
            1,
        );
        assert_eq!(message, MISSING_SCOPE_MESSAGE);
        assert!(message.contains("repo scope"));
    }

    #[test]
    fn a_network_failure_points_at_the_connection() {
        let message = token_failure_message(
            "Get \"https://api.github.com/user\": dial tcp: lookup api.github.com: no such host\n",
            1,
        );
        assert_eq!(message, NETWORK_MESSAGE);
    }

    #[test]
    fn the_six_causes_stay_distinguishable() {
        let messages = [
            token_failure_message("gh: Bad credentials (HTTP 401)", 1),
            token_failure_message("gh: the token has expired (HTTP 401)", 1),
            token_failure_message(
                "HTTP 403: Resource not accessible by personal access token",
                1,
            ),
            token_failure_message("dial tcp 140.82.121.6:443: i/o timeout", 1),
            token_failure_message(
                "gh: API rate limit exceeded for user ID 12345. (HTTP 403)",
                1,
            ),
            token_failure_message(
                "Get \"https://api.github.com/user\": tls: failed to verify certificate: x509: certificate signed by unknown authority",
                1,
            ),
        ];
        assert_eq!(
            messages,
            [
                BAD_CREDENTIALS_MESSAGE,
                EXPIRED_MESSAGE,
                MISSING_SCOPE_MESSAGE,
                NETWORK_MESSAGE,
                RATE_LIMIT_MESSAGE,
                CERTIFICATE_MESSAGE,
            ]
            .map(str::to_string),
            "each cause keeps its own written message"
        );
        let mut unique = messages.to_vec();
        unique.sort();
        unique.dedup();
        assert_eq!(unique.len(), 6, "each cause needs its own message");
    }

    #[test]
    fn an_expired_certificate_is_not_read_as_an_expired_token() {
        let message = token_failure_message(
            "Get \"https://api.github.com/user\": tls: failed to verify certificate: x509: certificate has expired or is not yet valid: current time 2026-08-06T10:00:00Z is after 2025-01-01T00:00:00Z",
            1,
        );
        assert_eq!(message, CERTIFICATE_MESSAGE);
        assert_ne!(message, EXPIRED_MESSAGE);
    }

    #[test]
    fn an_untrusted_chain_points_at_the_proxy_not_the_token() {
        let message = token_failure_message(
            "Get \"https://api.github.com/user\": tls: failed to verify certificate: x509: certificate signed by unknown authority",
            1,
        );
        assert_eq!(message, CERTIFICATE_MESSAGE);
    }

    #[test]
    fn a_rate_limited_token_is_not_read_as_a_scope_problem() {
        let message = token_failure_message(
            "gh: API rate limit exceeded for user ID 12345. (HTTP 403)",
            1,
        );
        assert_eq!(message, RATE_LIMIT_MESSAGE);
        assert_ne!(message, MISSING_SCOPE_MESSAGE);
    }

    #[test]
    fn a_secondary_rate_limit_reads_the_same_way() {
        let message = token_failure_message(
            "gh: You have exceeded a secondary rate limit. Please wait a few minutes before you try again. (HTTP 403)",
            1,
        );
        assert_eq!(message, RATE_LIMIT_MESSAGE);
    }

    #[test]
    fn the_gh_wording_for_an_offline_machine_reads_as_a_network_failure() {
        let message = token_failure_message(
            "error connecting to api.github.com/user\ncheck your internet connection or https://githubstatus.com",
            1,
        );
        assert_eq!(message, NETWORK_MESSAGE);
        assert!(!message.contains("githubstatus.com"));
    }

    #[test]
    fn saml_enforcement_reads_as_a_scope_problem() {
        let message = token_failure_message(
            "HTTP 403: Resource protected by organization SAML enforcement. You must grant your token access to this organization.",
            1,
        );
        assert_eq!(message, MISSING_SCOPE_MESSAGE);
    }

    #[test]
    fn the_messages_the_form_pins_match_the_typescript_tests() {
        assert_eq!(
            MISSING_SCOPE_MESSAGE,
            "This personal API key lacks the access it needs. Recreate it with the repo scope, and authorize it for your org if SSO is on."
        );
        assert_eq!(
            NETWORK_MESSAGE,
            "github.com is unreachable. Check your connection, then try again."
        );
        assert_eq!(
            CERTIFICATE_MESSAGE,
            "The certificate github.com presented is not trusted. Check your system clock and any proxy or VPN in the way, then try again."
        );
        assert_eq!(
            GithubError::NotFound.to_string(),
            match cfg!(windows) {
                true => "The gh CLI is missing. Install it from cli.github.com, then try again.",
                false =>
                    "The gh CLI is missing. Install it from cli.github.com, then restart Goodboy.",
            }
        );
    }

    #[test]
    fn an_unverified_key_says_what_to_do_next() {
        assert_eq!(
            UNVERIFIED_MESSAGE,
            "This personal API key was not verified. Check it, then try again."
        );
    }

    #[test]
    fn an_unrecognised_failure_keeps_the_first_line_of_gh_output() {
        let message = token_failure_message("gh: something new went wrong\nstack noise\n", 7);
        assert_eq!(
            message,
            format!("{UNVERIFIED_MESSAGE} gh said: gh: something new went wrong")
        );
        assert!(!message.contains("stack noise"));
    }

    #[test]
    fn a_silent_failure_falls_back_to_the_exit_code() {
        assert_eq!(
            token_failure_message("   \n", 12),
            format!("{UNVERIFIED_MESSAGE} gh exited with 12.")
        );
    }

    #[test]
    fn a_rejected_token_renders_the_written_message_alone() {
        let rendered = GithubError::TokenRejected(BAD_CREDENTIALS_MESSAGE.to_string()).to_string();
        assert_eq!(rendered, BAD_CREDENTIALS_MESSAGE);
    }

    #[test]
    fn a_rejected_token_serialises_to_kind_and_message() {
        let payload = serde_json::to_value(GithubError::TokenRejected(
            BAD_CREDENTIALS_MESSAGE.to_string(),
        ))
        .expect("the error serialises");
        assert_eq!(
            payload,
            serde_json::json!({ "kind": "token_rejected", "message": BAD_CREDENTIALS_MESSAGE }),
            "the frontend reads every rejection as a kind and a message"
        );
    }

    #[test]
    fn a_missing_gh_binary_serialises_to_kind_and_message() {
        let payload = serde_json::to_value(GithubError::NotFound).expect("the error serialises");
        assert_eq!(
            payload,
            serde_json::json!({ "kind": "gh_missing", "message": GithubError::NotFound.to_string() }),
            "the frontend reads every rejection as a kind and a message"
        );
    }

    #[test]
    fn a_missing_gh_binary_tells_the_user_what_to_do() {
        let rendered = GithubError::NotFound.to_string();
        assert!(rendered.contains("cli.github.com"));
        assert!(rendered.contains(match cfg!(windows) {
            true => "try again",
            false => "restart Goodboy",
        }));
    }

    #[test]
    fn setting_a_rejected_token_surfaces_the_written_message_with_no_prefix() {
        let err = validate_token_with("ghp_bad", |_| {
            Ok(gh_failure("gh: Bad credentials (HTTP 401)"))
        })
        .expect_err("a non-zero exit rejects the token");
        assert_eq!(err.to_string(), BAD_CREDENTIALS_MESSAGE);
        assert!(matches!(err, GithubError::TokenRejected(_)));
    }

    #[test]
    fn setting_an_empty_token_surfaces_the_written_message_with_no_prefix() {
        let err = validate_token_with("   ", |_| panic!("gh must not run for an empty token"))
            .expect_err("an empty token is rejected before gh runs");
        assert_eq!(err.to_string(), EMPTY_TOKEN_MESSAGE);
        assert!(matches!(err, GithubError::TokenRejected(_)));
    }

    #[test]
    fn setting_a_token_without_gh_installed_surfaces_the_install_message() {
        let err = validate_token_with("ghp_ok", |_| Err(GithubError::NotFound))
            .expect_err("a missing binary is an error");
        assert_eq!(err.to_string(), GithubError::NotFound.to_string());
    }

    #[test]
    fn setting_a_valid_token_passes_the_untrimmed_value_to_gh() {
        let mut seen = String::new();
        let outcome = validate_token_with(" ghp_ok ", |candidate| {
            seen = candidate.to_string();
            Ok(GhRunResult {
                stdout: "octocat\n".to_string(),
                stderr: String::new(),
                exit_code: 0,
            })
        });
        assert!(outcome.is_ok());
        assert_eq!(seen, " ghp_ok ");
    }

    #[test]
    fn a_project_override_beats_the_workspace_binding() {
        let token = read_token_with(
            Some("workspace-1"),
            Some("project-1"),
            |workspace_id, project_id| {
                assert_eq!(workspace_id, "workspace-1");
                assert_eq!(project_id, Some("project-1"));
                Ok(Some("project-token".to_string()))
            },
            || panic!("a scoped read must not use the global credential"),
        );

        assert_eq!(token.unwrap().as_deref(), Some("project-token"));
    }

    #[test]
    fn no_workspace_id_degrades_to_the_global_credential() {
        let token = read_token_with(
            None,
            Some("project-1"),
            |_, _| panic!("a project cannot resolve without a workspace"),
            || Ok(Some("global-token".to_string())),
        );

        assert_eq!(token.unwrap().as_deref(), Some("global-token"));
    }

    fn store_failure() -> crate::integration_credentials::IntegrationCredentialError {
        crate::integration_credentials::IntegrationCredentialError::Store(
            "keychain locked".to_string(),
        )
    }

    #[test]
    fn a_keychain_failure_on_a_scoped_read_is_an_error_not_a_missing_token() {
        let token = read_token_with(
            Some("workspace-1"),
            None,
            |_, _| Err(store_failure()),
            || panic!("a scoped read must not use the global credential"),
        );

        assert!(token.is_err());
    }

    #[test]
    fn a_missing_secret_on_a_scoped_read_is_an_error() {
        let token = read_token_with(
            Some("workspace-1"),
            None,
            |_, _| {
                Err(
                    crate::integration_credentials::IntegrationCredentialError::MissingSecret {
                        provider: "github".to_string(),
                        credential_id: "cred-1".to_string(),
                    },
                )
            },
            || panic!("a scoped read must not use the global credential"),
        );

        assert!(token.is_err());
    }

    #[test]
    fn a_keychain_failure_on_the_global_read_is_an_error() {
        let token = read_token_with(
            None,
            None,
            |_, _| panic!("no workspace, no binding read"),
            || Err(store_failure()),
        );

        assert!(token.is_err());
    }

    #[test]
    fn an_unbound_scope_reads_ok_none_so_the_machine_login_stays_reachable() {
        let token = read_token_with(Some("workspace-1"), None, |_, _| Ok(None), || Ok(None));

        assert_eq!(token.unwrap(), None);
    }

    #[test]
    fn push_args_keeps_the_branch_push_when_no_sha_is_given() {
        assert_eq!(
            push_args(Some("hl/fix"), None).unwrap(),
            vec!["push", "--set-upstream", "origin", "hl/fix"]
        );
        assert_eq!(push_args(None, None).unwrap(), vec!["push"]);
        assert_eq!(
            push_args(Some("hl/fix"), Some("")).unwrap(),
            vec!["push", "--set-upstream", "origin", "hl/fix"]
        );
    }

    #[test]
    fn push_args_pushes_exactly_the_sha_to_the_branch() {
        assert_eq!(
            push_args(Some("hl/fix"), Some("c81e5aa0f3")).unwrap(),
            vec!["push", "origin", "c81e5aa0f3:refs/heads/hl/fix"]
        );
    }

    #[test]
    fn push_args_refuses_a_sha_without_a_branch_and_a_ref_posing_as_a_sha() {
        assert!(push_args(None, Some("c81e5aa0f3")).is_err());
        assert!(push_args(Some("hl/fix"), Some("HEAD")).is_err());
        assert!(push_args(Some("hl/fix"), Some("c81e5aa --force")).is_err());
    }

    #[test]
    fn lease_push_args_name_the_branch_and_the_expected_origin_sha() {
        let args = lease_push_args("hl/fix", Some("c81e5aa0f3"), None).unwrap();
        assert_eq!(
            args,
            vec![
                "push",
                "--force-with-lease=refs/heads/hl/fix:c81e5aa0f3",
                "origin",
                "refs/heads/hl/fix:refs/heads/hl/fix",
            ]
        );
        assert!(!args.iter().any(|arg| arg == "--force" || arg == "-f"));
    }

    #[test]
    fn a_failed_lease_push_keeps_the_hook_output_before_the_git_message() {
        let outcome = lease_push_outcome(&GhRunResult {
            stdout: "$ yarn knip --cache\nUnused files (15)\n".to_string(),
            stderr: "error: failed to push some refs".to_string(),
            exit_code: 1,
        });
        let LeasePushOutcome::Failed { message } = outcome else {
            panic!("a hook failure is a failed push");
        };
        assert!(message.starts_with("$ yarn knip --cache"));
        assert!(message.contains("Unused files (15)"));
        assert!(message.ends_with("error: failed to push some refs"));
    }

    #[test]
    fn a_long_private_key_in_hook_output_is_masked_before_the_tail_is_cut() {
        let body = (0..40)
            .map(|index| format!("QUJDREVGR0hJSktMTU5PUFFSU1RVVldYWVo{index}"))
            .collect::<Vec<_>>()
            .join("\n");
        let stdout = format!(
            "-----BEGIN RSA PRIVATE KEY-----\n{body}\n-----END RSA PRIVATE KEY-----\nhook failed"
        );
        let outcome = lease_push_outcome(&GhRunResult {
            stdout,
            stderr: "error: failed to push some refs".to_string(),
            exit_code: 1,
        });
        let LeasePushOutcome::Failed { message } = outcome else {
            panic!("a hook failure is a failed push");
        };
        assert!(!message.contains("QUJDREVGR0hJSktMTU5PUFFSU1RVVldYWVo"));
        assert!(message.contains("hook failed"));
    }

    #[test]
    fn a_stale_lease_push_stays_stale_whatever_the_hook_said() {
        let outcome = lease_push_outcome(&GhRunResult {
            stdout: "hook ok".to_string(),
            stderr: "! [rejected] (stale info)".to_string(),
            exit_code: 1,
        });
        assert!(matches!(outcome, LeasePushOutcome::Stale { .. }));
    }

    #[test]
    fn lease_push_args_never_run_without_a_valid_expected_sha() {
        assert!(lease_push_args("hl/fix", None, None).is_err());
        assert!(lease_push_args("hl/fix", Some(""), None).is_err());
        assert!(lease_push_args("hl/fix", Some("HEAD"), None).is_err());
        assert!(lease_push_args("hl/fix", Some("c81e5aa --force"), None).is_err());
        assert!(lease_push_args("hl/fix", Some("c81e5"), None).is_err());
        assert!(lease_push_args("", Some("c81e5aa0f3"), None).is_err());
    }

    #[test]
    fn a_grandchild_holding_the_pipe_cannot_outlive_the_timeout() {
        let ready = ReadyFile::new();
        let mut cmd = Command::new(player_binary());
        cmd.args(player_args());
        cmd.envs(player_env("heir:ready,wait=90000 exit:0", ready.path()));
        let started = Instant::now();

        let result = run_with_timeout(cmd, at_most(TIME_TO_LEAVE_AN_HEIR));

        assert!(matches!(result, Err(GithubError::Timeout)));
        assert!(started.elapsed() < at_most(Duration::from_secs(5)));
        assert!(
            is_gone(ready.wait()),
            "the grandchild of a timed-out gh must not survive"
        );
    }
}
