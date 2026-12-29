use super::{
    common_git_dir_with, inspect_worktree_with, inspect_worktrees_with, worktree_git_dir_with,
};
use crate::worktree::git::git;
use crate::worktree::types::WorktreeInspection;
use std::path::{Path, PathBuf};

fn temp_root(name: &str) -> PathBuf {
    let root = std::env::temp_dir().join(format!(
        "goodboy-{name}-{}-{}",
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
    git(cwd, args)
        .unwrap_or_else(|error| panic!("git {} failed: {error}", args.join(" ")))
        .trim()
        .to_string()
}

fn init_repo(name: &str) -> PathBuf {
    let root = temp_root(name);
    git_ok(&root, &["init", "-b", "main"]);
    git_ok(&root, &["config", "user.email", "test@example.com"]);
    git_ok(&root, &["config", "user.name", "test"]);
    std::fs::write(root.join(".gitignore"), "node_modules/\n").unwrap();
    std::fs::write(root.join("tracked.txt"), "base\n").unwrap();
    git_ok(&root, &["add", ".gitignore", "tracked.txt"]);
    git_ok(&root, &["commit", "-m", "base"]);
    crate::util::native_path::canonicalize(root).unwrap()
}

fn add_worktree(root: &Path, name: &str) -> PathBuf {
    let target = root.join("worktrees").join(name);
    git_ok(
        root,
        &[
            "worktree",
            "add",
            "-b",
            &format!("test/{name}"),
            target.to_str().unwrap(),
        ],
    );
    crate::util::native_path::canonicalize(target).unwrap()
}

#[test]
fn inspection_distinguishes_registered_missing_foreign_and_unavailable() {
    let root = init_repo("inspect");
    let target = add_worktree(&root, "registered");
    let foreign = root.join("foreign");
    let missing = root.join("missing");
    let unavailable = root.join("unavailable");
    std::fs::create_dir_all(&foreign).unwrap();
    let mut run_git = |cwd: &Path, args: &[&str]| git(cwd, args);

    let registered = inspect_worktree_with(&root, &target, &mut run_git);
    let missing_result = inspect_worktree_with(&root, &missing, &mut run_git);
    let foreign_result = inspect_worktree_with(&root, &foreign, &mut run_git);
    let unavailable_result = inspect_worktree_with(&unavailable, &foreign, &mut run_git);

    assert!(matches!(registered, WorktreeInspection::Registered { .. }));
    assert!(matches!(missing_result, WorktreeInspection::Missing { .. }));
    assert!(matches!(
        foreign_result,
        WorktreeInspection::ForeignDirectory { .. }
    ));
    assert!(matches!(
        unavailable_result,
        WorktreeInspection::RepositoryUnavailable { .. }
    ));
}

#[test]
fn listing_many_worktrees_runs_one_worktree_list_per_repo() {
    let root = init_repo("list-registered");
    let first = add_worktree(&root, "first");
    let second = add_worktree(&root, "second");
    let missing = root.join("missing");
    let paths = vec![
        first.to_string_lossy().into_owned(),
        second.to_string_lossy().into_owned(),
        missing.to_string_lossy().into_owned(),
    ];
    let mut list_calls = 0;
    let mut run_git = |cwd: &Path, args: &[&str]| {
        if args.first() == Some(&"worktree") && args.get(1) == Some(&"list") {
            list_calls += 1;
        }
        git(cwd, args)
    };

    let results = inspect_worktrees_with(&root, &paths, &mut run_git);

    assert_eq!(list_calls, 1);
    assert_eq!(results.len(), 3);
    assert!(matches!(results[0], WorktreeInspection::Registered { .. }));
    assert!(matches!(results[1], WorktreeInspection::Registered { .. }));
    assert!(matches!(results[2], WorktreeInspection::Missing { .. }));
}

#[test]
fn listing_for_an_unavailable_repo_marks_every_path_unavailable() {
    let unavailable = temp_root("list-unavailable").join("gone");
    let paths = vec!["/a".to_string(), "/b".to_string()];
    let mut run_git = |cwd: &Path, args: &[&str]| git(cwd, args);

    let results = inspect_worktrees_with(&unavailable, &paths, &mut run_git);

    assert!(results
        .iter()
        .all(|result| matches!(result, WorktreeInspection::RepositoryUnavailable { .. })));
}

#[test]
fn a_linked_worktree_has_its_own_git_dir_inside_the_common_one() {
    let root = init_repo("git-dir");
    let target = add_worktree(&root, "linked");
    let mut run_git = |cwd: &Path, args: &[&str]| git(cwd, args);

    let common = common_git_dir_with(&target, &mut run_git).unwrap();
    let own = worktree_git_dir_with(&target, &mut run_git).unwrap();
    let main_own = worktree_git_dir_with(&root, &mut run_git).unwrap();

    assert_eq!(
        common,
        crate::util::native_path::canonicalize(root.join(".git")).unwrap()
    );
    assert_eq!(own, common.join("worktrees").join("linked"));
    assert_eq!(main_own, common);
}

#[test]
fn a_folder_outside_any_repository_has_no_git_dir() {
    let folder = temp_root("git-dir-none");
    let mut run_git = |cwd: &Path, args: &[&str]| git(cwd, args);

    assert_eq!(worktree_git_dir_with(&folder, &mut run_git), None);
}
