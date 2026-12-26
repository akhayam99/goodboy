use super::{wait_for_person, FolderRuns, Waited};
use crate::worktree_writer::{acquire_lease, release_lease, WriterLeases};
use std::path::PathBuf;
use std::time::Duration;

fn folder(name: &str) -> PathBuf {
    let root = std::env::temp_dir().join(format!(
        "goodboy-folder-runs-{name}-{}-{}",
        std::process::id(),
        crate::util::now_nanos()
    ));
    std::fs::create_dir_all(root.join(".git")).unwrap();
    std::fs::create_dir_all(root.join("packages/ledger")).unwrap();
    root
}

fn text(path: PathBuf) -> String {
    path.to_string_lossy().into_owned()
}

#[test]
fn names_the_agent_that_runs_in_the_folder_also_from_a_folder_inside_it() {
    let root = folder("inside");
    let other = folder("other");
    let runs = FolderRuns::default();
    let inside = text(root.join("packages/ledger"));
    runs.hold("run-1", Some("agent-1"), &[&inside]);

    assert_eq!(
        runs.writer_in(&text(root), |_| true).as_deref(),
        Some("agent-1")
    );
    assert_eq!(runs.writer_in(&text(other), |_| true), None);
}

#[test]
fn a_worktree_inside_another_folder_is_a_folder_of_its_own() {
    let root = folder("nested");
    let nested = root.join("worktrees/fix");
    std::fs::create_dir_all(nested.join(".git")).unwrap();
    let runs = FolderRuns::default();
    runs.hold("run-1", Some("agent-1"), &[&text(nested.clone())]);

    assert_eq!(runs.writer_in(&text(root), |_| true), None);
    assert!(runs.writer_in(&text(nested), |_| true).is_some());
}

#[test]
fn a_run_that_ended_holds_nothing() {
    let root = text(folder("ended"));
    let runs = FolderRuns::default();
    runs.hold("run-1", Some("agent-1"), &[&root]);

    assert_eq!(runs.writer_in(&root, |_| false), None);
    assert_eq!(runs.writer_in(&root, |_| true), None);
}

#[test]
fn an_agent_waits_out_a_write_of_the_person_and_only_that() {
    let leases = WriterLeases::new().0;
    let root = text(folder("waits"));
    let short = Duration::from_millis(120);
    let lease = acquire_lease(&leases, &root, "person-commit", None);

    let go_on = || false;
    assert_eq!(
        wait_for_person(&leases, &[&root], short, go_on),
        Waited::TooLong
    );
    assert_eq!(
        wait_for_person(&leases, &[&root], short, || true),
        Waited::Stopped
    );

    let later = std::sync::Arc::clone(&leases);
    let path = root.clone();
    let release = std::thread::spawn(move || {
        std::thread::sleep(Duration::from_millis(150));
        release_lease(&later, &path, "person-commit", lease.token.as_deref());
    });
    assert_eq!(
        wait_for_person(&leases, &[&root], Duration::from_secs(20), go_on),
        Waited::Free
    );
    release.join().unwrap();

    acquire_lease(&leases, &root, "agent-2", None);
    assert_eq!(
        wait_for_person(&leases, &[&root], short, go_on),
        Waited::Free
    );
}

#[test]
fn a_fix_made_in_a_copy_does_not_hold_the_main_checkout() {
    let root = folder("main");
    let copy = folder("copy");
    let git_dir = root.join(".git/worktrees/copy");
    let objects = root.join(".git/objects");
    std::fs::create_dir_all(&git_dir).unwrap();
    std::fs::create_dir_all(&objects).unwrap();
    let runs = FolderRuns::default();
    runs.hold(
        "run-1",
        Some("resolver-1"),
        &[&text(copy), &text(git_dir), &text(objects)],
    );

    assert_eq!(runs.writer_in(&text(root), |_| true), None);
}
