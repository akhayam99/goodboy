use std::fs;

use super::super::folder_left_out::CLOUD_ONLY;
use super::super::folder_presence::{folder_presence, FolderPresence};
use super::super::folder_progress::{first_copy_of, FirstCopyProgress};
use super::super::folder_store::{walk_folder_where, write_index};
use super::*;

impl Fixture {
    fn presence(&self) -> FolderPresence {
        folder_presence(
            &self.store,
            FolderPathArgs {
                folder_path: self.path(),
            },
        )
        .unwrap()
    }

    fn pretend_disk_root(&self) {
        let folder = open_folder(&self.store, &self.path()).unwrap();
        let mut index = load_index(&folder).unwrap();
        index.is_disk_root = Some(true);
        write_index(&folder, &index).unwrap();
    }

    fn empty_the_folder(&self) {
        for entry in fs::read_dir(&self.folder).unwrap().flatten() {
            let path = entry.path();
            match path.is_dir() {
                true => fs::remove_dir_all(path).unwrap(),
                false => fs::remove_file(path).unwrap(),
            }
        }
    }
}

fn reasons_of(turn: &TurnManifest) -> Vec<(&str, &str)> {
    turn.skipped
        .iter()
        .map(|skip| (skip.relative_path.as_str(), skip.reason.as_str()))
        .collect()
}

#[cfg(unix)]
struct Locked(PathBuf);

#[cfg(unix)]
impl Locked {
    fn new(path: PathBuf) -> Option<Self> {
        use std::os::unix::fs::PermissionsExt;
        fs::set_permissions(&path, fs::Permissions::from_mode(0o000)).unwrap();
        let locked = Self(path);
        let is_readable = fs::File::open(&locked.0).is_ok_and(|_| true)
            && (locked.0.is_file() || fs::read_dir(&locked.0).is_ok());
        (!is_readable).then_some(locked)
    }

    fn open(&self) {
        use std::os::unix::fs::PermissionsExt;
        let _ = fs::set_permissions(&self.0, fs::Permissions::from_mode(0o755));
    }
}

#[cfg(unix)]
impl Drop for Locked {
    fn drop(&mut self) {
        self.open();
    }
}

#[cfg(unix)]
#[test]
fn an_unreadable_file_is_left_out_and_not_deleted() {
    let fx = Fixture::new("unreadable");
    fx.write("budget.xlsx", b"first");
    fx.write("notes.md", b"notes");
    fx.turn(SESSION, RUN_1, |fx| fx.write("notes.md", b"notes 1"));
    let Some(locked) = Locked::new(fx.folder.join("budget.xlsx")) else {
        return;
    };

    let begun = fx.begin(SESSION, RUN_2);
    fx.write("notes.md", b"notes 2");
    let turn = fx.finalize(SESSION, RUN_2).turn.unwrap();

    assert!(begun
        .skipped
        .iter()
        .all(|skip| skip.relative_path != "budget.xlsx"));
    assert_eq!(turn.changes.len(), 1);
    assert_eq!(change_of(&turn, "notes.md").change, ChangeKind::Modified);
    let folder = locate_folder(&fx.store, &fx.path()).unwrap();
    assert_eq!(
        fs::read(folder.mirror_path("budget.xlsx")).unwrap(),
        b"first"
    );
    drop(locked);
}

#[cfg(unix)]
#[test]
fn a_file_edited_and_locked_during_a_turn_says_it_could_not_be_read() {
    let fx = Fixture::new("locked-at-the-end");
    fx.write("budget.xlsx", b"first");
    fx.write("notes.md", b"notes");
    fx.begin(SESSION, RUN_1);
    fx.write("budget.xlsx", b"second, longer");
    fx.write("fresh.xlsx", b"new");
    fx.write("notes.md", b"notes 1");
    let Some(edited) = Locked::new(fx.folder.join("budget.xlsx")) else {
        return;
    };
    let fresh = Locked::new(fx.folder.join("fresh.xlsx"));

    let turn = fx.finalize(SESSION, RUN_1).turn.unwrap();

    assert_eq!(turn.changes.len(), 1);
    assert_eq!(
        reasons_of(&turn),
        vec![("budget.xlsx", "unreadable"), ("fresh.xlsx", "unreadable")]
    );
    drop((edited, fresh));
    let later = fx.begin(SESSION, RUN_2);
    assert_eq!(later.copied, 2);
}

#[cfg(unix)]
#[test]
fn a_folder_that_cannot_be_read_keeps_its_saved_files() {
    let fx = Fixture::new("locked-folder");
    fx.write("private/one.md", b"one");
    fx.write("private/deep/two.md", b"two");
    fx.write("notes.md", b"notes");
    fx.begin(SESSION, RUN_1);
    fx.write("notes.md", b"notes 1");
    let Some(locked) = Locked::new(fx.folder.join("private")) else {
        return;
    };

    let turn = fx.finalize(SESSION, RUN_1).turn.unwrap();
    let next = fx.begin(SESSION, RUN_2);

    assert_eq!(turn.changes.len(), 1);
    assert_eq!(reasons_of(&turn), vec![("private", "unreadable")]);
    assert_eq!(next.copied, 0);
    locked.open();
    fx.write("notes.md", b"notes 2");
    let after = fx.finalize(SESSION, RUN_2).turn.unwrap();
    assert_eq!(after.changes.len(), 1);
    assert_eq!(reasons_of(&after), vec![("private", "unreadable")]);
}

#[cfg(unix)]
#[test]
fn undo_never_removes_a_file_that_was_there_before_and_could_not_be_saved() {
    let fx = Fixture::new("was-there-before");
    fx.write("contract.docx", b"the only copy");
    fx.write("notes.md", b"notes");
    let Some(locked) = Locked::new(fx.folder.join("contract.docx")) else {
        return;
    };
    fx.begin(SESSION, RUN_1);
    locked.open();
    fx.write("notes.md", b"notes 1");

    let turn = fx.finalize(SESSION, RUN_1).turn.unwrap();
    fx.restore(RUN_1, RESTORE_1, None, true).unwrap();

    assert_eq!(turn.changes.len(), 1);
    assert_eq!(reasons_of(&turn), vec![("contract.docx", "unreadable")]);
    assert_eq!(fx.read("contract.docx").unwrap(), b"the only copy");
    let next = fx.turn(SESSION, RUN_2, |fx| fx.write("contract.docx", b"edited"));
    assert_eq!(
        change_of(&next, "contract.docx").change,
        ChangeKind::Modified
    );
}

#[cfg(unix)]
#[test]
fn an_undo_that_cannot_read_a_file_leaves_every_file_whole() {
    let fx = Fixture::new("undo-locked");
    fx.write("budget.xlsx", b"before");
    fx.write("notes.md", b"before");
    fx.turn(SESSION, RUN_1, |fx| {
        fx.write("budget.xlsx", b"after it");
        fx.write("notes.md", b"after it");
    });
    let Some(locked) = Locked::new(fx.folder.join("budget.xlsx")) else {
        return;
    };

    assert!(fx.restore(RUN_1, RESTORE_1, None, false).is_err());

    assert_eq!(fx.read("notes.md").unwrap(), b"after it");
    locked.open();
    fx.restore(RUN_1, RESTORE_1, None, false).unwrap();
    assert_eq!(fx.read("budget.xlsx").unwrap(), b"before");
    assert_eq!(fx.read("notes.md").unwrap(), b"before");
}

#[test]
fn cloud_only_files_are_not_read() {
    let fx = Fixture::new("cloud");
    fx.write("keynote.key", b"only in the cloud, a long one");
    fx.write("notes.md", b"notes");
    let cloud_size = fs::metadata(fx.folder.join("keynote.key")).unwrap().len();
    let folder = open_folder(&fx.store, &fx.path()).unwrap();
    let mut index = load_index(&folder).unwrap();

    let walk = walk_folder_where(&fx.folder, DEFAULT_SIZE_CAP_BYTES, 100, &|metadata| {
        metadata.is_file() && metadata.len() == cloud_size
    })
    .unwrap();
    let synced = sync_mirror(&folder, &mut index, &walk, &|| false).unwrap();

    assert_eq!(synced.copied, 1);
    assert!(!folder.mirror_path("keynote.key").exists());
    assert_eq!(
        synced.left_out.reason_of("keynote.key").unwrap().reason,
        CLOUD_ONLY
    );
    assert_eq!(index.skipped[0].reason, CLOUD_ONLY);
}

#[test]
fn a_file_past_the_limit_is_neither_new_nor_deleted() {
    let fx = Fixture::new("past-the-limit");
    for name in ["a.md", "b.md", "c.md"] {
        fx.write(name, b"x");
    }
    let folder = open_folder(&fx.store, &fx.path()).unwrap();
    let mut index = load_index(&folder).unwrap();
    let whole = walk_folder(&fx.folder, DEFAULT_SIZE_CAP_BYTES).unwrap();
    sync_mirror(&folder, &mut index, &whole, &|| false).unwrap();

    let cut = walk_folder_within(&fx.folder, DEFAULT_SIZE_CAP_BYTES, 1).unwrap();
    let synced = sync_mirror(&folder, &mut index, &cut, &|| false).unwrap();

    assert_eq!(index.entries.len(), 3);
    assert!(synced.left_out.reason_of("a.md").is_none());
    assert_eq!(
        synced.left_out.reason_of("c.md").unwrap().relative_path,
        "b.md"
    );
}

#[test]
fn tool_caches_have_no_saved_versions() {
    let fx = Fixture::new("tool-caches");
    fx.write("notes.md", b"notes");
    fx.write(".cache/big.bin", b"cache");
    fx.write("app/.vite/deps/a.js", b"cache");

    let turn = fx.turn(SESSION, RUN_1, |fx| {
        fx.write("notes.md", b"notes 1");
        fx.write(".cache/big.bin", b"cache, again");
        fx.write("app/.parcel-cache/b.js", b"cache");
    });

    assert_eq!(turn.changes.len(), 1);
    assert!(reasons_of(&turn).contains(&(".cache", "skipped_folder")));
}

#[test]
fn an_emptied_root_keeps_the_turn_open() {
    let fx = Fixture::new("disk-pulled-out");
    fx.write("notes.md", b"notes");
    fx.begin(SESSION, RUN_1);
    fx.pretend_disk_root();
    fx.empty_the_folder();
    fx.write(".DS_Store", b"finder");

    let refused = finalize_folder_turn(&fx.store, fx.run_args(SESSION, RUN_1));

    assert!(matches!(refused, Err(FileVersionsError::FolderNotFound)));
    assert_eq!(fx.presence(), FolderPresence::Missing);
    assert_eq!(list_staged_folder_runs(&fx.store).unwrap().len(), 1);
    assert!(fx.turns(SESSION).is_empty());
    fx.write("notes.md", b"notes 1");
    assert_eq!(fx.presence(), FolderPresence::Present);
    let turn = fx.finalize(SESSION, RUN_1).turn.unwrap();
    assert_eq!(change_of(&turn, "notes.md").change, ChangeKind::Modified);
}

#[test]
fn a_disk_that_is_away_never_empties_the_saved_copy() {
    let fx = Fixture::new("disk-away");
    fx.write("notes.md", b"before");
    fx.turn(SESSION, RUN_1, |fx| fx.write("notes.md", b"after"));
    fx.pretend_disk_root();
    fx.empty_the_folder();

    let refused = begin_folder_turn(
        &fx.store,
        FolderBeginArgs {
            folder_path: fx.path(),
            folder_id: None,
            session_id: SESSION.to_string(),
            run_id: RUN_2.to_string(),
            size_cap_bytes: None,
        },
    );
    let undo = fx.restore(RUN_1, RESTORE_1, None, true);

    assert!(matches!(refused, Err(FileVersionsError::FolderNotFound)));
    assert!(matches!(undo, Err(FileVersionsError::FolderNotFound)));
    assert!(fx.folder_entries().is_empty());
    let folder = locate_folder(&fx.store, &fx.path()).unwrap();
    assert_eq!(fs::read(folder.mirror_path("notes.md")).unwrap(), b"after");
}

#[test]
fn a_folder_emptied_by_an_agent_is_saved_and_comes_back() {
    let fx = Fixture::new("emptied-by-agent");
    fx.write("notes.md", b"notes");
    fx.write("drafts/memo.md", b"memo");

    let turn = fx.turn(SESSION, RUN_1, |fx| fx.empty_the_folder());

    assert_eq!(turn.changes.len(), 2);
    assert_eq!(fx.presence(), FolderPresence::Present);
    fx.restore(RUN_1, RESTORE_1, None, false).unwrap();
    assert_eq!(fx.read("drafts/memo.md").unwrap(), b"memo");
}

#[test]
fn a_folder_that_is_not_there_is_missing_and_a_new_empty_one_is_not() {
    let fx = Fixture::new("presence");
    assert_eq!(fx.presence(), FolderPresence::Present);

    fs::remove_dir_all(&fx.folder).unwrap();

    assert_eq!(fx.presence(), FolderPresence::Missing);
}

#[test]
fn the_first_copy_tells_how_far_it_is_and_a_later_one_does_not() {
    let fx = Fixture::new("progress");
    for index in 0..501 {
        fx.write(&format!("notes/{index:04}.md"), b"n");
    }
    let folder = open_folder(&fx.store, &fx.path()).unwrap();
    let mut index = load_index(&folder).unwrap();
    let walk = walk_folder(&folder.root, DEFAULT_SIZE_CAP_BYTES).unwrap();
    let seen = std::cell::Cell::new(None);
    let look = || {
        seen.set(first_copy_of(&folder.key));
        false
    };

    sync_mirror(&folder, &mut index, &walk, &look).unwrap();

    assert_eq!(
        seen.get(),
        Some(FirstCopyProgress {
            saved_count: 480,
            total_count: 501
        })
    );
    assert_eq!(first_copy_of(&folder.key), None);
    index.is_ready = true;
    index.entries.clear();
    seen.set(None);
    sync_mirror(&folder, &mut index, &walk, &look).unwrap();
    assert_eq!(seen.get(), None);
}
