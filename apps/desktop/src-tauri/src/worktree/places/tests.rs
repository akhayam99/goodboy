use super::{
    hold, hydrate_places, is_by_rename, is_too_long, known_places, prepare_place, Places,
    PLACE_MARK,
};
use crate::worktree::create::worktree_create_blocking;
use crate::worktree::error::WorktreeError;
use crate::worktree::folder::remove_worktree_folder_with;
use crate::worktree::git::git;
use crate::worktree::inspect::inspect_worktree_with;
use crate::worktree::orphans::{collect_orphans, directory_size};
use crate::worktree::remove::{prune_what_git_left, remove_worktree_checked_with};
use crate::worktree::restore::restore_worktree_folder_with;
use crate::worktree::root::repo_key;
use crate::worktree::types::{
    CreateArgs, WorktreeInspection, WorktreeRemovalMode, WorktreeRemovalReason,
    WorktreeRemovalResult, WorktreeRestoreRefusal, WorktreeRestoreResult,
};
use std::path::{Path, PathBuf};

mod choose_again_tests;
mod forget_tests;
mod lock_tests;

struct Disk {
    base: PathBuf,
    repo: PathBuf,
    place: PathBuf,
}

impl Drop for Disk {
    fn drop(&mut self) {
        hold(Places::default());
        let _ = std::fs::remove_dir_all(&self.base);
    }
}

fn git_ok(cwd: &Path, args: &[&str]) -> String {
    git(cwd, args)
        .unwrap_or_else(|error| panic!("git {} failed: {error}", args.join(" ")))
        .trim()
        .to_string()
}

fn native_temp() -> PathBuf {
    crate::util::native_path::canonicalize(std::env::temp_dir()).unwrap()
}

impl Disk {
    fn new(name: &str) -> Self {
        let id = crate::util::uuid_v4();
        let base = std::env::temp_dir().join(format!("gb-{name}-{}", &id[..8]));
        let place = base.join("Fast disk").join("worktrees");
        let repo = base.join("ledger-core");
        std::fs::create_dir_all(&place).unwrap();
        std::fs::create_dir_all(&repo).unwrap();
        let base = crate::util::native_path::canonicalize(base).unwrap();
        let repo = base.join("ledger-core");
        git_ok(&repo, &["init", "-b", "main"]);
        git_ok(&repo, &["config", "user.email", "test@example.com"]);
        git_ok(&repo, &["config", "user.name", "test"]);
        git_ok(&repo, &["config", "commit.gpgsign", "false"]);
        git_ok(&repo, &["config", "core.autocrlf", "false"]);
        std::fs::write(repo.join("totals.ts"), "1\n").unwrap();
        git_ok(&repo, &["add", "totals.ts"]);
        git_ok(&repo, &["commit", "-m", "base"]);
        let place = prepare_place(&base.join("Fast disk").join("worktrees"), None).unwrap();
        Self { base, repo, place }
    }

    fn choose(&self) {
        hold(Places {
            chosen: Some(self.place.clone()),
            used: vec![self.place.clone()],
            is_unread: false,
        });
    }

    fn go_back_to_the_default(&self) {
        hold(Places {
            chosen: None,
            used: vec![self.place.clone()],
            is_unread: false,
        });
    }

    fn take_away(&self) {
        std::fs::rename(self.base.join("Fast disk"), self.base.join("unplugged")).unwrap();
    }

    fn plug_in(&self) {
        std::fs::rename(self.base.join("unplugged"), self.base.join("Fast disk")).unwrap();
    }

    fn create(&self, branch: &str) -> Result<PathBuf, WorktreeError> {
        worktree_create_blocking(CreateArgs {
            repo_path: self.repo.to_string_lossy().into_owned(),
            branch_name: branch.to_string(),
            parent_dir: Some(
                self.repo
                    .join(".goodboy")
                    .join("worktrees")
                    .to_string_lossy()
                    .into_owned(),
            ),
            dir_name: Some(branch.replace('/', "-")),
            base_branch: Some("main".to_string()),
            existing_branch: None,
            fallback_ref: None,
        })
        .map(|created| PathBuf::from(created.worktree_path))
    }

    fn inspect(&self, folder: &Path) -> WorktreeInspection {
        inspect_worktree_with(&self.repo, folder, &mut |cwd, args| git(cwd, args))
    }

    fn records(&self) -> String {
        git_ok(&self.repo, &["worktree", "list", "--porcelain"])
    }

    fn remove(&self, folder: &Path) -> WorktreeRemovalResult {
        remove_worktree_folder_with(
            &self.repo,
            folder,
            WorktreeRemovalMode::Confirmed,
            &mut |cwd, args| git(cwd, args),
            &mut |_| false,
        )
        .unwrap()
    }
}

#[test]
fn a_new_worktree_goes_to_the_chosen_folder_and_the_old_one_keeps_working() {
    let disk = Disk::new("chosen");
    let before = disk.create("ak/before").unwrap();
    assert!(!before.starts_with(&disk.place));

    disk.choose();
    let after = disk.create("ak/after").unwrap();

    assert_eq!(
        after,
        disk.place.join(repo_key(&disk.repo)).join("ak-after")
    );
    assert!(after.join("totals.ts").is_file());
    for folder in [&before, &after] {
        assert!(matches!(
            disk.inspect(folder),
            WorktreeInspection::Registered { is_main: false, .. }
        ));
    }
    for folder in [&before, &after] {
        let removed = disk.remove(folder);
        assert!(
            matches!(removed, WorktreeRemovalResult::Removed { .. }),
            "{removed:?}"
        );
        assert!(!folder.exists());
    }
}

#[test]
fn back_to_the_default_new_ones_go_there_and_the_other_folder_is_still_ours() {
    let disk = Disk::new("default-again");
    disk.choose();
    let kept = disk.create("ak/kept").unwrap();
    let left = disk.place.join(repo_key(&disk.repo)).join("gb-left");
    std::fs::create_dir_all(&left).unwrap();

    disk.go_back_to_the_default();
    let created = disk.create("ak/new").unwrap();

    assert!(!created.starts_with(&disk.place));
    let found: Vec<PathBuf> = collect_orphans(
        &disk.repo,
        &[
            kept.to_string_lossy().into_owned(),
            created.to_string_lossy().into_owned(),
        ],
        &[created.to_string_lossy().into_owned()],
    )
    .into_iter()
    .map(|orphan| PathBuf::from(orphan.path))
    .collect();
    assert_eq!(found, [kept.clone(), left]);
    assert!(matches!(
        disk.remove(&kept),
        WorktreeRemovalResult::Removed { .. }
    ));
}

#[test]
fn a_disk_that_is_away_loses_nothing_and_nothing_goes_elsewhere() {
    let disk = Disk::new("away");
    disk.choose();
    let folder = disk.create("ak/totals").unwrap();
    std::fs::write(folder.join("draft.md"), "never committed\n").unwrap();
    let in_repo = {
        hold(Places {
            chosen: None,
            used: vec![disk.place.clone()],
            is_unread: false,
        });
        let created = disk.create("ak/beside").unwrap();
        disk.choose();
        created
    };
    disk.take_away();

    assert!(matches!(
        disk.inspect(&folder),
        WorktreeInspection::PlaceAway { .. }
    ));
    let refused = disk.create("ak/next").unwrap_err();
    assert!(
        matches!(&refused, WorktreeError::PlaceAway { place } if Path::new(place) == disk.place),
        "{refused:?}"
    );
    assert!(!disk.base.join("Fast disk").exists());
    assert_eq!(git_ok(&disk.repo, &["branch", "--list", "ak/next"]), "");

    let kept = |result: WorktreeRemovalResult| {
        matches!(result, WorktreeRemovalResult::Kept { reasons, .. }
            if reasons == [WorktreeRemovalReason::PlaceAway])
    };
    assert!(kept(disk.remove(&folder)));
    assert!(kept(
        remove_worktree_checked_with(
            &disk.repo,
            &folder,
            WorktreeRemovalMode::Confirmed,
            &mut |cwd, args| git(cwd, args),
            &mut |_| false,
        )
        .unwrap()
    ));
    assert!(matches!(
        restore_worktree_folder_with(&disk.repo, &folder, "ak/totals", &mut |cwd, args| git(
            cwd, args
        ))
        .unwrap(),
        WorktreeRestoreResult::Refused {
            reason: WorktreeRestoreRefusal::PlaceAway,
            ..
        }
    ));
    assert!(!disk.base.join("Fast disk").exists());

    assert!(matches!(
        disk.remove(&in_repo),
        WorktreeRemovalResult::Removed { .. }
    ));
    prune_what_git_left(&disk.repo).unwrap();
    assert!(disk.records().contains("refs/heads/ak/totals"));

    disk.plug_in();
    assert!(matches!(
        disk.inspect(&folder),
        WorktreeInspection::Registered { .. }
    ));
    assert_eq!(
        std::fs::read_to_string(folder.join("draft.md")).unwrap(),
        "never committed\n"
    );
}

#[test]
fn an_empty_mount_point_is_a_disk_that_is_away() {
    let disk = Disk::new("mount-point");
    disk.choose();
    let folder = disk.create("ak/totals").unwrap();
    disk.take_away();
    std::fs::create_dir_all(&disk.place).unwrap();

    assert!(matches!(
        disk.inspect(&folder),
        WorktreeInspection::PlaceAway { .. }
    ));
    assert!(matches!(
        disk.create("ak/next"),
        Err(WorktreeError::PlaceAway { .. })
    ));
}

#[test]
fn a_worktree_somebody_deleted_is_missing_when_the_disk_is_there() {
    let disk = Disk::new("deleted");
    disk.choose();
    let folder = disk.create("ak/totals").unwrap();
    std::fs::remove_dir_all(&folder).unwrap();

    assert!(matches!(
        disk.inspect(&folder),
        WorktreeInspection::Missing { .. }
    ));
}

#[test]
fn a_folder_another_repository_has_beside_ours_is_never_removed() {
    let disk = Disk::new("beside");
    disk.choose();
    let other = disk.place.join("0a1b2c3d").join("gb-notes");
    std::fs::create_dir_all(&other).unwrap();
    std::fs::write(other.join("draft.md"), "mine\n").unwrap();
    let loose = disk.place.join("photos").join("summer");
    std::fs::create_dir_all(&loose).unwrap();
    std::fs::create_dir_all(disk.place.join(repo_key(&disk.repo))).unwrap();

    for folder in [&other, &loose] {
        assert!(matches!(
            disk.remove(folder),
            WorktreeRemovalResult::Kept { .. }
        ));
        assert!(folder.exists());
    }
    assert!(collect_orphans(&disk.repo, &[], &[]).is_empty());
    assert!(directory_size(&other).0.is_some());
}

fn kind_of(result: Result<PathBuf, WorktreeError>) -> &'static str {
    match result {
        Err(WorktreeError::PlaceRefused { kind, .. }) => kind,
        other => panic!("expected a refusal, found {other:?}"),
    }
}

#[test]
fn a_folder_that_cannot_hold_worktrees_is_refused_and_left_as_it_was() {
    let disk = Disk::new("refused");
    let inside = disk.repo.join("packages");
    std::fs::create_dir_all(&inside).unwrap();
    let data = disk.base.join("app data");
    std::fs::create_dir_all(data.join("wt")).unwrap();

    for (folder, kind) in [
        (disk.base.join("nowhere"), "place_not_there"),
        (PathBuf::from("worktrees"), "place_not_there"),
        (disk.repo.join("totals.ts"), "place_not_there"),
        (disk.repo.clone(), "place_in_repository"),
        (inside.clone(), "place_in_repository"),
        (data.clone(), "place_in_app_folder"),
        (data.join("wt"), "place_in_app_folder"),
    ] {
        assert_eq!(kind_of(prepare_place(&folder, Some(&data))), kind);
        assert!(!folder.join(PLACE_MARK).exists());
    }
}

#[cfg(unix)]
#[test]
fn a_folder_we_cannot_write_in_is_refused() {
    use std::os::unix::fs::PermissionsExt;

    let disk = Disk::new("read-only");
    let folder = disk.base.join("read only");
    std::fs::create_dir_all(&folder).unwrap();
    std::fs::set_permissions(&folder, std::fs::Permissions::from_mode(0o500)).unwrap();

    let result = prepare_place(&folder, None);

    std::fs::set_permissions(&folder, std::fs::Permissions::from_mode(0o700)).unwrap();
    assert_eq!(kind_of(result), "place_not_writable");
}

#[test]
fn a_long_place_is_counted_as_windows_counts_it() {
    assert!(!is_too_long(Path::new(r"D:\work\worktrees")));
    assert!(is_too_long(&PathBuf::from(format!(
        r"D:\{}",
        "harborline".repeat(10)
    ))));
}

#[test]
fn the_folder_of_these_tests_fits_where_a_windows_runner_keeps_its_temporary_files() {
    let disk = Disk::new("longest-name-of-a-disk");
    let inside = disk.place.strip_prefix(native_temp()).unwrap();
    let on_windows = format!(
        r"C:\Users\runneradmin\AppData\Local\Temp\{}",
        inside.display()
    );
    assert!(!is_too_long(Path::new(&on_windows)), "{on_windows}");
}

#[test]
fn the_places_come_from_the_settings_row_and_a_broken_row_changes_nothing() {
    let conn = crate::test_support::migrated_connection();
    hydrate_places(&conn);
    assert_eq!(known_places(), Places::default());

    let write = |value: &str| {
        conn.execute(
            "INSERT INTO settings (key, value, updated_at) VALUES ('worktree.places', ?1, 1)
             ON CONFLICT(key) DO UPDATE SET value = excluded.value",
            [value],
        )
        .unwrap();
        hydrate_places(&conn);
    };
    write(
        r#"{"chosen":"/Volumes/Fast/worktrees","used":["/Volumes/Old/worktrees","/Volumes/Fast/worktrees"]}"#,
    );
    let read = Places {
        chosen: Some(PathBuf::from("/Volumes/Fast/worktrees")),
        used: vec![
            PathBuf::from("/Volumes/Old/worktrees"),
            PathBuf::from("/Volumes/Fast/worktrees"),
        ],
        is_unread: false,
    };
    assert_eq!(known_places(), read);
    assert_eq!(known_places().every().len(), 2);
    write("not json");
    let unread = Places {
        is_unread: true,
        ..read
    };
    assert_eq!(known_places(), unread);
    write(r#"{"chosen":null,"used":["/Volumes/Old/worktrees"]}"#);
    assert_eq!(known_places().chosen, None);
    assert!(!known_places().is_unread);
    hold(Places::default());
}

#[test]
fn a_row_nobody_could_read_at_start_still_forgets_no_worktree() {
    let conn = crate::test_support::migrated_connection();
    conn.execute(
        "INSERT INTO settings (key, value, updated_at) VALUES ('worktree.places', 'not json', 1)",
        [],
    )
    .unwrap();
    assert_eq!(is_by_rename(), cfg!(windows));

    hydrate_places(&conn);

    assert!(is_by_rename());
    hold(Places::default());
}
