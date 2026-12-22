use super::{default_in_listing, expected_origin_sha, lease_refusal, mount_bases};
use crate::github::{push_with_lease_blocking, LeasePushOutcome};
use crate::worktree::git;
use std::path::{Path, PathBuf};

fn ok(cwd: &Path, args: &[&str]) -> String {
    git(cwd, args)
        .unwrap_or_else(|err| panic!("git {} failed: {err}", args.join(" ")))
        .trim()
        .to_string()
}

struct Fixture {
    work: PathBuf,
    remote: PathBuf,
}

fn commit(root: &Path, file: &str, subject: &str) -> String {
    std::fs::write(root.join(file), subject).unwrap();
    ok(root, &["add", file]);
    ok(root, &["commit", "-q", "-m", subject]);
    ok(root, &["rev-parse", "HEAD"])
}

fn fixture(name: &str, is_head_recorded: bool) -> Fixture {
    let nanos = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .unwrap()
        .as_nanos();
    let root = std::env::temp_dir().join(format!(
        "goodboy-push-guard-{name}-{}-{nanos}",
        std::process::id()
    ));
    let work = root.join("work");
    let remote = root.join("remote.git");
    std::fs::create_dir_all(&work).unwrap();
    std::fs::create_dir_all(&remote).unwrap();
    ok(&remote, &["init", "-q", "--bare", "-b", "main"]);
    ok(&work, &["init", "-q", "-b", "main"]);
    ok(&work, &["config", "user.email", "test@example.com"]);
    ok(&work, &["config", "user.name", "test"]);
    ok(&work, &["config", "commit.gpgsign", "false"]);
    ok(
        &work,
        &["remote", "add", "origin", remote.to_str().unwrap()],
    );
    commit(&work, "ledger.txt", "Harborline opens the ledger");
    ok(&work, &["push", "-q", "-u", "origin", "main"]);
    ok(&work, &["checkout", "-q", "-b", "feature"]);
    commit(&work, "notes.txt", "Northwind adds notes");
    ok(&work, &["push", "-q", "-u", "origin", "feature"]);
    if is_head_recorded {
        ok(
            &work,
            &[
                "symbolic-ref",
                "refs/remotes/origin/HEAD",
                "refs/remotes/origin/main",
            ],
        );
    }
    Fixture { work, remote }
}

fn path(fixture: &Fixture) -> String {
    fixture.work.to_string_lossy().into_owned()
}

fn bases(names: &[&str]) -> Vec<String> {
    names.iter().map(|name| (*name).to_string()).collect()
}

#[test]
fn a_lease_push_to_the_default_branch_is_refused() {
    let f = fixture("default", true);

    let error = lease_refusal(&f.work, "main", &[], None).expect_err("the default branch");

    assert!(error.contains("default branch"));
    assert!(lease_refusal(&f.work, "refs/heads/main", &[], None).is_err());
}

#[test]
fn a_lease_push_to_a_branch_of_your_own_passes() {
    let f = fixture("own", true);

    assert_eq!(
        lease_refusal(&f.work, "feature", &bases(&["main"]), None),
        Ok(())
    );
}

#[test]
fn a_lease_push_to_the_base_of_the_mount_is_refused_whatever_origin_head_says() {
    let f = fixture("base", true);

    let error = lease_refusal(&f.work, "release/1.0", &bases(&["release/1.0"]), None)
        .expect_err("the base of the mount");

    assert!(error.contains("base branch"));
    assert!(lease_refusal(
        &f.work,
        "release/1.0",
        &bases(&["origin/release/1.0"]),
        None
    )
    .is_err());
}

#[test]
fn without_origin_head_origin_is_asked_for_its_default() {
    let f = fixture("asked", false);
    ok(
        &f.work,
        &["push", "-q", "origin", "main:refs/heads/production"],
    );
    ok(
        &f.remote,
        &["symbolic-ref", "HEAD", "refs/heads/production"],
    );

    let error = lease_refusal(&f.work, "production", &bases(&["origin/main"]), None)
        .expect_err("the default branch origin names");

    assert!(error.contains("default branch"));
    assert_eq!(
        lease_refusal(&f.work, "feature", &bases(&["origin/main"]), None),
        Ok(())
    );
}

#[test]
fn without_origin_head_the_known_default_names_on_origin_stay_protected() {
    let f = fixture("known", false);
    ok(
        &f.work,
        &["push", "-q", "origin", "main:refs/heads/production"],
    );
    ok(
        &f.remote,
        &["symbolic-ref", "HEAD", "refs/heads/production"],
    );

    assert!(lease_refusal(&f.work, "main", &[], None).is_err());
    assert_eq!(lease_refusal(&f.work, "feature", &[], None), Ok(()));
}

#[test]
fn an_unknown_default_refuses_every_force_push_and_says_how_to_fix_it() {
    let f = fixture("unknown", false);
    let gone = f.remote.join("gone");
    ok(
        &f.work,
        &["remote", "set-url", "origin", gone.to_str().unwrap()],
    );

    let error = lease_refusal(&f.work, "feature", &[], None).expect_err("an unknown default");

    assert!(error.contains("git remote set-head origin --auto"));
    assert!(error.contains("plain push still works"));
}

#[test]
fn a_known_base_is_not_enough_when_the_default_is_unknown() {
    let f = fixture("known-base", false);
    let gone = f.remote.join("gone");
    ok(
        &f.work,
        &["remote", "set-url", "origin", gone.to_str().unwrap()],
    );

    assert!(lease_refusal(&f.work, "feature", &bases(&["origin/main"]), None).is_err());
    assert!(lease_refusal(&f.work, "main", &bases(&["origin/main"]), None).is_err());
}

#[test]
fn a_recorded_default_needs_no_answer_from_origin() {
    let f = fixture("recorded", true);
    let gone = f.remote.join("gone");
    ok(
        &f.work,
        &["remote", "set-url", "origin", gone.to_str().unwrap()],
    );

    assert_eq!(lease_refusal(&f.work, "feature", &[], None), Ok(()));
    assert!(lease_refusal(&f.work, "main", &[], None).is_err());
}

#[test]
fn the_default_is_read_from_the_head_line_only() {
    assert_eq!(
        default_in_listing("ref: refs/heads/release/1.0\tHEAD\nabc123\tHEAD\n"),
        Some("release/1.0".to_string())
    );
    assert_eq!(default_in_listing("abc123\tHEAD\n"), None);
    assert_eq!(default_in_listing(""), None);
}

#[test]
fn the_push_path_refuses_main_and_leaves_origin_untouched() {
    let f = fixture("push-main", true);
    let before = ok(&f.remote, &["rev-parse", "refs/heads/main"]);
    ok(&f.work, &["checkout", "-q", "main"]);
    commit(&f.work, "rewrite.txt", "Acme rewrites history");
    let tracking = ok(&f.work, &["rev-parse", "refs/remotes/origin/main"]);

    let result = push_with_lease_blocking(&path(&f), "main", &[], Some(&tracking), None, None);

    assert!(result.is_err());
    assert_eq!(ok(&f.remote, &["rev-parse", "refs/heads/main"]), before);
}

#[test]
fn the_push_path_refuses_the_base_of_the_mount() {
    let f = fixture("push-base", true);
    ok(
        &f.work,
        &["push", "-q", "origin", "feature:refs/heads/release"],
    );
    ok(&f.work, &["fetch", "-q", "origin"]);
    let before = ok(&f.remote, &["rev-parse", "refs/heads/release"]);
    let tracking = ok(&f.work, &["rev-parse", "refs/remotes/origin/release"]);

    let result = push_with_lease_blocking(
        &path(&f),
        "release",
        &bases(&["release"]),
        Some(&tracking),
        None,
        None,
    );

    assert!(result.is_err());
    assert_eq!(ok(&f.remote, &["rev-parse", "refs/heads/release"]), before);
}

#[test]
fn the_push_path_still_force_pushes_a_branch_of_your_own() {
    let f = fixture("push-feature", true);
    let tracking = ok(&f.work, &["rev-parse", "refs/remotes/origin/feature"]);
    ok(
        &f.work,
        &["commit", "-q", "--amend", "-m", "Northwind rewords notes"],
    );
    let head = ok(&f.work, &["rev-parse", "HEAD"]);

    let result = push_with_lease_blocking(
        &path(&f),
        "feature",
        &bases(&["main"]),
        Some(&tracking),
        None,
        None,
    );

    assert_eq!(result.unwrap(), LeasePushOutcome::Pushed);
    assert_eq!(ok(&f.remote, &["rev-parse", "refs/heads/feature"]), head);
}

#[test]
fn the_explicit_sha_is_the_one_this_machine_saw_and_origin_still_holds() {
    let f = fixture("sha-ok", true);

    let sha = expected_origin_sha(&path(&f), "feature", None).unwrap();

    assert_eq!(sha, ok(&f.remote, &["rev-parse", "refs/heads/feature"]));
}

#[test]
fn an_origin_that_moved_since_the_last_fetch_is_refused_not_overwritten() {
    let f = fixture("sha-moved", true);
    let other = f.work.parent().unwrap().join("other");
    ok(
        f.work.parent().unwrap(),
        &[
            "clone",
            "-q",
            "-b",
            "feature",
            f.remote.to_str().unwrap(),
            other.to_str().unwrap(),
        ],
    );
    ok(&other, &["config", "user.email", "test@example.com"]);
    ok(&other, &["config", "user.name", "teammate"]);
    ok(&other, &["config", "commit.gpgsign", "false"]);
    commit(&other, "theirs.txt", "Cascadia adds a check");
    ok(&other, &["push", "-q", "origin", "feature"]);

    let error = expected_origin_sha(&path(&f), "feature", None).expect_err("origin moved");

    assert!(error.contains("Origin changed"));
}

#[test]
fn a_branch_origin_never_saw_has_no_sha_to_lease_against() {
    let f = fixture("sha-new", true);
    ok(&f.work, &["checkout", "-q", "-b", "local-only"]);

    let error = expected_origin_sha(&path(&f), "local-only", None).expect_err("never pushed");

    assert!(error.contains("Push it normally first"));
}

#[test]
fn the_bases_of_a_mount_are_read_by_its_folder() {
    let conn = rusqlite::Connection::open_in_memory().unwrap();
    conn.execute_batch(
        "CREATE TABLE session_worktrees (worktree_path TEXT, base_branch TEXT);
         INSERT INTO session_worktrees VALUES ('/work/ledger-core', 'release/1.0');
         INSERT INTO session_worktrees VALUES ('/work/ledger-core', NULL);
         INSERT INTO session_worktrees VALUES ('/work/notify-relay', 'main');",
    )
    .unwrap();

    assert_eq!(
        mount_bases(&conn, "/work/ledger-core"),
        vec!["release/1.0".to_string()]
    );
    assert!(mount_bases(&conn, "/work/payments-api").is_empty());
}
