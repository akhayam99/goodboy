use super::*;
use crate::file_versions::folder_restore::{FolderRestoreResult, RestoreStatus};

#[cfg(unix)]
fn link_folder(target: &Path, link: &Path) {
    std::os::unix::fs::symlink(target, link).unwrap();
}

#[cfg(windows)]
fn link_folder(target: &Path, link: &Path) {
    crate::util::dir_link::junction(target, link).unwrap();
}

fn is_link(fx: &Fixture, relative: &str) -> bool {
    fs::symlink_metadata(fx.folder.join(relative)).is_ok_and(|found| found.is_symlink())
}

fn undo(fx: &Fixture, paths: Option<Vec<&str>>, is_forced: bool) -> FolderRestoreResult {
    fx.restore(RUN_1, RESTORE_1, paths, is_forced).unwrap()
}

#[cfg(unix)]
mod files {
    use super::*;
    use crate::file_versions::folder_links;

    fn link_file(fx: &Fixture, target: &str, name: &str) {
        let _ = fs::remove_file(fx.folder.join(name));
        std::os::unix::fs::symlink(target, fx.folder.join(name)).unwrap();
    }

    fn leads_to(fx: &Fixture, name: &str) -> String {
        let target = fs::read_link(fx.folder.join(name)).unwrap();
        target.to_string_lossy().into_owned()
    }

    #[test]
    fn undo_of_a_new_file_that_became_a_link_keeps_the_file_it_leads_to() {
        let fx = Fixture::new("link-deletes");
        fx.write("docs/plan.md", b"plan");
        fx.turn(SESSION, RUN_1, |fx| fx.write("notes.md", b"notes"));
        fs::rename(fx.folder.join("notes.md"), fx.folder.join("docs/notes.md")).unwrap();
        link_file(&fx, "docs/notes.md", "notes.md");

        let asked = undo(&fx, None, false);

        assert_eq!(asked.status, RestoreStatus::ChangedSince);
        assert_eq!(asked.changed_since, vec!["notes.md"]);
        assert!(is_link(&fx, "notes.md"));

        undo(&fx, None, true);

        assert!(!is_link(&fx, "notes.md"));
        assert_eq!(fx.read("notes.md"), None);
        assert_eq!(fx.read("docs/notes.md").unwrap(), b"notes");

        fx.restore(RESTORE_1, RESTORE_2, None, false).unwrap();

        assert_eq!(leads_to(&fx, "notes.md"), "docs/notes.md");
        assert_eq!(fx.read("docs/notes.md").unwrap(), b"notes");
    }

    #[test]
    fn undo_of_a_file_that_became_a_link_never_writes_in_another_file() {
        let fx = Fixture::new("link-overwrites");
        fx.write("a.md", b"old a");
        fx.write("b.md", b"old b");
        fx.turn(SESSION, RUN_1, |fx| {
            fx.write("a.md", b"the same text");
            fx.write("b.md", b"the same text");
        });
        link_file(&fx, "b.md", "a.md");

        let asked = undo(&fx, Some(vec!["a.md"]), false);

        assert_eq!(asked.status, RestoreStatus::ChangedSince);
        assert_eq!(asked.changed_since, vec!["a.md"]);

        undo(&fx, Some(vec!["a.md"]), true);

        assert!(!is_link(&fx, "a.md"));
        assert_eq!(fx.read("a.md").unwrap(), b"old a");
        assert_eq!(fx.read("b.md").unwrap(), b"the same text");

        fx.restore(RESTORE_1, RESTORE_2, None, false).unwrap();

        assert_eq!(leads_to(&fx, "a.md"), "b.md");
        assert_eq!(fx.read("b.md").unwrap(), b"the same text");
        assert_eq!(fx.folder_entries(), vec!["a.md", "b.md"]);
    }

    #[test]
    fn undo_of_a_file_an_agent_made_a_link_never_writes_in_another_file() {
        let fx = Fixture::new("link-by-agent");
        fx.write("a.md", b"old a");
        fx.write("important.md", b"important");
        fx.turn(SESSION, RUN_1, |fx| link_file(fx, "important.md", "a.md"));

        assert_eq!(undo(&fx, None, false).status, RestoreStatus::ChangedSince);
        undo(&fx, None, true);

        assert_eq!(fx.read("a.md").unwrap(), b"old a");
        assert_eq!(fx.read("important.md").unwrap(), b"important");
    }

    #[test]
    fn a_link_to_outside_or_to_nothing_goes_and_the_rest_goes_back() {
        for target in ["../outside.md", "gone.md"] {
            let fx = Fixture::new("link-outside");
            fs::write(fx.base.join("outside.md"), b"outside").unwrap();
            fx.write("a.md", b"old a");
            fx.write("b.md", b"old b");
            fx.turn(SESSION, RUN_1, |fx| {
                fx.write("a.md", b"new a");
                fx.write("b.md", b"new b");
            });
            link_file(&fx, target, "a.md");

            undo(&fx, None, true);

            assert_eq!(fx.read("a.md").unwrap(), b"old a");
            assert_eq!(fx.read("b.md").unwrap(), b"old b");
            assert_eq!(fs::read(fx.base.join("outside.md")).unwrap(), b"outside");
        }
    }

    #[test]
    fn a_name_is_never_empty_while_a_file_or_a_link_takes_its_place() {
        use std::sync::atomic::{AtomicBool, Ordering};

        let fx = Fixture::new("link-gap");
        fx.write("b.md", b"b");
        link_file(&fx, "b.md", "a.md");
        let target = fx.folder.join("a.md");
        let is_done = AtomicBool::new(false);

        let empty = std::thread::scope(|scope| {
            let watcher = scope.spawn(|| {
                let mut empty = 0;
                while !is_done.load(Ordering::Relaxed) {
                    empty += usize::from(fs::symlink_metadata(&target).is_err());
                }
                empty
            });
            for _ in 0..300 {
                folder_links::put_file(&fx.folder.join("b.md"), &target).unwrap();
                folder_links::put_link("b.md", &target).unwrap();
            }
            is_done.store(true, Ordering::Relaxed);
            watcher.join().unwrap()
        });

        assert_eq!(empty, 0);
        assert_eq!(leads_to(&fx, "a.md"), "b.md");
        assert_eq!(fx.folder_entries(), vec!["a.md", "b.md"]);
    }

    #[test]
    fn a_failed_undo_gives_the_link_back() {
        let fx = Fixture::new("link-fails");
        fx.write("b.md", b"b");
        link_file(&fx, "b.md", "a.md");

        let put = folder_links::put_file(&fx.folder.join("no such copy"), &fx.folder.join("a.md"));

        assert!(put.is_err());
        assert_eq!(leads_to(&fx, "a.md"), "b.md");
        assert_eq!(fx.folder_entries(), vec!["a.md", "b.md"]);
    }
}

#[test]
fn undo_of_a_file_that_became_a_link_to_a_folder_takes_only_the_link() {
    let fx = Fixture::new("link-to-folder");
    fx.write("notes", b"old");
    fx.write("archive/one.md", b"one");
    fx.turn(SESSION, RUN_1, |fx| fx.write("notes", b"new"));
    fs::remove_file(fx.folder.join("notes")).unwrap();
    link_folder(&fx.folder.join("archive"), &fx.folder.join("notes"));

    assert_eq!(undo(&fx, None, false).status, RestoreStatus::ChangedSince);
    undo(&fx, None, true);

    assert_eq!(fx.read("notes").unwrap(), b"old");
    assert_eq!(fx.read("archive/one.md").unwrap(), b"one");

    fx.restore(RESTORE_1, RESTORE_2, None, false).unwrap();

    assert!(is_link(&fx, "notes"));
    assert_eq!(fx.read("notes/one.md").unwrap(), b"one");
}

#[test]
fn a_file_behind_a_link_is_named_and_left_and_the_others_go_back() {
    for is_outside in [false, true] {
        let fx = Fixture::new("behind-link");
        let moved = match is_outside {
            true => fx.base.join("archive"),
            false => fx.folder.join("archive"),
        };
        fx.write("docs/plan.md", b"old plan");
        fx.write("memo.md", b"old memo");
        fx.turn(SESSION, RUN_1, |fx| {
            fx.write("docs/plan.md", b"new plan");
            fx.write("docs/new.md", b"new");
            fx.write("memo.md", b"new memo");
        });
        fs::rename(fx.folder.join("docs"), &moved).unwrap();
        link_folder(&moved, &fx.folder.join("docs"));

        let done = fx.restore(RUN_1, RESTORE_1, None, false).unwrap();

        assert_eq!(done.status, RestoreStatus::Restored);
        assert_eq!(done.left_behind_links, ["docs/new.md", "docs/plan.md"]);
        let went_back = done.turn.unwrap();
        assert_eq!(went_back.changes.len(), 1);
        assert_eq!(went_back.changes[0].relative_path, "memo.md");
        assert_eq!(done.kept.len(), 1);
        assert_eq!(fx.read("memo.md").unwrap(), b"old memo");
        assert_eq!(fs::read(moved.join("plan.md")).unwrap(), b"new plan");
        assert_eq!(fs::read(moved.join("new.md")).unwrap(), b"new");
        assert_eq!(fx.turns(SESSION).len(), 2);

        let alone = fx
            .restore(RUN_1, RESTORE_2, Some(vec!["docs/plan.md"]), true)
            .unwrap();

        assert_eq!(alone.status, RestoreStatus::LeftBehindLinks);
        assert_eq!(alone.left_behind_links, ["docs/plan.md"]);
        assert!(alone.turn.is_none());
        let undone = fx.restore(RESTORE_1, RESTORE_2, None, false).unwrap();
        assert_eq!(undone.status, RestoreStatus::Restored);
        assert!(undone.left_behind_links.is_empty());
        assert_eq!(fx.read("memo.md").unwrap(), b"new memo");
    }
}

#[test]
fn a_file_changed_since_is_asked_about_before_any_file_behind_a_link() {
    let fx = Fixture::new("behind-link-asks");
    fx.write("docs/plan.md", b"old plan");
    fx.write("memo.md", b"old memo");
    fx.turn(SESSION, RUN_1, |fx| {
        fx.write("docs/plan.md", b"new plan");
        fx.write("memo.md", b"new memo");
    });
    fs::rename(fx.folder.join("docs"), fx.folder.join("archive")).unwrap();
    link_folder(&fx.folder.join("archive"), &fx.folder.join("docs"));
    fx.write("memo.md", b"my own words");

    let asked = fx.restore(RUN_1, RESTORE_1, None, false).unwrap();

    assert_eq!(asked.status, RestoreStatus::ChangedSince);
    assert_eq!(asked.changed_since, ["memo.md"]);
    assert_eq!(fx.read("memo.md").unwrap(), b"my own words");

    let forced = fx.restore(RUN_1, RESTORE_1, None, true).unwrap();

    assert_eq!(forced.status, RestoreStatus::Restored);
    assert_eq!(forced.left_behind_links, ["docs/plan.md"]);
    fx.restore(RESTORE_1, RESTORE_2, None, false).unwrap();
    assert_eq!(fx.read("memo.md").unwrap(), b"my own words");
}
