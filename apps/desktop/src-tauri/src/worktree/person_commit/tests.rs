use super::{
    commit_files, uncommitted_files, undo_commit, CommitFilesArgs, CommitFilesOutcome,
    UncommittedFile, UndoCommitArgs, UndoCommitOutcome,
};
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
        "goodboy-commit-{name}-{}-{}",
        std::process::id(),
        crate::util::now_nanos()
    ));
    std::fs::create_dir_all(&root).unwrap();
    let root = crate::util::native_path::canonicalize(root).unwrap();
    git_ok(&root, &["init", "-b", "hl/fix"]);
    git_ok(&root, &["config", "user.email", "robin@example.com"]);
    git_ok(&root, &["config", "user.name", "Robin Hale"]);
    git_ok(&root, &["config", "commit.gpgsign", "false"]);
    std::fs::write(root.join("ledger.ts"), "one\n").unwrap();
    std::fs::write(root.join("refund.ts"), "one\n").unwrap();
    git_ok(&root, &["add", "."]);
    git_ok(&root, &["commit", "-m", "base"]);
    root
}

fn status(root: &Path) -> String {
    git_ok(root, &["status", "--porcelain=v1", "--untracked-files=all"])
}

fn args_for(root: &Path, paths: &[&str]) -> CommitFilesArgs {
    let open = uncommitted_files(root).unwrap();
    CommitFilesArgs {
        worktree_path: root.to_string_lossy().into_owned(),
        branch: open.branch.unwrap(),
        head: open.head,
        files: open
            .files
            .into_iter()
            .filter(|file| paths.contains(&file.path.as_str()))
            .collect(),
        message: "Round each row\n\n# kept, not a comment".into(),
    }
}

fn hook(root: &Path, name: &str, script: &str) {
    let path = root.join(".git/hooks").join(name);
    std::fs::create_dir_all(path.parent().unwrap()).unwrap();
    std::fs::write(&path, format!("#!/bin/sh\n{script}\n")).unwrap();
    #[cfg(unix)]
    {
        use std::os::unix::fs::PermissionsExt;
        std::fs::set_permissions(&path, std::fs::Permissions::from_mode(0o755)).unwrap();
    }
}

#[test]
fn commits_only_the_ticked_files_as_the_person_and_leaves_the_rest_as_it_was() {
    let root = repo("ticked");
    std::fs::write(root.join("ledger.ts"), "two\n").unwrap();
    std::fs::write(root.join("refund.ts"), "two\n").unwrap();
    std::fs::write(root.join("[new] caffè.ts"), "new\n").unwrap();
    git_ok(&root, &["add", "refund.ts"]);

    let outcome = commit_files(&args_for(&root, &["ledger.ts", "[new] caffè.ts"])).unwrap();

    let head = git_ok(&root, &["rev-parse", "HEAD"]);
    assert_eq!(outcome, CommitFilesOutcome::Committed { sha: head });
    assert_eq!(
        git_ok(&root, &["log", "-1", "--format=%an|%B"]),
        "Robin Hale|Round each row\n\n# kept, not a comment"
    );
    assert_eq!(status(&root), "M  refund.ts");
    assert_eq!(git_ok(&root, &["rev-list", "--count", "HEAD"]), "2");
}

#[test]
fn commits_a_deleted_file() {
    let root = repo("deleted");
    std::fs::remove_file(root.join("refund.ts")).unwrap();

    let outcome = commit_files(&args_for(&root, &["refund.ts"])).unwrap();

    assert!(matches!(outcome, CommitFilesOutcome::Committed { .. }));
    assert_eq!(status(&root), "");
}

#[test]
fn runs_the_hooks_and_when_one_says_no_shows_why_and_changes_nothing() {
    let root = repo("hook");
    hook(&root, "pre-commit", "echo 'lint: 2 problems' >&2; exit 1");
    std::fs::write(root.join("ledger.ts"), "two\n").unwrap();
    std::fs::write(root.join("new.ts"), "new\n").unwrap();
    let head = git_ok(&root, &["rev-parse", "HEAD"]);
    let before = status(&root);

    let outcome = commit_files(&args_for(&root, &["ledger.ts", "new.ts"])).unwrap();

    match outcome {
        CommitFilesOutcome::Refused { output } => assert!(output.contains("lint: 2 problems")),
        other => panic!("the hook was skipped: {other:?}"),
    }
    assert_eq!(git_ok(&root, &["rev-parse", "HEAD"]), head);
    assert_eq!(status(&root), before, "a new file stayed staged");
}

#[test]
fn commits_nothing_when_an_agent_wrote_a_ticked_file_after_the_list_was_read() {
    let root = repo("raced");
    std::fs::write(root.join("ledger.ts"), "two\n").unwrap();
    let args = args_for(&root, &["ledger.ts"]);
    std::fs::write(root.join("ledger.ts"), "agent\n").unwrap();
    let head = git_ok(&root, &["rev-parse", "HEAD"]);

    assert_eq!(
        commit_files(&args).unwrap(),
        CommitFilesOutcome::FilesChanged {
            paths: vec!["ledger.ts".into()]
        }
    );
    assert_eq!(git_ok(&root, &["rev-parse", "HEAD"]), head);
}

#[test]
fn commits_nothing_on_another_branch_a_moved_head_or_in_the_middle_of_a_merge() {
    let root = repo("moved");
    std::fs::write(root.join("ledger.ts"), "two\n").unwrap();
    let args = args_for(&root, &["ledger.ts"]);
    git_ok(&root, &["checkout", "--quiet", "-b", "other"]);
    assert_eq!(
        commit_files(&args).unwrap(),
        CommitFilesOutcome::BranchMoved
    );

    git_ok(&root, &["checkout", "--quiet", "hl/fix"]);
    git_ok(
        &root,
        &["commit", "--allow-empty", "-m", "from another window"],
    );
    assert_eq!(
        commit_files(&args).unwrap(),
        CommitFilesOutcome::BranchMoved
    );

    let fresh = args_for(&root, &["ledger.ts"]);
    std::fs::write(root.join(".git/MERGE_HEAD"), format!("{}\n", fresh.head)).unwrap();
    assert_eq!(
        commit_files(&fresh).unwrap(),
        CommitFilesOutcome::MidOperation
    );
}

#[test]
fn refuses_a_commit_with_no_file_or_no_message() {
    let root = repo("empty");
    std::fs::write(root.join("ledger.ts"), "two\n").unwrap();
    let mut args = args_for(&root, &["ledger.ts"]);
    args.message = "  \n".into();
    assert!(commit_files(&args).is_err());
    args.message = "Round".into();
    args.files = Vec::<UncommittedFile>::new();
    assert!(commit_files(&args).is_err());
}

#[test]
fn undo_puts_the_files_back_as_open_changes_and_refuses_once_it_is_online_or_not_the_last() {
    let root = repo("undo");
    std::fs::write(root.join("ledger.ts"), "two\n").unwrap();
    std::fs::write(root.join("new.ts"), "new\n").unwrap();
    let before = status(&root);
    let base = git_ok(&root, &["rev-parse", "HEAD"]);
    let CommitFilesOutcome::Committed { sha } =
        commit_files(&args_for(&root, &["ledger.ts", "new.ts"])).unwrap()
    else {
        panic!("nothing was committed");
    };
    let undo = || {
        undo_commit(&UndoCommitArgs {
            worktree_path: root.to_string_lossy().into_owned(),
            branch: "hl/fix".into(),
            sha: sha.clone(),
        })
        .unwrap()
    };

    git_ok(&root, &["update-ref", "refs/remotes/origin/hl/fix", &sha]);
    assert_eq!(undo(), UndoCommitOutcome::Online);
    git_ok(&root, &["update-ref", "-d", "refs/remotes/origin/hl/fix"]);

    assert_eq!(undo(), UndoCommitOutcome::Undone);
    assert_eq!(git_ok(&root, &["rev-parse", "HEAD"]), base);
    assert_eq!(status(&root), before);
    assert_eq!(undo(), UndoCommitOutcome::BranchMoved);
}

#[test]
fn lists_the_open_files_when_a_folder_became_a_file() {
    let root = repo("folder-to-file");
    std::fs::create_dir_all(root.join("config")).unwrap();
    std::fs::write(root.join("config/rates.ts"), "one\n").unwrap();
    git_ok(&root, &["add", "."]);
    git_ok(&root, &["commit", "-m", "config"]);
    std::fs::remove_dir_all(root.join("config")).unwrap();
    std::fs::write(root.join("config"), "one file now\n").unwrap();

    let open = uncommitted_files(&root).map(|open| open.files.len());

    assert_eq!(open.map_err(|error| error.to_string()), Ok(2));
}

fn nested(root: &Path, name: &str) -> PathBuf {
    let inner = root.join(name);
    std::fs::create_dir_all(&inner).unwrap();
    git_ok(&inner, &["init", "-b", "main"]);
    git_ok(&inner, &["config", "user.email", "robin@example.com"]);
    git_ok(&inner, &["config", "user.name", "Robin Hale"]);
    git_ok(&inner, &["config", "commit.gpgsign", "false"]);
    std::fs::write(inner.join("relay.ts"), "one\n").unwrap();
    git_ok(&inner, &["add", "."]);
    git_ok(&inner, &["commit", "-m", "one"]);
    inner
}

#[test]
fn commits_no_submodule_that_moved_after_the_list_was_read() {
    let root = repo("submodule");
    let inner = nested(&root, "notify-relay");
    git_ok(&root, &["add", "notify-relay"]);
    git_ok(&root, &["commit", "-m", "submodule"]);
    git_ok(&inner, &["commit", "--allow-empty", "-m", "seen"]);
    let args = args_for(&root, &["notify-relay"]);
    git_ok(&inner, &["commit", "--allow-empty", "-m", "never seen"]);

    let done = commit_files(&args).unwrap();

    assert!(
        matches!(done, CommitFilesOutcome::FilesChanged { .. }),
        "{done:?}"
    );
}

#[test]
fn an_undo_that_fails_leaves_the_commit_in_place() {
    let root = repo("undo-lock");
    std::fs::write(root.join("ledger.ts"), "two\n").unwrap();
    let CommitFilesOutcome::Committed { sha } =
        commit_files(&args_for(&root, &["ledger.ts"])).unwrap()
    else {
        panic!("not committed");
    };
    std::fs::write(root.join(".git/index.lock"), "").unwrap();

    let undone = undo_commit(&UndoCommitArgs {
        worktree_path: root.to_string_lossy().into_owned(),
        branch: "hl/fix".into(),
        sha: sha.clone(),
    });

    assert!(undone.is_err());
    assert_eq!(git_ok(&root, &["rev-parse", "HEAD"]), sha);
}
