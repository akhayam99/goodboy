use super::{set_aside_paths_blocking, SetAsideArgs};
use crate::worktree::git::git;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicUsize, Ordering};

static NEXT: AtomicUsize = AtomicUsize::new(0);

fn git_ok(cwd: &Path, args: &[&str]) -> String {
    git(cwd, args)
        .unwrap_or_else(|err| panic!("git {} failed: {err}", args.join(" ")))
        .trim()
        .to_string()
}

fn repo() -> PathBuf {
    let root = std::env::temp_dir().join(format!(
        "goodboy-set-aside-{}-{}",
        std::process::id(),
        NEXT.fetch_add(1, Ordering::SeqCst)
    ));
    std::fs::create_dir_all(root.join("src")).unwrap();
    std::fs::create_dir_all(root.join("docs")).unwrap();
    let root = std::fs::canonicalize(root).unwrap();
    git_ok(&root, &["init", "-b", "main"]);
    git_ok(&root, &["config", "user.email", "test@example.com"]);
    git_ok(&root, &["config", "user.name", "test"]);
    git_ok(&root, &["config", "commit.gpgsign", "false"]);
    std::fs::write(root.join("src/a.ts"), "one\n").unwrap();
    std::fs::write(root.join("docs/a.md"), "guide\n").unwrap();
    git_ok(&root, &["add", "."]);
    git_ok(&root, &["commit", "-m", "base"]);
    root
}

fn args_of(root: &Path, base: &str, paths: &[&str]) -> SetAsideArgs {
    SetAsideArgs {
        worktree_path: root.to_string_lossy().into_owned(),
        base: base.to_string(),
        paths: paths.iter().map(|path| path.to_string()).collect(),
        message: "set aside".to_string(),
    }
}

#[test]
fn a_committed_edit_goes_back_by_a_restore_commit_and_the_patch_is_kept() {
    let root = repo();
    let base = git_ok(&root, &["rev-parse", "HEAD"]);
    std::fs::write(root.join("src/a.ts"), "two\n").unwrap();
    std::fs::write(root.join("docs/a.md"), "guide, longer\n").unwrap();
    git_ok(&root, &["commit", "-am", "agent work"]);

    let aside = set_aside_paths_blocking(args_of(&root, &base, &["src/a.ts"])).unwrap();

    assert!(aside.is_committed);
    assert!(aside.patch.contains("+two"));
    assert_eq!(
        std::fs::read_to_string(root.join("src/a.ts")).unwrap(),
        "one\n"
    );
    assert_eq!(
        std::fs::read_to_string(root.join("docs/a.md")).unwrap(),
        "guide, longer\n"
    );
    assert_eq!(git_ok(&root, &["status", "--porcelain"]), "");
    assert_eq!(aside.head, git_ok(&root, &["rev-parse", "HEAD"]));
    std::fs::remove_dir_all(root).unwrap();
}

#[test]
fn an_uncommitted_edit_and_a_new_file_are_restored_without_a_commit() {
    let root = repo();
    let base = git_ok(&root, &["rev-parse", "HEAD"]);
    std::fs::write(root.join("src/a.ts"), "two\n").unwrap();
    std::fs::write(root.join("src/b.ts"), "fresh\n").unwrap();

    let aside = set_aside_paths_blocking(args_of(&root, &base, &["src/a.ts", "src/b.ts"])).unwrap();

    assert!(!aside.is_committed);
    assert!(aside.patch.contains("+two"));
    assert!(aside.patch.contains("+fresh"));
    assert_eq!(
        std::fs::read_to_string(root.join("src/a.ts")).unwrap(),
        "one\n"
    );
    assert!(!root.join("src/b.ts").exists());
    assert_eq!(git_ok(&root, &["status", "--porcelain"]), "");
    assert_eq!(aside.head, base);
    std::fs::remove_dir_all(root).unwrap();
}

#[test]
fn a_new_committed_file_is_removed_by_the_restore_commit() {
    let root = repo();
    let base = git_ok(&root, &["rev-parse", "HEAD"]);
    std::fs::write(root.join("src/c.ts"), "made\n").unwrap();
    git_ok(&root, &["add", "src/c.ts"]);
    git_ok(&root, &["commit", "-m", "agent work"]);

    let aside = set_aside_paths_blocking(args_of(&root, &base, &["src/c.ts"])).unwrap();

    assert!(aside.is_committed);
    assert!(aside.patch.contains("+made"));
    assert!(!root.join("src/c.ts").exists());
    assert_eq!(git_ok(&root, &["status", "--porcelain"]), "");
    std::fs::remove_dir_all(root).unwrap();
}

#[test]
fn a_path_outside_the_folder_is_refused() {
    let root = repo();
    let base = git_ok(&root, &["rev-parse", "HEAD"]);
    for bad in ["../x", "/etc/passwd", ".git/config", ""] {
        assert!(set_aside_paths_blocking(args_of(&root, &base, &[bad])).is_err());
    }
    std::fs::remove_dir_all(root).unwrap();
}
