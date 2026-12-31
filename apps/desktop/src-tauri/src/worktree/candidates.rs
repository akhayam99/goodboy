use super::error::WorktreeError;
use super::git::{git, is_ancestor, resolve_commit};
use super::slug::sanitize_slug;
use super::status::read_working_tree;
use super::types::{
    GitWorkingTree, IntegrateCandidateArgs, IntegratedCandidate, IntegrationLanding,
    QuarantineCandidateArgs, QuarantinedCandidate, SplitCandidate, SplitCandidatePick,
    SplitCandidatesArgs,
};
use branch_move::{move_branch, BranchMove, BranchTarget};
use std::path::{Path, PathBuf};

const FIX_IN_THE_WAY: &str =
    "the fix no longer applies on the branch: a file in your working tree is in its way";
const KEPT_IN_THE_WAY: &str =
    "your uncommitted changes touch the files of the fix, so the branch was left as the agent left it";
const NOT_ON_BRANCH: &str = "the fix commit is not on your branch, so nothing was marked as landed";

fn landed_on_branch(path: &Path, sha: String) -> Result<IntegratedCandidate, WorktreeError> {
    if !is_ancestor(path, &sha, "HEAD") {
        return Err(WorktreeError::Git {
            message: NOT_ON_BRANCH.to_string(),
        });
    }
    Ok(IntegratedCandidate {
        sha,
        landing: IntegrationLanding::Commits,
        not_signed: None,
    })
}

fn candidate_ref(candidate_id: &str) -> String {
    format!("refs/goodboy/candidates/{}", sanitize_slug(candidate_id))
}

fn journal_path(cwd: &Path, candidate_id: &str) -> Result<PathBuf, WorktreeError> {
    let git_dir = git(cwd, &["rev-parse", "--absolute-git-dir"])?;
    let dir = Path::new(git_dir.trim()).join("goodboy-candidate-integrations");
    Ok(dir.join(format!("{}.journal", sanitize_slug(candidate_id))))
}

fn ensure_integrable_tree(cwd: &Path) -> Result<(), WorktreeError> {
    let tree = read_working_tree(cwd);
    let blocking = match tree {
        GitWorkingTree::Known {
            staged,
            unstaged,
            unmerged,
            ..
        } => staged + unstaged + unmerged,
        GitWorkingTree::Unknown { .. } => {
            return Err(WorktreeError::Git {
                message: "cannot verify the working tree because git status failed".to_string(),
            })
        }
    };
    if blocking > 0 {
        return Err(WorktreeError::Git {
            message: format!(
                "{blocking} uncommitted change(s) in the worktree: integrating would overwrite them"
            ),
        });
    }
    Ok(())
}

#[tauri::command]
pub async fn worktree_integrate_candidate(
    app: tauri::AppHandle,
    args: IntegrateCandidateArgs,
) -> Result<IntegratedCandidate, WorktreeError> {
    tauri::async_runtime::spawn_blocking(move || {
        if let Some(holder) = crate::turn::folder_writer(&app, &args.worktree_path) {
            return Err(WorktreeError::FolderBusy { holder });
        }
        worktree_integrate_candidate_blocking(args)
    })
    .await
    .map_err(|error| WorktreeError::Io(std::io::Error::other(error.to_string())))?
}

fn worktree_integrate_candidate_blocking(
    args: IntegrateCandidateArgs,
) -> Result<IntegratedCandidate, WorktreeError> {
    let path = Path::new(&args.worktree_path);
    if !path.exists() {
        return Err(WorktreeError::RepoNotFound(args.worktree_path));
    }
    let expected = resolve_commit(path, &args.expected_head)?;
    let candidate = resolve_commit(path, &args.candidate_sha)?;
    let journal = journal_path(path, &args.candidate_id)?;
    let picking = journal.with_extension("picking");
    if picking.exists() {
        crate::logging::note_failure("cherry-pick abort", git(path, &["cherry-pick", "--abort"]));
        std::fs::remove_file(&picking)?;
    }
    let target = BranchTarget::capture(path)?;
    let actual = target.head.clone();
    if owner_tree::carries_owner_tree(path, &expected, &candidate)? {
        undo_landing::drop_old_landings(path, &journal);
        return owner_tree::integrate_onto_owner_tree(owner_tree::OwnerTreeIntegration {
            path,
            id: &args.candidate_id,
            journal: &journal,
            expected: &expected,
            candidate: &candidate,
            target: &target,
            should_rebase: args.should_rebase,
        });
    }
    if journal.exists() {
        let recorded = std::fs::read_to_string(&journal)?;
        let mut lines = recorded.lines().map(str::trim);
        if lines.next() != Some(candidate.as_str()) {
            return Err(WorktreeError::Git {
                message: "the integration journal holds a different commit for this candidate"
                    .to_string(),
            });
        }
        let integrated = lines.next().unwrap_or(candidate.as_str()).to_string();
        if is_ancestor(path, &integrated, &actual) {
            return landed_on_branch(path, integrated);
        }
    }
    if !is_ancestor(path, &expected, &candidate) {
        return Err(WorktreeError::Git {
            message: "the candidate is not based on the expected branch head".to_string(),
        });
    }
    if !is_ancestor(path, &expected, &actual) {
        if !args.should_rebase {
            return Err(rebase_guard::moved_error(&journal, &target, &expected)?);
        }
        rebase_guard::ensure_same_branch(path, &journal, &expected, &target)?;
    }
    ensure_integrable_tree(path)?;
    let journal_dir = journal.parent().ok_or_else(|| WorktreeError::Git {
        message: "the integration journal has no parent directory".to_string(),
    })?;
    std::fs::create_dir_all(journal_dir)?;
    if actual == expected {
        write_journal(&journal, &[&candidate])?;
        move_branch(BranchMove {
            path,
            target: &target,
            to: &candidate,
            in_the_way: FIX_IN_THE_WAY,
        })?;
        return landed_on_branch(path, candidate);
    }
    if let Some(integrated) = landed_equivalent(path, &expected, &candidate, &actual)? {
        write_journal(&journal, &[&candidate, &integrated])?;
        return landed_on_branch(path, integrated);
    }
    std::fs::write(&picking, format!("{candidate}\n"))?;
    let range = format!("{expected}..{candidate}");
    if git(path, &["cherry-pick", "--allow-empty", &range]).is_err() {
        crate::logging::note_failure("cherry-pick abort", git(path, &["cherry-pick", "--abort"]));
        crate::logging::note_failure(
            "candidate reset",
            git(path, &["reset", "--hard", "--quiet", &actual]),
        );
        std::fs::remove_file(&picking)?;
        return Err(WorktreeError::Git {
            message: "the fix no longer applies on the branch".to_string(),
        });
    }
    let integrated = resolve_commit(path, "HEAD")?;
    write_journal(&journal, &[&candidate, &integrated])?;
    std::fs::remove_file(&picking)?;
    landed_on_branch(path, integrated)
}

pub(crate) fn landed_equivalent(
    cwd: &Path,
    expected: &str,
    candidate: &str,
    actual: &str,
) -> Result<Option<String>, WorktreeError> {
    let pending = git(cwd, &["cherry", actual, candidate, expected])?;
    let marks: Vec<&str> = pending
        .lines()
        .filter_map(|line| line.split_whitespace().next())
        .collect();
    if marks.is_empty() || marks.iter().any(|mark| *mark != "-") {
        return Ok(None);
    }
    let landed = git(cwd, &["cherry", candidate, actual, expected])?;
    Ok(landed
        .lines()
        .filter_map(|line| line.strip_prefix("- "))
        .map(str::trim)
        .next_back()
        .map(str::to_string))
}

fn write_journal(journal: &Path, lines: &[&str]) -> Result<(), WorktreeError> {
    let pending = journal.with_extension("pending");
    let body: String = lines.iter().map(|line| format!("{line}\n")).collect();
    std::fs::write(&pending, body)?;
    crate::proc::rename::replace(&pending, journal)?;
    Ok(())
}

fn move_head_back(
    path: &Path,
    rest_at: &str,
    raw_tip: &str,
    keeping: Option<&BranchTarget>,
) -> Result<(), WorktreeError> {
    if let Some(target) = keeping {
        return move_branch(BranchMove {
            path,
            target,
            to: rest_at,
            in_the_way: KEPT_IN_THE_WAY,
        });
    }
    git(path, &["update-ref", "HEAD", rest_at, raw_tip])?;
    git(path, &["reset", "--hard", "--quiet", rest_at])?;
    Ok(())
}

#[tauri::command]
pub async fn worktree_quarantine_candidate(
    args: QuarantineCandidateArgs,
) -> Result<QuarantinedCandidate, WorktreeError> {
    tauri::async_runtime::spawn_blocking(move || worktree_quarantine_candidate_blocking(args))
        .await
        .map_err(|error| WorktreeError::Io(std::io::Error::other(error.to_string())))?
}

fn worktree_quarantine_candidate_blocking(
    args: QuarantineCandidateArgs,
) -> Result<QuarantinedCandidate, WorktreeError> {
    let path = Path::new(&args.worktree_path);
    if !path.exists() {
        return Err(WorktreeError::RepoNotFound(args.worktree_path));
    }
    let base = resolve_commit(path, &args.base_sha)?;
    let target = BranchTarget::capture(path)?;
    let head = target.head.clone();
    let keeping = args.should_keep_uncommitted.then_some(&target);
    if !is_ancestor(path, &base, &head) {
        return Err(WorktreeError::Git {
            message: "the branch head is not built on the recorded candidate base".to_string(),
        });
    }
    let is_dirty = match read_working_tree(path) {
        GitWorkingTree::Known { changed, .. } => changed > 0,
        GitWorkingTree::Unknown { .. } => {
            return Err(WorktreeError::Git {
                message: "cannot verify the working tree because git status failed".to_string(),
            })
        }
    };
    if is_dirty && !args.should_keep_uncommitted {
        git(path, &["add", "--update"])?;
        let staged = git(path, &["diff", "--cached", "--name-only"])?;
        if !staged.trim().is_empty() {
            git(
                path,
                &[
                    "commit",
                    "--no-verify",
                    "--quiet",
                    "-m",
                    &format!("candidate {}", sanitize_slug(&args.candidate_id)),
                ],
            )?;
        }
    }
    let raw_tip = resolve_commit(path, "HEAD")?;
    if raw_tip == base || owner_tree::holds_only_owner_tree(path, &base, &raw_tip)? {
        return Ok(QuarantinedCandidate {
            sha: None,
            base_sha: base,
        });
    }
    let tip = scrub::scrub_environment(path, &base, &raw_tip, &args.candidate_id)?;
    if tip == base {
        move_head_back(path, &base, &raw_tip, keeping)?;
        return Ok(QuarantinedCandidate {
            sha: None,
            base_sha: base,
        });
    }
    git(
        path,
        &["update-ref", &candidate_ref(&args.candidate_id), &tip],
    )?;
    let rest_at = match args.stack {
        true => &tip,
        false => &base,
    };
    move_head_back(path, rest_at, &raw_tip, keeping)?;
    Ok(QuarantinedCandidate {
        sha: Some(tip),
        base_sha: base,
    })
}

#[tauri::command]
pub async fn worktree_split_candidates(
    args: SplitCandidatesArgs,
) -> Result<Vec<SplitCandidate>, WorktreeError> {
    tauri::async_runtime::spawn_blocking(move || worktree_split_candidates_blocking(args))
        .await
        .map_err(|error| WorktreeError::Io(std::io::Error::other(error.to_string())))?
}

fn worktree_split_candidates_blocking(
    args: SplitCandidatesArgs,
) -> Result<Vec<SplitCandidate>, WorktreeError> {
    let path = Path::new(&args.worktree_path);
    if !path.exists() {
        return Err(WorktreeError::RepoNotFound(args.worktree_path));
    }
    let base = resolve_commit(path, &args.base_sha)?;
    if args.stack {
        ensure_integrable_tree(path)?;
        return split_stacked(path, &base, args.picks);
    }
    if resolve_commit(path, "HEAD")? != base {
        return Err(WorktreeError::Git {
            message: "the copy is not at the candidate base".to_string(),
        });
    }
    ensure_integrable_tree(path)?;
    let mut out = Vec::with_capacity(args.picks.len());
    for pick in args.picks {
        let sha = split_one(path, &base, &pick)?;
        out.push(SplitCandidate {
            candidate_id: pick.candidate_id,
            sha,
        });
    }
    Ok(out)
}

fn unsplit(picks: Vec<SplitCandidatePick>) -> Vec<SplitCandidate> {
    picks
        .into_iter()
        .map(|pick| SplitCandidate {
            candidate_id: pick.candidate_id,
            sha: None,
        })
        .collect()
}

fn split_stacked(
    path: &Path,
    base: &str,
    picks: Vec<SplitCandidatePick>,
) -> Result<Vec<SplitCandidate>, WorktreeError> {
    let head = resolve_commit(path, "HEAD")?;
    if !is_ancestor(path, base, &head) {
        return Err(WorktreeError::Git {
            message: "the copy is not built on the candidate base".to_string(),
        });
    }
    let range = format!("{base}..{head}");
    let merges = git(path, &["rev-list", "--merges", &range])?;
    if !merges.trim().is_empty() {
        return Ok(unsplit(picks));
    }
    let commits = owner_tree::commits_between(path, base, &head)?;
    if commits.iter().any(|commit| commit.is_owner_tree) {
        return Ok(unsplit(picks));
    }
    let order: Vec<String> = commits.into_iter().map(|commit| commit.sha).collect();
    let mut placed: Vec<(usize, String, String)> = Vec::with_capacity(picks.len());
    for pick in &picks {
        let Ok(commit) = resolve_commit(path, &pick.commit_sha) else {
            return Ok(unsplit(picks));
        };
        let Some(index) = order.iter().position(|item| *item == commit) else {
            return Ok(unsplit(picks));
        };
        placed.push((index, commit, pick.candidate_id.clone()));
    }
    placed.sort_by_key(|(index, _, _)| *index);
    let is_contiguous = placed.iter().enumerate().all(|(slot, item)| slot == item.0);
    if placed.len() != order.len() || !is_contiguous {
        return Ok(unsplit(picks));
    }
    for (_, commit, candidate_id) in &placed {
        git(path, &["update-ref", &candidate_ref(candidate_id), commit])?;
    }
    Ok(placed
        .into_iter()
        .map(|(_, commit, candidate_id)| SplitCandidate {
            candidate_id,
            sha: Some(commit),
        })
        .collect())
}

fn split_one(
    path: &Path,
    base: &str,
    pick: &SplitCandidatePick,
) -> Result<Option<String>, WorktreeError> {
    let Ok(commit) = resolve_commit(path, &pick.commit_sha) else {
        return Ok(None);
    };
    if git(path, &["cherry-pick", "--allow-empty", &commit]).is_err() {
        crate::logging::note_failure(
            "split cherry-pick abort",
            git(path, &["cherry-pick", "--abort"]),
        );
        git(path, &["reset", "--hard", "--quiet", base])?;
        return Ok(None);
    }
    let tip = resolve_commit(path, "HEAD")?;
    git(
        path,
        &["update-ref", &candidate_ref(&pick.candidate_id), &tip],
    )?;
    git(path, &["reset", "--hard", "--quiet", base])?;
    Ok(Some(tip))
}

mod branch_move;
mod fix_commits;
mod owner_tree;
mod rebase_guard;
mod scrub;
mod undo_landing;

pub(crate) use owner_tree::{owner_tree_base, owner_tree_on, TempIndex};
pub(crate) use undo_landing::*;

#[cfg(test)]
mod tests;
