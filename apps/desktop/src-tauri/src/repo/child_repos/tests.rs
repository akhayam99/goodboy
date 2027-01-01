use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicUsize, Ordering};
use std::sync::Mutex;
use std::time::Duration;

use super::{ask_git, scan, scan_child_repos_blocking, RepoAnswer, MAX_ASKS_AT_ONCE};
use crate::proc::git::Git;
use crate::proc::ownership::is_owned_by_this_user;

fn folder(name: &str) -> PathBuf {
    let root = std::env::temp_dir().join(format!("goodboy-children-{name}-{}", std::process::id()));
    std::fs::create_dir_all(&root).unwrap();
    crate::util::native_path::canonicalize(&root).unwrap()
}

fn git(cwd: &Path, args: &[&str]) {
    let output = Git::new().cwd(cwd).args(args).output().unwrap();
    assert!(output.status.success(), "{args:?}");
}

fn repo(root: &Path, name: &str) -> PathBuf {
    let path = root.join(name);
    std::fs::create_dir_all(&path).unwrap();
    git(&path, &["init", "-b", "main"]);
    git(&path, &["config", "user.name", "Harborline Test"]);
    git(&path, &["config", "user.email", "test@example.com"]);
    git(&path, &["config", "commit.gpgsign", "false"]);
    git(&path, &["commit", "--allow-empty", "-m", "start"]);
    path
}

fn names_of(found: &[super::ChildRepo]) -> Vec<&str> {
    found.iter().map(|repo| repo.name.as_str()).collect()
}

#[test]
fn asks_git_only_about_the_folders_the_disk_cannot_answer_for() {
    let root = folder("asks");
    let ledger = repo(&root, "ledger-core");
    repo(&root, "notify-relay");
    git(
        &ledger,
        &["worktree", "add", "-b", "ak/fix", "../ledger-core-fix"],
    );
    git(
        &root,
        &[
            "init",
            "-b",
            "trunk",
            "--separate-git-dir",
            ".store",
            "payments-api",
        ],
    );
    std::fs::create_dir_all(root.join("broken/.git")).unwrap();
    std::fs::create_dir_all(root.join("plain")).unwrap();
    let asked = Mutex::new(Vec::new());

    let found = scan(&root, &|path: &Path| {
        let name = path.file_name().unwrap().to_string_lossy().into_owned();
        asked.lock().unwrap().push(name);
        ask_git(path)
    });

    assert_eq!(
        names_of(&found),
        vec![
            "ledger-core",
            "ledger-core-fix",
            "notify-relay",
            "payments-api"
        ]
    );
    let branches: Vec<Option<&str>> = found
        .iter()
        .map(|repo| repo.default_branch.as_deref())
        .collect();
    assert_eq!(
        branches,
        vec![Some("main"), Some("ak/fix"), Some("main"), Some("trunk")]
    );
    let mut asked = asked.into_inner().unwrap();
    asked.sort();
    if is_owned_by_this_user(&ledger) {
        assert_eq!(asked, vec!["broken", "payments-api"]);
    }
    std::fs::remove_dir_all(root).unwrap();
}

#[test]
fn never_asks_more_than_the_cap_at_once_and_loses_no_folder() {
    let root = folder("cap");
    let expected: Vec<String> = (10..22).map(|at| format!("folder-{at}")).collect();
    for name in &expected {
        std::fs::create_dir_all(root.join(name).join(".git")).unwrap();
    }
    let busy = AtomicUsize::new(0);
    let most = AtomicUsize::new(0);

    let found = scan(&root, &|_: &Path| {
        most.fetch_max(busy.fetch_add(1, Ordering::SeqCst) + 1, Ordering::SeqCst);
        std::thread::sleep(Duration::from_millis(5));
        busy.fetch_sub(1, Ordering::SeqCst);
        Some(RepoAnswer {
            default_branch: None,
        })
    });

    assert_eq!(names_of(&found), expected);
    assert!(most.into_inner() <= MAX_ASKS_AT_ONCE);
    std::fs::remove_dir_all(root).unwrap();
}

#[test]
fn a_submodule_is_listed_with_its_own_branch() {
    let root = folder("submodule");
    let relay = repo(&root, "notify-relay");
    let ledger = repo(&root, "ledger-core");
    git(
        &ledger,
        &[
            "-c",
            "protocol.file.allow=always",
            "submodule",
            "add",
            relay.to_str().unwrap(),
            "relay",
        ],
    );

    let found = scan_child_repos_blocking(ledger.to_string_lossy().into_owned());

    assert_eq!(names_of(&found), vec!["relay"]);
    assert_eq!(found[0].default_branch.as_deref(), Some("main"));
    std::fs::remove_dir_all(root).unwrap();
}
