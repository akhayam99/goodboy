use super::{rebase_plan, RebasePlan};
use crate::history::fixtures::{branch, commit, git_ok, init_repo, slug, step, with_remote};
use crate::history::predict::predict;
use crate::history::trial::trial;
use crate::history::types::{HistoryPlanArgs, HistoryVerb, StepOutcome};
use std::path::Path;

#[test]
fn a_rebase_plan_lists_the_branch_commits_onto_origin() {
    let b = branch("rebase-plan");
    with_remote(&b);
    git_ok(&b.root, &["checkout", "main"]);
    let upstream = commit(&b.root, "readme.txt", "hello\n", "main moves on");
    git_ok(&b.root, &["push", "origin", "main"]);
    git_ok(&b.root, &["checkout", "feature"]);
    let plan = rebase_plan(&b.root, Some("main"), true).unwrap();
    assert_eq!(plan.onto, upstream);
    assert_eq!(plan.onto_ref, "origin/main");
    assert_eq!(plan.merge_base, b.base);
    assert_eq!(plan.behind, 1);
    assert_eq!(
        plan.commits
            .iter()
            .map(|c| c.sha.clone())
            .collect::<Vec<_>>(),
        vec![b.a.clone(), b.b.clone(), b.c.clone()]
    );
    let args = plan_args_for_rebase(&b.root, &plan);
    let prediction = predict(&args).unwrap();
    assert!(prediction
        .steps
        .iter()
        .all(|step| step.outcome == StepOutcome::Clean));
}

#[test]
fn a_rebase_plan_fetches_a_base_branch_that_only_exists_on_origin() {
    let b = branch("rebase-plan-origin-only");
    with_remote(&b);
    git_ok(&b.root, &["checkout", "-b", "stack-base", "main"]);
    let stacked = commit(&b.root, "stack.txt", "stack\n", "stack base moves on");
    git_ok(&b.root, &["push", "origin", "stack-base"]);
    git_ok(&b.root, &["checkout", "feature"]);
    git_ok(&b.root, &["branch", "-D", "stack-base"]);
    git_ok(
        &b.root,
        &["update-ref", "-d", "refs/remotes/origin/stack-base"],
    );
    git_ok(
        &b.root,
        &[
            "config",
            "remote.origin.fetch",
            "+refs/heads/main:refs/remotes/origin/main",
        ],
    );
    let plan = rebase_plan(&b.root, Some("stack-base"), true).unwrap();
    assert_eq!(plan.onto_ref, "origin/stack-base");
    assert_eq!(plan.onto, stacked);
}

#[test]
fn a_rebase_plan_says_the_base_branch_is_gone_when_no_copy_exists() {
    let b = branch("rebase-plan-base-gone");
    with_remote(&b);
    let error = rebase_plan(&b.root, Some("stack-base"), true).unwrap_err();
    let message = error.to_string();
    assert!(message.contains("stack-base is gone"), "{message}");
    assert!(message.contains("Pick another base branch"), "{message}");
    assert!(!message.contains("unknown commit"), "{message}");
}

#[test]
fn a_rebase_plan_keeps_the_fetch_failure_when_the_origin_cannot_be_reached() {
    let b = branch("rebase-plan-base-unfetched");
    with_remote(&b);
    git_ok(
        &b.root,
        &[
            "remote",
            "set-url",
            "origin",
            "/nonexistent/notify-relay.git",
        ],
    );
    let error = rebase_plan(&b.root, Some("stack-base"), true).unwrap_err();
    let message = error.to_string();
    assert!(
        message.contains("fetching it from origin failed"),
        "{message}"
    );
    assert!(
        message.contains("/nonexistent/notify-relay.git"),
        "{message}"
    );
    assert!(!message.contains("is gone"), "{message}");
}

#[test]
fn a_rebase_plan_without_a_named_base_rebases_onto_the_develop_branch() {
    let root = init_repo("rebase-plan-develop");
    git_ok(&root, &["branch", "-m", "main", "develop"]);
    let base = commit(&root, "policy.txt", "one\n", "base");
    let work = root.join("wt-feature");
    git_ok(
        &root,
        &[
            "worktree",
            "add",
            "-b",
            "feature",
            work.to_str().unwrap(),
            "develop",
        ],
    );
    let own = commit(&work, "notes.txt", "notes\n", "C adds notes");
    let upstream = commit(&root, "readme.txt", "hello\n", "develop moves on");

    let plan = rebase_plan(&work, None, false).unwrap();

    assert_eq!(plan.onto_ref, "develop");
    assert_eq!(plan.onto, upstream);
    assert_eq!(plan.merge_base, base);
    assert_eq!(plan.behind, 1);
    assert_eq!(
        plan.commits
            .iter()
            .map(|c| c.sha.clone())
            .collect::<Vec<_>>(),
        vec![own]
    );
}

#[test]
fn a_rebase_plan_of_a_branch_with_no_commits_moves_it_forward_to_the_base() {
    let root = init_repo("rebase-plan-empty");
    commit(&root, "policy.txt", "one\n", "base");
    let work = root.join("wt-empty");
    git_ok(
        &root,
        &[
            "worktree",
            "add",
            "-b",
            "empty",
            work.to_str().unwrap(),
            "main",
        ],
    );
    commit(&root, "readme.txt", "hello\n", "main moves on");
    let upstream = commit(&root, "notes.txt", "notes\n", "main moves on again");

    let plan = rebase_plan(&work, Some("main"), false).unwrap();

    assert!(plan.commits.is_empty());
    assert_eq!(plan.behind, 2);
    assert_eq!(plan.merge_base, plan.head);
    assert_eq!(plan.onto, upstream);

    let args = plan_args_for_rebase(&work, &plan);
    assert!(predict(&args).unwrap().steps.is_empty());
    let result = trial(&args, &slug("rebase-empty"), false).unwrap();
    assert_eq!(result.stop, None);
    assert_eq!(result.head.as_deref(), Some(upstream.as_str()));
    assert_eq!(git_ok(&work, &["rev-parse", "HEAD"]), plan.head);
}

fn plan_args_for_rebase(root: &Path, plan: &RebasePlan) -> HistoryPlanArgs {
    HistoryPlanArgs {
        worktree_path: root.to_string_lossy().into_owned(),
        base: plan.merge_base.clone(),
        head: plan.head.clone(),
        steps: plan
            .commits
            .iter()
            .map(|c| step(&c.sha, HistoryVerb::Pick))
            .collect(),
        onto: Some(plan.onto.clone()),
    }
}
