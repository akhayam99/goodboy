use super::*;
use crate::util::wire_shape::assert_wire_value;
use crate::worktree::root::worktrees_parent;
use serde_json::json;

fn temp_root(name: &str) -> PathBuf {
    let root = std::env::temp_dir().join(format!(
        "goodboy-wt-trash-{name}-{}-{}",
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
    std::fs::write(root.join("tracked.txt"), "base\n").unwrap();
    std::fs::write(root.join(".gitignore"), "node_modules\n").unwrap();
    git_ok(&root, &["add", "tracked.txt", ".gitignore"]);
    git_ok(&root, &["commit", "-m", "base"]);
    crate::util::native_path::canonicalize(root).unwrap()
}

fn add_worktree(root: &Path, name: &str) -> PathBuf {
    let target = worktrees_parent(root).join(name);
    git_ok(
        root,
        &[
            "worktree",
            "add",
            "-b",
            &format!("goodboy/{name}"),
            target.to_str().unwrap(),
        ],
    );
    let folder = crate::util::native_path::canonicalize(target).unwrap();
    std::fs::create_dir_all(folder.join("node_modules")).unwrap();
    std::fs::write(folder.join("node_modules").join("dep.js"), "ignored").unwrap();
    folder
}

fn trash_with(
    repo: &Path,
    folder: &Path,
    trash: &Path,
    local_only: u32,
) -> Result<WorktreeTrashResult, WorktreeError> {
    trash_worktree_with(
        &TrashWorktreeParams {
            repo_path: repo,
            path: folder,
            trash,
        },
        &mut |cwd, args| git(cwd, args),
        &mut |_| false,
        &mut |_| Some(local_only),
    )
}

fn receipt_of(result: WorktreeTrashResult) -> WorktreeTrashReceipt {
    match result {
        WorktreeTrashResult::Trashed { receipt } => receipt,
        other => panic!("expected a copy in the Trash, got {other:?}"),
    }
}

fn restore_with(
    repo: &Path,
    folder: &Path,
    branch: &str,
    trash: &Path,
    receipt: &WorktreeTrashReceipt,
) -> WorktreeRestoreResult {
    restore_trashed_worktree_with(
        &RestoreWorktreeParams {
            repo_path: repo,
            path: folder,
            branch,
            trash,
            receipt,
        },
        &mut |cwd, args| git(cwd, args),
    )
    .unwrap()
}

#[test]
fn a_removed_worktree_comes_back_whole_and_registered() {
    let repo = init_repo("roundtrip");
    let folder = add_worktree(&repo, "fix-links");
    let trash = temp_root("roundtrip-trash");

    let receipt = receipt_of(trash_with(&repo, &folder, &trash, 0).unwrap());
    git_ok(&repo, &["worktree", "remove", folder.to_str().unwrap()]);
    assert!(!folder.exists());

    let restored = restore_with(&repo, &folder, "goodboy/fix-links", &trash, &receipt);

    assert!(matches!(restored, WorktreeRestoreResult::Restored { .. }));
    assert!(folder.join("node_modules").join("dep.js").is_file());
    assert!(git_ok(&repo, &["worktree", "list", "--porcelain"]).contains("fix-links"));
    assert_eq!(git_ok(&folder, &["status", "--porcelain"]), "");
    assert_eq!(
        git_ok(&folder, &["rev-parse", "--abbrev-ref", "HEAD"]),
        "goodboy/fix-links"
    );
    assert!(!Path::new(&receipt.trash_dir).exists());
}

#[test]
fn a_worktree_with_unpushed_commits_is_never_copied() {
    let repo = init_repo("unpushed");
    let folder = add_worktree(&repo, "retry-backoff");
    let trash = temp_root("unpushed-trash");

    let result = trash_with(&repo, &folder, &trash, 2).unwrap();

    assert_eq!(
        result,
        WorktreeTrashResult::Refused {
            reason: WorktreeTrashRefusal::UnpushedCommits
        }
    );
    assert_eq!(
        std::fs::read_dir(&trash)
            .map(|found| found.count())
            .unwrap_or(0),
        0
    );
}

#[test]
fn a_worktree_with_changes_is_never_copied() {
    let repo = init_repo("dirty");
    let folder = add_worktree(&repo, "drawer");
    std::fs::write(folder.join("tracked.txt"), "changed\n").unwrap();
    let trash = temp_root("dirty-trash");

    let result = trash_with(&repo, &folder, &trash, 0).unwrap();

    assert_eq!(
        result,
        WorktreeTrashResult::Refused {
            reason: WorktreeTrashRefusal::NotSafe
        }
    );
}

#[test]
fn a_worktree_with_an_ignored_file_of_its_own_is_never_copied() {
    let repo = init_repo("ignored");
    let folder = add_worktree(&repo, "fx-sandbox");
    let exclude = repo.join(".git").join("info").join("exclude");
    std::fs::write(exclude, ".env.local\n").unwrap();
    std::fs::write(folder.join(".env.local"), "TOKEN=1\n").unwrap();
    let trash = temp_root("ignored-trash");

    let result = trash_with(&repo, &folder, &trash, 0).unwrap();

    assert_eq!(
        result,
        WorktreeTrashResult::Refused {
            reason: WorktreeTrashRefusal::NotSafe
        }
    );
}

#[test]
fn a_folder_git_does_not_list_as_a_worktree_is_never_copied() {
    let repo = init_repo("unregistered");
    let folder = worktrees_parent(&repo).join("loose");
    std::fs::create_dir_all(&folder).unwrap();
    std::fs::write(folder.join("notes.md"), "keep\n").unwrap();
    let trash = temp_root("unregistered-trash");

    let result = trash_with(&repo, &folder, &trash, 0).unwrap();

    assert_eq!(
        result,
        WorktreeTrashResult::Refused {
            reason: WorktreeTrashRefusal::NotSafe
        }
    );
    assert!(folder.join("notes.md").is_file());
    assert_eq!(
        std::fs::read_dir(&trash)
            .map(|found| found.count())
            .unwrap_or(0),
        0
    );
}

#[test]
fn a_held_writer_lease_refuses_the_copy() {
    let repo = init_repo("lease");
    let folder = add_worktree(&repo, "lease");
    let trash = temp_root("lease-trash");

    let result = trash_worktree_with(
        &TrashWorktreeParams {
            repo_path: &repo,
            path: &folder,
            trash: &trash,
        },
        &mut |cwd, args| git(cwd, args),
        &mut |_| true,
        &mut |_| Some(0),
    )
    .unwrap();

    assert_eq!(
        result,
        WorktreeTrashResult::Refused {
            reason: WorktreeTrashRefusal::WriterLeaseHeld
        }
    );
}

#[test]
fn a_restore_refuses_when_the_copy_left_the_trash_or_the_place_is_taken() {
    let repo = init_repo("refuse");
    let folder = add_worktree(&repo, "gone");
    let trash = temp_root("refuse-trash");
    let receipt = receipt_of(trash_with(&repo, &folder, &trash, 0).unwrap());

    let taken = restore_with(&repo, &folder, "goodboy/gone", &trash, &receipt);
    assert_eq!(
        taken,
        WorktreeRestoreResult::Refused {
            path: folder.to_string_lossy().into_owned(),
            reason: WorktreeRestoreRefusal::PathTaken
        }
    );

    git_ok(
        &repo,
        &["worktree", "remove", "--force", folder.to_str().unwrap()],
    );
    std::fs::remove_dir_all(&receipt.trash_dir).unwrap();
    let missing = restore_with(&repo, &folder, "goodboy/gone", &trash, &receipt);
    assert_eq!(
        missing,
        WorktreeRestoreResult::Refused {
            path: folder.to_string_lossy().into_owned(),
            reason: WorktreeRestoreRefusal::TrashMissing
        }
    );
}

#[test]
fn a_receipt_pointing_outside_the_trash_is_refused_and_not_discarded() {
    let trash = temp_root("outside-trash");
    let other = temp_root("outside-other");
    let receipt = WorktreeTrashReceipt {
        trash_dir: other.to_string_lossy().into_owned(),
        admin_name: "x".to_string(),
        bytes: 0,
    };

    assert!(discard_entry(&trash, &receipt, &other).is_err());
    assert!(other.is_dir());
}

fn trash_copy(trash: &Path) -> WorktreeTrashReceipt {
    let entry = trash.join("goodboy-worktree-copy");
    std::fs::create_dir_all(&entry).unwrap();
    std::fs::write(entry.join("notes.md"), "ledger-core").unwrap();
    WorktreeTrashReceipt {
        trash_dir: entry.to_string_lossy().into_owned(),
        admin_name: "x".to_string(),
        bytes: 0,
    }
}

#[test]
fn the_copy_stays_in_the_trash_when_the_original_folder_is_gone() {
    let trash = temp_root("discard-gone-trash");
    let receipt = trash_copy(&trash);
    let gone = temp_root("discard-gone").join("payments-api");

    let result = discard_entry(&trash, &receipt, &gone).unwrap();

    assert_eq!(result, WorktreeDiscardResult::KeptOriginalGone);
    assert!(Path::new(&receipt.trash_dir).join("notes.md").is_file());
}

#[test]
fn the_copy_is_discarded_while_the_original_folder_stays() {
    let trash = temp_root("discard-kept-trash");
    let receipt = trash_copy(&trash);
    let original = temp_root("discard-kept");

    let result = discard_entry(&trash, &receipt, &original).unwrap();

    assert_eq!(result, WorktreeDiscardResult::Discarded);
    assert!(!Path::new(&receipt.trash_dir).exists());
    assert!(original.is_dir());
}

#[test]
fn wire_shape_worktree_discard() {
    assert_wire_value(
        &WorktreeDiscardResult::KeptOriginalGone,
        json!({ "kind": "kept-original-gone" }),
    );
}

#[test]
fn wire_shape_worktree_trash() {
    assert_wire_value(
        &WorktreeTrashResult::Trashed {
            receipt: WorktreeTrashReceipt {
                trash_dir: "/t/goodboy-worktree-a".to_string(),
                admin_name: "a".to_string(),
                bytes: 9,
            },
        },
        json!({
            "kind": "trashed",
            "receipt": { "trashDir": "/t/goodboy-worktree-a", "adminName": "a", "bytes": 9 },
        }),
    );
    assert_wire_value(
        &WorktreeTrashResult::Refused {
            reason: WorktreeTrashRefusal::UnpushedCommits,
        },
        json!({ "kind": "refused", "reason": "unpushed-commits" }),
    );
}
