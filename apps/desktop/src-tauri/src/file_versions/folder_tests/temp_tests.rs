use super::*;
use crate::file_versions::folder_commands::restore_and_tidy;
use crate::file_versions::folder_links::{is_temp_name, Temp};

const LEFT: &str = ".gb-0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d.tmp";

const NOT_OURS: &[&str] = &[
    ".gb-notes.tmp",
    ".gb-0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d.tmp.bak",
    ".gb-0A1B2C3D-4E5F-4A6B-8C7D-9E0F1A2B3C4E.tmp",
    ".gb-0a1b2c3d-4e5f-1a6b-8c7d-9e0f1a2b3c4d.tmp",
    ".gb-0a1b2c3d-4e5f-4a6b-1c7d-9e0f1a2b3c4d.tmp",
    ".gb-0a1b2c3d4e5f-4a6b-8c7d-9e0f1a2b3c4d-.tmp",
    ".gb-ignore-0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d.tmp",
    "gb-0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d.tmp",
    ".gb-0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4\u{e9}.tmp",
];

fn undo(fx: &Fixture, run: &str, restore_run: &str) -> RestoreStatus {
    let args = FolderRestoreArgs {
        folder_path: fx.path(),
        session_id: SESSION.to_string(),
        run_id: run.to_string(),
        restore_run_id: restore_run.to_string(),
        relative_paths: None,
        is_forced: false,
    };
    restore_and_tidy(&fx.store, args).unwrap().status
}

fn a_changed_plan(name: &str) -> Fixture {
    let fx = Fixture::new(name);
    fx.write("plan.md", b"old plan");
    fx.turn(SESSION, RUN_1, |fx| fx.write("plan.md", b"new plan"));
    fx
}

#[test]
fn the_next_undo_removes_what_a_crashed_one_left_and_nothing_else() {
    let fx = a_changed_plan("temp-left");
    fx.write(LEFT, b"half a copy");
    fx.write(&format!("docs/deep/{LEFT}"), b"half a copy");
    fx.write("docs/deep/boats.md", b"boats");
    for name in NOT_OURS {
        fx.write(name, b"mine");
    }
    fx.write(
        ".gb-1a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d.tmp/mine.md",
        b"mine",
    );

    assert_eq!(undo(&fx, RUN_1, RESTORE_1), RestoreStatus::Restored);

    assert_eq!(fx.read("plan.md").unwrap(), b"old plan");
    assert_eq!(fx.read(LEFT), None);
    assert_eq!(fx.read(&format!("docs/deep/{LEFT}")), None);
    assert_eq!(fx.read("docs/deep/boats.md").unwrap(), b"boats");
    for name in NOT_OURS {
        assert_eq!(fx.read(name).unwrap(), b"mine", "{name}");
    }
    assert!(fx
        .read(".gb-1a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d.tmp/mine.md")
        .is_some());
}

#[cfg(unix)]
#[test]
fn a_link_left_by_a_crash_goes_and_the_file_it_leads_to_stays() {
    let fx = a_changed_plan("temp-link");
    fx.write("important.md", b"important");
    std::os::unix::fs::symlink("important.md", fx.folder.join(LEFT)).unwrap();

    undo(&fx, RUN_1, RESTORE_1);

    assert!(fs::symlink_metadata(fx.folder.join(LEFT)).is_err());
    assert_eq!(fx.read("important.md").unwrap(), b"important");
}

#[test]
fn a_copy_that_is_being_written_now_stays_until_it_is_done() {
    let fx = a_changed_plan("temp-in-use");
    let writing = Temp::beside(&fx.folder.join("boats.md"));
    fs::write(writing.path(), b"half a copy").unwrap();
    let name = writing.path().file_name().unwrap().to_str().unwrap();
    assert!(is_temp_name(name));

    undo(&fx, RUN_1, RESTORE_1);

    assert!(writing.path().exists());
    let path = writing.path().to_path_buf();
    drop(writing);

    undo(&fx, RESTORE_1, RESTORE_2);

    assert!(!path.exists());
    assert_eq!(fx.read("plan.md").unwrap(), b"new plan");
}

#[test]
fn a_reply_never_lists_what_a_crashed_undo_left() {
    let fx = Fixture::new("temp-turn");
    fx.write("plan.md", b"old plan");

    let turn = fx.turn(SESSION, RUN_1, |fx| {
        fx.write("plan.md", b"new plan");
        fx.write(LEFT, b"half a copy");
    });

    let listed: Vec<&str> = turn
        .changes
        .iter()
        .map(|change| change.relative_path.as_str())
        .collect();
    assert_eq!(listed, vec!["plan.md"]);
}
