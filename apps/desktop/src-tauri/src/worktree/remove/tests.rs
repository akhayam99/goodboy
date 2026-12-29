use super::{remove_worktree_checked_leased, remove_worktree_checked_with};
use crate::worktree::error::WorktreeError;
use crate::worktree::git::git;
use crate::worktree::types::{WorktreeRemovalMode, WorktreeRemovalReason, WorktreeRemovalResult};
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

fn not_empty() -> WorktreeError {
    WorktreeError::Git {
        message:
            "git worktree remove --force /x failed: fatal: could not remove: Directory not empty"
                .to_string(),
    }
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
fn removing_through_trash_unregisters_the_worktree_and_leaves_no_trash() {
    let root = init_repo("trash-remove");
    let target = add_worktree(&root, "trash");
    std::fs::write(target.join("scratch.txt"), "x\n").unwrap();

    let result =
        super::remove_through_trash(&root, &target, &[], &mut |cwd, args| git(cwd, args)).unwrap();

    assert!(matches!(result, WorktreeRemovalResult::Removed { .. }));
    assert!(!target.exists());
    let listing = git_ok(&root, &["worktree", "list", "--porcelain"]);
    assert!(!listing.contains("test/trash"), "{listing}");
    let leftovers = std::fs::read_dir(target.parent().unwrap())
        .unwrap()
        .flatten()
        .count();
    assert_eq!(leftovers, 0);
    let _ = std::fs::remove_dir_all(&root);
}

#[test]
fn a_missing_folder_is_an_error_when_no_retry_is_left() {
    let root = temp_root("retry-missing");

    assert!(super::remove_dir_all_with(&root.join("gone"), &[]).is_err());
    let _ = std::fs::remove_dir_all(&root);
}

fn remove(root: &Path, target: &Path) -> WorktreeRemovalResult {
    remove_with_mode(root, target, WorktreeRemovalMode::Safe)
}

fn remove_with_mode(
    root: &Path,
    target: &Path,
    mode: WorktreeRemovalMode,
) -> WorktreeRemovalResult {
    remove_worktree_checked_with(
        root,
        target,
        mode,
        &mut |cwd, args| git(cwd, args),
        &mut |_| false,
    )
    .unwrap()
}

fn kept_reasons(result: WorktreeRemovalResult) -> Vec<WorktreeRemovalReason> {
    let WorktreeRemovalResult::Kept { reasons, .. } = result else {
        panic!("expected kept result, found {result:?}");
    };
    reasons
}

#[test]
fn clean_registered_worktree_with_ignored_dependencies_is_removed() {
    let root = init_repo("remove-clean");
    let target = add_worktree(&root, "clean");
    std::fs::create_dir_all(target.join("node_modules").join("dep")).unwrap();
    std::fs::write(
        target.join("node_modules").join("dep").join("index.js"),
        "x",
    )
    .unwrap();

    let result = remove(&root, &target);

    assert!(matches!(result, WorktreeRemovalResult::Removed { .. }));
    assert!(!target.exists());
}

#[test]
fn a_clean_worktree_with_an_ignored_file_of_its_own_is_kept_until_confirmed() {
    for name in [".env.local", "local.db"] {
        let root = init_repo("remove-ignored");
        std::fs::write(root.join(".gitignore"), "node_modules/\n.env.local\n*.db\n").unwrap();
        git_ok(&root, &["commit", "-am", "ignore local files"]);
        let target = add_worktree(&root, "ignored");
        std::fs::write(target.join(name), "only here\n").unwrap();

        let kept = kept_reasons(remove(&root, &target));

        assert_eq!(kept, vec![WorktreeRemovalReason::IgnoredFiles], "{name}");
        assert!(target.join(name).exists(), "{name}");
        let confirmed = remove_with_mode(&root, &target, WorktreeRemovalMode::Confirmed);
        assert!(matches!(confirmed, WorktreeRemovalResult::Removed { .. }));
        assert!(!target.exists());
    }
}

#[test]
fn a_failed_read_of_the_ignored_files_keeps_the_worktree() {
    let root = init_repo("remove-ignored-unread");
    let target = add_worktree(&root, "unread");

    let result = remove_worktree_checked_with(
        &root,
        &target,
        WorktreeRemovalMode::Safe,
        &mut |cwd, args| {
            if args.contains(&"--ignored") {
                return Err(not_empty());
            }
            git(cwd, args)
        },
        &mut |_| false,
    )
    .unwrap();

    assert_eq!(
        kept_reasons(result),
        vec![WorktreeRemovalReason::StatusUnavailable]
    );
    assert!(target.exists());
}

#[cfg(not(windows))]
#[test]
fn an_ignored_file_written_while_git_retries_stops_the_fallback_delete() {
    let root = init_repo("remove-ignored-late");
    std::fs::write(root.join(".gitignore"), "node_modules/\n.env.local\n").unwrap();
    git_ok(&root, &["commit", "-am", "ignore local files"]);
    let target = add_worktree(&root, "late");

    let result = remove_worktree_checked_with(
        &root,
        &target,
        WorktreeRemovalMode::Safe,
        &mut |cwd, args| {
            if args.starts_with(&["worktree", "remove"]) {
                std::fs::write(target.join(".env.local"), "TOKEN=1\n").unwrap();
                return Err(not_empty());
            }
            git(cwd, args)
        },
        &mut |_| false,
    )
    .unwrap();

    assert_eq!(
        kept_reasons(result),
        vec![WorktreeRemovalReason::IgnoredFiles]
    );
    assert!(target.join(".env.local").exists());
}

#[test]
fn dirty_worktree_is_kept_with_each_change_reason() {
    let root = init_repo("remove-dirty");
    let target = add_worktree(&root, "dirty");
    std::fs::write(target.join("tracked.txt"), "changed\n").unwrap();
    std::fs::write(target.join("staged.txt"), "staged\n").unwrap();
    git_ok(&target, &["add", "staged.txt"]);
    std::fs::write(target.join("untracked.txt"), "untracked\n").unwrap();

    let reasons = kept_reasons(remove(&root, &target));

    assert!(reasons.contains(&WorktreeRemovalReason::StagedChanges));
    assert!(reasons.contains(&WorktreeRemovalReason::UnstagedChanges));
    assert!(reasons.contains(&WorktreeRemovalReason::UntrackedFiles));
    assert!(target.exists());
}

#[test]
fn conflicted_worktree_and_in_progress_merge_are_kept() {
    let root = init_repo("remove-conflict");
    let target = add_worktree(&root, "conflict");
    std::fs::write(root.join("tracked.txt"), "main\n").unwrap();
    git_ok(&root, &["commit", "-am", "main change"]);
    std::fs::write(target.join("tracked.txt"), "branch\n").unwrap();
    git_ok(&target, &["commit", "-am", "branch change"]);
    assert!(git(&target, &["merge", "main"]).is_err());

    let reasons = kept_reasons(remove(&root, &target));

    assert!(reasons.contains(&WorktreeRemovalReason::UnmergedConflicts));
    assert!(reasons.contains(&WorktreeRemovalReason::OperationInProgress));
    assert!(target.exists());
}

#[test]
fn status_failure_is_treated_as_unsafe() {
    let root = init_repo("remove-status-failure");
    let target = add_worktree(&root, "status-failure");
    let git_dir = PathBuf::from(git_ok(&target, &["rev-parse", "--absolute-git-dir"]));
    std::fs::write(git_dir.join("index"), "invalid index").unwrap();

    let reasons = kept_reasons(remove(&root, &target));

    assert_eq!(reasons, vec![WorktreeRemovalReason::StatusUnavailable]);
    assert!(target.exists());
}

#[test]
fn locked_worktree_is_kept() {
    let root = init_repo("remove-locked");
    let target = add_worktree(&root, "locked");
    git_ok(
        &root,
        &[
            "worktree",
            "lock",
            "--reason",
            "busy",
            target.to_str().unwrap(),
        ],
    );

    let reasons = kept_reasons(remove(&root, &target));

    assert_eq!(reasons, vec![WorktreeRemovalReason::Locked]);
    assert!(target.exists());
}

#[test]
fn wrong_repository_and_main_checkout_are_kept() {
    let root = init_repo("remove-owner");
    let other = init_repo("remove-other-owner");
    let target = add_worktree(&root, "owned");

    let wrong_repo = kept_reasons(remove(&other, &target));
    let main_checkout = kept_reasons(remove(&root, &root));

    assert_eq!(wrong_repo, vec![WorktreeRemovalReason::DifferentRepository]);
    assert_eq!(main_checkout, vec![WorktreeRemovalReason::MainCheckout]);
    assert!(target.exists());
}

#[test]
fn missing_path_is_reported_without_removal() {
    let root = init_repo("remove-missing");
    let target = root.join("missing");

    let result = remove(&root, &target);

    assert_eq!(
        result,
        WorktreeRemovalResult::Missing {
            path: target.to_string_lossy().into_owned()
        }
    );
}

#[test]
fn unexpected_directory_is_kept() {
    let root = init_repo("remove-unexpected");
    let target = root.join("unexpected");
    std::fs::create_dir_all(&target).unwrap();

    let reasons = kept_reasons(remove(&root, &target));

    assert_eq!(reasons, vec![WorktreeRemovalReason::UnexpectedDirectory]);
    assert!(target.exists());
}

#[cfg(unix)]
#[test]
fn a_lease_taken_through_a_symlinked_path_keeps_the_worktree() {
    let root = init_repo("remove-leased-symlink");
    let target = add_worktree(&root, "leased");
    let mirror = temp_root("remove-leased-mirror").join("mirror");
    std::os::unix::fs::symlink(&root, &mirror).unwrap();
    let path_the_agent_sees = mirror.join("worktrees").join("leased");
    let registry = crate::worktree_writer::WriterLeases::new().0;
    let granted = crate::worktree_writer::acquire_lease(
        &registry,
        path_the_agent_sees.to_string_lossy().as_ref(),
        "agent-1",
        None,
    );

    let result =
        remove_worktree_checked_leased(&registry, &root, &target, WorktreeRemovalMode::Safe)
            .unwrap();

    assert!(granted.is_granted);
    assert_ne!(path_the_agent_sees, target);
    assert_eq!(
        kept_reasons(result),
        vec![WorktreeRemovalReason::WriterLeaseHeld]
    );
    assert!(target.join("tracked.txt").exists());
    std::fs::remove_dir_all(root).unwrap();
}

#[test]
fn a_released_lease_no_longer_keeps_the_worktree() {
    let root = init_repo("remove-lease-released");
    let target = add_worktree(&root, "released");
    let registry = crate::worktree_writer::WriterLeases::new().0;
    let granted = crate::worktree_writer::acquire_lease(
        &registry,
        target.to_string_lossy().as_ref(),
        "agent-1",
        None,
    );
    crate::worktree_writer::release_lease(
        &registry,
        target.to_string_lossy().as_ref(),
        "agent-1",
        granted.token.as_deref(),
    );

    let result =
        remove_worktree_checked_leased(&registry, &root, &target, WorktreeRemovalMode::Safe)
            .unwrap();

    assert!(matches!(result, WorktreeRemovalResult::Removed { .. }));
    assert!(!target.exists());
    std::fs::remove_dir_all(root).unwrap();
}

#[cfg(not(windows))]
#[test]
fn fallback_removes_only_the_revalidated_registered_target() {
    let root = init_repo("remove-fallback");
    let target = add_worktree(&root, "fallback");
    let neighbor = root.join("worktrees").join("keep-me");
    std::fs::create_dir_all(target.join("node_modules").join("dep")).unwrap();
    std::fs::write(
        target.join("node_modules").join("dep").join("index.js"),
        "x",
    )
    .unwrap();
    std::fs::create_dir_all(&neighbor).unwrap();
    let mut remove_attempts = 0;

    let result = remove_worktree_checked_with(
        &root,
        &target,
        WorktreeRemovalMode::Safe,
        &mut |cwd, args| {
            if args.starts_with(&["worktree", "remove"]) {
                remove_attempts += 1;
                return Err(not_empty());
            }
            git(cwd, args)
        },
        &mut |_| false,
    )
    .unwrap();

    assert!(matches!(result, WorktreeRemovalResult::Removed { .. }));
    assert_eq!(remove_attempts, 2);
    assert!(!target.exists());
    assert!(neighbor.exists());
}

#[cfg(not(windows))]
#[test]
fn fallback_keeps_a_target_that_changes_before_revalidation() {
    let root = init_repo("remove-fallback-swap");
    let target = add_worktree(&root, "fallback-swap");
    let displaced = root.join("displaced");
    let mut remove_attempts = 0;

    let result = remove_worktree_checked_with(
        &root,
        &target,
        WorktreeRemovalMode::Safe,
        &mut |cwd, args| {
            if args.starts_with(&["worktree", "remove"]) {
                remove_attempts += 1;
                if remove_attempts == 2 {
                    std::fs::rename(&target, &displaced).unwrap();
                    std::fs::create_dir_all(&target).unwrap();
                    std::fs::write(target.join("precious.txt"), "keep").unwrap();
                }
                return Err(not_empty());
            }
            git(cwd, args)
        },
        &mut |_| false,
    )
    .unwrap();

    assert_eq!(
        kept_reasons(result),
        vec![WorktreeRemovalReason::UnexpectedDirectory]
    );
    assert!(target.join("precious.txt").exists());
}

#[test]
fn work_that_comes_back_while_git_forgets_the_folder_is_never_deleted() {
    let root = init_repo("remove-came-back");
    let target = add_worktree(&root, "came-back");
    let link = std::fs::read_to_string(target.join(".git")).unwrap();

    let result = super::remove_through_trash(&root, &target, &[], &mut |cwd, args| {
        if args.starts_with(&["worktree", "remove"]) {
            std::fs::create_dir_all(&target).unwrap();
            std::fs::write(target.join(".git"), &link).unwrap();
            std::fs::write(target.join("precious.txt"), "keep").unwrap();
        }
        git(cwd, args)
    });

    assert!(result.is_err(), "{result:?}");
    assert!(target.join("precious.txt").exists());
}

#[test]
fn safe_removal_never_passes_force_to_git() {
    let root = init_repo("remove-no-force");
    let target = add_worktree(&root, "no-force");
    let mut seen: Vec<String> = Vec::new();

    let result = remove_worktree_checked_with(
        &root,
        &target,
        WorktreeRemovalMode::Safe,
        &mut |cwd, args| {
            if args.starts_with(&["worktree", "remove"]) {
                seen = args.iter().map(|arg| arg.to_string()).collect();
            }
            git(cwd, args)
        },
        &mut |_| false,
    )
    .unwrap();

    assert!(matches!(result, WorktreeRemovalResult::Removed { .. }));
    assert!(!seen.iter().any(|arg| arg == "--force"), "{seen:?}");
    assert!(!target.exists());
}

#[test]
fn confirmed_removal_forces_a_dirty_worktree_that_safe_mode_keeps() {
    let root = init_repo("remove-confirmed");
    let target = add_worktree(&root, "confirmed");
    std::fs::write(target.join("tracked.txt"), "edited\n").unwrap();
    std::fs::write(target.join("scratch.txt"), "new\n").unwrap();

    let kept = remove(&root, &target);
    let mut seen: Vec<String> = Vec::new();
    let confirmed = remove_worktree_checked_with(
        &root,
        &target,
        WorktreeRemovalMode::Confirmed,
        &mut |cwd, args| {
            if args.starts_with(&["worktree", "remove"]) {
                seen = args.iter().map(|arg| arg.to_string()).collect();
            }
            git(cwd, args)
        },
        &mut |_| false,
    )
    .unwrap();

    assert_eq!(
        kept_reasons(kept),
        vec![
            WorktreeRemovalReason::UnstagedChanges,
            WorktreeRemovalReason::UntrackedFiles
        ]
    );
    assert!(matches!(confirmed, WorktreeRemovalResult::Removed { .. }));
    assert_eq!(
        seen.iter().any(|arg| arg == "--force"),
        !cfg!(windows),
        "{seen:?}"
    );
    assert!(!target.exists());
    assert_eq!(
        git_ok(&root, &["rev-parse", "--verify", "test/confirmed"]).len(),
        40
    );
}

mod verdict {
    use crate::worktree::folder_verdict;
    use crate::worktree::types::{FolderVerdict, WorktreeRemovalReason};

    #[test]
    fn a_registered_folder_with_no_reason_is_safe() {
        assert_eq!(folder_verdict(&[], 0, true), FolderVerdict::Safe);
    }

    #[test]
    fn each_change_reason_makes_the_folder_dirty() {
        for reason in [
            WorktreeRemovalReason::StagedChanges,
            WorktreeRemovalReason::UnstagedChanges,
            WorktreeRemovalReason::UntrackedFiles,
            WorktreeRemovalReason::IgnoredFiles,
        ] {
            assert_eq!(folder_verdict(&[reason], 1, true), FolderVerdict::Dirty);
        }
    }

    #[test]
    fn a_lease_beats_every_other_reason() {
        let reasons = [
            WorktreeRemovalReason::UntrackedFiles,
            WorktreeRemovalReason::WriterLeaseHeld,
            WorktreeRemovalReason::NotRegistered,
        ];
        assert_eq!(folder_verdict(&reasons, 3, true), FolderVerdict::Writing);
    }

    #[test]
    fn an_operation_or_conflict_is_an_operation() {
        assert_eq!(
            folder_verdict(&[WorktreeRemovalReason::OperationInProgress], 0, true),
            FolderVerdict::Operation
        );
        assert_eq!(
            folder_verdict(&[WorktreeRemovalReason::UnmergedConflicts], 1, true),
            FolderVerdict::Operation
        );
    }

    #[test]
    fn an_unregistered_folder_is_not_tracked() {
        assert_eq!(
            folder_verdict(&[WorktreeRemovalReason::NotRegistered], 0, false),
            FolderVerdict::NotTracked
        );
    }

    #[test]
    fn a_status_failure_or_an_unknown_folder_is_never_safe() {
        assert_eq!(
            folder_verdict(&[WorktreeRemovalReason::StatusUnavailable], 0, true),
            FolderVerdict::Unavailable
        );
        assert_eq!(folder_verdict(&[], 0, false), FolderVerdict::Unavailable);
    }
}

fn detached_with_a_commit(root: &Path, name: &str) -> (PathBuf, String) {
    let target = add_worktree(root, name);
    git_ok(&target, &["checkout", "--quiet", "--detach"]);
    std::fs::write(target.join("ledger.ts"), "work of an agent\n").unwrap();
    git_ok(&target, &["add", "ledger.ts"]);
    git_ok(&target, &["commit", "--quiet", "-m", "only here"]);
    let sha = git_ok(&target, &["rev-parse", "HEAD"]);
    (target, sha)
}

#[test]
fn keeps_a_folder_whose_commits_are_on_no_branch_also_when_the_delete_was_confirmed() {
    let root = init_repo("detached");
    let (target, sha) = detached_with_a_commit(&root, "detached");
    git_ok(
        &root,
        &["update-ref", "refs/goodboy/recovery/one/pre", &sha],
    );

    for mode in [WorktreeRemovalMode::Safe, WorktreeRemovalMode::Confirmed] {
        assert_eq!(
            kept_reasons(remove_with_mode(&root, &target, mode)),
            vec![WorktreeRemovalReason::CommitsOnNoBranch]
        );
    }
    assert!(target.exists());
}

#[test]
fn a_branch_a_tag_or_an_online_branch_that_holds_the_commits_lets_the_folder_go() {
    for (name, holder) in [
        ("branch", "refs/heads/hl/kept"),
        ("tag", "refs/tags/kept"),
        ("online", "refs/remotes/origin/hl/kept"),
    ] {
        let root = init_repo(name);
        let (target, sha) = detached_with_a_commit(&root, name);
        git_ok(&root, &["update-ref", holder, &sha]);

        assert!(
            matches!(
                remove(&root, &target),
                WorktreeRemovalResult::Removed { .. }
            ),
            "{holder}"
        );
        assert!(!target.exists());
    }
}

#[test]
fn only_this_file_asks_git_to_remove_a_checkout() {
    let elsewhere = crate::util::source_scan::production_hits(
        &[r#""worktree", "remove""#, "worktree remove"],
        &["worktree/remove.rs"],
    );
    assert!(
        elsewhere.is_empty(),
        "remove it with worktree::discard_checkout: {elsewhere:?}"
    );
}

#[test]
fn a_checkout_is_discarded_the_same_way_with_git_and_by_rename() {
    for is_by_rename in [false, true] {
        let root = init_repo("discard-checkout");
        let target = add_worktree(&root, "fix-retry");
        std::fs::write(target.join("draft.txt"), "mine").unwrap();

        super::discard_checkout_with(&root, &target, is_by_rename, &mut |cwd, args| {
            git(cwd, args)
        })
        .unwrap();

        let left = std::fs::read_dir(target.parent().unwrap()).map_or(0, |found| found.count());
        assert_eq!(left, 0);
        let listed = git(&root, &["worktree", "list", "--porcelain"]).unwrap();
        assert_eq!(listed.matches("worktree ").count(), 1, "{listed}");
        std::fs::remove_dir_all(root).unwrap();
    }
}

#[test]
fn a_checkout_that_is_already_gone_is_forgotten() {
    let root = init_repo("discard-gone");
    let target = add_worktree(&root, "fix-retry");
    std::fs::remove_dir_all(&target).unwrap();

    super::discard_checkout_with(&root, &target, true, &mut |cwd, args| git(cwd, args)).unwrap();

    let listed = git(&root, &["worktree", "list", "--porcelain"]).unwrap();
    assert_eq!(listed.matches("worktree ").count(), 1, "{listed}");
    std::fs::remove_dir_all(root).unwrap();
}

fn by_rename(root: &Path, target: &Path) -> Result<WorktreeRemovalResult, WorktreeError> {
    super::remove_through_trash(root, target, &[], &mut |cwd, args| git(cwd, args))
}

fn is_listed(root: &Path, name: &str) -> bool {
    git_ok(root, &["worktree", "list", "--porcelain"]).contains(&format!("test/{name}"))
}

#[test]
fn removing_one_by_rename_leaves_the_record_of_one_whose_folder_is_away() {
    let root = init_repo("rename-away");
    let gone = add_worktree(&root, "gone");
    let away = add_worktree(&root, "away");
    let aside = root.join("aside");
    std::fs::rename(&away, &aside).unwrap();

    assert!(matches!(
        by_rename(&root, &gone),
        Ok(WorktreeRemovalResult::Removed { .. })
    ));

    assert!(!is_listed(&root, "gone"));
    assert!(is_listed(&root, "away"));
    std::fs::rename(&aside, &away).unwrap();
    git_ok(&away, &["status", "--porcelain"]);
    std::fs::remove_dir_all(root).unwrap();
}

#[test]
fn forgetting_one_that_is_gone_leaves_the_record_of_the_other() {
    let root = init_repo("forget-one");
    let gone = add_worktree(&root, "gone");
    let away = add_worktree(&root, "away");
    std::fs::remove_dir_all(&gone).unwrap();
    std::fs::rename(&away, root.join("aside")).unwrap();

    super::discard_checkout_with(&root, &gone, true, &mut |cwd, args| git(cwd, args)).unwrap();

    assert!(!is_listed(&root, "gone"));
    assert!(is_listed(&root, "away"));
    std::fs::remove_dir_all(root).unwrap();
}

#[test]
fn a_worktree_git_locked_is_neither_renamed_nor_forgotten() {
    let root = init_repo("rename-locked");
    let target = add_worktree(&root, "held");
    git_ok(&root, &["worktree", "lock", target.to_str().unwrap()]);

    assert_eq!(
        kept_reasons(by_rename(&root, &target).unwrap()),
        vec![WorktreeRemovalReason::Locked]
    );
    assert!(
        super::discard_checkout_with(&root, &target, true, &mut |cwd, args| git(cwd, args))
            .is_err()
    );

    assert!(target.join("tracked.txt").exists());
    assert!(is_listed(&root, "held"));
    std::fs::remove_dir_all(root).unwrap();
}

#[test]
fn a_folder_comes_back_when_git_keeps_its_record() {
    let root = init_repo("rename-back");
    let target = add_worktree(&root, "back");

    let answer = super::remove_through_trash(&root, &target, &[], &mut |cwd, args| {
        if args.starts_with(&["worktree", "remove"]) {
            return Err(not_empty());
        }
        git(cwd, args)
    });

    assert!(answer.is_err(), "{answer:?}");
    assert!(target.join("tracked.txt").exists());
    let beside = std::fs::read_dir(target.parent().unwrap()).unwrap().count();
    assert_eq!(beside, 1);
    std::fs::remove_dir_all(root).unwrap();
}

#[test]
fn an_undone_setup_never_takes_a_folder_of_another_repository() {
    let root = init_repo("undo-owner");
    let other = init_repo("undo-other");
    let own = add_worktree(&root, "own");
    let foreign = add_worktree(&other, "foreign");
    let ask = |folder: &Path| {
        super::refuse_another_repository_with(&root, folder, &mut |cwd, args| git(cwd, args))
    };

    assert!(ask(&own).is_ok());
    assert!(ask(&foreign).is_err());
    std::fs::remove_dir_all(&other).unwrap();
    std::fs::create_dir_all(&foreign).unwrap();
    std::fs::write(foreign.join(".git"), "gitdir: /gone/ledger-core\n").unwrap();
    assert!(ask(&foreign).is_err());
    std::fs::remove_dir_all(root).unwrap();
    std::fs::remove_dir_all(other).unwrap();
}
