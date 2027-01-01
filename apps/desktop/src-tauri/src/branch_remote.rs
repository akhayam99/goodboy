use serde::Serialize;
use std::path::{Path, PathBuf};

use crate::worktree::{git, rev_list_left_right, GitDistance, GitUnknownReason, WorktreeError};

const DEFAULT_REMOTE: &str = "origin";

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(crate) struct ConfiguredUpstream<'a> {
    pub name: &'a str,
    pub distance: Option<(u32, u32)>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(tag = "kind", rename_all = "camelCase")]
pub enum SyncOutcome {
    Updated,
    Unchanged,
    Failed { message: String },
}

#[derive(Debug, PartialEq, Eq)]
pub(crate) struct BranchRemote {
    pub tracking: Option<String>,
    pub distance: GitDistance,
}

pub(crate) fn remote_of(configured: Option<&str>) -> &str {
    configured
        .and_then(|name| name.split_once('/'))
        .map(|(remote, _)| remote)
        .filter(|remote| !remote.is_empty())
        .unwrap_or(DEFAULT_REMOTE)
}

pub(crate) fn ensure_upstream(cwd: &Path, branch: &str) {
    let branch = branch.trim();
    if branch.is_empty() || crate::worktree::current_branch_name(cwd).is_none() {
        return;
    }
    adopt_upstream(cwd, branch);
}

pub(crate) fn never_pushed() -> BranchRemote {
    BranchRemote {
        tracking: None,
        distance: GitDistance::Unknown {
            reason: GitUnknownReason::NoUpstream,
        },
    }
}

pub(crate) fn adopt_upstream(cwd: &Path, branch: &str) -> bool {
    let own = format!("{DEFAULT_REMOTE}/{branch}");
    if tracking_sha(cwd, &own).is_none() {
        return false;
    }
    let has_upstream = git(cwd, &["config", "--get", &format!("branch.{branch}.merge")])
        .map(|found| !found.trim().is_empty())
        .unwrap_or(false);
    if has_upstream {
        return true;
    }
    let _ = git(
        cwd,
        &[
            "branch",
            &format!("--set-upstream-to=refs/remotes/{own}"),
            branch,
        ],
    );
    true
}

pub(crate) fn tracking_sha(cwd: &Path, tracking: &str) -> Option<String> {
    git(
        cwd,
        &[
            "rev-parse",
            "--verify",
            "--quiet",
            &format!("refs/remotes/{tracking}"),
        ],
    )
    .ok()
    .map(|raw| raw.trim().to_string())
    .filter(|sha| !sha.is_empty())
}

pub(crate) fn branch_remote(
    cwd: &Path,
    branch: Option<&str>,
    configured: Option<ConfiguredUpstream<'_>>,
) -> BranchRemote {
    let Some(branch) = branch.map(str::trim).filter(|name| !name.is_empty()) else {
        return BranchRemote {
            tracking: None,
            distance: GitDistance::Unknown {
                reason: GitUnknownReason::DetachedHead,
            },
        };
    };
    let own = format!(
        "{}/{branch}",
        remote_of(configured.map(|upstream| upstream.name))
    );
    let tracks_own = configured.is_some_and(|upstream| upstream.name == own);
    if let Some((ahead, behind)) = configured
        .filter(|_| tracks_own)
        .and_then(|upstream| upstream.distance)
    {
        return BranchRemote {
            tracking: Some(own),
            distance: GitDistance::Known { ahead, behind },
        };
    }
    if tracking_sha(cwd, &own).is_none() {
        return match tracks_own {
            true => BranchRemote {
                tracking: Some(own),
                distance: GitDistance::Unknown {
                    reason: GitUnknownReason::UpstreamGone,
                },
            },
            false => never_pushed(),
        };
    }
    let distance = match rev_list_left_right(cwd, &format!("refs/remotes/{own}"), "HEAD") {
        Some((ahead, behind)) => GitDistance::Known { ahead, behind },
        None => GitDistance::Unknown {
            reason: GitUnknownReason::RevListFailed,
        },
    };
    BranchRemote {
        tracking: Some(own),
        distance,
    }
}

fn is_missing_remote_ref(stderr: &str) -> bool {
    stderr.contains("find remote ref")
}

pub(crate) fn fetch_branch_ref(
    cwd: &Path,
    remote: &str,
    branch: &str,
    token: Option<&str>,
) -> Option<String> {
    let refspec = format!("+refs/heads/{branch}:refs/remotes/{remote}/{branch}");
    let cwd_text = cwd.to_string_lossy().to_string();
    match crate::remote_auth::run_git_authenticated(
        &["fetch", "--quiet", "--no-tags", remote, &refspec],
        &cwd_text,
        token,
    ) {
        Ok(result) if result.exit_code == 0 => None,
        Ok(result)
            if is_missing_remote_ref(&result.stderr)
                && tracking_sha(cwd, &format!("{remote}/{branch}")).is_none() =>
        {
            None
        }
        Ok(result) => Some(result.stderr.trim().to_string()),
        Err(error) => Some(error.to_string()),
    }
}

pub(crate) fn sync_branch_ref(
    cwd: &Path,
    branch: &str,
    expected_sha: &str,
    token: Option<&str>,
) -> SyncOutcome {
    let configured = crate::worktree::resolve_upstream(cwd);
    let remote = remote_of(configured.as_deref()).to_string();
    let own = format!("{remote}/{branch}");
    let before = tracking_sha(cwd, &own);
    if before.as_deref() == Some(expected_sha.trim()) {
        return SyncOutcome::Unchanged;
    }
    if let Some(message) = fetch_branch_ref(cwd, &remote, branch, token) {
        return SyncOutcome::Failed {
            message: crate::worktree::redact_credentials(&message),
        };
    }
    match tracking_sha(cwd, &own) != before {
        true => SyncOutcome::Updated,
        false => SyncOutcome::Unchanged,
    }
}

#[tauri::command]
pub async fn worktree_sync_branch_ref(
    worktree_path: String,
    branch: String,
    expected_sha: String,
    workspace_id: Option<String>,
    project_id: Option<String>,
) -> Result<SyncOutcome, WorktreeError> {
    tauri::async_runtime::spawn_blocking(move || {
        let cwd = PathBuf::from(&worktree_path);
        if !cwd.exists() {
            return Err(WorktreeError::RepoNotFound(worktree_path));
        }
        let branch = branch.trim().to_string();
        let expected = expected_sha.trim().to_string();
        if branch.is_empty() || expected.is_empty() {
            return Ok(SyncOutcome::Unchanged);
        }
        let token = crate::github::read_token(workspace_id.as_deref(), project_id.as_deref())?;
        Ok(sync_branch_ref(&cwd, &branch, &expected, token.as_deref()))
    })
    .await
    .map_err(|e| WorktreeError::Io(std::io::Error::other(e.to_string())))?
}

#[cfg(test)]
mod tests {
    use super::{
        branch_remote, ensure_upstream, fetch_branch_ref, sync_branch_ref, BranchRemote,
        ConfiguredUpstream, SyncOutcome,
    };
    use crate::worktree::resolve_upstream;
    use crate::worktree::{GitDistance, GitUnknownReason};
    use std::path::{Path, PathBuf};

    fn temp_root(name: &str) -> PathBuf {
        let root = std::env::temp_dir().join(format!(
            "goodboy-branch-remote-{name}-{}-{}",
            std::process::id(),
            std::time::SystemTime::now()
                .duration_since(std::time::UNIX_EPOCH)
                .unwrap()
                .as_nanos()
        ));
        std::fs::create_dir_all(&root).unwrap();
        root
    }

    fn git_ok(cwd: &Path, args: &[&str]) -> String {
        crate::worktree::git(cwd, args)
            .unwrap_or_else(|err| panic!("git {} failed: {err}", args.join(" ")))
            .trim()
            .to_string()
    }

    fn configure(repo: &Path) {
        git_ok(repo, &["config", "user.email", "test@example.com"]);
        git_ok(repo, &["config", "user.name", "test"]);
        git_ok(repo, &["config", "commit.gpgsign", "false"]);
    }

    fn commit(repo: &Path, message: &str) -> String {
        git_ok(repo, &["commit", "--allow-empty", "-m", message]);
        git_ok(repo, &["rev-parse", "HEAD"])
    }

    struct Fixture {
        root: PathBuf,
        clone: PathBuf,
        session: PathBuf,
    }

    fn session_branch(name: &str) -> Fixture {
        let root = temp_root(name);
        let remote = root.join("remote.git");
        let clone = root.join("clone");
        git_ok(
            &root,
            &["init", "--bare", "--quiet", remote.to_str().unwrap()],
        );
        git_ok(
            &root,
            &[
                "clone",
                "--quiet",
                remote.to_str().unwrap(),
                clone.to_str().unwrap(),
            ],
        );
        configure(&clone);
        commit(&clone, "base");
        git_ok(
            &clone,
            &["push", "--quiet", "origin", "HEAD:refs/heads/main"],
        );
        git_ok(&clone, &["fetch", "--quiet", "origin"]);
        let session = root.join("session");
        git_ok(
            &clone,
            &[
                "worktree",
                "add",
                "--quiet",
                "--track",
                "-b",
                "feature",
                session.to_str().unwrap(),
                "origin/main",
            ],
        );
        Fixture {
            root,
            clone,
            session,
        }
    }

    fn read(fixture: &Fixture) -> BranchRemote {
        let configured = resolve_upstream(&fixture.session);
        branch_remote(
            &fixture.session,
            Some("feature"),
            configured.as_deref().map(|name| ConfiguredUpstream {
                name,
                distance: None,
            }),
        )
    }

    #[test]
    fn a_branch_that_tracks_origin_main_is_not_pushed_yet() {
        let fixture = session_branch("not-pushed");
        commit(&fixture.session, "one");
        commit(&fixture.session, "two");

        assert_eq!(
            resolve_upstream(&fixture.session).as_deref(),
            Some("origin/main")
        );
        assert_eq!(
            read(&fixture),
            BranchRemote {
                tracking: None,
                distance: GitDistance::Unknown {
                    reason: GitUnknownReason::NoUpstream
                },
            }
        );
        std::fs::remove_dir_all(&fixture.root).unwrap();
    }

    #[test]
    fn eight_pushed_commits_leave_nothing_to_push_even_while_git_tracks_main() {
        let fixture = session_branch("already-pushed");
        for index in 0..8 {
            commit(&fixture.session, &format!("commit {index}"));
        }
        git_ok(&fixture.session, &["push", "--quiet", "origin", "feature"]);

        assert_eq!(
            git_ok(&fixture.session, &["rev-list", "--count", "@{u}..HEAD"]),
            "8"
        );
        assert_eq!(
            read(&fixture),
            BranchRemote {
                tracking: Some("origin/feature".to_string()),
                distance: GitDistance::Known {
                    ahead: 0,
                    behind: 0
                },
            }
        );
        std::fs::remove_dir_all(&fixture.root).unwrap();
    }

    #[test]
    fn only_the_commits_after_the_push_count_as_unpushed() {
        let fixture = session_branch("local-only-commits");
        commit(&fixture.session, "pushed");
        git_ok(&fixture.session, &["push", "--quiet", "origin", "feature"]);
        commit(&fixture.session, "local one");
        commit(&fixture.session, "local two");

        assert_eq!(
            read(&fixture).distance,
            GitDistance::Known {
                ahead: 2,
                behind: 0
            }
        );
        std::fs::remove_dir_all(&fixture.root).unwrap();
    }

    #[test]
    fn a_push_from_another_worktree_of_the_same_repo_is_seen_without_a_fetch() {
        let fixture = session_branch("other-worktree");
        commit(&fixture.session, "one");
        let other = fixture.root.join("other");
        git_ok(
            &fixture.clone,
            &[
                "worktree",
                "add",
                "--quiet",
                "--detach",
                other.to_str().unwrap(),
                "feature",
            ],
        );
        git_ok(
            &other,
            &["push", "--quiet", "origin", "HEAD:refs/heads/feature"],
        );

        assert_eq!(
            read(&fixture).distance,
            GitDistance::Known {
                ahead: 0,
                behind: 0
            }
        );
        std::fs::remove_dir_all(&fixture.root).unwrap();
    }

    #[test]
    fn a_force_pushed_remote_reads_as_diverged_once_its_head_is_synced() {
        let fixture = session_branch("diverged");
        commit(&fixture.session, "shared");
        git_ok(&fixture.session, &["push", "--quiet", "origin", "feature"]);
        commit(&fixture.session, "local one");
        commit(&fixture.session, "local two");
        let elsewhere = fixture.root.join("elsewhere");
        git_ok(
            &fixture.root,
            &[
                "clone",
                "--quiet",
                "-b",
                "feature",
                fixture.root.join("remote.git").to_str().unwrap(),
                elsewhere.to_str().unwrap(),
            ],
        );
        configure(&elsewhere);
        git_ok(&elsewhere, &["reset", "--quiet", "--hard", "HEAD~1"]);
        commit(&elsewhere, "rewritten one");
        let remote_head = commit(&elsewhere, "rewritten two");
        git_ok(
            &elsewhere,
            &["push", "--quiet", "--force", "origin", "feature"],
        );

        assert_eq!(
            read(&fixture).distance,
            GitDistance::Known {
                ahead: 2,
                behind: 0
            }
        );
        assert_eq!(
            sync_branch_ref(&fixture.session, "feature", &remote_head, None),
            SyncOutcome::Updated
        );
        assert_eq!(
            read(&fixture).distance,
            GitDistance::Known {
                ahead: 3,
                behind: 2
            }
        );
        assert_eq!(
            sync_branch_ref(&fixture.session, "feature", &remote_head, None),
            SyncOutcome::Unchanged
        );
        std::fs::remove_dir_all(&fixture.root).unwrap();
    }

    #[test]
    fn a_missing_tracking_ref_catches_up_to_the_pull_request_head() {
        let fixture = session_branch("stale-ref");
        let pushed = commit(&fixture.session, "one");
        git_ok(&fixture.session, &["push", "--quiet", "origin", "feature"]);
        git_ok(
            &fixture.session,
            &["update-ref", "-d", "refs/remotes/origin/feature"],
        );
        assert_eq!(read(&fixture).tracking, None);

        assert_eq!(
            sync_branch_ref(&fixture.session, "feature", &pushed, None),
            SyncOutcome::Updated
        );
        assert_eq!(
            read(&fixture).distance,
            GitDistance::Known {
                ahead: 0,
                behind: 0
            }
        );
        std::fs::remove_dir_all(&fixture.root).unwrap();
    }

    #[test]
    fn a_branch_the_remote_never_received_reads_as_unchanged_and_never_as_failed() {
        let fixture = session_branch("never-pushed");
        let local = commit(&fixture.session, "one");

        let outcome = sync_branch_ref(&fixture.session, "feature", &local, None);

        assert_eq!(outcome, SyncOutcome::Unchanged);
        assert_eq!(read(&fixture).tracking, None);
        std::fs::remove_dir_all(&fixture.root).unwrap();
    }

    #[test]
    fn a_deleted_remote_branch_with_a_stale_tracking_ref_keeps_the_failed_fetch() {
        let fixture = session_branch("deleted-remote-branch");
        let pushed = commit(&fixture.session, "one");
        git_ok(&fixture.session, &["push", "--quiet", "origin", "feature"]);
        git_ok(
            &fixture.root.join("remote.git"),
            &["update-ref", "-d", "refs/heads/feature"],
        );
        let local = commit(&fixture.session, "two");

        assert!(fetch_branch_ref(&fixture.session, "origin", "feature", None).is_some());
        let outcome = sync_branch_ref(&fixture.session, "feature", &local, None);

        let SyncOutcome::Failed { message } = outcome else {
            panic!("expected a failed sync, found {outcome:?}");
        };
        assert!(message.contains("find remote ref"));
        assert_eq!(
            git_ok(
                &fixture.session,
                &["rev-parse", "refs/remotes/origin/feature"]
            ),
            pushed
        );
        std::fs::remove_dir_all(&fixture.root).unwrap();
    }

    #[test]
    fn a_wrong_remote_reads_as_failed_and_never_as_nothing_new() {
        let fixture = session_branch("wrong-remote");
        let pushed = commit(&fixture.session, "one");
        git_ok(&fixture.session, &["push", "--quiet", "origin", "feature"]);
        git_ok(
            &fixture.session,
            &["update-ref", "-d", "refs/remotes/origin/feature"],
        );
        let missing = fixture.root.join("no-such-remote.git");
        git_ok(
            &fixture.session,
            &["remote", "set-url", "origin", missing.to_str().unwrap()],
        );

        let outcome = sync_branch_ref(&fixture.session, "feature", &pushed, None);

        let SyncOutcome::Failed { message } = outcome else {
            panic!("expected a failed sync, found {outcome:?}");
        };
        assert!(!message.is_empty());
        assert_eq!(read(&fixture).tracking, None);
        std::fs::remove_dir_all(&fixture.root).unwrap();
    }

    #[test]
    fn a_failed_sync_hides_the_credentials_of_the_remote_url() {
        let fixture = session_branch("failed-redacted");
        git_ok(
            &fixture.session,
            &["update-ref", "-d", "refs/remotes/origin/feature"],
        );
        git_ok(
            &fixture.session,
            &[
                "remote",
                "set-url",
                "origin",
                "https://ci-user:s3cret@127.0.0.1:1/harborline/ledger-core.git",
            ],
        );

        let outcome = sync_branch_ref(&fixture.session, "feature", "deadbeef", None);

        let SyncOutcome::Failed { message } = outcome else {
            panic!("expected a failed sync, found {outcome:?}");
        };
        assert!(!message.contains("s3cret"));
        std::fs::remove_dir_all(&fixture.root).unwrap();
    }

    #[test]
    fn a_pruned_own_upstream_reads_as_gone() {
        let fixture = session_branch("gone");
        commit(&fixture.session, "one");
        git_ok(
            &fixture.session,
            &["push", "--quiet", "--set-upstream", "origin", "feature"],
        );
        git_ok(
            &fixture.session,
            &["update-ref", "-d", "refs/remotes/origin/feature"],
        );

        assert_eq!(
            branch_remote(
                &fixture.session,
                Some("feature"),
                Some(ConfiguredUpstream {
                    name: "origin/feature",
                    distance: None,
                }),
            ),
            BranchRemote {
                tracking: Some("origin/feature".to_string()),
                distance: GitDistance::Unknown {
                    reason: GitUnknownReason::UpstreamGone
                },
            }
        );
        std::fs::remove_dir_all(&fixture.root).unwrap();
    }

    #[test]
    fn a_configured_own_upstream_reuses_the_status_distance_without_spawning_git() {
        let fixture = session_branch("fast-path");
        crate::worktree::git_argv_log::reset();

        let remote = branch_remote(
            &fixture.session,
            Some("feature"),
            Some(ConfiguredUpstream {
                name: "origin/feature",
                distance: Some((3, 1)),
            }),
        );

        assert!(crate::worktree::git_argv_log::recorded().is_empty());
        assert_eq!(
            remote.distance,
            GitDistance::Known {
                ahead: 3,
                behind: 1
            }
        );
        std::fs::remove_dir_all(&fixture.root).unwrap();
    }

    #[test]
    fn a_detached_head_has_no_branch_remote() {
        let fixture = session_branch("detached");

        assert_eq!(
            branch_remote(&fixture.session, None, None).distance,
            GitDistance::Unknown {
                reason: GitUnknownReason::DetachedHead
            }
        );
        std::fs::remove_dir_all(&fixture.root).unwrap();
    }

    fn upstream_of(fixture: &Fixture) -> Option<String> {
        resolve_upstream(&fixture.session)
    }

    #[test]
    fn a_sha_push_leaves_the_branch_tracking_its_remote_branch() {
        let fixture = session_branch("sha-push");
        git_ok(&fixture.session, &["branch", "--unset-upstream"]);
        let sha = commit(&fixture.session, "one");
        let args = crate::github::push_args(Some("feature"), Some(&sha)).unwrap();
        let args: Vec<&str> = args.iter().map(String::as_str).collect();
        git_ok(&fixture.session, &args);

        ensure_upstream(&fixture.session, "feature");

        assert_eq!(upstream_of(&fixture).as_deref(), Some("origin/feature"));
        git_ok(&fixture.session, &["push"]);
        std::fs::remove_dir_all(&fixture.root).unwrap();
    }

    #[test]
    fn a_branch_pushed_by_hand_gets_its_upstream_on_the_next_status_read() {
        let fixture = session_branch("status-heal");
        git_ok(&fixture.session, &["branch", "--unset-upstream"]);
        commit(&fixture.session, "one");
        git_ok(&fixture.session, &["push", "--quiet", "origin", "feature"]);
        assert_eq!(upstream_of(&fixture), None);

        let status = crate::worktree::worktree_status_blocking(
            fixture.session.to_string_lossy().into_owned(),
            None,
        )
        .unwrap();

        assert_eq!(upstream_of(&fixture).as_deref(), Some("origin/feature"));
        assert_eq!(status.upstream.as_deref(), Some("origin/feature"));
        std::fs::remove_dir_all(&fixture.root).unwrap();
    }

    #[test]
    fn a_local_ref_named_like_the_remote_branch_does_not_block_the_upstream() {
        let fixture = session_branch("ambiguous-ref");
        git_ok(&fixture.session, &["branch", "--unset-upstream"]);
        commit(&fixture.session, "one");
        git_ok(&fixture.session, &["push", "--quiet", "origin", "feature"]);
        git_ok(&fixture.session, &["tag", "origin/feature"]);

        ensure_upstream(&fixture.session, "feature");

        assert_eq!(
            crate::worktree::git(
                &fixture.session,
                &["config", "--get", "branch.feature.merge"]
            )
            .unwrap()
            .trim(),
            "refs/heads/feature"
        );
        std::fs::remove_dir_all(&fixture.root).unwrap();
    }

    #[test]
    fn no_remote_branch_changes_nothing() {
        let fixture = session_branch("no-remote-branch");
        git_ok(&fixture.session, &["branch", "--unset-upstream"]);

        ensure_upstream(&fixture.session, "feature");

        assert_eq!(upstream_of(&fixture), None);
        std::fs::remove_dir_all(&fixture.root).unwrap();
    }

    #[test]
    fn an_existing_upstream_with_another_name_is_left_alone() {
        let fixture = session_branch("keeps-upstream");
        commit(&fixture.session, "one");
        git_ok(&fixture.session, &["push", "--quiet", "origin", "feature"]);

        ensure_upstream(&fixture.session, "feature");

        assert_eq!(upstream_of(&fixture).as_deref(), Some("origin/main"));
        std::fs::remove_dir_all(&fixture.root).unwrap();
    }

    #[test]
    fn a_detached_head_is_a_no_op() {
        let fixture = session_branch("detached-ensure");
        git_ok(&fixture.session, &["branch", "--unset-upstream"]);
        git_ok(&fixture.session, &["push", "--quiet", "origin", "feature"]);
        git_ok(&fixture.session, &["checkout", "--quiet", "--detach"]);

        ensure_upstream(&fixture.session, "feature");

        git_ok(&fixture.session, &["checkout", "--quiet", "feature"]);
        assert_eq!(upstream_of(&fixture), None);
        std::fs::remove_dir_all(&fixture.root).unwrap();
    }
}
