use super::*;
use crate::worktree::forget_away::forget_away_worktree_with;

fn forget(disk: &Disk, folder: &Path) -> WorktreeRemovalResult {
    forget_away_worktree_with(
        &disk.repo,
        folder,
        &mut |cwd, args| git(cwd, args),
        &mut |_| false,
    )
    .unwrap()
}

fn kept_for(result: WorktreeRemovalResult) -> Vec<WorktreeRemovalReason> {
    match result {
        WorktreeRemovalResult::Kept { reasons, .. } => reasons,
        other => panic!("not kept: {other:?}"),
    }
}

#[test]
fn forgetting_a_worktree_of_a_lost_disk_frees_its_branch_and_only_that_one() {
    let disk = Disk::new("forget");
    disk.choose();
    let folder = disk.create("ak/totals").unwrap();
    disk.create("ak/rates").unwrap();
    std::fs::write(folder.join("totals.ts"), "2\n").unwrap();
    git_ok(&folder, &["commit", "-am", "mine"]);
    std::fs::write(folder.join("draft.txt"), "not committed").unwrap();
    disk.take_away();
    let beside = disk.base.join("beside");
    let beside = beside.to_string_lossy();
    assert!(git(&disk.repo, &["worktree", "add", &beside, "ak/totals"]).is_err());

    let forgotten = forget(&disk, &folder);

    assert!(matches!(forgotten, WorktreeRemovalResult::Missing { .. }));
    assert!(!disk.records().contains("refs/heads/ak/totals"));
    assert!(disk.records().contains("refs/heads/ak/rates"));
    git_ok(&disk.repo, &["worktree", "add", &beside, "ak/totals"]);
    assert_eq!(
        std::fs::read_to_string(disk.base.join("beside/totals.ts")).unwrap(),
        "2\n"
    );
    disk.plug_in();
    assert_eq!(
        std::fs::read_to_string(folder.join("draft.txt")).unwrap(),
        "not committed"
    );
}

#[test]
fn forgetting_again_says_it_is_done() {
    let disk = Disk::new("forget-again");
    disk.choose();
    let folder = disk.create("ak/totals").unwrap();
    disk.take_away();

    for _ in 0..2 {
        let forgotten = forget(&disk, &folder);
        assert!(matches!(forgotten, WorktreeRemovalResult::Missing { .. }));
    }
}

#[test]
fn a_worktree_is_forgotten_also_when_its_folder_was_deleted_by_hand() {
    let disk = Disk::new("forget-deleted");
    disk.choose();
    let folder = disk.create("ak/totals").unwrap();
    std::fs::remove_dir_all(&disk.place).unwrap();

    let forgotten = forget(&disk, &folder);

    assert!(matches!(forgotten, WorktreeRemovalResult::Missing { .. }));
    assert!(!disk.records().contains("refs/heads/ak/totals"));
}

#[test]
fn a_disk_that_came_back_keeps_its_worktree() {
    let disk = Disk::new("forget-back");
    disk.choose();
    let folder = disk.create("ak/totals").unwrap();
    disk.take_away();
    disk.plug_in();

    let kept = kept_for(forget(&disk, &folder));

    assert_eq!(kept, [WorktreeRemovalReason::UnexpectedDirectory]);
    assert!(disk.records().contains("refs/heads/ak/totals"));
}

#[test]
fn commits_on_no_branch_are_never_forgotten() {
    let disk = Disk::new("forget-detached");
    disk.choose();
    let folder = disk.create("ak/totals").unwrap();
    git_ok(&folder, &["checkout", "--detach"]);
    std::fs::write(folder.join("totals.ts"), "3\n").unwrap();
    git_ok(&folder, &["commit", "-am", "on no branch"]);
    let head = git_ok(&folder, &["rev-parse", "HEAD"]);
    disk.take_away();

    let kept = kept_for(forget(&disk, &folder));

    assert_eq!(kept, [WorktreeRemovalReason::CommitsOnNoBranch]);
    assert!(disk.records().contains(&head));
    git_ok(&disk.repo, &["branch", "ak/kept", &head]);
    let forgotten = forget(&disk, &folder);
    assert!(matches!(forgotten, WorktreeRemovalResult::Missing { .. }));
}

#[test]
fn a_lock_of_a_person_and_a_writer_keep_the_worktree() {
    let disk = Disk::new("forget-held");
    disk.choose();
    let folder = disk.create("ak/totals").unwrap();
    let path = folder.to_string_lossy();
    disk.take_away();

    let written = forget_away_worktree_with(
        &disk.repo,
        &folder,
        &mut |cwd, args| git(cwd, args),
        &mut |_| true,
    )
    .unwrap();
    assert_eq!(kept_for(written), [WorktreeRemovalReason::WriterLeaseHeld]);

    git_ok(&disk.repo, &["worktree", "unlock", &path]);
    git_ok(&disk.repo, &["worktree", "lock", "--reason", "mine", &path]);
    let locked = kept_for(forget(&disk, &folder));
    assert_eq!(locked, [WorktreeRemovalReason::Locked]);
    assert!(disk.records().contains("refs/heads/ak/totals"));
}
