use std::path::{Path, PathBuf};

use super::publish_commit::commit_all_blocking;
use super::publish_plan::publish_plan_blocking;
use super::publish_tests::{args, harborline, plan};
use super::tests::{git_out, temp_root, write};
use super::{first_commit_plan_blocking, make_first_commit_blocking, FirstCommitArgs, PlanStart};

const LEFT: &str = ".gb-0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d.tmp";
const LEFT_BELOW: &str = "src/.gb-1a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d.tmp";
const SET_ASIDE: &str = "src/.gb-2a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d.1000.was.boats.md";
const MINE: &str = "src/.gb-notes.tmp";

fn leave(root: &Path) {
    write(root, LEFT, "half a copy");
    write(root, LEFT_BELOW, "half a copy");
    write(root, SET_ASIDE, "old boats");
    write(root, MINE, "mine");
}

fn starts() -> [(PathBuf, PlanStart); 3] {
    let plain = temp_root("temp-no-git");
    let empty = temp_root("temp-no-commits");
    for root in [&plain, &empty] {
        write(root, "README.md", "# acme-web");
        write(root, "src/index.ts", "export {};");
    }
    git_out(&empty, &["init", "-q"]);
    git_out(&empty, &["symbolic-ref", "HEAD", "refs/heads/main"]);
    let tracked = harborline("temp-tracked");
    write(&tracked, "src/prices.ts", "export {};");
    [
        (plain, PlanStart::NoGit),
        (empty, PlanStart::NoCommits),
        (tracked, PlanStart::Changes),
    ]
}

fn committed(root: &Path) -> String {
    git_out(root, &["ls-tree", "-r", "--name-only", "HEAD"])
}

fn assert_only_mine_went(root: &Path) {
    let files = committed(root);
    assert!(!files.contains(LEFT), "{files}");
    assert!(!files.contains(LEFT_BELOW), "{files}");
    assert!(!files.contains(SET_ASIDE), "{files}");
    assert!(files.contains(MINE), "{files}");
    assert!(root.join(LEFT).exists() && root.join(LEFT_BELOW).exists());
}

#[test]
fn publish_never_lists_or_sends_what_a_crashed_undo_left() {
    for is_staged in [false, true] {
        for (root, start) in starts() {
            let before = publish_plan_blocking(&root.to_string_lossy()).unwrap();
            write(&root, MINE, "mine");
            let with_mine = publish_plan_blocking(&root.to_string_lossy()).unwrap();
            leave(&root);
            if is_staged && start != PlanStart::NoGit {
                git_out(&root, &["add", "--all"]);
            }

            let found = publish_plan_blocking(&root.to_string_lossy()).unwrap();

            assert_eq!(found.list.start, start);
            assert_ne!(found.list_id, before.list_id);
            assert_eq!(found.list_id, with_mine.list_id);
            let samples: Vec<&String> = found
                .list
                .entries
                .iter()
                .flat_map(|entry| &entry.sample)
                .collect();
            assert!(!samples.iter().any(|name| name.ends_with("3c4d.tmp")));

            commit_all_blocking(&args(&root, &[], &[])).unwrap();

            assert_only_mine_went(&root);
            assert!(publish_plan_blocking(&root.to_string_lossy())
                .unwrap()
                .settled_commit
                .is_some());
            let _ = std::fs::remove_dir_all(root);
        }
    }
}

#[test]
fn the_first_commit_never_holds_what_a_crashed_undo_left() {
    for is_staged in [false, true] {
        for (root, start) in starts().into_iter().take(2) {
            leave(&root);
            if is_staged && start != PlanStart::NoGit {
                git_out(&root, &["add", "--all"]);
            }
            let path = root.to_string_lossy().into_owned();

            let files: u32 = first_commit_plan_blocking(&path)
                .unwrap()
                .entries
                .iter()
                .map(|entry| entry.files)
                .sum();
            assert_eq!(files, 3);

            make_first_commit_blocking(&FirstCommitArgs {
                path,
                include: Vec::new(),
            })
            .unwrap();

            assert_only_mine_went(&root);
            let _ = std::fs::remove_dir_all(root);
        }
    }
}

#[test]
fn one_that_is_in_the_commits_already_is_shown_like_any_other_file() {
    let root = harborline("temp-committed");
    write(&root, LEFT, "half a copy");
    super::publish_tests::save(&root, "an older version sent it");
    write(&root, "src/prices.ts", "export {};");

    assert!(plan(&root).entries.iter().any(|entry| entry.key == LEFT));
    commit_all_blocking(&args(&root, &[], &[])).unwrap();

    assert!(committed(&root).contains(LEFT));
    std::fs::remove_file(root.join(LEFT)).unwrap();
    commit_all_blocking(&args(&root, &[], &[])).unwrap();
    assert!(!committed(&root).contains(LEFT));
    let _ = std::fs::remove_dir_all(root);
}
