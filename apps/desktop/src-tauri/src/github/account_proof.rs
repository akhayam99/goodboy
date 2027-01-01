use serde::{Deserialize, Serialize};
use thiserror::Error;

use super::{classify_token_failure, read_token, run_gh, GhRunResult, GithubError, TokenFailure};
use crate::integrations::failure::{HostFailure, HostFailureKind};

const ISSUE_QUERY: &str = "q=is:open is:issue assignee:@me archived:false";
const REFUSED: &str = "GitHub refused this sign in.";
const NO_ANSWER: &str = "GitHub gave no answer.";
const UNREADABLE: &str = "GitHub answered with something unreadable.";

#[derive(Debug, Error)]
pub enum ProofError {
    #[error("The gh CLI is missing.")]
    NotFound,
    #[error("{message}")]
    Host {
        kind: HostFailureKind,
        message: &'static str,
    },
}

crate::util::impl_error_serialize!(ProofError, failure);

impl ProofError {
    fn kind(&self) -> &'static str {
        match self {
            ProofError::NotFound => "gh_missing",
            ProofError::Host { .. } => "host",
        }
    }

    fn failure(&self) -> Option<HostFailure> {
        match self {
            ProofError::NotFound => None,
            ProofError::Host { kind, message } => Some(HostFailure::of_kind(*kind, message)),
        }
    }
}

#[derive(Debug, Deserialize)]
struct RawUser {
    login: String,
    #[serde(default)]
    name: Option<String>,
}

#[derive(Debug, Deserialize)]
struct RawPermissions {
    #[serde(default)]
    push: bool,
}

#[derive(Debug, Deserialize)]
struct RawRepo {
    full_name: String,
    #[serde(default)]
    permissions: Option<RawPermissions>,
}

#[derive(Debug, Deserialize)]
struct RawIssue {
    number: u64,
    title: String,
}

#[derive(Debug, Deserialize)]
struct RawIssues {
    total_count: u64,
    items: Vec<RawIssue>,
}

#[derive(Debug, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct ProofRepo {
    pub name: String,
    pub can_push: bool,
}

#[derive(Debug, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct ProofIssue {
    pub number: u64,
    pub title: String,
}

#[derive(Debug, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct GithubAccountProof {
    pub user: String,
    pub name: Option<String>,
    pub scopes: Option<Vec<String>>,
    pub repo: Option<ProofRepo>,
    pub issue_count: Option<u64>,
    pub issues: Vec<ProofIssue>,
}

fn is_repo_path(path: &str) -> bool {
    let is_part = |part: &str| {
        !part.is_empty()
            && !part.starts_with('.')
            && part
                .chars()
                .all(|letter| letter.is_ascii_alphanumeric() || "-_.".contains(letter))
    };
    matches!(path.split('/').collect::<Vec<_>>()[..], [owner, name] if is_part(owner) && is_part(name))
}

fn host_error(result: &GhRunResult) -> ProofError {
    let (kind, message) = match classify_token_failure(&result.stderr) {
        TokenFailure::Network | TokenFailure::Certificate => (HostFailureKind::Network, NO_ANSWER),
        TokenFailure::RateLimited => (HostFailureKind::RateLimited, NO_ANSWER),
        TokenFailure::MissingScope => (HostFailureKind::Denied, REFUSED),
        TokenFailure::Expired | TokenFailure::BadCredentials => {
            (HostFailureKind::BadCredentials, REFUSED)
        }
        TokenFailure::Unverified => (HostFailureKind::Failed, NO_ANSWER),
    };
    ProofError::Host { kind, message }
}

fn run_error(error: GithubError) -> ProofError {
    match error {
        GithubError::NotFound => ProofError::NotFound,
        GithubError::Timeout => ProofError::Host {
            kind: HostFailureKind::Timeout,
            message: NO_ANSWER,
        },
        _ => ProofError::Host {
            kind: HostFailureKind::Failed,
            message: NO_ANSWER,
        },
    }
}

fn scopes_in(head: &str) -> Option<Vec<String>> {
    head.lines().find_map(|line| {
        let (name, value) = line.split_once(':')?;
        if !name.trim().eq_ignore_ascii_case("x-oauth-scopes") {
            return None;
        }
        Some(
            value
                .split(',')
                .map(|scope| scope.trim().to_string())
                .filter(|scope| !scope.is_empty())
                .collect(),
        )
    })
}

fn split_answer(stdout: &str) -> (&str, &str) {
    stdout
        .split_once("\r\n\r\n")
        .or_else(|| stdout.split_once("\n\n"))
        .unwrap_or(("", stdout))
}

#[derive(Debug, PartialEq, Eq)]
pub(super) struct SignedIn {
    pub login: String,
    pub scopes: Vec<String>,
}

pub(super) type Ask<'a> = &'a (dyn Fn(&[&str]) -> Result<GhRunResult, GithubError> + Sync);

const ACCOUNT_ARGS: [&str; 3] = ["api", "-i", "user"];

pub(super) fn signed_in(ask: Ask<'_>) -> Option<SignedIn> {
    let result = ask(&ACCOUNT_ARGS).ok()?;
    if result.exit_code != 0 {
        return None;
    }
    let (head, body) = split_answer(&result.stdout);
    let user: RawUser = serde_json::from_str(body).ok()?;
    if user.login.is_empty() {
        return None;
    }
    Some(SignedIn {
        login: user.login,
        scopes: scopes_in(head).unwrap_or_default(),
    })
}

fn read_json<T: serde::de::DeserializeOwned>(ask: Ask<'_>, args: &[&str]) -> Option<T> {
    ask(args)
        .ok()
        .filter(|result| result.exit_code == 0)
        .and_then(|result| serde_json::from_str(&result.stdout).ok())
}

fn account_proof(ask: Ask<'_>, repo: Option<&str>) -> Result<GithubAccountProof, ProofError> {
    let result = ask(&ACCOUNT_ARGS).map_err(run_error)?;
    if result.exit_code != 0 {
        return Err(host_error(&result));
    }
    let (head, body) = split_answer(&result.stdout);
    let user: RawUser = serde_json::from_str(body).map_err(|_| ProofError::Host {
        kind: HostFailureKind::Failed,
        message: UNREADABLE,
    })?;
    let path = repo
        .filter(|path| is_repo_path(path))
        .map(|path| format!("repos/{path}"));
    let (found, issues) = std::thread::scope(|scope| {
        let found = scope.spawn(|| {
            path.as_deref()
                .and_then(|path| read_json::<RawRepo>(ask, &["api", path]))
        });
        let issues = read_json::<RawIssues>(
            ask,
            &[
                "api",
                "-X",
                "GET",
                "search/issues",
                "-f",
                ISSUE_QUERY,
                "-f",
                "per_page=3",
            ],
        );
        (found.join().ok().flatten(), issues)
    });
    let (issue_count, issues) = match issues {
        Some(found) => (Some(found.total_count), found.items),
        None => (None, Vec::new()),
    };
    Ok(GithubAccountProof {
        user: user.login,
        name: user.name,
        scopes: scopes_in(head),
        repo: found.map(|repo| ProofRepo {
            can_push: repo.permissions.is_some_and(|permissions| permissions.push),
            name: repo.full_name,
        }),
        issue_count,
        issues: issues
            .into_iter()
            .map(|issue| ProofIssue {
                number: issue.number,
                title: issue.title,
            })
            .collect(),
    })
}

#[tauri::command]
pub async fn gh_account_proof(
    workspace_id: Option<String>,
    token: Option<String>,
    repo: Option<String>,
) -> Result<GithubAccountProof, ProofError> {
    tauri::async_runtime::spawn_blocking(move || {
        let typed = token
            .map(|value| value.trim().to_string())
            .filter(|value| !value.is_empty());
        let held = match typed {
            Some(typed) => Some(typed),
            None => read_token(workspace_id.as_deref(), None).map_err(run_error)?,
        };
        account_proof(&|args| run_gh(args, None, held.as_deref()), repo.as_deref())
    })
    .await
    .unwrap_or(Err(ProofError::Host {
        kind: HostFailureKind::Failed,
        message: NO_ANSWER,
    }))
}

#[cfg(test)]
#[path = "account_proof_tests.rs"]
mod tests;
