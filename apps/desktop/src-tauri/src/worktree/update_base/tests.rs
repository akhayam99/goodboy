use super::{checkout_update_base_blocking, has_rejected_ref};
use crate::worktree::error::WorktreeError;
use crate::worktree::git::git;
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

fn commit(root: &Path, file: &str, body: &str, message: &str) {
    std::fs::write(root.join(file), body).unwrap();
    git_ok(root, &["add", file]);
    git_ok(root, &["commit", "-m", message]);
}

struct Fixture {
    origin: PathBuf,
    copy: PathBuf,
    parent: PathBuf,
}

fn fixture(name: &str) -> Fixture {
    let origin = temp_root(name);
    git_ok(&origin, &["init", "-b", "main"]);
    git_ok(&origin, &["config", "user.email", "test@example.com"]);
    git_ok(&origin, &["config", "user.name", "test"]);
    git_ok(&origin, &["config", "commit.gpgsign", "false"]);
    commit(&origin, "base.txt", "base", "base");
    let remote = origin.join("remote.git");
    git_ok(
        &origin,
        &["init", "--bare", "-b", "main", remote.to_str().unwrap()],
    );
    git_ok(
        &origin,
        &["remote", "add", "origin", remote.to_str().unwrap()],
    );
    git_ok(&origin, &["push", "-u", "origin", "main"]);
    let parent = temp_root(&format!("{name}-clone"));
    let copy = parent.join("copy");
    git_ok(
        &parent,
        &["clone", remote.to_str().unwrap(), copy.to_str().unwrap()],
    );
    git_ok(&copy, &["config", "user.email", "test@example.com"]);
    git_ok(&copy, &["config", "user.name", "test"]);
    git_ok(&copy, &["config", "commit.gpgsign", "false"]);
    Fixture {
        origin,
        copy,
        parent,
    }
}

fn clean_up(fixture: Fixture) {
    std::fs::remove_dir_all(fixture.origin).unwrap();
    std::fs::remove_dir_all(fixture.parent).unwrap();
}

fn push_new_commit(fixture: &Fixture) {
    commit(&fixture.origin, "next.txt", "next", "next");
    git_ok(&fixture.origin, &["push", "origin", "main"]);
}

fn path_of(fixture: &Fixture) -> String {
    fixture.copy.to_string_lossy().into_owned()
}

#[test]
fn updates_main_without_leaving_the_feature_checkout() {
    let fixture = fixture("update-base-feature");
    git_ok(&fixture.copy, &["checkout", "-b", "mara/ledger-export"]);
    commit(&fixture.copy, "wip.txt", "wip", "feature work");
    push_new_commit(&fixture);

    let result =
        checkout_update_base_blocking(path_of(&fixture), Some("main".to_string()), None).unwrap();

    assert_eq!(result.base, "main");
    assert_eq!(
        result.checkout_branch.as_deref(),
        Some("mara/ledger-export")
    );
    assert_eq!(result.commits_pulled, 1);
    assert_eq!(
        git_ok(&fixture.copy, &["rev-parse", "--abbrev-ref", "HEAD"]),
        "mara/ledger-export"
    );
    assert_eq!(
        git_ok(&fixture.copy, &["rev-parse", "main"]),
        git_ok(&fixture.origin, &["rev-parse", "HEAD"])
    );
    clean_up(fixture);
}

#[test]
fn fast_forwards_the_checkout_that_is_already_on_the_base_branch() {
    let fixture = fixture("update-base-on-main");
    push_new_commit(&fixture);

    let result =
        checkout_update_base_blocking(path_of(&fixture), Some("main".to_string()), None).unwrap();

    assert_eq!(result.checkout_branch.as_deref(), Some("main"));
    assert_eq!(result.commits_pulled, 1);
    assert!(fixture.copy.join("next.txt").is_file());
    clean_up(fixture);
}

#[test]
fn falls_back_to_the_remote_default_branch_when_none_is_named() {
    let fixture = fixture("update-base-default");
    git_ok(&fixture.copy, &["checkout", "-b", "mara/ledger-export"]);
    push_new_commit(&fixture);

    let result = checkout_update_base_blocking(path_of(&fixture), None, None).unwrap();

    assert_eq!(result.base, "main");
    assert_eq!(result.commits_pulled, 1);
    clean_up(fixture);
}

#[test]
fn refuses_when_the_base_branch_is_checked_out_in_another_worktree() {
    let fixture = fixture("update-base-elsewhere");
    git_ok(&fixture.copy, &["checkout", "-b", "mara/ledger-export"]);
    let other = fixture.parent.join("other");
    git_ok(
        &fixture.copy,
        &["worktree", "add", other.to_str().unwrap(), "main"],
    );
    push_new_commit(&fixture);
    let before = git_ok(&fixture.copy, &["rev-parse", "main"]);

    let refusal = checkout_update_base_blocking(path_of(&fixture), Some("main".to_string()), None)
        .unwrap_err();

    assert!(matches!(refusal, WorktreeError::Git { .. }));
    assert_eq!(git_ok(&fixture.copy, &["rev-parse", "main"]), before);
    clean_up(fixture);
}

#[test]
fn refuses_a_base_branch_that_cannot_fast_forward() {
    let fixture = fixture("update-base-diverged");
    commit(&fixture.copy, "local.txt", "local", "local only");
    git_ok(&fixture.copy, &["checkout", "-b", "mara/ledger-export"]);
    push_new_commit(&fixture);
    let before = git_ok(&fixture.copy, &["rev-parse", "main"]);

    let refusal = checkout_update_base_blocking(path_of(&fixture), Some("main".to_string()), None)
        .unwrap_err();

    assert!(matches!(refusal, WorktreeError::BothMoved { .. }));
    assert_eq!(git_ok(&fixture.copy, &["rev-parse", "main"]), before);
    clean_up(fixture);
}

fn pull(fixture: &Fixture) -> Result<super::BaseUpdateResult, WorktreeError> {
    checkout_update_base_blocking(path_of(fixture), Some("main".to_string()), None)
}

fn push_file(fixture: &Fixture, file: &str, body: &str) {
    commit(&fixture.origin, file, body, "new on origin");
    git_ok(&fixture.origin, &["push", "origin", "main"]);
}

fn read(fixture: &Fixture, file: &str) -> String {
    std::fs::read_to_string(fixture.copy.join(file)).unwrap()
}

#[test]
fn pulls_under_changed_and_untracked_files_the_new_commits_do_not_touch() {
    let fixture = fixture("update-base-dirty-apart");
    push_new_commit(&fixture);
    std::fs::write(fixture.copy.join("base.txt"), "my edit").unwrap();
    std::fs::write(fixture.copy.join("staged.txt"), "my staged file").unwrap();
    git_ok(&fixture.copy, &["add", "staged.txt"]);
    std::fs::write(fixture.copy.join("notes.txt"), "my notes").unwrap();
    let status = git_ok(&fixture.copy, &["status", "--porcelain"]);

    let result = pull(&fixture).unwrap();

    assert_eq!(result.commits_pulled, 1);
    assert!(fixture.copy.join("next.txt").is_file());
    assert_eq!(read(&fixture, "base.txt"), "my edit");
    assert_eq!(read(&fixture, "staged.txt"), "my staged file");
    assert_eq!(read(&fixture, "notes.txt"), "my notes");
    assert_eq!(git_ok(&fixture.copy, &["status", "--porcelain"]), status);
    assert_eq!(git_ok(&fixture.copy, &["stash", "list"]), "");
    clean_up(fixture);
}

#[test]
fn names_a_changed_file_in_the_way_and_moves_nothing() {
    let fixture = fixture("update-base-dirty-collides");
    push_file(&fixture, "base.txt", "their edit");
    std::fs::write(fixture.copy.join("base.txt"), "my edit").unwrap();
    git_ok(&fixture.copy, &["config", "merge.autoStash", "true"]);
    let before = git_ok(&fixture.copy, &["rev-parse", "HEAD"]);

    let refusal = pull(&fixture).unwrap_err();

    assert!(
        matches!(refusal, WorktreeError::FilesInTheWay { ref files } if files == &["base.txt"])
    );
    assert_eq!(git_ok(&fixture.copy, &["rev-parse", "HEAD"]), before);
    assert_eq!(read(&fixture, "base.txt"), "my edit");
    assert_eq!(git_ok(&fixture.copy, &["stash", "list"]), "");
    clean_up(fixture);
}

#[test]
fn names_an_untracked_file_in_the_way_and_keeps_it() {
    let fixture = fixture("update-base-untracked-collides");
    push_file(&fixture, "caff\u{e8} notes.txt", "theirs");
    std::fs::write(fixture.copy.join("caff\u{e8} notes.txt"), "mine").unwrap();
    let before = git_ok(&fixture.copy, &["rev-parse", "HEAD"]);

    let refusal = pull(&fixture).unwrap_err();

    assert!(
        matches!(refusal, WorktreeError::FilesInTheWay { ref files } if files == &["caff\u{e8} notes.txt"])
    );
    assert_eq!(git_ok(&fixture.copy, &["rev-parse", "HEAD"]), before);
    assert_eq!(read(&fixture, "caff\u{e8} notes.txt"), "mine");
    clean_up(fixture);
}

#[test]
fn never_overwrites_an_ignored_file() {
    let fixture = fixture("update-base-ignored-collides");
    push_file(&fixture, "local.json", "theirs");
    std::fs::write(
        fixture.copy.join(".git").join("info").join("exclude"),
        "local.json\n",
    )
    .unwrap();
    std::fs::write(fixture.copy.join("local.json"), "mine").unwrap();

    let refusal = pull(&fixture).unwrap_err();

    assert!(
        matches!(refusal, WorktreeError::FilesInTheWay { ref files } if files == &["local.json"])
    );
    assert_eq!(read(&fixture, "local.json"), "mine");
    clean_up(fixture);
}

#[test]
fn pulls_a_base_branch_that_has_no_upstream_set_from_the_same_name_on_origin() {
    let fixture = fixture("update-base-unlinked");
    git_ok(&fixture.copy, &["branch", "--unset-upstream", "main"]);
    push_new_commit(&fixture);

    let result = pull(&fixture).unwrap();

    assert_eq!(result.commits_pulled, 1);
    assert!(fixture.copy.join("next.txt").is_file());
    clean_up(fixture);
}

#[test]
fn pulls_the_base_branch_from_the_remote_it_tracks() {
    let fixture = fixture("update-base-other-remote");
    git_ok(&fixture.copy, &["remote", "rename", "origin", "northwind"]);
    git_ok(
        &fixture.copy,
        &[
            "remote",
            "add",
            "origin",
            fixture.parent.join("gone.git").to_str().unwrap(),
        ],
    );
    git_ok(&fixture.copy, &["checkout", "-b", "mara/ledger-export"]);
    push_new_commit(&fixture);

    let result = pull(&fixture).unwrap();

    assert_eq!(result.commits_pulled, 1);
    clean_up(fixture);
}

#[test]
fn says_both_moved_when_the_checked_out_base_has_commits_of_its_own() {
    let fixture = fixture("update-base-both-moved");
    commit(&fixture.copy, "local.txt", "local", "local only");
    push_new_commit(&fixture);
    let before = git_ok(&fixture.copy, &["rev-parse", "main"]);

    let refusal = pull(&fixture).unwrap_err();

    assert!(matches!(refusal, WorktreeError::BothMoved { .. }));
    assert_eq!(git_ok(&fixture.copy, &["rev-parse", "main"]), before);
    clean_up(fixture);
}

#[test]
fn says_a_base_branch_without_a_remote_is_not_linked() {
    let fixture = fixture("update-base-no-remote");
    git_ok(&fixture.copy, &["remote", "remove", "origin"]);

    let refusal = pull(&fixture).unwrap_err();

    assert!(matches!(refusal, WorktreeError::NotLinked { .. }));
    clean_up(fixture);
}

#[test]
fn reports_a_repository_without_a_base_branch() {
    let root = temp_root("update-base-none");
    git_ok(&root, &["init", "-b", "main"]);

    let refusal =
        checkout_update_base_blocking(root.to_string_lossy().into_owned(), None, None).unwrap_err();

    assert!(format!("{refusal}").contains("no base branch"));
    std::fs::remove_dir_all(root).unwrap();
}

#[test]
fn never_stashes_when_the_branch_asks_merge_to_autostash() {
    let fixture = fixture("update-base-branch-autostash");
    push_file(&fixture, "base.txt", "their edit");
    std::fs::write(fixture.copy.join("base.txt"), "my edit").unwrap();
    git_ok(
        &fixture.copy,
        &["config", "branch.main.mergeOptions", "--autostash"],
    );
    let before = git_ok(&fixture.copy, &["rev-parse", "HEAD"]);

    let refusal = pull(&fixture).unwrap_err();

    assert!(
        matches!(refusal, WorktreeError::FilesInTheWay { ref files } if files == &["base.txt"])
    );
    assert_eq!(git_ok(&fixture.copy, &["rev-parse", "HEAD"]), before);
    assert_eq!(read(&fixture, "base.txt"), "my edit");
    assert_eq!(git_ok(&fixture.copy, &["stash", "list"]), "");
    clean_up(fixture);
}

#[test]
fn moves_the_branch_when_the_branch_asks_merge_to_squash() {
    let fixture = fixture("update-base-branch-squash");
    push_new_commit(&fixture);
    git_ok(
        &fixture.copy,
        &["config", "branch.main.mergeOptions", "--squash"],
    );

    let result = pull(&fixture).unwrap();

    assert_eq!(result.commits_pulled, 1);
    assert_eq!(
        git_ok(&fixture.copy, &["rev-parse", "HEAD"]),
        git_ok(&fixture.origin, &["rev-parse", "HEAD"])
    );
    assert_eq!(git_ok(&fixture.copy, &["status", "--porcelain"]), "");
    clean_up(fixture);
}

#[test]
fn says_the_pull_stopped_halfway_when_git_leaves_new_files_behind() {
    let fixture = fixture("update-base-halfway");
    std::fs::write(fixture.origin.join("a-first.txt"), "first").unwrap();
    std::fs::write(fixture.origin.join("b-second.big"), "second").unwrap();
    git_ok(&fixture.origin, &["add", "a-first.txt", "b-second.big"]);
    push_file(&fixture, ".gitattributes", "*.big filter=broken\n");
    git_ok(&fixture.copy, &["config", "filter.broken.smudge", "false"]);
    git_ok(&fixture.copy, &["config", "filter.broken.required", "true"]);
    let before = git_ok(&fixture.copy, &["rev-parse", "HEAD"]);

    let refusal = pull(&fixture).unwrap_err();

    assert!(
        matches!(refusal, WorktreeError::PullStoppedHalfway),
        "{refusal:?}"
    );
    assert_eq!(git_ok(&fixture.copy, &["rev-parse", "HEAD"]), before);
    clean_up(fixture);
}

#[test]
fn keeps_the_words_of_git_when_the_pull_never_started() {
    let fixture = fixture("update-base-locked");
    push_new_commit(&fixture);
    std::fs::write(fixture.copy.join(".git").join("index.lock"), "").unwrap();

    let refusal = pull(&fixture).unwrap_err();

    assert!(
        matches!(refusal, WorktreeError::Git { ref message } if message.contains("index.lock")),
        "{refusal:?}"
    );
    clean_up(fixture);
}

#[test]
fn names_a_file_kept_on_disk_that_the_new_commits_delete() {
    let fixture = fixture("update-base-removed");
    git_ok(&fixture.origin, &["rm", "base.txt"]);
    push_new_commit(&fixture);
    git_ok(&fixture.copy, &["rm", "--cached", "base.txt"]);

    let refusal = pull(&fixture).unwrap_err();

    assert!(
        matches!(refusal, WorktreeError::FilesInTheWay { ref files } if files == &["base.txt"]),
        "{refusal:?}"
    );
    assert_eq!(read(&fixture, "base.txt"), "base");
    clean_up(fixture);
}

#[test]
fn pulls_from_a_remote_with_a_slash_in_its_name() {
    let fixture = fixture("update-base-slash-remote");
    git_ok(
        &fixture.copy,
        &["remote", "rename", "origin", "northwind/fork"],
    );
    push_new_commit(&fixture);

    let result = pull(&fixture).unwrap();

    assert_eq!(result.commits_pulled, 1);
    assert!(fixture.copy.join("next.txt").is_file());
    clean_up(fixture);
}

#[test]
fn reads_a_rejected_ref_in_any_language() {
    assert!(has_rejected_ref(
        "From /work/remote\n ! [rifiutato]       main -> main  (non fast forward)\n"
    ));
    assert!(!has_rejected_ref(
        "fatal: unable to access the remote: Could not resolve host\n"
    ));
}

#[cfg(unix)]
#[test]
fn every_fetch_of_a_pull_asks_git_for_english_words() {
    use std::os::unix::fs::PermissionsExt;
    let fixture = fixture("update-base-english");
    let seen = fixture.parent.join("seen.txt");
    let pack = fixture.parent.join("upload-pack");
    std::fs::write(
        &pack,
        format!(
            "#!/bin/sh\necho \"[$LC_ALL]\" >> '{}'\nexec git upload-pack \"$@\"\n",
            seen.display()
        ),
    )
    .unwrap();
    std::fs::set_permissions(&pack, std::fs::Permissions::from_mode(0o755)).unwrap();
    git_ok(
        &fixture.copy,
        &["config", "remote.origin.uploadpack", pack.to_str().unwrap()],
    );
    let path = path_of(&fixture);

    checkout_update_base_blocking(path.clone(), Some("main".to_string()), None).unwrap();
    git_ok(&fixture.copy, &["checkout", "-b", "mara/ledger-export"]);
    checkout_update_base_blocking(path.clone(), Some("main".to_string()), None).unwrap();
    crate::worktree::base_divergence::fetch_base_remote(&path, "origin", None).unwrap();

    let words = std::fs::read_to_string(&seen).unwrap();
    assert_eq!(words.lines().collect::<Vec<_>>(), ["[C]", "[C]", "[C]"]);
    clean_up(fixture);
}
