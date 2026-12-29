use super::base::resolve_origin_head;
use super::base_divergence::{base_upstream_of, BaseUpstream};
use super::error::WorktreeError;
use super::fast_forward::fast_forward_to;
use super::git::git;
use super::status::{current_branch_name, distance_between};
use super::types::GitDistance;
use serde::Serialize;
use std::path::Path;

#[derive(Debug, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct BaseUpdateResult {
    pub base: String,
    pub checkout_branch: Option<String>,
    pub commits_pulled: u32,
}

fn git_error(message: impl Into<String>) -> WorktreeError {
    WorktreeError::Git {
        message: message.into(),
    }
}

fn named_base(base_branch: Option<String>) -> Option<String> {
    base_branch
        .map(|name| name.trim().to_string())
        .filter(|name| !name.is_empty())
}

#[tauri::command]
pub async fn checkout_update_base(
    checkout_path: String,
    base_branch: Option<String>,
    workspace_id: Option<String>,
    project_id: Option<String>,
) -> Result<BaseUpdateResult, WorktreeError> {
    tauri::async_runtime::spawn_blocking(move || {
        let token = crate::github::read_token(workspace_id.as_deref(), project_id.as_deref())?;
        checkout_update_base_blocking(checkout_path, base_branch, token.as_deref())
    })
    .await
    .map_err(|e| WorktreeError::Io(std::io::Error::other(e.to_string())))?
}

fn rev_of(p: &Path, reference: &str) -> Option<String> {
    git(p, &["rev-parse", "--verify", "--quiet", reference])
        .ok()
        .map(|sha| sha.trim().to_string())
        .filter(|sha| !sha.is_empty())
}

fn has_rejected_ref(stderr: &str) -> bool {
    stderr
        .lines()
        .any(|line| line.trim_start().starts_with("! ["))
}

fn has_own_commits(p: &Path, upstream: &str, local_ref: &str) -> bool {
    matches!(
        distance_between(p, upstream, local_ref),
        GitDistance::Known { ahead, .. } if ahead > 0
    )
}

pub(super) fn checkout_update_base_blocking(
    checkout_path: String,
    base_branch: Option<String>,
    token: Option<&str>,
) -> Result<BaseUpdateResult, WorktreeError> {
    let p = Path::new(&checkout_path);
    if !p.exists() {
        return Err(WorktreeError::RepoNotFound(checkout_path));
    }
    let Some(base) = named_base(base_branch).or_else(|| resolve_origin_head(p)) else {
        return Err(git_error("no base branch is set for this repository"));
    };
    let current = current_branch_name(p);
    let Some(linked) = base_upstream_of(p, &base) else {
        return Err(WorktreeError::NotLinked { branch: base });
    };
    if current.as_deref() == Some(base.as_str()) {
        let result = fast_forward_to(checkout_path, Some(linked), token)?;
        return Ok(BaseUpdateResult {
            base,
            checkout_branch: current,
            commits_pulled: result.commits_pulled,
        });
    }
    let BaseUpstream { remote, upstream } = linked;
    let local_ref = format!("refs/heads/{base}");
    let Some(before) = rev_of(p, &local_ref) else {
        return Err(git_error(format!(
            "there is no local branch {base} to update"
        )));
    };
    let remote_branch = upstream
        .strip_prefix(&format!("{remote}/"))
        .unwrap_or(&base);
    let refspec = format!("{remote_branch}:{base}");
    let fetched = crate::remote_auth::fetch_in_english(
        &["fetch", "--no-tags", &remote, &refspec],
        &checkout_path,
        token,
        None,
    )
    .map_err(|error| git_error(error.to_string()))?;
    if fetched.exit_code != 0
        && has_rejected_ref(&fetched.stderr)
        && has_own_commits(p, &upstream, &local_ref)
    {
        return Err(WorktreeError::BothMoved {
            branch: base,
            upstream,
        });
    }
    if fetched.exit_code != 0 {
        return Err(git_error(fetched.stderr.trim().to_string()));
    }
    let after = rev_of(p, &local_ref).unwrap_or_else(|| before.clone());
    let commits_pulled = match before == after {
        true => 0,
        false => git(p, &["rev-list", "--count", &format!("{before}..{after}")])
            .ok()
            .and_then(|count| count.trim().parse::<u32>().ok())
            .unwrap_or(0),
    };
    Ok(BaseUpdateResult {
        base,
        checkout_branch: current,
        commits_pulled,
    })
}

#[cfg(test)]
mod tests;

#[cfg(test)]
mod wire_shape;
