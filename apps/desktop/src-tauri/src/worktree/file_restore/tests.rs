use super::{put_back_file, restore_file, FileRestoreOutcome, PutBackFileArgs, RestoreFileArgs};
use crate::worktree::git::git;
use std::path::{Path, PathBuf};

fn git_ok(cwd: &Path, args: &[&str]) -> String {
    git(cwd, args)
        .unwrap_or_else(|err| panic!("git {} failed: {err}", args.join(" ")))
        .trim_end()
        .to_string()
}

fn repo(name: &str) -> PathBuf {
    let root = std::env::temp_dir().join(format!(
        "goodboy-restore-{name}-{}-{}",
        std::process::id(),
        crate::util::now_nanos()
    ));
    std::fs::create_dir_all(&root).unwrap();
    let root = std::fs::canonicalize(root).unwrap();
    git_ok(&root, &["init", "-b", "main"]);
    git_ok(&root, &["config", "user.email", "test@example.com"]);
    git_ok(&root, &["config", "user.name", "test"]);
    git_ok(&root, &["config", "commit.gpgsign", "false"]);
    std::fs::write(root.join("ledger.ts"), "main\n").unwrap();
    git_ok(&root, &["add", "."]);
    git_ok(&root, &["commit", "-m", "base"]);
    git_ok(&root, &["checkout", "--quiet", "-b", "hl/fix"]);
    root
}

fn restore(root: &Path, path: &str) -> FileRestoreOutcome {
    restore_file(&RestoreFileArgs {
        worktree_path: root.to_string_lossy().into_owned(),
        base_branch: Some("main".into()),
        path: path.into(),
    })
    .unwrap()
}

fn put_back(root: &Path, path: &str, done: FileRestoreOutcome) -> FileRestoreOutcome {
    let FileRestoreOutcome::Restored { before, after } = done else {
        panic!("nothing was restored: {done:?}");
    };
    put_back_file(&PutBackFileArgs {
        worktree_path: root.to_string_lossy().into_owned(),
        path: path.into(),
        before,
        after,
    })
    .unwrap()
}

fn read(root: &Path, path: &str) -> String {
    std::fs::read_to_string(root.join(path)).unwrap()
}

#[test]
fn puts_the_file_of_the_base_back_without_staging_or_committing_and_undo_returns_the_text() {
    let root = repo("edited");
    std::fs::write(root.join("ledger.ts"), "branch\n").unwrap();
    git_ok(&root, &["commit", "-am", "branch"]);
    std::fs::write(root.join("ledger.ts"), "not committed\n").unwrap();
    let head = git_ok(&root, &["rev-parse", "HEAD"]);

    let done = restore(&root, "ledger.ts");

    assert_eq!(read(&root, "ledger.ts"), "main\n");
    assert_eq!(git_ok(&root, &["rev-parse", "HEAD"]), head);
    assert_eq!(git_ok(&root, &["status", "--porcelain=v1"]), " M ledger.ts");
    put_back(&root, "ledger.ts", done);
    assert_eq!(read(&root, "ledger.ts"), "not committed\n");
    assert_eq!(restore(&root, "ledger.ts"), restore_again(&root));
}

fn restore_again(root: &Path) -> FileRestoreOutcome {
    std::fs::write(root.join("ledger.ts"), "not committed\n").unwrap();
    restore(root, "ledger.ts")
}

#[test]
fn takes_a_file_the_branch_added_away_and_undo_brings_back_even_an_untracked_one() {
    let root = repo("added");
    std::fs::create_dir_all(root.join("src")).unwrap();
    std::fs::write(root.join("src/caffè.ts"), "draft\n").unwrap();

    let done = restore(&root, "src/caffè.ts");

    assert!(!root.join("src/caffè.ts").exists());
    put_back(&root, "src/caffè.ts", done);
    assert_eq!(read(&root, "src/caffè.ts"), "draft\n");
    assert!(git_ok(&root, &["status", "--porcelain=v1", "-uall"]).starts_with("??"));
}

#[test]
fn brings_a_deleted_file_back_and_undo_deletes_it_again() {
    let root = repo("deleted");
    std::fs::remove_file(root.join("ledger.ts")).unwrap();

    let done = restore(&root, "ledger.ts");

    assert_eq!(read(&root, "ledger.ts"), "main\n");
    put_back(&root, "ledger.ts", done);
    assert!(!root.join("ledger.ts").exists());
}

#[test]
fn undo_refuses_when_the_file_changed_after_the_restore() {
    let root = repo("raced");
    std::fs::write(root.join("ledger.ts"), "branch\n").unwrap();
    let done = restore(&root, "ledger.ts");
    std::fs::write(root.join("ledger.ts"), "typed after\n").unwrap();

    assert_eq!(
        put_back(&root, "ledger.ts", done),
        FileRestoreOutcome::ChangedSince
    );
    assert_eq!(read(&root, "ledger.ts"), "typed after\n");
}

#[test]
fn says_when_there_is_nothing_to_restore_and_refuses_a_path_outside_or_a_folder() {
    let root = repo("limits");
    assert_eq!(restore(&root, "ledger.ts"), FileRestoreOutcome::SameAlready);
    std::fs::create_dir_all(root.join("src")).unwrap();
    for path in ["../outside.ts", "src"] {
        let refused = restore_file(&RestoreFileArgs {
            worktree_path: root.to_string_lossy().into_owned(),
            base_branch: Some("main".into()),
            path: path.into(),
        });
        assert!(refused.is_err(), "{path} was accepted");
    }
}
