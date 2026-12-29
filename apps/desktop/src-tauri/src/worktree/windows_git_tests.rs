use super::create::worktree_create_blocking;
use super::error::WorktreeError;
use super::folder::remove_worktree_folder_allowing;
use super::git::{git, git_english};
use super::remove::{remove_through_trash, remove_worktree_checked_with};
use super::root::worktrees_parent;
use super::types::{CreateArgs, WorktreeRemovalMode, WorktreeRemovalReason, WorktreeRemovalResult};
use crate::util::native_path;
use std::os::windows::fs::OpenOptionsExt;
use std::path::{Path, PathBuf};
use std::process::{Command, Output};
use std::time::Duration;

const FILE_SHARE_READ: u32 = 1;

struct Scratch(PathBuf);

impl Drop for Scratch {
    fn drop(&mut self) {
        let _ = std::fs::remove_dir_all(&self.0);
    }
}

fn scratch(tag: &str) -> Scratch {
    let root = std::env::temp_dir().join(format!("gbw4-{tag}-{:08x}", rand::random::<u32>()));
    std::fs::create_dir_all(&root).expect("scratch");
    Scratch(native_path::canonical(&root).expect("scratch resolves"))
}

const IDENTITY: [&str; 4] = ["-c", "user.name=Acme", "-c", "user.email=acme@example.com"];

fn commit_all(repo: &Path, message: &str) {
    git(repo, &["add", "-A"]).expect("git add");
    let mut args: Vec<&str> = IDENTITY.to_vec();
    args.extend(["commit", "-q", "--no-gpg-sign", "-m", message]);
    git(repo, &args).expect("git commit");
}

fn repo_in(root: &Path) -> PathBuf {
    let repo = root.join("ledger-core");
    std::fs::create_dir_all(&repo).expect("repo dir");
    git(&repo, &["init", "-q", "-b", "main"]).expect("git init");
    std::fs::write(repo.join("README.md"), "ledger-core\n").expect("readme");
    commit_all(&repo, "init");
    repo
}

fn text(path: &Path) -> String {
    path.to_string_lossy().into_owned()
}

fn listed(repo: &Path) -> String {
    git(repo, &["worktree", "list", "--porcelain"]).expect("worktree list")
}

fn isolated(mut command: Command, repo: &Path, empty_config: &Path) -> Output {
    command
        .env("GIT_CONFIG_NOSYSTEM", "1")
        .env("GIT_CONFIG_GLOBAL", empty_config)
        .current_dir(repo)
        .output()
        .expect("git runs")
}

#[test]
fn a_worktree_past_max_path_works_because_each_git_call_turns_long_paths_on() {
    let root = scratch("long");
    let repo = repo_in(&root.0);
    let deep: PathBuf = (0..5)
        .map(|index| format!("{index}-{}", "notify-relay".repeat(4)))
        .collect();
    std::fs::create_dir_all(repo.join(&deep)).expect("deep dir");
    std::fs::write(repo.join(&deep).join("payments-api.txt"), "deep\n").expect("deep file");
    commit_all(&repo, "deep");

    let worktree = root.0.join("wt-ours");
    git(
        &repo,
        &["worktree", "add", "-q", "-b", "deep", &text(&worktree)],
    )
    .expect("worktree add with long paths");
    let checked_out = worktree.join(&deep).join("payments-api.txt");
    assert!(text(&checked_out).len() > 260, "{}", checked_out.display());
    assert_eq!(
        std::fs::read_to_string(&checked_out).unwrap().trim_end(),
        "deep"
    );

    let empty_config = root.0.join("empty.gitconfig");
    std::fs::write(&empty_config, "").expect("empty config");
    let git_exe = crate::path_env::which("git").expect("git on the runner");
    let mut plain = Command::new(git_exe);
    plain.args([
        "worktree",
        "add",
        "-q",
        "-b",
        "plain",
        &text(&root.0.join("wt-plain")),
        "main",
    ]);
    let without = isolated(plain, &repo, &empty_config);
    assert!(
        !without.status.success(),
        "a plain git call past MAX_PATH should fail without core.longpaths"
    );
    let mut ours = crate::path_env::command("git");
    ours.args([
        "worktree",
        "add",
        "-q",
        "-b",
        "ours",
        &text(&root.0.join("wt-second")),
        "main",
    ]);
    let with = isolated(ours, &repo, &empty_config);
    assert!(
        with.status.success(),
        "{}",
        String::from_utf8_lossy(&with.stderr)
    );
}

#[test]
fn a_worktree_with_a_locked_file_is_removed_once_the_lock_goes_then_pruned() {
    let root = scratch("lock");
    let repo = repo_in(&root.0);
    let worktree = root.0.join("locked");
    git(
        &repo,
        &["worktree", "add", "-q", "-b", "locked", &text(&worktree)],
    )
    .expect("worktree add");
    let held = std::fs::OpenOptions::new()
        .read(true)
        .share_mode(0)
        .open(worktree.join("README.md"))
        .expect("hold the file");
    let release = std::thread::spawn(move || {
        std::thread::sleep(Duration::from_millis(1200));
        drop(held);
    });

    let result = remove_worktree_checked_with(
        &repo,
        &worktree,
        WorktreeRemovalMode::Confirmed,
        &mut |cwd, args| git_english(cwd, args),
        &mut |_| false,
    )
    .expect("removal succeeds after the retry");
    release.join().expect("release thread");

    assert!(
        matches!(result, WorktreeRemovalResult::Removed { .. }),
        "{result:?}"
    );
    assert!(!worktree.exists());
    assert!(!listed(&repo).contains("refs/heads/locked"));
    let leftovers: Vec<_> = std::fs::read_dir(&root.0)
        .unwrap()
        .flatten()
        .filter(|entry| entry.file_name().to_string_lossy().starts_with(".trash-"))
        .collect();
    assert!(leftovers.is_empty(), "trash left behind");
}

#[test]
fn a_file_written_while_the_removal_waits_keeps_the_worktree() {
    let root = scratch("late");
    let repo = repo_in(&root.0);
    let worktree = root.0.join("late");
    git(
        &repo,
        &["worktree", "add", "-q", "-b", "late", &text(&worktree)],
    )
    .expect("worktree add");
    let held = std::fs::OpenOptions::new()
        .read(true)
        .share_mode(FILE_SHARE_READ)
        .open(worktree.join("README.md"))
        .expect("hold the file");
    let late = worktree.join("notes.md");
    let written = late.clone();
    let writer = std::thread::spawn(move || {
        std::thread::sleep(Duration::from_millis(100));
        std::fs::write(written, "keep\n").expect("a late file");
        std::thread::sleep(Duration::from_millis(1100));
        drop(held);
    });

    let result = remove_worktree_checked_with(
        &repo,
        &worktree,
        WorktreeRemovalMode::Safe,
        &mut |cwd, args| git_english(cwd, args),
        &mut |_| false,
    )
    .expect("an answer");
    writer.join().expect("writer thread");

    let WorktreeRemovalResult::Kept { reasons, .. } = result else {
        panic!("expected kept result, found {result:?}");
    };
    assert_eq!(reasons, vec![WorktreeRemovalReason::UntrackedFiles]);
    assert_eq!(std::fs::read_to_string(late).unwrap(), "keep\n");
}

#[test]
fn a_worktree_that_stays_locked_keeps_its_folder_and_registration_and_reports_why() {
    let root = scratch("held");
    let repo = repo_in(&root.0);
    let worktree = root.0.join("held");
    git(
        &repo,
        &["worktree", "add", "-q", "-b", "held", &text(&worktree)],
    )
    .expect("worktree add");
    let held = std::fs::OpenOptions::new()
        .read(true)
        .share_mode(0)
        .open(worktree.join("README.md"))
        .expect("hold the file");

    let error = remove_through_trash(
        &repo,
        &worktree,
        &[Duration::from_millis(50), Duration::from_millis(100)],
        &mut |cwd, args| git_english(cwd, args),
    )
    .expect_err("held folder stays");

    assert!(matches!(error, WorktreeError::InUse), "{error}");
    assert!(worktree.join("README.md").is_file());
    assert!(listed(&repo).contains("refs/heads/held"));
    drop(held);
}

#[test]
fn a_created_worktree_lands_under_the_short_root_and_is_removed_from_there() {
    let root = scratch("short");
    let repo = repo_in(&root.0);
    git(&repo, &["branch", "feature/w4"]).expect("branch");

    let created = worktree_create_blocking(CreateArgs {
        repo_path: text(&repo),
        branch_name: "feature/w4".to_string(),
        parent_dir: Some(format!("{}/.goodboy/worktrees", text(&repo))),
        existing_branch: Some("feature/w4".to_string()),
        fallback_ref: None,
        base_branch: None,
        dir_name: Some("w4".to_string()),
    })
    .expect("create");

    let path = PathBuf::from(&created.worktree_path);
    assert!(native_path::is_inside(&path, &worktrees_parent(&repo)));
    assert!(!native_path::is_inside(&path, &repo));
    assert!(path.join("README.md").is_file());

    let removed = remove_worktree_folder_allowing(
        &repo,
        &path,
        WorktreeRemovalMode::Confirmed,
        true,
        &mut |cwd, args| git(cwd, args),
        &mut |_| false,
    )
    .expect("remove");
    assert!(
        matches!(removed, WorktreeRemovalResult::Removed { .. }),
        "{removed:?}"
    );
    assert!(!path.exists());
    let _ = std::fs::remove_dir(worktrees_parent(&repo));
}
