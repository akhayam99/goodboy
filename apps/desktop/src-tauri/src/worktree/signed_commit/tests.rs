use super::{commit_as_person, Committed, TreeCommit};
use crate::worktree::git::git;
use std::path::{Path, PathBuf};
use std::process::Command;

pub(crate) const SIGNATURE: &str = "gpgsig -----BEGIN SSH SIGNATURE-----";

fn git_ok(cwd: &Path, args: &[&str]) -> String {
    git(cwd, args).unwrap().trim().to_string()
}

pub(crate) fn sign_with_a_key_of_the_test(root: &Path) {
    let folder = std::env::temp_dir().join(format!(
        "goodboy-signing-key-{}-{}",
        std::process::id(),
        crate::util::now_nanos()
    ));
    std::fs::create_dir_all(&folder).unwrap();
    let key = folder.join("key");
    let made = Command::new("ssh-keygen")
        .args(["-q", "-t", "ed25519", "-N", "", "-C", "test", "-f"])
        .arg(&key)
        .status()
        .unwrap();
    assert!(made.success());
    ask_for_signatures(root, &key.to_string_lossy());
}

pub(crate) fn sign_with_a_missing_key(root: &Path) {
    ask_for_signatures(root, "/nonexistent/goodboy-test-key");
}

fn ask_for_signatures(root: &Path, key: &str) {
    git_ok(root, &["config", "gpg.format", "ssh"]);
    git_ok(root, &["config", "user.signingkey", key]);
    git_ok(root, &["config", "commit.gpgsign", "true"]);
}

fn repo(name: &str) -> PathBuf {
    let root = std::env::temp_dir().join(format!(
        "goodboy-signed-{name}-{}-{}",
        std::process::id(),
        crate::util::now_nanos()
    ));
    std::fs::create_dir_all(&root).unwrap();
    git_ok(&root, &["init", "-b", "main"]);
    git_ok(&root, &["config", "user.email", "test@example.com"]);
    git_ok(&root, &["config", "user.name", "test"]);
    git_ok(&root, &["config", "commit.gpgsign", "false"]);
    std::fs::write(root.join("ledger.ts"), "one\n").unwrap();
    git_ok(&root, &["add", "."]);
    git_ok(&root, &["commit", "--no-verify", "-m", "base"]);
    root
}

fn commit(root: &Path) -> Committed {
    let tree = git_ok(root, &["rev-parse", "HEAD^{tree}"]);
    let parent = git_ok(root, &["rev-parse", "HEAD"]);
    let made = commit_as_person(
        root,
        &TreeCommit {
            tree: &tree,
            parent: &parent,
            message: "Cap the retries",
            author_name: "Dana R.",
            author_email: "dana@example.com",
            author_date: "2026-10-06T09:30:00Z",
        },
    );
    made.unwrap()
}

#[test]
fn signs_only_when_the_config_of_the_person_asks_for_it() {
    let root = repo("asked");
    let Committed::Made(plain) = commit(&root) else {
        panic!("no commit");
    };
    assert!(!git_ok(&root, &["cat-file", "commit", &plain]).contains(SIGNATURE));

    sign_with_a_key_of_the_test(&root);
    let Committed::Made(signed) = commit(&root) else {
        panic!("no signed commit");
    };
    let text = git_ok(&root, &["cat-file", "commit", &signed]);
    assert!(text.contains(SIGNATURE), "{text}");
    assert!(text.contains("author Dana R. <dana@example.com>"), "{text}");
}

#[test]
fn makes_no_commit_and_says_why_when_it_cannot_sign() {
    let root = repo("no-key");
    sign_with_a_missing_key(&root);
    let Committed::NotSigned { reason } = commit(&root) else {
        panic!("an unsigned commit was made");
    };
    assert!(
        !reason.is_empty() && !reason.starts_with("error:"),
        "{reason}"
    );
}
