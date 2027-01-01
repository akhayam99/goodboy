use super::{branch_checkout_path_with, with_fetch_cause, worktree_create_blocking};
use crate::ignore_file::GOODBOY_IGNORE_ENTRY;
use crate::worktree::error::WorktreeError;
use crate::worktree::git::git;
use crate::worktree::root::worktrees_parent;
use crate::worktree::status::resolve_upstream;
use crate::worktree::types::{CreateArgs, CreatedWorktree};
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
        .unwrap_or_else(|err| panic!("git {} failed: {err}", args.join(" ")))
        .trim()
        .to_string()
}

fn init_repo(name: &str) -> PathBuf {
    let root = temp_root(name);
    git_ok(&root, &["init", "-b", "main"]);
    git_ok(&root, &["config", "user.email", "test@example.com"]);
    git_ok(&root, &["config", "user.name", "test"]);
    git_ok(&root, &["config", "commit.gpgsign", "false"]);
    root
}

fn commit(root: &Path, file: &str, body: &str, message: &str) -> String {
    std::fs::write(root.join(file), body).unwrap();
    git_ok(root, &["add", file]);
    git_ok(root, &["commit", "-m", message]);
    git_ok(root, &["rev-parse", "HEAD"])
}

fn push_to_new_remote(root: &Path) {
    let remote = root.join("remote.git");
    git_ok(root, &["init", "--bare", remote.to_str().unwrap()]);
    git_ok(root, &["remote", "add", "origin", remote.to_str().unwrap()]);
    git_ok(root, &["push", "-u", "origin", "main"]);
}

#[test]
fn a_branch_checked_out_elsewhere_is_read_from_the_worktree_listing() {
    let listing = "worktree /repo\nHEAD aaaa\nbranch refs/heads/main\n\nworktree /repo/.goodboy/worktrees/one\nHEAD bbbb\nbranch refs/heads/feature/one\n\nworktree /repo/.goodboy/worktrees/two\nHEAD cccc\ndetached\n";

    let holder = branch_checkout_path_with(Path::new("/repo"), "feature/one", &mut |_, _| {
        Ok(listing.to_string())
    });
    let free = branch_checkout_path_with(Path::new("/repo"), "feature/two", &mut |_, _| {
        Ok(listing.to_string())
    });

    assert_eq!(holder.as_deref(), Some("/repo/.goodboy/worktrees/one"));
    assert_eq!(free, None);
}

#[test]
fn a_session_named_like_a_device_gets_a_folder_and_a_branch() {
    let root = crate::util::native_path::canonicalize(init_repo("kept-names")).unwrap();
    commit(&root, "a.txt", "a\n", "first");
    let parent = root.join("mounts");
    for name in ["aux", "con"] {
        let made = worktree_create_blocking(CreateArgs {
            repo_path: root.to_string_lossy().into_owned(),
            branch_name: format!("ak/{name}"),
            parent_dir: Some(parent.to_string_lossy().into_owned()),
            existing_branch: None,
            fallback_ref: None,
            base_branch: None,
            dir_name: Some(name.to_string()),
        })
        .unwrap();
        let kept = match cfg!(windows) {
            true => format!("{name}-"),
            false => name.to_string(),
        };
        assert_eq!(made.branch_name, format!("ak/{kept}"));
        assert_eq!(Path::new(&made.worktree_path), parent.join(kept));
        assert_eq!(
            git_ok(
                Path::new(&made.worktree_path),
                &["symbolic-ref", "--short", "HEAD"]
            ),
            made.branch_name
        );
    }
    std::fs::remove_dir_all(root).unwrap();
}

#[test]
fn adopting_a_branch_another_worktree_holds_names_that_worktree() {
    let root = crate::util::native_path::canonicalize(init_repo("adopt-in-use")).unwrap();
    commit(&root, "a.txt", "a\n", "first");
    let parent_dir = root.join(".goodboy").join("worktrees");
    let holder = parent_dir.join("holder");
    std::fs::create_dir_all(&parent_dir).unwrap();
    git_ok(
        &root,
        &[
            "worktree",
            "add",
            "-b",
            "feature/shared",
            holder.to_str().unwrap(),
        ],
    );

    let error = worktree_create_blocking(CreateArgs {
        repo_path: root.to_string_lossy().into_owned(),
        branch_name: "feature/shared".to_string(),
        parent_dir: Some(parent_dir.to_string_lossy().into_owned()),
        existing_branch: Some("feature/shared".to_string()),
        fallback_ref: None,
        base_branch: None,
        dir_name: Some("second".to_string()),
    })
    .unwrap_err();

    let wire = serde_json::to_value(&error).unwrap();
    let WorktreeError::BranchInUse { branch, path } = error else {
        panic!("expected a branch-in-use error, found {error:?}");
    };
    assert_eq!(branch, "feature/shared");
    assert_eq!(
        crate::util::native_path::canonicalize(&path).unwrap(),
        crate::util::native_path::canonicalize(&holder).unwrap()
    );
    assert_eq!(wire["kind"], "branch_in_use");
    assert!(wire["message"]
        .as_str()
        .unwrap()
        .contains(holder.to_string_lossy().as_ref()));
    assert!(!parent_dir.join("second").exists());
    std::fs::remove_dir_all(root).unwrap();
}

#[test]
fn adopting_a_branch_that_exists_nowhere_names_the_branch() {
    let root = crate::util::native_path::canonicalize(init_repo("adopt-missing")).unwrap();
    commit(&root, "a.txt", "a\n", "first");
    let parent_dir = root.join(".goodboy").join("worktrees");
    std::fs::create_dir_all(&parent_dir).unwrap();

    let error = worktree_create_blocking(CreateArgs {
        repo_path: root.to_string_lossy().into_owned(),
        branch_name: "ak/second-half".to_string(),
        parent_dir: Some(parent_dir.to_string_lossy().into_owned()),
        existing_branch: Some("ak/second-half".to_string()),
        fallback_ref: None,
        base_branch: None,
        dir_name: Some("second".to_string()),
    })
    .unwrap_err();

    let wire = serde_json::to_value(&error).unwrap();
    let WorktreeError::BranchNotFound { branch } = error else {
        panic!("expected a branch-not-found error, found {error:?}");
    };
    assert_eq!(branch, "ak/second-half");
    assert_eq!(wire["kind"], "branch_not_found");
    assert!(wire["message"].as_str().unwrap().contains("ak/second-half"));
    assert!(!parent_dir.join("second").exists());
    std::fs::remove_dir_all(root).unwrap();
}

#[test]
fn keeps_adoption_failing_when_origin_cannot_be_reached() {
    let root = crate::util::native_path::canonicalize(init_repo("adopt-unreachable")).unwrap();
    commit(&root, "a.txt", "a\n", "first");
    git_ok(
        &root,
        &[
            "remote",
            "add",
            "origin",
            "https://127.0.0.1:1/nothing/here.git",
        ],
    );
    let parent_dir = root.join(".goodboy").join("worktrees");
    std::fs::create_dir_all(&parent_dir).unwrap();

    let error = worktree_create_blocking(CreateArgs {
        repo_path: root.to_string_lossy().into_owned(),
        branch_name: "ak/second-half".to_string(),
        parent_dir: Some(parent_dir.to_string_lossy().into_owned()),
        existing_branch: Some("ak/second-half".to_string()),
        fallback_ref: None,
        base_branch: None,
        dir_name: Some("second".to_string()),
    })
    .unwrap_err();

    let wire = serde_json::to_value(&error).unwrap();
    assert_eq!(wire["kind"], "git");
    assert!(!parent_dir.join("second").exists());
    std::fs::remove_dir_all(root).unwrap();
}

#[test]
fn names_the_failed_fetch_when_the_base_ref_cannot_be_found() {
    let root = init_repo("create-fetch-cause");
    commit(&root, "base.txt", "base", "base");

    let error = worktree_create_blocking(CreateArgs {
        repo_path: root.to_string_lossy().into_owned(),
        branch_name: "ak/first".to_string(),
        existing_branch: None,
        fallback_ref: None,
        base_branch: Some("release-42".to_string()),
        parent_dir: None,
        dir_name: None,
    })
    .unwrap_err();

    let WorktreeError::Git { message } = error else {
        panic!("expected a git error, found {error:?}");
    };
    assert!(
        message.contains("cannot find base ref"),
        "missing the base ref cause: {message}"
    );
    assert!(
        message.contains("fetching from origin failed first"),
        "the fetch cause was dropped: {message}"
    );
    std::fs::remove_dir_all(root).unwrap();
}

#[test]
fn keeps_the_error_untouched_when_the_fetch_succeeded() {
    let plain = WorktreeError::Git {
        message: "cannot find base ref: tried origin/main".to_string(),
    };

    let WorktreeError::Git { message } = with_fetch_cause(plain, None) else {
        panic!("expected a git error");
    };
    assert_eq!(message, "cannot find base ref: tried origin/main");
}

#[test]
fn refuses_to_create_a_worktree_before_the_repository_exists() {
    let root = temp_root("create-without-git");

    let plain = worktree_create_blocking(CreateArgs {
        repo_path: root.to_string_lossy().into_owned(),
        branch_name: "ak/first".to_string(),
        existing_branch: None,
        fallback_ref: None,
        base_branch: None,
        parent_dir: None,
        dir_name: None,
    })
    .unwrap_err();

    assert!(matches!(plain, WorktreeError::NoRepository(_)));
    assert!(!root.join(".gitignore").exists());
    std::fs::remove_dir_all(root).unwrap();
}

#[test]
fn refuses_to_create_a_worktree_before_the_first_commit() {
    let root = init_repo("create-without-commit");

    let unborn = worktree_create_blocking(CreateArgs {
        repo_path: root.to_string_lossy().into_owned(),
        branch_name: "ak/first".to_string(),
        existing_branch: None,
        fallback_ref: None,
        base_branch: None,
        parent_dir: None,
        dir_name: None,
    })
    .unwrap_err();

    assert!(matches!(unborn, WorktreeError::NoCommit(_)));
    assert!(!root.join(".gitignore").exists());
    std::fs::remove_dir_all(root).unwrap();
}

fn create_session_mount(root: &Path, slug: &str) -> CreatedWorktree {
    let parent = root.join(".goodboy").join("worktrees");
    worktree_create_blocking(CreateArgs {
        repo_path: root.to_string_lossy().into_owned(),
        branch_name: format!("goodboy/{slug}"),
        parent_dir: Some(parent.to_string_lossy().into_owned()),
        existing_branch: None,
        fallback_ref: None,
        base_branch: None,
        dir_name: Some(slug.to_string()),
    })
    .unwrap()
}

#[test]
fn a_new_session_branch_does_not_track_the_base_it_was_cut_from() {
    let root = crate::util::native_path::canonicalize(init_repo("session-no-track")).unwrap();
    commit(&root, "base.txt", "base\n", "base");
    push_to_new_remote(&root);
    let created = create_session_mount(&root, "no-track");
    let path = PathBuf::from(&created.worktree_path);

    assert!(resolve_upstream(&path).is_none());
    std::fs::remove_dir_all(root).unwrap();
}

#[test]
fn selected_split_keeps_the_parent_worktree_while_resolving_a_cherry_pick() {
    let root = crate::util::native_path::canonicalize(init_repo("selected-split")).unwrap();
    commit(&root, "auth.txt", "base\n", "base");
    push_to_new_remote(&root);
    let parent_dir = root.join(".goodboy").join("worktrees");
    let parent = worktree_create_blocking(CreateArgs {
        repo_path: root.to_string_lossy().into_owned(),
        branch_name: "feature/eng-3240-draft".to_string(),
        parent_dir: Some(parent_dir.to_string_lossy().into_owned()),
        existing_branch: None,
        fallback_ref: None,
        base_branch: Some("main".to_string()),
        dir_name: Some("mount-parent".to_string()),
    })
    .unwrap();
    let parent_path = PathBuf::from(&parent.worktree_path);
    let selected = commit(
        &parent_path,
        "auth.txt",
        "parent auth\n",
        "extract authentication",
    );
    commit(
        &parent_path,
        "parent-only.txt",
        "later work\n",
        "continue parent draft",
    );
    let parent_head = git_ok(&parent_path, &["rev-parse", "HEAD"]);
    let split = worktree_create_blocking(CreateArgs {
        repo_path: root.to_string_lossy().into_owned(),
        branch_name: "feature/eng-3240-auth".to_string(),
        parent_dir: Some(parent_dir.to_string_lossy().into_owned()),
        existing_branch: None,
        fallback_ref: None,
        base_branch: Some("main".to_string()),
        dir_name: Some("mount-split".to_string()),
    })
    .unwrap();
    let split_path = PathBuf::from(&split.worktree_path);
    commit(
        &split_path,
        "auth.txt",
        "split preparation\n",
        "prepare selected split",
    );

    assert!(git(&split_path, &["cherry-pick", &selected]).is_err());
    std::fs::write(
        split_path.join("auth.txt"),
        "split preparation\nparent auth\n",
    )
    .unwrap();
    git_ok(&split_path, &["add", "auth.txt"]);
    git_ok(&split_path, &["cherry-pick", "--continue"]);

    assert_eq!(git_ok(&parent_path, &["rev-parse", "HEAD"]), parent_head);
    assert_eq!(
        (
            parent_path.join("parent-only.txt").exists(),
            split_path.join("parent-only.txt").exists()
        ),
        (true, false)
    );
    assert_eq!(
        (
            git_ok(&parent_path, &["branch", "--show-current"]),
            git_ok(&split_path, &["branch", "--show-current"])
        ),
        (parent.branch_name, split.branch_name)
    );
}

#[test]
fn a_session_mount_lands_under_goodboy_worktrees_and_stays_out_of_status() {
    let root = crate::util::native_path::canonicalize(init_repo("exclude-on-create")).unwrap();
    commit(&root, "base.txt", "base", "base");
    push_to_new_remote(&root);

    let created = create_session_mount(&root, "goal-abc12345");

    assert_eq!(
        created.worktree_path,
        worktrees_parent(&root)
            .join("goal-abc12345")
            .to_string_lossy()
    );
    let exclude = std::fs::read_to_string(root.join(".git").join("info").join("exclude")).unwrap();
    assert_eq!(
        exclude
            .lines()
            .filter(|line| *line == GOODBOY_IGNORE_ENTRY)
            .count(),
        usize::from(worktrees_parent(&root).starts_with(&root))
    );
    let status = git_ok(&root, &["status", "--porcelain"]);
    assert!(!status.contains(".goodboy"), "{status}");
    assert!(!root.join(".gitignore").exists());
    std::fs::remove_dir_all(root).unwrap();
}

#[test]
fn a_prefix_with_a_slash_cuts_the_full_name_into_one_flat_folder() {
    let root = crate::util::native_path::canonicalize(init_repo("nested-prefix")).unwrap();
    commit(&root, "base.txt", "base\n", "base");
    push_to_new_remote(&root);
    let parent = worktrees_parent(&root);

    let created = worktree_create_blocking(CreateArgs {
        repo_path: root.to_string_lossy().into_owned(),
        branch_name: "team/ak/har-212-payments-retry".to_string(),
        parent_dir: Some(parent.to_string_lossy().into_owned()),
        existing_branch: None,
        fallback_ref: None,
        base_branch: None,
        dir_name: None,
    })
    .unwrap();

    assert_eq!(created.branch_name, "team/ak/har-212-payments-retry");
    assert_eq!(
        PathBuf::from(&created.worktree_path),
        parent.join("team-ak-har-212-payments-retry")
    );
    assert_eq!(
        std::fs::read_dir(&parent).unwrap().count(),
        1,
        "the prefix must not open a folder per segment"
    );
    std::fs::remove_dir_all(root).unwrap();
}

#[test]
fn an_existing_branch_shaped_like_an_option_is_refused_before_git_runs() {
    let root = crate::util::native_path::canonicalize(init_repo("option-branch")).unwrap();
    commit(&root, "base.txt", "base\n", "base");
    let parent = root.join(".goodboy").join("worktrees");

    for name in ["--detach", "-b", "hl/pay ments", "hl/x:y"] {
        let error = worktree_create_blocking(CreateArgs {
            repo_path: root.to_string_lossy().into_owned(),
            branch_name: String::new(),
            parent_dir: Some(parent.to_string_lossy().into_owned()),
            existing_branch: Some(name.to_string()),
            fallback_ref: None,
            base_branch: None,
            dir_name: Some("payments".to_string()),
        })
        .unwrap_err();
        assert!(
            matches!(error, WorktreeError::InvalidBranchName { .. }),
            "{name}: {error:?}"
        );
    }
    assert!(!parent.join("payments").exists());
    std::fs::remove_dir_all(root).unwrap();
}

#[test]
fn a_branch_name_the_validator_refuses_fails_before_anything_is_created() {
    let root = crate::util::native_path::canonicalize(init_repo("invalid-branch")).unwrap();
    commit(&root, "base.txt", "base\n", "base");
    push_to_new_remote(&root);
    let parent = root.join(".goodboy").join("worktrees");

    let error = worktree_create_blocking(CreateArgs {
        repo_path: root.to_string_lossy().into_owned(),
        branch_name: "hl/payments..retry".to_string(),
        parent_dir: Some(parent.to_string_lossy().into_owned()),
        existing_branch: None,
        fallback_ref: None,
        base_branch: None,
        dir_name: Some("payments".to_string()),
    })
    .unwrap_err();

    let WorktreeError::InvalidBranchName { branch, reason } = error else {
        panic!("expected an invalid branch name error, found {error:?}");
    };
    assert_eq!(branch, "hl/payments..retry");
    assert_eq!(reason, "double-dot");
    assert!(!parent.join("payments").exists());
    std::fs::remove_dir_all(root).unwrap();
}

#[test]
fn a_pull_request_from_a_fork_branch_named_like_a_local_one_reviews_its_own_code() {
    let root = crate::util::native_path::canonicalize(init_repo("review-fork-main")).unwrap();
    commit(&root, "a.txt", "a\n", "first");
    push_to_new_remote(&root);
    git_ok(&root, &["checkout", "-b", "fork-work"]);
    let pr_head = commit(&root, "b.txt", "b\n", "the fork change");
    git_ok(&root, &["push", "origin", "HEAD:refs/pull/7/head"]);
    git_ok(&root, &["checkout", "main"]);
    let parent_dir = root.join(".goodboy").join("worktrees");
    std::fs::create_dir_all(&parent_dir).unwrap();

    let created = worktree_create_blocking(CreateArgs {
        repo_path: root.to_string_lossy().into_owned(),
        branch_name: "main".to_string(),
        parent_dir: Some(parent_dir.to_string_lossy().into_owned()),
        existing_branch: Some("main".to_string()),
        fallback_ref: Some("pull/7/head".to_string()),
        base_branch: None,
        dir_name: Some("review".to_string()),
    })
    .unwrap();

    assert!(created.branch_name.starts_with("review/main-"));
    assert_eq!(
        git_ok(Path::new(&created.worktree_path), &["rev-parse", "HEAD"]),
        pr_head
    );
    std::fs::remove_dir_all(root).unwrap();
}

#[test]
fn a_pull_request_from_a_branch_of_the_repository_keeps_the_branch_name() {
    let root = crate::util::native_path::canonicalize(init_repo("review-same-repo")).unwrap();
    commit(&root, "a.txt", "a\n", "first");
    push_to_new_remote(&root);
    git_ok(&root, &["checkout", "-b", "ak/fix-credit"]);
    commit(&root, "b.txt", "b\n", "the change");
    git_ok(&root, &["push", "origin", "HEAD:refs/pull/8/head"]);
    git_ok(&root, &["push", "origin", "ak/fix-credit"]);
    git_ok(&root, &["checkout", "main"]);
    git_ok(&root, &["branch", "-D", "ak/fix-credit"]);
    let parent_dir = root.join(".goodboy").join("worktrees");
    std::fs::create_dir_all(&parent_dir).unwrap();

    let created = worktree_create_blocking(CreateArgs {
        repo_path: root.to_string_lossy().into_owned(),
        branch_name: "ak/fix-credit".to_string(),
        parent_dir: Some(parent_dir.to_string_lossy().into_owned()),
        existing_branch: Some("ak/fix-credit".to_string()),
        fallback_ref: Some("pull/8/head".to_string()),
        base_branch: None,
        dir_name: Some("review".to_string()),
    })
    .unwrap();

    assert_eq!(created.branch_name, "ak/fix-credit");
    std::fs::remove_dir_all(root).unwrap();
}

#[test]
fn a_folder_tracked_on_this_mac_cuts_session_branches_from_local_main_without_origin() {
    let root = crate::util::native_path::canonicalize(temp_root("tracked-no-origin")).unwrap();
    std::fs::write(root.join("index.ts"), "export {};\n").unwrap();
    crate::folder_git::make_first_commit_blocking(&crate::folder_git::FirstCommitArgs {
        path: root.to_string_lossy().into_owned(),
        include: Vec::new(),
    })
    .unwrap();

    let created = create_session_mount(&root, "first-session");

    let main_tip = git_ok(&root, &["rev-parse", "main"]);
    let session_tip = git_ok(Path::new(&created.worktree_path), &["rev-parse", "HEAD"]);
    assert_eq!(session_tip, main_tip);
    assert!(git_ok(&root, &["remote"]).is_empty());
    assert!(git_ok(&root, &["status", "--porcelain"]).is_empty());
    std::fs::remove_dir_all(root).unwrap();
}

fn materialize(root: &Path, branch: &str, dir: &str) -> Result<CreatedWorktree, WorktreeError> {
    worktree_create_blocking(CreateArgs {
        repo_path: root.to_string_lossy().into_owned(),
        branch_name: branch.to_string(),
        parent_dir: Some(
            root.join(".goodboy")
                .join("worktrees")
                .to_string_lossy()
                .into_owned(),
        ),
        existing_branch: None,
        fallback_ref: None,
        base_branch: None,
        dir_name: Some(dir.to_string()),
    })
}

#[test]
fn a_mount_whose_branch_exists_only_locally_attaches_that_branch() {
    let root = crate::util::native_path::canonicalize(init_repo("reattach-local")).unwrap();
    commit(&root, "base.txt", "base\n", "base");
    push_to_new_remote(&root);
    git_ok(&root, &["switch", "-c", "nw/fix-settlement-replay"]);
    let tip = commit(&root, "replay.txt", "one\n", "fix the replay");
    git_ok(&root, &["switch", "main"]);

    let created = materialize(&root, "nw/fix-settlement-replay", "ledger-core").unwrap();

    assert_eq!(created.branch_name, "nw/fix-settlement-replay");
    assert!(!created.tracked_remote);
    let path = PathBuf::from(&created.worktree_path);
    assert_eq!(git_ok(&path, &["rev-parse", "HEAD"]), tip);
    assert_eq!(
        git_ok(&path, &["rev-parse", "--abbrev-ref", "HEAD"]),
        "nw/fix-settlement-replay"
    );
    std::fs::remove_dir_all(root).unwrap();
}

#[test]
fn a_mount_whose_branch_exists_only_on_origin_tracks_it() {
    let root = crate::util::native_path::canonicalize(init_repo("reattach-remote")).unwrap();
    commit(&root, "base.txt", "base\n", "base");
    push_to_new_remote(&root);
    git_ok(&root, &["switch", "-c", "nw/fix-settlement-replay"]);
    let tip = commit(&root, "replay.txt", "one\n", "fix the replay");
    git_ok(&root, &["push", "origin", "nw/fix-settlement-replay"]);
    git_ok(&root, &["switch", "main"]);
    git_ok(&root, &["branch", "-D", "nw/fix-settlement-replay"]);

    let created = materialize(&root, "nw/fix-settlement-replay", "ledger-core").unwrap();

    assert!(created.tracked_remote);
    let path = PathBuf::from(&created.worktree_path);
    assert_eq!(git_ok(&path, &["rev-parse", "HEAD"]), tip);
    assert!(resolve_upstream(&path).is_some());
    std::fs::remove_dir_all(root).unwrap();
}

#[test]
fn a_mount_whose_branch_exists_nowhere_creates_it_from_the_base() {
    let root = crate::util::native_path::canonicalize(init_repo("reattach-none")).unwrap();
    let base = commit(&root, "base.txt", "base\n", "base");
    push_to_new_remote(&root);

    let created = materialize(&root, "nw/fix-settlement-replay", "ledger-core").unwrap();

    assert!(!created.tracked_remote);
    let path = PathBuf::from(&created.worktree_path);
    assert_eq!(git_ok(&path, &["rev-parse", "HEAD"]), base);
    assert_eq!(
        git_ok(&path, &["rev-parse", "--abbrev-ref", "HEAD"]),
        "nw/fix-settlement-replay"
    );
    std::fs::remove_dir_all(root).unwrap();
}

fn hold_a_path_this_system_refuses(root: &Path) {
    let blob = git_ok(root, &["rev-parse", "HEAD:a.txt"]);
    git_ok(root, &["config", "core.protectNTFS", "false"]);
    git_ok(
        root,
        &[
            "update-index",
            "--add",
            "--cacheinfo",
            &format!("100644,{blob},notes/git~1"),
        ],
    );
    git_ok(root, &["commit", "-m", "a name this system refuses"]);
    git_ok(root, &["config", "core.protectNTFS", "true"]);
}

fn asked(root: &Path, name: &str) -> CreateArgs {
    CreateArgs {
        repo_path: root.to_string_lossy().into_owned(),
        branch_name: name.to_string(),
        parent_dir: None,
        existing_branch: None,
        fallback_ref: None,
        base_branch: None,
        dir_name: None,
    }
}

fn branches(root: &Path) -> String {
    git_ok(
        root,
        &["for-each-ref", "--format=%(refname:short)", "refs/heads"],
    )
}

#[test]
fn a_worktree_that_could_not_be_made_leaves_no_branch_behind() {
    let root = crate::util::native_path::canonicalize(init_repo("branch-left")).unwrap();
    commit(&root, "a.txt", "a\n", "first");
    hold_a_path_this_system_refuses(&root);

    let failed = worktree_create_blocking(asked(&root, "ak/retry-cap"));

    assert!(matches!(failed, Err(WorktreeError::Git { .. })));
    assert_eq!(branches(&root), "main");
    assert!(!worktrees_parent(&root).join("ak-retry-cap").exists());
    std::fs::remove_dir_all(root).unwrap();
}

#[test]
fn a_branch_taken_from_origin_goes_too_when_its_worktree_could_not_be_made() {
    let root = crate::util::native_path::canonicalize(init_repo("remote-left")).unwrap();
    commit(&root, "a.txt", "a\n", "first");
    hold_a_path_this_system_refuses(&root);
    push_to_new_remote(&root);
    git_ok(&root, &["push", "origin", "main:refs/heads/ak/on-origin"]);
    git_ok(&root, &["push", "origin", "main:refs/pull/7/head"]);

    let new = worktree_create_blocking(asked(&root, "ak/on-origin"));
    let taken = worktree_create_blocking(CreateArgs {
        existing_branch: Some("ak/on-origin".to_string()),
        ..asked(&root, "ak/on-origin")
    });
    let fetched = worktree_create_blocking(CreateArgs {
        existing_branch: Some("ak/from-a-fork".to_string()),
        fallback_ref: Some("pull/7/head".to_string()),
        ..asked(&root, "ak/from-a-fork")
    });

    assert!(new.is_err() && taken.is_err() && fetched.is_err());
    assert_eq!(branches(&root), "main");
    assert!(git(&root, &["config", "--get-regexp", "^branch\\.ak/"]).is_err());
    std::fs::remove_dir_all(root).unwrap();
}

#[test]
fn a_branch_that_was_there_before_stays_when_its_worktree_could_not_be_made() {
    let root = crate::util::native_path::canonicalize(init_repo("branch-kept")).unwrap();
    commit(&root, "a.txt", "a\n", "first");
    hold_a_path_this_system_refuses(&root);
    git_ok(&root, &["branch", "ak/mine"]);

    let opened = worktree_create_blocking(CreateArgs {
        existing_branch: Some("ak/mine".to_string()),
        ..asked(&root, "ak/mine")
    });
    let named_again = worktree_create_blocking(asked(&root, "ak/mine"));

    assert!(opened.is_err() && named_again.is_err());
    assert_eq!(branches(&root), "ak/mine\nmain");
    std::fs::remove_dir_all(root).unwrap();
}
