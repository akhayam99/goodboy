use super::{diff_since_viewed, save_viewed};
use crate::worktree::git::git;
use std::path::{Path, PathBuf};

fn git_ok(cwd: &Path, args: &[&str]) -> String {
    git(cwd, args)
        .unwrap_or_else(|err| panic!("git {} failed: {err}", args.join(" ")))
        .trim()
        .to_string()
}

fn repo(name: &str) -> PathBuf {
    let root = std::env::temp_dir().join(format!(
        "goodboy-viewed-{name}-{}-{}",
        std::process::id(),
        std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .unwrap()
            .as_nanos()
    ));
    std::fs::create_dir_all(&root).unwrap();
    let root = crate::util::native_path::canonicalize(root).unwrap();
    git_ok(&root, &["init", "-b", "main"]);
    git_ok(&root, &["config", "user.email", "test@example.com"]);
    git_ok(&root, &["config", "user.name", "test"]);
    git_ok(&root, &["config", "commit.gpgsign", "false"]);
    std::fs::write(root.join("ledger.ts"), "one\ntwo\nthree\n").unwrap();
    git_ok(&root, &["add", "."]);
    git_ok(&root, &["commit", "-m", "base"]);
    root
}

fn save_one(root: &Path, path: &str) -> String {
    save_viewed(root, &[path.to_string()])
        .unwrap()
        .remove(path)
        .unwrap()
}

#[test]
fn shows_only_what_changed_after_the_file_was_viewed() {
    let root = repo("since");
    std::fs::write(root.join("ledger.ts"), "one\nSEEN\nthree\n").unwrap();
    let blob = save_one(&root, "ledger.ts");
    std::fs::write(root.join("ledger.ts"), "one\nSEEN\nthree\nNEW\n").unwrap();

    let diff = diff_since_viewed(&root, "ledger.ts", &blob)
        .unwrap()
        .unwrap();

    assert!(diff.contains("+NEW"), "{diff}");
    assert!(!diff.contains("+SEEN"), "{diff}");
    assert!(diff.contains("+++ b/ledger.ts"), "{diff}");
}

#[test]
fn works_for_a_file_git_does_not_track_and_a_name_with_accents() {
    let root = repo("untracked");
    std::fs::write(root.join("caffè.ts"), "first\n").unwrap();
    let blob = save_one(&root, "caffè.ts");
    std::fs::write(root.join("caffè.ts"), "first\nsecond\n").unwrap();

    let diff = diff_since_viewed(&root, "caffè.ts", &blob)
        .unwrap()
        .unwrap();

    assert!(diff.contains("+second"), "{diff}");
    assert!(!diff.contains("+first"), "{diff}");
}

#[test]
fn is_empty_when_the_file_went_back_to_what_was_viewed() {
    let root = repo("back");
    let blob = save_one(&root, "ledger.ts");
    std::fs::write(root.join("ledger.ts"), "other\n").unwrap();
    std::fs::write(root.join("ledger.ts"), "one\ntwo\nthree\n").unwrap();

    assert_eq!(
        diff_since_viewed(&root, "ledger.ts", &blob).unwrap(),
        Some(String::new())
    );
}

#[test]
fn says_nothing_when_git_cleaned_the_saved_version_or_the_file_is_gone() {
    let root = repo("gone");
    let missing = "0123456789012345678901234567890123456789";
    assert_eq!(
        diff_since_viewed(&root, "ledger.ts", missing).unwrap(),
        None
    );
    let blob = save_one(&root, "ledger.ts");
    std::fs::remove_file(root.join("ledger.ts")).unwrap();
    assert_eq!(diff_since_viewed(&root, "ledger.ts", &blob).unwrap(), None);
}

#[test]
fn saving_moves_no_ref_stages_nothing_and_leaves_the_file_alone() {
    let root = repo("quiet");
    std::fs::write(root.join("ledger.ts"), "edited\n").unwrap();
    std::fs::write(root.join("draft.ts"), "draft\n").unwrap();
    let head = git_ok(&root, &["rev-parse", "HEAD"]);
    let refs = git_ok(&root, &["for-each-ref"]);
    let status = git_ok(&root, &["status", "--porcelain"]);

    let saved = save_viewed(&root, &["ledger.ts".into(), "draft.ts".into()]).unwrap();

    assert_eq!(saved.len(), 2);
    assert_eq!(git_ok(&root, &["rev-parse", "HEAD"]), head);
    assert_eq!(git_ok(&root, &["for-each-ref"]), refs);
    assert_eq!(git_ok(&root, &["status", "--porcelain"]), status);
    assert_eq!(
        std::fs::read_to_string(root.join("ledger.ts")).unwrap(),
        "edited\n"
    );
}

#[test]
fn keeps_no_deleted_file_no_huge_file_and_refuses_a_path_outside() {
    let root = repo("limits");
    std::fs::write(root.join("huge.bin"), vec![b'a'; 3 * 1024 * 1024]).unwrap();

    let saved = save_viewed(&root, &["huge.bin".into(), "never.ts".into()]).unwrap();

    assert!(saved.is_empty(), "{saved:?}");
    assert!(save_viewed(&root, &["../outside.ts".into()]).is_err());
    assert!(diff_since_viewed(&root, "../outside.ts", &"a".repeat(40)).is_err());
    assert!(diff_since_viewed(&root, "ledger.ts", "--output=/tmp/x").is_err());
}

#[cfg(unix)]
#[test]
fn never_saves_what_a_link_points_to() {
    let root = repo("link");
    std::os::unix::fs::symlink(root.join("ledger.ts"), root.join("alias.ts")).unwrap();

    assert!(save_viewed(&root, &["alias.ts".into()]).unwrap().is_empty());
}
