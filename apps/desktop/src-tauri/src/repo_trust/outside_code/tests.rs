use super::*;

fn git(dir: &Path, args: &[&str]) {
    let output = Git::new().cwd(dir).args(args).output().unwrap();
    assert!(output.success(), "{args:?}: {}", output.stderr_redacted());
}

fn repo() -> PathBuf {
    let dir = std::env::temp_dir().join(format!("goodboy-outside-{}", rand::random::<u64>()));
    std::fs::create_dir_all(&dir).unwrap();
    git(&dir, &["init", "-q", "-b", "main"]);
    git(&dir, &["config", "user.email", "test@example.com"]);
    git(&dir, &["config", "user.name", "test"]);
    git(&dir, &["config", "commit.gpgsign", "false"]);
    git(&dir, &["commit", "-q", "--allow-empty", "-m", "first"]);
    dir
}

#[test]
fn only_an_address_counts_as_a_remote_outside() {
    assert!(is_remote_a_url("git@example.invalid:acme/ledger-core.git"));
    assert!(is_remote_a_url(
        "https://example.invalid/acme/ledger-core.git"
    ));
    assert!(!is_remote_a_url("origin"));
    assert!(!is_remote_a_url("upstream"));
}

#[test]
fn a_folder_of_windows_is_outside_there() {
    for remote in [
        "C:/forks/ledger-core",
        r"D:\forks\ledger-core",
        r"\\harborline\forks\ledger-core",
    ] {
        assert!(is_remote_elsewhere(remote, true), "{remote}");
        assert!(!is_remote_elsewhere(remote, false), "{remote}");
    }
    assert!(!is_remote_elsewhere("origin", true));
    assert!(is_remote_elsewhere("//harborline/forks/ledger-core", true));
}

#[test]
fn a_mark_belongs_to_its_branch_and_goes_with_it() {
    let dir = repo();
    git(&dir, &["branch", "review/late-fees-1a2b"]);
    mark_branch(&dir, "review/late-fees-1a2b").unwrap();
    assert!(is_branch_outside(&dir, "review/late-fees-1a2b"));
    assert!(!is_branch_outside(&dir, "main"));
    assert!(!holds_outside_code(&dir));

    git(&dir, &["switch", "-q", "review/late-fees-1a2b"]);
    assert!(holds_outside_code(&dir));
    git(&dir, &["branch", "-m", "Review/Late-Fees"]);
    assert!(holds_outside_code(&dir));

    git(&dir, &["switch", "-q", "main"]);
    git(&dir, &["branch", "-D", "Review/Late-Fees"]);
    git(&dir, &["branch", "Review/Late-Fees"]);
    assert!(!is_branch_outside(&dir, "Review/Late-Fees"));
    std::fs::remove_dir_all(dir).unwrap();
}

#[test]
fn a_marked_folder_marks_the_branches_made_in_it() {
    let dir = repo();
    mark_folder(&dir).unwrap();
    git(&dir, &["switch", "-q", "-c", "ak/on-top"]);
    assert!(!is_branch_outside(&dir, "ak/on-top"));
    keep_mark(&dir).unwrap();
    assert!(is_branch_outside(&dir, "ak/on-top"));
    std::fs::remove_dir_all(dir).unwrap();
}

#[test]
fn a_marked_folder_on_a_branch_of_the_repository_is_not_outside() {
    let dir = repo();
    mark_folder(&dir).unwrap();
    assert!(holds_outside_code(&dir));
    git(&dir, &["config", "branch.main.remote", "origin"]);
    assert!(!holds_outside_code(&dir));
    git(&dir, &["config", "branch.main.remote", "."]);
    assert!(holds_outside_code(&dir));
    std::fs::remove_dir_all(dir).unwrap();
}

#[test]
fn a_rebase_in_the_middle_keeps_the_branch_it_moves() {
    let dir = repo();
    mark_branch(&dir, "main").unwrap();
    git(&dir, &["switch", "-q", "--detach"]);
    assert!(!holds_outside_code(&dir));
    let state = dir.join(".git/rebase-merge");
    std::fs::create_dir_all(&state).unwrap();
    std::fs::write(state.join("head-name"), "refs/heads/main\n").unwrap();
    assert!(holds_outside_code(&dir));
    std::fs::remove_dir_all(dir).unwrap();
}
