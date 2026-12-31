use super::registered_on_disk;
use crate::worktree::git::{git, git_argv_log};
use crate::worktree::inspect::inspect_worktree_with;
use crate::worktree::types::WorktreeInspection;
use std::path::{Path, PathBuf};

fn git_ok(cwd: &Path, args: &[&str]) {
    git(cwd, args).unwrap_or_else(|error| panic!("git {} failed: {error}", args.join(" ")));
}

fn init_repo(name: &str) -> PathBuf {
    let root = std::env::temp_dir().join(format!(
        "goodboy-on-disk-{name}-{}-{}",
        std::process::id(),
        std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .unwrap()
            .as_nanos()
    ));
    std::fs::create_dir_all(&root).unwrap();
    git_ok(&root, &["init", "-b", "main"]);
    git_ok(&root, &["config", "user.email", "test@example.com"]);
    git_ok(&root, &["config", "user.name", "test"]);
    git_ok(&root, &["config", "commit.gpgsign", "false"]);
    git_ok(&root, &["commit", "--allow-empty", "-m", "base"]);
    crate::util::native_path::canonicalize(root).unwrap()
}

fn add_worktree(root: &Path, name: &str) -> PathBuf {
    let target = root.join("worktrees").join(name);
    let branch = format!("test/{name}");
    git_ok(
        root,
        &["worktree", "add", "-b", &branch, target.to_str().unwrap()],
    );
    crate::util::native_path::canonicalize(target).unwrap()
}

fn asked_git(repo: &Path, worktree: &Path) -> WorktreeInspection {
    inspect_worktree_with(repo, worktree, &mut |cwd, args| git(cwd, args))
}

#[test]
fn a_healthy_folder_is_known_without_a_process_and_reads_like_git_says() {
    let root = init_repo("healthy");
    let target = add_worktree(&root, "ledger-core");

    git_argv_log::reset();
    let read = registered_on_disk(&root, &target);
    assert!(git_argv_log::recorded().is_empty());

    assert_eq!(read, Some(asked_git(&root, &target)));
    std::fs::remove_dir_all(root).unwrap();
}

#[test]
fn a_locked_folder_says_so_with_its_reason() {
    let root = init_repo("locked");
    let target = add_worktree(&root, "ledger-core");
    git_ok(
        &root,
        &[
            "worktree",
            "lock",
            "--reason",
            "on a disk that travels",
            target.to_str().unwrap(),
        ],
    );

    assert_eq!(
        registered_on_disk(&root, &target),
        Some(asked_git(&root, &target))
    );
    std::fs::remove_dir_all(root).unwrap();
}

#[test]
fn anything_unusual_is_left_to_git() {
    let root = init_repo("unusual");
    let other = init_repo("unusual-other");
    let target = add_worktree(&root, "ledger-core");
    let foreign = root.join("foreign");
    std::fs::create_dir_all(&foreign).unwrap();
    let copied = root.join("copied");
    std::fs::create_dir_all(&copied).unwrap();
    std::fs::copy(target.join(".git"), copied.join(".git")).unwrap();

    assert_eq!(registered_on_disk(&root, &root), None, "the main checkout");
    assert_eq!(registered_on_disk(&root, &foreign), None, "no git here");
    assert_eq!(registered_on_disk(&root, &root.join("missing")), None);
    assert_eq!(registered_on_disk(&root, &copied), None, "a copied folder");
    assert_eq!(
        registered_on_disk(&other, &target),
        None,
        "another repository"
    );

    std::fs::remove_dir_all(root.join(".git/worktrees/ledger-core")).unwrap();
    assert_eq!(registered_on_disk(&root, &target), None, "a pruned folder");
    std::fs::remove_dir_all(root).unwrap();
    std::fs::remove_dir_all(other).unwrap();
}
