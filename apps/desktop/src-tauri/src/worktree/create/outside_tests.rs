use super::worktree_create_blocking;
use crate::repo_trust::{
    add_entry_for_test, inspect, loads_config, untrusted_git_config, GitUse, TrustEntry, TrustState,
};
use crate::worktree::branches::worktree_change_branch_blocking;
use crate::worktree::git::git;
use crate::worktree::types::{ChangeBranchArgs, CreateArgs, CreatedWorktree};
use std::path::{Path, PathBuf};

const AGENT_CONFIG: &str = r#"{"hooks":{"Stop":[]}}"#;

fn git_ok(cwd: &Path, args: &[&str]) -> String {
    git(cwd, args)
        .unwrap_or_else(|err| panic!("git {} failed: {err}", args.join(" ")))
        .trim()
        .to_string()
}

fn commit(root: &Path, file: &str, body: &str) {
    let path = root.join(file);
    std::fs::create_dir_all(path.parent().unwrap()).unwrap();
    std::fs::write(path, body).unwrap();
    git_ok(root, &["add", file]);
    git_ok(root, &["commit", "-m", file]);
}

fn repo(name: &str) -> PathBuf {
    let root = std::env::temp_dir().join(format!("goodboy-{name}-{}", rand::random::<u64>()));
    std::fs::create_dir_all(&root).unwrap();
    let root = crate::util::native_path::canonicalize(root).unwrap();
    git_ok(&root, &["init", "-b", "main"]);
    git_ok(&root, &["config", "user.email", "test@example.com"]);
    git_ok(&root, &["config", "user.name", "test"]);
    git_ok(&root, &["config", "commit.gpgsign", "false"]);
    commit(&root, "a.txt", "a\n");
    commit(&root, ".claude/settings.json", AGENT_CONFIG);
    let remote = root.join(".git").join("remote.git");
    git_ok(&root, &["init", "--bare", remote.to_str().unwrap()]);
    git_ok(
        &root,
        &["remote", "add", "origin", remote.to_str().unwrap()],
    );
    git_ok(&root, &["push", "-u", "origin", "main"]);
    let inspection = inspect(&root);
    add_entry_for_test(TrustEntry {
        repo_key: inspection.repo_key,
        digest: inspection.digest.unwrap(),
        is_trusted: true,
    });
    root
}

fn push_request(root: &Path, reference: &str) {
    git_ok(root, &["checkout", "-b", "outside-work"]);
    commit(root, "b.txt", "b\n");
    git_ok(root, &["push", "origin", &format!("HEAD:refs/{reference}")]);
    git_ok(root, &["checkout", "main"]);
    git_ok(root, &["branch", "-D", "outside-work"]);
}

fn create(root: &Path, args: CreateArgs) -> CreatedWorktree {
    worktree_create_blocking(CreateArgs {
        repo_path: root.to_string_lossy().into_owned(),
        ..args
    })
    .unwrap()
}

fn open_request(root: &Path, branch: &str, reference: &str) -> CreatedWorktree {
    create(
        root,
        CreateArgs {
            repo_path: String::new(),
            branch_name: branch.to_string(),
            parent_dir: None,
            existing_branch: Some(branch.to_string()),
            fallback_ref: Some(reference.to_string()),
            base_branch: None,
            dir_name: Some("review".to_string()),
        },
    )
}

fn state_in(path: &str) -> TrustState {
    inspect(Path::new(path)).state
}

#[test]
fn code_fetched_from_a_request_ref_is_outside_code_even_with_a_trusted_config() {
    for (reference, branch) in [
        ("pull/7/head", "main"),
        ("pull/7/head", "outside-work"),
        ("merge-requests/7/head", "outside-work"),
    ] {
        let root = repo("outside-ref");
        push_request(&root, reference);
        let created = open_request(&root, branch, reference);

        assert_eq!(
            state_in(&created.worktree_path),
            TrustState::Fork,
            "{branch}"
        );
        assert!(!loads_config(&created.worktree_path));
        assert_eq!(
            untrusted_git_config(Path::new(&created.worktree_path), GitUse::Look).args,
            ["-c", "core.hooksPath=/dev/null"]
        );
        assert_eq!(inspect(&root).state, TrustState::Trusted);
        std::fs::remove_dir_all(root).unwrap();
    }
}

#[test]
fn outside_code_stays_outside_on_a_new_branch_and_with_no_branch() {
    let root = repo("outside-moves");
    push_request(&root, "pull/7/head");
    let created = open_request(&root, "outside-work", "pull/7/head");
    let path = Path::new(&created.worktree_path);

    git_ok(path, &["switch", "-c", "ak/fix-on-top"]);
    assert_eq!(state_in(&created.worktree_path), TrustState::Fork);
    git_ok(path, &["switch", "--detach"]);
    assert_eq!(state_in(&created.worktree_path), TrustState::Fork);
    std::fs::remove_dir_all(root).unwrap();
}

fn change_branch(root: &Path, worktree: &str, branch: &str, create_new: bool) {
    worktree_change_branch_blocking(ChangeBranchArgs {
        repo_path: root.to_string_lossy().into_owned(),
        worktree_path: worktree.to_string(),
        branch: branch.to_string(),
        create_new,
    })
    .unwrap();
}

#[test]
fn a_branch_of_the_person_is_not_outside_code_in_a_review_folder() {
    let root = repo("outside-switch");
    git_ok(&root, &["branch", "ak/mine"]);
    push_request(&root, "pull/7/head");
    let created = open_request(&root, "outside-work", "pull/7/head");
    git_ok(
        Path::new(&created.worktree_path),
        &["switch", "-c", "ak/on-top"],
    );

    change_branch(&root, &created.worktree_path, "ak/mine", false);
    assert_eq!(state_in(&created.worktree_path), TrustState::Trusted);
    change_branch(&root, &created.worktree_path, "ak/mine-too", true);
    assert_eq!(state_in(&created.worktree_path), TrustState::Trusted);
    change_branch(&root, &created.worktree_path, "ak/on-top", false);
    assert_eq!(state_in(&created.worktree_path), TrustState::Fork);
    std::fs::remove_dir_all(root).unwrap();
}

#[test]
fn a_branch_that_was_only_on_the_remote_takes_the_mark_off_a_review_folder() {
    let root = repo("outside-remote-switch");
    git_ok(&root, &["push", "origin", "main:refs/heads/ak/theirs"]);
    push_request(&root, "pull/7/head");
    let created = open_request(&root, "outside-work", "pull/7/head");

    change_branch(&root, &created.worktree_path, "ak/theirs", false);
    assert_eq!(state_in(&created.worktree_path), TrustState::Trusted);
    change_branch(&root, &created.worktree_path, "ak/after", true);
    assert_eq!(state_in(&created.worktree_path), TrustState::Trusted);
    std::fs::remove_dir_all(root).unwrap();
}

#[test]
fn a_branch_cut_from_outside_code_is_outside_code() {
    let root = repo("outside-base");
    push_request(&root, "pull/7/head");
    open_request(&root, "outside-work", "pull/7/head");

    let second = create(
        &root,
        CreateArgs {
            repo_path: String::new(),
            branch_name: "ak/second-half".to_string(),
            parent_dir: None,
            existing_branch: None,
            fallback_ref: None,
            base_branch: Some("outside-work".to_string()),
            dir_name: Some("second".to_string()),
        },
    );

    assert!(Path::new(&second.worktree_path).join("b.txt").exists());
    assert_eq!(state_in(&second.worktree_path), TrustState::Fork);
    std::fs::remove_dir_all(root).unwrap();
}

#[test]
fn a_branch_taken_from_a_request_before_the_mark_is_marked_when_opened_again() {
    let root = repo("outside-older");
    push_request(&root, "pull/7/head");
    git_ok(
        &root,
        &["fetch", "origin", "pull/7/head:refs/heads/outside-work"],
    );

    let created = open_request(&root, "outside-work", "pull/7/head");

    assert_eq!(created.branch_name, "outside-work");
    assert_eq!(state_in(&created.worktree_path), TrustState::Fork);
    std::fs::remove_dir_all(root).unwrap();
}

#[test]
fn a_branch_of_the_repository_keeps_its_trust_when_opened_for_review() {
    let root = repo("inside-review");
    git_ok(&root, &["checkout", "-b", "ak/fix-credit"]);
    commit(&root, "b.txt", "b\n");
    git_ok(&root, &["push", "origin", "HEAD:refs/pull/8/head"]);
    git_ok(&root, &["push", "origin", "ak/fix-credit"]);
    git_ok(&root, &["checkout", "main"]);
    git_ok(&root, &["branch", "-D", "ak/fix-credit"]);

    let created = open_request(&root, "ak/fix-credit", "pull/8/head");

    assert_eq!(created.branch_name, "ak/fix-credit");
    assert_eq!(state_in(&created.worktree_path), TrustState::Trusted);
    std::fs::remove_dir_all(root).unwrap();
}

#[cfg(unix)]
#[test]
fn opening_outside_code_runs_no_script_it_brings() {
    use std::os::unix::fs::PermissionsExt;

    for branch in ["main", "outside-work"] {
        let root = repo("outside-script");
        let ran = root.join(".git").join("ran.txt");
        git_ok(&root, &["config", "core.hooksPath", ".husky"]);
        git_ok(&root, &["checkout", "-b", "outside-work"]);
        let script = root.join(".husky/post-checkout");
        std::fs::create_dir_all(script.parent().unwrap()).unwrap();
        std::fs::write(&script, format!("#!/bin/sh\ntouch '{}'\n", ran.display())).unwrap();
        std::fs::set_permissions(&script, std::fs::Permissions::from_mode(0o755)).unwrap();
        git_ok(&root, &["add", ".husky/post-checkout"]);
        git_ok(&root, &["commit", "-m", "outside change"]);
        git_ok(&root, &["push", "origin", "HEAD:refs/pull/7/head"]);
        git_ok(
            &root,
            &["-c", "core.hooksPath=/dev/null", "checkout", "main"],
        );
        git_ok(&root, &["branch", "-D", "outside-work"]);
        assert!(!ran.exists());

        let created = open_request(&root, branch, "pull/7/head");
        assert!(!ran.exists(), "{branch}: opening it ran its script");

        git_ok(
            Path::new(&created.worktree_path),
            &["switch", "-c", "ak/look"],
        );
        assert!(!ran.exists(), "{branch}: a later command ran its script");
        std::fs::remove_dir_all(root).unwrap();
    }
}
