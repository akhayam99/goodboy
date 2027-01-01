use super::*;
use crate::file_versions::folder_commands::restore_and_tidy;
use crate::file_versions::folder_links::{
    is_left_by_undo, is_temp_name, swap_by_setting_aside, Temp,
};
use std::time::{Duration, SystemTime};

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

const WAS_BOATS: &str = ".gb-0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d.1000.was.boats.md";
const WAS_UNKNOWN: &str = ".gb-0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d.1000.was";

fn in_minutes(minutes: u64) -> SystemTime {
    SystemTime::now() + Duration::from_secs(minutes * 60)
}

fn undo(fx: &Fixture, run: &str, restore_run: &str) -> RestoreStatus {
    undo_at(fx, run, restore_run, in_minutes(11))
}

fn undo_at(fx: &Fixture, run: &str, restore_run: &str, now: SystemTime) -> RestoreStatus {
    let args = FolderRestoreArgs {
        folder_path: fx.path(),
        session_id: SESSION.to_string(),
        run_id: run.to_string(),
        restore_run_id: restore_run.to_string(),
        relative_paths: None,
        is_forced: false,
    };
    restore_and_tidy(&fx.store, args, now).unwrap().status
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

#[test]
fn a_copy_changed_in_the_last_ten_minutes_stays_since_another_goodboy_may_write_it() {
    let fx = a_changed_plan("temp-recent");
    fx.write(LEFT, b"half a copy");
    let day = Duration::from_secs(24 * 60 * 60);
    fs::File::options()
        .write(true)
        .open(fx.folder.join(LEFT))
        .unwrap()
        .set_modified(SystemTime::now() - day)
        .unwrap();

    undo_at(&fx, RUN_1, RESTORE_1, in_minutes(9));
    assert_eq!(fx.read(LEFT).unwrap(), b"half a copy");

    undo_at(&fx, RESTORE_1, RESTORE_2, in_minutes(11));
    assert_eq!(fx.read(LEFT), None);
}

#[test]
fn what_a_crash_set_aside_goes_back_to_its_name_when_nothing_stands_there() {
    let fx = a_changed_plan("temp-aside");
    let docs = format!("docs/{WAS_BOATS}");
    fx.write(WAS_BOATS, b"old boats");
    fx.write(&docs, b"old docs boats");
    fx.write("docs/boats.md", b"new docs boats");
    fx.write(WAS_UNKNOWN, b"no name");

    undo(&fx, RUN_1, RESTORE_1);

    assert_eq!(fx.read("boats.md").unwrap(), b"old boats");
    assert_eq!(fx.read(WAS_BOATS), None);
    assert_eq!(fx.read("docs/boats.md").unwrap(), b"new docs boats");
    assert_eq!(fx.read(&docs).unwrap(), b"old docs boats");
    assert_eq!(fx.read(WAS_UNKNOWN).unwrap(), b"no name");
}

#[test]
fn an_undo_that_crashed_half_way_is_done_again_without_a_question() {
    let fx = a_changed_plan("temp-again");
    let aside = WAS_BOATS.replace("boats.md", "plan.md");
    fs::rename(fx.folder.join("plan.md"), fx.folder.join(&aside)).unwrap();

    assert_eq!(undo(&fx, RUN_1, RESTORE_1), RestoreStatus::Restored);

    assert_eq!(fx.read("plan.md").unwrap(), b"old plan");
    assert_eq!(fx.read(&aside), None);
}

#[cfg(unix)]
#[test]
fn a_link_set_aside_goes_back_as_the_same_link() {
    let fx = a_changed_plan("temp-aside-link");
    std::os::unix::fs::symlink("plan.md", fx.folder.join(WAS_BOATS)).unwrap();

    undo(&fx, RUN_1, RESTORE_1);

    let back = fs::read_link(fx.folder.join("boats.md")).unwrap();
    assert_eq!(back, PathBuf::from("plan.md"));
    assert!(fs::symlink_metadata(fx.folder.join(WAS_BOATS)).is_err());
}

#[test]
fn what_was_set_aside_a_moment_ago_is_not_moved() {
    let fx = a_changed_plan("temp-aside-now");
    let aside = Temp::aside_of(&fx.folder.join("boats.md"));
    let path = aside.path().to_path_buf();
    drop(aside);
    fs::write(&path, b"old boats").unwrap();

    undo_at(&fx, RUN_1, RESTORE_1, in_minutes(9));
    assert!(path.exists());
    assert_eq!(fx.read("boats.md"), None);

    undo_at(&fx, RESTORE_1, RESTORE_2, in_minutes(11));
    assert!(!path.exists());
    assert_eq!(fx.read("boats.md").unwrap(), b"old boats");
}

#[test]
fn a_name_too_long_to_carry_is_left_out_of_the_one_set_aside() {
    let long = format!("{}.md", "a".repeat(200));
    let aside = Temp::aside_of(&PathBuf::from("/notes").join(long));
    let name = aside.path().file_name().unwrap().to_str().unwrap();

    assert!(name.ends_with(".was"), "{name}");
    assert!(is_temp_name(name));
}

#[test]
fn a_swap_that_sets_aside_leaves_only_the_new_one() {
    let fx = Fixture::new("temp-swap");
    fx.write("new.md", b"new");
    fx.write("boats.md", b"old");

    swap_by_setting_aside(&fx.folder.join("new.md"), &fx.folder.join("boats.md")).unwrap();
    assert!(
        swap_by_setting_aside(&fx.folder.join("gone.md"), &fx.folder.join("boats.md")).is_err()
    );

    assert_eq!(fx.read("boats.md").unwrap(), b"new");
    assert_eq!(fx.folder_entries(), vec!["boats.md"]);
}

#[test]
fn only_the_forms_that_goodboy_makes_count_as_left_by_an_undo() {
    for path in [
        LEFT.to_string(),
        format!("docs/{LEFT}"),
        format!("docs/{WAS_BOATS}"),
        WAS_UNKNOWN.to_string(),
        format!("{WAS_UNKNOWN}/inside/boats.md"),
    ] {
        assert!(is_left_by_undo(&path), "{path}");
    }
    for path in [
        format!("{LEFT}/boats.md"),
        ".gb-0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d.was.boats.md".to_string(),
        ".gb-0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d.10x0.was.boats.md".to_string(),
        ".gb-0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d.1000.wash".to_string(),
        "docs/boats.md".to_string(),
    ] {
        assert!(!is_left_by_undo(&path), "{path}");
    }
}
