use super::*;
use crate::worktree::cleanup_trash::{
    restore_trashed_worktree_with, trash_worktree_with, RestoreWorktreeParams, TrashWorktreeParams,
    WorktreeTrashResult,
};

type Answer = Result<String, WorktreeError>;

fn new_git(cwd: &Path, args: &[&str]) -> Answer {
    git(cwd, args)
}

fn old_git(cwd: &Path, args: &[&str]) -> Answer {
    let answer = git(cwd, args)?;
    if args.first() != Some(&"worktree") {
        return Ok(answer);
    }
    Ok(answer
        .lines()
        .filter(|line| *line != "locked" && !line.starts_with("locked "))
        .map(|line| format!("{line}\n"))
        .collect())
}

const EVERY_GIT: [(&str, fn(&Path, &[&str]) -> Answer); 2] = [("new", new_git), ("old", old_git)];

fn locks(disk: &Disk) -> usize {
    disk.records()
        .lines()
        .filter(|line| *line == "locked" || line.starts_with("locked "))
        .count()
}

fn prune_by_hand(disk: &Disk) {
    git_ok(&disk.repo, &["worktree", "prune", "--expire=now"]);
}

fn remove_checked(disk: &Disk, folder: &Path, run: fn(&Path, &[&str]) -> Answer) -> bool {
    let result = remove_worktree_checked_with(
        &disk.repo,
        folder,
        WorktreeRemovalMode::Safe,
        &mut |cwd, args| run(cwd, args),
        &mut |_| false,
    );
    matches!(result, Ok(WorktreeRemovalResult::Removed { .. }))
}

#[test]
fn a_prune_by_hand_keeps_the_worktrees_of_a_disk_that_is_away() {
    let disk = Disk::new("lock-prune");
    let beside = disk.create("ak/beside").unwrap();
    disk.choose();
    let folder = disk.create("ak/totals").unwrap();
    assert_eq!(locks(&disk), 1);
    assert!(disk.records().contains("disk may be away"));
    disk.take_away();

    prune_by_hand(&disk);

    assert!(disk.records().contains("refs/heads/ak/totals"));
    disk.plug_in();
    assert_eq!(git_ok(&folder, &["status", "--porcelain"]), "");
    assert!(matches!(
        disk.inspect(&folder),
        WorktreeInspection::Registered {
            is_locked: false,
            ..
        }
    ));
    assert!(remove_checked(&disk, &beside, new_git));
}

#[test]
fn our_own_removal_takes_a_locked_worktree_on_every_git() {
    for (name, run) in EVERY_GIT {
        let disk = Disk::new(&format!("lock-remove-{name}"));
        disk.choose();
        let folder = disk.create("ak/totals").unwrap();
        let checked = disk.create("ak/rates").unwrap();

        let removed = remove_worktree_folder_with(
            &disk.repo,
            &folder,
            WorktreeRemovalMode::Confirmed,
            &mut |cwd, args| run(cwd, args),
            &mut |_| false,
        )
        .unwrap();

        assert!(
            matches!(removed, WorktreeRemovalResult::Removed { .. }),
            "{name}: {removed:?}"
        );
        assert!(remove_checked(&disk, &checked, run), "{name}");
        assert!(!disk.records().contains("refs/heads/ak/"), "{name}");
        assert_eq!(
            std::fs::read_dir(folder.parent().unwrap()).unwrap().count(),
            0
        );
        git_ok(&disk.repo, &["branch", "-D", "ak/totals", "ak/rates"]);
    }
}

#[test]
fn a_locked_worktree_goes_also_when_the_app_no_longer_knows_the_folder() {
    let disk = Disk::new("lock-unknown");
    disk.choose();
    let folder = disk.create("ak/totals").unwrap();
    let discarded = disk.create("ak/rates").unwrap();
    hold(Places::default());

    let is_removed = remove_checked(&disk, &folder, new_git);

    assert!(is_removed || cfg!(windows));
    crate::worktree::discard_checkout(&disk.repo, &discarded).unwrap();
    assert!(!disk.records().contains("refs/heads/ak/rates"));
}

#[test]
fn a_restored_worktree_is_locked_again() {
    for (name, run) in EVERY_GIT {
        let disk = Disk::new(&format!("lock-restore-{name}"));
        disk.choose();
        let folder = disk.create("ak/totals").unwrap();
        std::fs::remove_dir_all(&folder).unwrap();
        prune_by_hand(&disk);
        git_ok(&disk.repo, &["worktree", "unlock", "ak-totals"]);
        git_ok(&disk.repo, &["worktree", "prune", "--expire=now"]);

        let restored =
            restore_worktree_folder_with(&disk.repo, &folder, "ak/totals", &mut |cwd, args| {
                run(cwd, args)
            })
            .unwrap();

        assert!(
            matches!(restored, WorktreeRestoreResult::Restored { .. }),
            "{name}: {restored:?}"
        );
        assert_eq!(locks(&disk), 1, "{name}");
    }
}

#[test]
fn a_locked_worktree_deleted_by_hand_frees_its_branch() {
    for (name, run) in EVERY_GIT {
        let disk = Disk::new(&format!("lock-deleted-{name}"));
        disk.choose();
        let folder = disk.create("ak/totals").unwrap();
        std::fs::remove_dir_all(&folder).unwrap();

        let gone = remove_worktree_folder_with(
            &disk.repo,
            &folder,
            WorktreeRemovalMode::Safe,
            &mut |cwd, args| run(cwd, args),
            &mut |_| false,
        )
        .unwrap();

        assert!(matches!(gone, WorktreeRemovalResult::Missing { .. }));
        assert!(!disk.records().contains("refs/heads/ak/totals"), "{name}");
    }
}

#[test]
fn making_a_worktree_again_after_it_was_deleted_by_hand_still_works() {
    let disk = Disk::new("lock-again");
    disk.choose();
    let folder = disk.create("ak/totals").unwrap();
    std::fs::remove_dir_all(&folder).unwrap();

    let again = disk.create("ak/totals").unwrap();

    assert_eq!(again, folder);
    assert!(again.join("totals.ts").is_file());
    assert_eq!(locks(&disk), 1);
}

#[test]
fn a_lock_a_person_put_is_never_taken_off() {
    for reason in [&["--reason", "a build runs here"][..], &[]] {
        let disk = Disk::new("lock-person");
        disk.choose();
        let folder = disk.create("ak/totals").unwrap();
        let text = folder.to_string_lossy().into_owned();
        git_ok(&disk.repo, &["worktree", "unlock", &text]);
        let mut args = vec!["worktree", "lock"];
        args.extend_from_slice(reason);
        args.push(&text);
        git_ok(&disk.repo, &args);

        let kept = disk.remove(&folder);

        assert!(
            matches!(&kept, WorktreeRemovalResult::Kept { reasons, .. }
                if reasons == &[WorktreeRemovalReason::Locked]),
            "{kept:?}"
        );
        assert!(folder.join("totals.ts").is_file());
        assert_eq!(locks(&disk), 1);
    }
}

#[test]
fn a_removal_git_refuses_leaves_the_folder_and_its_lock() {
    let disk = Disk::new("lock-refused");
    disk.choose();
    let folder = disk.create("ak/totals").unwrap();

    let refused = remove_worktree_folder_with(
        &disk.repo,
        &folder,
        WorktreeRemovalMode::Confirmed,
        &mut |cwd, args| match args.contains(&"remove") {
            true => Err(WorktreeError::Git {
                message: "no".to_string(),
            }),
            false => git(cwd, args),
        },
        &mut |_| false,
    );

    assert!(refused.is_err(), "{refused:?}");
    assert!(folder.join("totals.ts").is_file());
    assert_eq!(locks(&disk), 1);
}

#[test]
fn a_moved_project_keeps_its_locked_worktree_and_can_still_remove_it() {
    let mut disk = Disk::new("lock-move");
    disk.choose();
    let folder = disk.create("ak/totals").unwrap();
    let moved = disk.base.join("ledger-core-2");
    std::fs::rename(&disk.repo, &moved).unwrap();
    disk.repo = moved;

    git_ok(
        &disk.repo,
        &["worktree", "repair", folder.to_string_lossy().as_ref()],
    );

    assert_eq!(git_ok(&folder, &["status", "--porcelain"]), "");
    assert_eq!(locks(&disk), 1);
    assert!(remove_checked(&disk, &folder, new_git));
    assert!(!disk.records().contains("refs/heads/ak/totals"));
}

#[test]
fn the_search_for_worktrees_left_behind_still_finds_a_locked_one() {
    let disk = Disk::new("lock-orphan");
    disk.choose();
    let folder = disk.create("ak/totals").unwrap();
    let text = folder.to_string_lossy().into_owned();

    let found = collect_orphans(&disk.repo, std::slice::from_ref(&text), &[]);

    assert_eq!(found.len(), 1);
    assert_eq!(found[0].path, text);
    assert!(found[0].is_registered);
}

#[test]
fn a_locked_worktree_goes_to_the_trash_and_comes_back() {
    let disk = Disk::new("lock-trash");
    disk.choose();
    git_ok(&disk.repo, &["config", "remote.origin.url", "nowhere"]);
    let folder = disk.create("ak/totals").unwrap();
    let trash = disk.base.join("trash");
    let run: fn(&Path, &[&str]) -> Answer = new_git;

    let trashed = trash_worktree_with(
        &TrashWorktreeParams {
            repo_path: &disk.repo,
            path: &folder,
            trash: &trash,
        },
        &mut |cwd, args| run(cwd, args),
        &mut |_| false,
        &mut |_| Some(0),
    )
    .unwrap();
    let WorktreeTrashResult::Trashed { receipt } = trashed else {
        panic!("{trashed:?}");
    };
    assert!(remove_checked(&disk, &folder, new_git));

    let restored = restore_trashed_worktree_with(
        &RestoreWorktreeParams {
            repo_path: &disk.repo,
            path: &folder,
            branch: "ak/totals",
            trash: &trash,
            receipt: &receipt,
        },
        &mut |cwd, args| run(cwd, args),
    )
    .unwrap();

    assert!(
        matches!(restored, WorktreeRestoreResult::Restored { .. }),
        "{restored:?}"
    );
    assert_eq!(locks(&disk), 1);
    assert!(remove_checked(&disk, &folder, new_git));
}
