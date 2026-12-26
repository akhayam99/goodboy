use super::check::{check_trial, expected_tree, CheckInput};
use super::commits::{changed_files, is_ancestor, rev_parse_all, single_parent, tree_of, Author};
use super::copies::{keep_review, kept_review, now_secs};
use super::plan::{combined_message, message_of, order_steps, resolved_steps, short, start_of};
use super::reservation::discard_copy;
use super::trial::trial;
use super::types::{HistoryPlanArgs, HistoryStep, HistoryVerb, ShaMove, TrialResult};
use crate::worktree::signed_commit::{commit_as_person, Committed, TreeCommit};
use crate::worktree::{
    git, in_progress_operation, read_working_tree, resolve_commit, GitWorkingTree, WorktreeError,
};
use serde::{Deserialize, Serialize};
use std::path::Path;

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RewriterPrepareArgs {
    pub plan: HistoryPlanArgs,
    pub slug: String,
}

#[tauri::command]
pub async fn history_rewriter_prepare(
    args: RewriterPrepareArgs,
) -> Result<TrialResult, WorktreeError> {
    tauri::async_runtime::spawn_blocking(move || trial(&args.plan, &args.slug, true))
        .await
        .map_err(|e| WorktreeError::Io(std::io::Error::other(e.to_string())))?
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RewriterCollectArgs {
    pub plan: HistoryPlanArgs,
    pub copy_path: String,
    #[serde(default)]
    pub skipped: Vec<String>,
    #[serde(default)]
    pub keeps_copy: bool,
    #[serde(default)]
    pub conflict_files: Vec<String>,
    #[serde(default)]
    pub reviewed_head: Option<String>,
}

#[derive(Debug, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct RewriterCheck {
    pub head: Option<String>,
    pub map: Vec<ShaMove>,
    pub problems: Vec<String>,
    pub is_tree_equal: bool,
    pub changed_files: Vec<String>,
    pub unexpected_files: Vec<String>,
    pub review: Option<RewriterReview>,
}

#[derive(Debug, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct RewriterReview {
    pub copy_head: String,
    pub diff: String,
    pub kept_until: u64,
}

struct ExpectedGroup {
    members: Vec<String>,
    message: String,
    author: Author,
}

fn expected_groups(
    cwd: &Path,
    ordered: &[HistoryStep],
) -> Result<Vec<ExpectedGroup>, WorktreeError> {
    let mut groups: Vec<ExpectedGroup> = Vec::new();
    for step in ordered {
        if step.verb == HistoryVerb::Drop {
            continue;
        }
        let info = single_parent(cwd, &step.sha)?;
        let is_folding = matches!(step.verb, HistoryVerb::Squash | HistoryVerb::Fixup);
        if is_folding {
            if let Some(current) = groups.last_mut() {
                current.message = combined_message(step, &current.message, &info);
                current.members.push(step.sha.clone());
                continue;
            }
        }
        groups.push(ExpectedGroup {
            members: vec![step.sha.clone()],
            message: message_of(step, &info),
            author: info.author(),
        });
    }
    Ok(groups)
}

pub(super) fn copy_problem(copy: &Path) -> Option<String> {
    if in_progress_operation(copy).is_some() {
        return Some("The copy still has a cherry-pick or merge in progress.".to_string());
    }
    match read_working_tree(copy) {
        GitWorkingTree::Known {
            staged,
            unstaged,
            unmerged,
            ..
        } if staged + unstaged + unmerged > 0 => {
            Some("The copy has changes that were never committed.".to_string())
        }
        GitWorkingTree::Known { .. } => None,
        GitWorkingTree::Unknown { .. } => Some("Couldn't read the copy.".to_string()),
    }
}

pub(crate) fn collect_rewrite(args: &RewriterCollectArgs) -> Result<RewriterCheck, WorktreeError> {
    let cwd = Path::new(&args.plan.worktree_path);
    let copy = Path::new(&args.copy_path);
    if !cwd.exists() {
        return Err(WorktreeError::RepoNotFound(args.plan.worktree_path.clone()));
    }
    if !copy.exists() {
        return Err(WorktreeError::RepoNotFound(args.copy_path.clone()));
    }
    let base = resolve_commit(cwd, &args.plan.base)?;
    let start = resolve_commit(cwd, start_of(&args.plan))?;
    let old_head = resolve_commit(cwd, &args.plan.head)?;
    let steps = resolved_steps(cwd, &args.plan.steps)?;
    let ordered = order_steps(&steps)?;
    let groups = expected_groups(cwd, &ordered)?;
    let mut problems = Vec::new();
    if !args.skipped.is_empty() {
        problems.push(format!(
            "The rewriter skipped {} that the plan keeps; every planned commit must stay, even an empty one.",
            args.skipped
                .iter()
                .map(|sha| short(sha))
                .collect::<Vec<_>>()
                .join(", ")
        ));
    }
    if let Some(problem) = copy_problem(copy) {
        problems.push(problem);
    }
    let copy_head = resolve_commit(copy, "HEAD")?;
    let range = format!("{start}..{copy_head}");
    let made: Vec<String> = git(copy, &["rev-list", "--reverse", "--first-parent", &range])?
        .lines()
        .map(str::trim)
        .filter(|line| !line.is_empty())
        .map(str::to_string)
        .collect();
    if !is_ancestor(copy, &start, &copy_head) {
        problems.push("The copy is no longer built on the plan base.".to_string());
    }
    if made.len() != groups.len() {
        problems.push(format!(
            "The rewriter made {} {}, the plan has {}.",
            made.len(),
            match made.len() {
                1 => "commit",
                _ => "commits",
            },
            groups.len()
        ));
    }
    if !problems.is_empty() {
        return Ok(RewriterCheck {
            head: None,
            map: Vec::new(),
            problems,
            is_tree_equal: false,
            changed_files: Vec::new(),
            unexpected_files: Vec::new(),
            review: None,
        });
    }
    let mut tip = start.clone();
    let mut map = Vec::new();
    for (commit, group) in made.iter().zip(groups.iter()) {
        let is_original = group.members.len() == 1
            && group.members.first() == Some(commit)
            && rev_parse_all(cwd, &[format!("{commit}^")]).as_deref() == Some(&[tip.clone()][..]);
        if is_original {
            tip = commit.clone();
            map.push(ShaMove {
                from: commit.clone(),
                to: Some(tip.clone()),
            });
            continue;
        }
        let tree = tree_of(copy, commit)?;
        tip = match commit_as_person(
            cwd,
            &TreeCommit {
                tree: &tree,
                parent: &tip,
                message: &group.message,
                author_name: &group.author.name,
                author_email: &group.author.email,
                author_date: &group.author.date,
            },
        )? {
            Committed::Made(sha) => sha,
            Committed::NotSigned { reason } => return Err(WorktreeError::NotSigned { reason }),
        };
        for member in &group.members {
            map.push(ShaMove {
                from: member.clone(),
                to: Some(tip.clone()),
            });
        }
    }
    for step in &ordered {
        if map.iter().any(|moved| moved.from == step.sha) {
            continue;
        }
        map.push(ShaMove {
            from: step.sha.clone(),
            to: None,
        });
    }
    let input = CheckInput {
        base: &base,
        start: &start,
        old_head: &old_head,
        new_head: &tip,
        steps: &steps,
        ordered: &ordered,
        made: Some(groups.len()),
    };
    let check = check_trial(cwd, None, &input);
    let can_review = !check.unexpected_files.is_empty() && check.problems.len() == 1;
    if let Some(reviewed_head) = &args.reviewed_head {
        let is_alive = kept_review(copy).is_some_and(|review| {
            review.kept_until > now_secs() && review.copy_head == *reviewed_head
        });
        if !is_alive || reviewed_head != &copy_head || !can_review {
            return Err(super::plan::plan_error(
                "the reviewed copy changed or expired; review it again",
            ));
        }
    }
    if !check.is_passed && args.reviewed_head.is_none() {
        let review = (|| -> Result<Option<RewriterReview>, WorktreeError> {
            if check.unexpected_files.is_empty() {
                return Ok(None);
            }
            let kept_until = keep_review(copy, &copy_head)?;
            log::info!(
                "history review: unexpected_count={}, intersects_conflict={}",
                check.unexpected_files.len(),
                check
                    .unexpected_files
                    .iter()
                    .any(|file| args.conflict_files.contains(file))
            );
            let expected = expected_tree(cwd, &input, start != base)
                .0
                .unwrap_or(tree_of(cwd, &old_head)?);
            let mut diff_args = vec!["--literal-pathspecs", "diff", &expected, &tip, "--"];
            diff_args.extend(check.unexpected_files.iter().map(String::as_str));
            let diff = git(cwd, &diff_args)?;
            Ok(can_review.then_some(RewriterReview {
                copy_head,
                diff,
                kept_until,
            }))
        })()?;
        return Ok(RewriterCheck {
            head: None,
            map: Vec::new(),
            problems: check.problems,
            is_tree_equal: false,
            changed_files: Vec::new(),
            unexpected_files: check.unexpected_files,
            review,
        });
    }
    if !args.keeps_copy {
        discard_copy(&args.copy_path);
    }
    Ok(RewriterCheck {
        is_tree_equal: tree_of(cwd, &tip)? == tree_of(cwd, &old_head)?,
        changed_files: changed_files(cwd, &old_head, &tip),
        head: Some(tip),
        map,
        problems,
        unexpected_files: check.unexpected_files,
        review: None,
    })
}

#[tauri::command]
pub async fn history_rewriter_collect(
    args: RewriterCollectArgs,
) -> Result<RewriterCheck, WorktreeError> {
    tauri::async_runtime::spawn_blocking(move || collect_rewrite(&args))
        .await
        .map_err(|e| WorktreeError::Io(std::io::Error::other(e.to_string())))?
}

#[cfg(test)]
mod tests;
