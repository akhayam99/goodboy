use super::base_divergence::{remote_of, BaseUpstream};
use super::error::WorktreeError;
use super::files_in_the_way::files_in_the_way;
use super::git::{git, git_output_english};
use super::status::{
    current_branch_name, distance_between, in_progress_operation, operation_label,
    read_working_tree, resolve_upstream,
};
use super::types::{GitDistance, GitWorkingTree};
use serde::Serialize;
use std::path::Path;

#[derive(Debug, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct FastForwardResult {
    pub branch: String,
    pub upstream: String,
    pub commits_pulled: u32,
}

const FF_SAFETY_FLAGS: [&str; 6] = [
    "-c",
    "pull.rebase=false",
    "-c",
    "rebase.autoStash=false",
    "-c",
    "merge.autoStash=false",
];

fn ff_merge_args(upstream: &str) -> Vec<&str> {
    let mut args: Vec<&str> = FF_SAFETY_FLAGS.to_vec();
    args.extend_from_slice(&[
        "merge",
        "--ff-only",
        "--no-autostash",
        "--no-squash",
        "--no-overwrite-ignore",
        upstream,
    ]);
    args
}

#[tauri::command]
pub async fn checkout_fast_forward(
    checkout_path: String,
    workspace_id: Option<String>,
    project_id: Option<String>,
) -> Result<FastForwardResult, WorktreeError> {
    tauri::async_runtime::spawn_blocking(move || {
        let token = crate::github::read_token(workspace_id.as_deref(), project_id.as_deref())?;
        checkout_fast_forward_blocking(checkout_path, token.as_deref())
    })
    .await
    .map_err(|e| WorktreeError::Io(std::io::Error::other(e.to_string())))?
}

fn fetch_remote_authenticated(
    checkout_path: &str,
    remote: &str,
    token: Option<&str>,
) -> Result<(), WorktreeError> {
    let result = crate::remote_auth::fetch_in_english(
        &["fetch", "--no-tags", remote],
        checkout_path,
        token,
        None,
    )
    .map_err(|error| WorktreeError::Git {
        message: error.to_string(),
    })?;
    if result.exit_code != 0 {
        return Err(WorktreeError::Git {
            message: result.stderr.trim().to_string(),
        });
    }
    Ok(())
}

fn merge_fast_forward(p: &Path, upstream: &str) -> Result<(), WorktreeError> {
    let before = read_working_tree(p);
    let failure = match git_output_english(p, &ff_merge_args(upstream)) {
        Ok(output) if output.success() => return Ok(()),
        Ok(output) => {
            let stderr = output.stderr_redacted();
            let files = files_in_the_way(&stderr);
            if !files.is_empty() {
                return Err(WorktreeError::FilesInTheWay { files });
            }
            WorktreeError::Git {
                message: stderr.trim().to_string(),
            }
        }
        Err(error) => error,
    };
    if read_working_tree(p) != before {
        return Err(WorktreeError::PullStoppedHalfway);
    }
    Err(failure)
}

fn refuse_operation_in_progress(p: &Path) -> Result<(), WorktreeError> {
    let Some(operation) = in_progress_operation(p) else {
        return Ok(());
    };
    Err(WorktreeError::Git {
        message: format!(
            "finish the {} in progress first",
            operation_label(operation)
        ),
    })
}

pub(super) fn checkout_fast_forward_blocking(
    checkout_path: String,
    token: Option<&str>,
) -> Result<FastForwardResult, WorktreeError> {
    fast_forward_to(checkout_path, None, token)
}

pub(super) fn fast_forward_to(
    checkout_path: String,
    known_upstream: Option<BaseUpstream>,
    token: Option<&str>,
) -> Result<FastForwardResult, WorktreeError> {
    fast_forward_with(&checkout_path, known_upstream, |remote| {
        fetch_remote_authenticated(&checkout_path, remote, token)
    })
}

fn fast_forward_with(
    checkout_path: &str,
    known_upstream: Option<BaseUpstream>,
    fetch: impl FnOnce(&str) -> Result<(), WorktreeError>,
) -> Result<FastForwardResult, WorktreeError> {
    let p = Path::new(checkout_path);
    if !p.exists() {
        return Err(WorktreeError::RepoNotFound(checkout_path.to_string()));
    }
    let Some(branch) = current_branch_name(p) else {
        return Err(WorktreeError::Git {
            message: "this checkout isn't on a branch, so there's no branch to update".to_string(),
        });
    };
    let linked = known_upstream.or_else(|| {
        let upstream = resolve_upstream(p)?;
        let remote = remote_of(p, &branch)?;
        Some(BaseUpstream { remote, upstream })
    });
    let Some(BaseUpstream { remote, upstream }) = linked else {
        return Err(WorktreeError::NotLinked { branch });
    };
    if git(
        p,
        &[
            "rev-parse",
            "--verify",
            "--quiet",
            &format!("refs/remotes/{upstream}"),
        ],
    )
    .is_err()
    {
        return Err(WorktreeError::Git {
            message: format!("git doesn't recognize {upstream} as a branch on the remote"),
        });
    }
    refuse_operation_in_progress(p)?;
    if let GitWorkingTree::Unknown { .. } = read_working_tree(p) {
        return Err(WorktreeError::Git {
            message: "git status could not be read, so this checkout cannot be updated safely"
                .to_string(),
        });
    }
    fetch(&remote)?;
    if current_branch_name(p).as_deref() != Some(branch.as_str()) {
        return Err(WorktreeError::Git {
            message: format!(
                "this checkout left {branch} during the fetch, so nothing was pulled. pull again"
            ),
        });
    }
    refuse_operation_in_progress(p)?;
    let behind = match distance_between(p, &upstream, "HEAD") {
        GitDistance::Known { ahead, behind } if ahead > 0 && behind > 0 => {
            return Err(WorktreeError::BothMoved { branch, upstream });
        }
        GitDistance::Known { behind, .. } => behind,
        GitDistance::Unknown { .. } => {
            return Err(WorktreeError::Git {
                message: format!("cannot tell how far {branch} is behind {upstream}"),
            });
        }
    };
    merge_fast_forward(p, &upstream)?;
    Ok(FastForwardResult {
        branch,
        upstream,
        commits_pulled: behind,
    })
}

#[cfg(test)]
mod tests;

#[cfg(test)]
mod wire_shape;
