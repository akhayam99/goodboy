use super::{put_back_file, restore_file, FileRestoreOutcome, PutBackFileArgs, RestoreFileArgs};
use crate::util::path_spelling::does_the_disk_ignore_case;
use crate::worktree::git::git;
use std::path::{Path, PathBuf};

mod accents;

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
    let root = crate::util::native_path::canonicalize(root).unwrap();
    git_ok(&root, &["init", "-b", "main"]);
    git_ok(&root, &["config", "user.email", "test@example.com"]);
    git_ok(&root, &["config", "user.name", "test"]);
    git_ok(&root, &["config", "commit.gpgsign", "false"]);
    git_ok(&root, &["config", "core.autocrlf", "false"]);
    std::fs::write(root.join("ledger.ts"), "main\n").unwrap();
    git_ok(&root, &["add", "."]);
    git_ok(&root, &["commit", "-m", "base"]);
    git_ok(&root, &["checkout", "--quiet", "-b", "hl/fix"]);
    root
}

fn asked(root: &Path, path: &str) -> RestoreFileArgs {
    RestoreFileArgs {
        worktree_path: root.to_string_lossy().into_owned(),
        base_branch: Some("main".into()),
        branch: git_ok(root, &["symbolic-ref", "--short", "HEAD"]),
        head: git_ok(root, &["rev-parse", "HEAD"]),
        path: path.into(),
    }
}

fn restore(root: &Path, path: &str) -> FileRestoreOutcome {
    restore_file(&asked(root, path)).unwrap()
}

fn put_back(root: &Path, path: &str, done: FileRestoreOutcome) -> FileRestoreOutcome {
    let FileRestoreOutcome::Restored {
        before,
        after,
        held_as,
    } = done
    else {
        panic!("nothing was restored: {done:?}");
    };
    put_back_file(&PutBackFileArgs {
        worktree_path: root.to_string_lossy().into_owned(),
        branch: "hl/fix".into(),
        path: path.into(),
        before,
        after,
        held_as,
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
fn a_restored_script_can_be_undone_on_a_disk_that_does_not_keep_its_mark() {
    let root = repo("script");
    git_ok(&root, &["config", "core.fileMode", "false"]);
    git_ok(&root, &["checkout", "--quiet", "main"]);
    git_ok(&root, &["update-index", "--chmod=+x", "ledger.ts"]);
    git_ok(&root, &["commit", "-m", "a script"]);
    git_ok(&root, &["checkout", "--quiet", "-B", "hl/fix"]);
    std::fs::remove_file(root.join("ledger.ts")).unwrap();

    let done = restore(&root, "ledger.ts");
    let text = std::fs::read(root.join("ledger.ts")).unwrap();
    std::fs::remove_file(root.join("ledger.ts")).unwrap();
    std::fs::write(root.join("ledger.ts"), text).unwrap();

    assert_eq!(restore(&root, "ledger.ts"), FileRestoreOutcome::SameAlready);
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
        let refused = restore_file(&asked(&root, path));
        assert!(refused.is_err(), "{path} was accepted");
    }
}

#[test]
fn never_writes_on_a_branch_or_a_commit_the_person_did_not_see() {
    let root = repo("switched");
    std::fs::write(root.join("ledger.ts"), "fix\n").unwrap();
    git_ok(&root, &["commit", "-am", "fix"]);
    let seen = asked(&root, "ledger.ts");
    git_ok(&root, &["checkout", "--quiet", "-b", "hl/other"]);
    std::fs::write(root.join("ledger.ts"), "other work\n").unwrap();
    git_ok(&root, &["commit", "-am", "other"]);

    assert_eq!(
        restore_file(&seen).unwrap(),
        FileRestoreOutcome::BranchMoved
    );
    assert_eq!(read(&root, "ledger.ts"), "other work\n");

    git_ok(&root, &["checkout", "--quiet", "hl/fix"]);
    git_ok(&root, &["commit", "--allow-empty", "-m", "newer"]);
    assert_eq!(
        restore_file(&seen).unwrap(),
        FileRestoreOutcome::BranchMoved
    );
    assert_eq!(read(&root, "ledger.ts"), "fix\n");
}

#[test]
fn undo_never_writes_the_old_text_on_another_branch() {
    let root = repo("undo-switched");
    std::fs::write(root.join("ledger.ts"), "fix\n").unwrap();
    let done = restore(&root, "ledger.ts");
    git_ok(&root, &["checkout", "--quiet", "main"]);

    assert_eq!(
        put_back(&root, "ledger.ts", done),
        FileRestoreOutcome::BranchMoved
    );
    assert_eq!(read(&root, "ledger.ts"), "main\n");
}

#[test]
fn never_writes_over_a_conflict() {
    let root = repo("conflict");
    std::fs::write(root.join("ledger.ts"), "fix\n").unwrap();
    git_ok(&root, &["commit", "-am", "fix"]);
    git_ok(&root, &["checkout", "--quiet", "main"]);
    std::fs::write(root.join("ledger.ts"), "moved\n").unwrap();
    git_ok(&root, &["commit", "-am", "moved"]);
    git_ok(&root, &["checkout", "--quiet", "hl/fix"]);
    assert!(git(&root, &["merge", "main"]).is_err());
    let before = read(&root, "ledger.ts");

    assert_eq!(
        restore(&root, "ledger.ts"),
        FileRestoreOutcome::MidOperation
    );
    assert_eq!(read(&root, "ledger.ts"), before);
}

#[cfg(unix)]
#[test]
fn never_takes_a_link_or_a_file_away_that_stands_where_the_folder_was() {
    let root = repo("link");
    std::fs::create_dir_all(root.join("config")).unwrap();
    std::fs::write(root.join("config/rates.ts"), "main\n").unwrap();
    git_ok(&root, &["add", "."]);
    git_ok(&root, &["commit", "-m", "config"]);
    git_ok(&root, &["branch", "-f", "main", "HEAD"]);
    std::fs::remove_dir_all(root.join("config")).unwrap();
    std::fs::create_dir_all(root.join("shared")).unwrap();
    std::fs::write(root.join("shared/fees.ts"), "shared\n").unwrap();
    std::os::unix::fs::symlink("shared", root.join("config")).unwrap();

    assert_eq!(
        restore(&root, "config/rates.ts"),
        FileRestoreOutcome::FolderReplaced
    );
    let found = std::fs::symlink_metadata(root.join("config")).unwrap();
    assert!(found.file_type().is_symlink());

    std::fs::remove_file(root.join("config")).unwrap();
    std::fs::write(root.join("config"), "one file now\n").unwrap();
    assert_eq!(
        restore(&root, "config/rates.ts"),
        FileRestoreOutcome::FolderReplaced
    );
    assert_eq!(read(&root, "config"), "one file now\n");
}

fn names_in(folder: &Path) -> Vec<String> {
    let mut names: Vec<String> = std::fs::read_dir(folder)
        .unwrap()
        .map(|entry| entry.unwrap().file_name().to_string_lossy().into_owned())
        .filter(|name| name != ".git")
        .collect();
    names.sort();
    names
}

fn renamed_by_case(name: &str) -> PathBuf {
    let root = repo(name);
    git_ok(&root, &["mv", "ledger.ts", "Ledger.ts"]);
    std::fs::write(root.join("Ledger.ts"), "branch\n").unwrap();
    git_ok(&root, &["commit", "--quiet", "-am", "a new name"]);
    root
}

#[test]
fn a_file_renamed_by_case_gets_its_text_and_its_name_back_and_undo_gives_both_again() {
    let root = renamed_by_case("case-old-name");
    let is_one_file = does_the_disk_ignore_case(&root);

    let done = restore(&root, "ledger.ts");

    assert_eq!(read(&root, "ledger.ts"), "main\n");
    if is_one_file {
        assert_eq!(names_in(&root), ["ledger.ts"]);
    }
    put_back(&root, "ledger.ts", done);
    assert_eq!(names_in(&root), ["Ledger.ts"]);
    assert_eq!(read(&root, "Ledger.ts"), "branch\n");
    std::fs::remove_dir_all(root).unwrap();
}

#[test]
fn restoring_the_new_name_of_a_rename_by_case_never_deletes_the_only_file() {
    let root = renamed_by_case("case-new-name");
    let is_one_file = does_the_disk_ignore_case(&root);

    let done = restore(&root, "Ledger.ts");

    if is_one_file {
        assert_eq!(names_in(&root), ["ledger.ts"]);
        assert_eq!(read(&root, "ledger.ts"), "main\n");
    }
    put_back(&root, "Ledger.ts", done);
    assert_eq!(names_in(&root), ["Ledger.ts"]);
    assert_eq!(read(&root, "Ledger.ts"), "branch\n");
    std::fs::remove_dir_all(root).unwrap();
}

#[test]
fn a_rename_by_case_alone_is_not_taken_for_the_same_file() {
    let root = repo("case-only");
    git_ok(&root, &["mv", "ledger.ts", "Ledger.ts"]);
    git_ok(&root, &["commit", "--quiet", "-m", "a new name"]);

    let done = restore(&root, "ledger.ts");

    assert_ne!(done, FileRestoreOutcome::SameAlready);
    assert!(names_in(&root).contains(&"ledger.ts".to_string()));
    put_back(&root, "ledger.ts", done);
    assert_eq!(names_in(&root), ["Ledger.ts"]);
    std::fs::remove_dir_all(root).unwrap();
}

fn clean_up_as_git_does(root: &Path) {
    git_ok(root, &["reflog", "expire", "--expire=now", "--all"]);
    git_ok(root, &["gc", "--quiet", "--prune=now"]);
}

#[test]
fn the_text_a_restore_replaced_outlives_a_clean_up_of_git() {
    for (name, path) in [("tracked", "ledger.ts"), ("new", "src/notes.md")] {
        let root = repo(&format!("kept-{name}"));
        std::fs::create_dir_all(root.join("src")).unwrap();
        std::fs::write(root.join(path), "only here\n").unwrap();

        let done = restore(&root, path);
        clean_up_as_git_does(&root);

        put_back(&root, path, done);
        assert_eq!(read(&root, path), "only here\n", "{name}");
        std::fs::remove_dir_all(root).unwrap();
    }
}
