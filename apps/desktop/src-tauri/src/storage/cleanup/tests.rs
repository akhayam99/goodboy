use super::*;
use crate::util::wire_shape::{assert_wire_reads, assert_wire_value};
use serde_json::json;
use std::time::{Duration, SystemTime};

const NOW_MS: i64 = 1_800_000_000_000;
const DAY: u64 = 24 * 60 * 60;
const SESSION_A: &str = "6f616b42-0ed8-471e-823f-ee4aca6b7ce9";
const SESSION_B: &str = "0b2c1d3e-1111-4222-8333-444455556666";

fn temp_root(name: &str) -> PathBuf {
    let root = std::env::temp_dir().join(format!(
        "goodboy-cleanup-{name}-{}-{}",
        std::process::id(),
        std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .unwrap()
            .as_nanos()
    ));
    std::fs::create_dir_all(&root).unwrap();
    root
}

fn roots_in(root: &Path, live_db_name: &str) -> CleanupRoots {
    let data = root.join("data");
    let home = root.join("home");
    std::fs::create_dir_all(&data).unwrap();
    std::fs::create_dir_all(&home).unwrap();
    CleanupRoots {
        trash: root.join("trash"),
        data,
        live_db_name: live_db_name.to_string(),
        home: Some(home),
        running_exe: Some("goodboy-desktop".to_string()),
    }
}

fn write(path: &Path, text: &str) {
    std::fs::create_dir_all(path.parent().unwrap()).unwrap();
    std::fs::write(path, text).unwrap();
}

#[cfg(not(windows))]
fn to_date(path: &Path) -> std::fs::File {
    std::fs::File::options()
        .write(true)
        .open(path)
        .or_else(|_| std::fs::File::open(path))
        .unwrap()
}

#[cfg(windows)]
fn to_date(path: &Path) -> std::fs::File {
    use std::os::windows::fs::OpenOptionsExt;
    use windows_sys::Win32::Storage::FileSystem::{
        FILE_FLAG_BACKUP_SEMANTICS, FILE_WRITE_ATTRIBUTES,
    };
    std::fs::File::options()
        .access_mode(FILE_WRITE_ATTRIBUTES)
        .custom_flags(FILE_FLAG_BACKUP_SEMANTICS)
        .open(path)
        .unwrap()
}

fn age(path: &Path, days: u64) {
    let when = SystemTime::UNIX_EPOCH + Duration::from_millis(NOW_MS as u64)
        - Duration::from_secs(days * DAY);
    to_date(path).set_modified(when).unwrap();
}

fn ids(found: &[CleanupCandidate]) -> Vec<String> {
    found.iter().map(|candidate| candidate.id.clone()).collect()
}

#[test]
fn scratch_lists_session_folders_only() {
    let root = temp_root("scratch");
    let roots = roots_in(&root, "data.db");
    write(
        &roots.data.join("scratch").join(SESSION_A).join("notes.md"),
        "a",
    );
    write(&roots.data.join("scratch").join("probe").join("x"), "b");
    write(
        &roots.data.join("scratch").join("not-a-session").join("x"),
        "c",
    );

    let found = scan_scratch(&roots);

    assert_eq!(ids(&found), vec![format!("scratch:{SESSION_A}")]);
    assert_eq!(found[0].reason, CleanupReason::Scratch);
}

#[test]
fn the_newest_snapshot_of_the_live_database_is_never_offered() {
    let root = temp_root("snapshot-newest");
    let roots = roots_in(&root, "data.db");
    write(
        &roots
            .data
            .join("data.db.pre-m248-from-m247-20261130T212842997Z.bak"),
        "old",
    );
    write(
        &roots
            .data
            .join("data.db.pre-m249-from-m248-20261201T123407227Z.bak"),
        "new",
    );

    let found = scan_snapshots(&roots);

    assert_eq!(
        ids(&found),
        vec!["snapshot:data.db.pre-m248-from-m247-20261130T212842997Z.bak".to_string()]
    );
    assert_eq!(found[0].reason, CleanupReason::SnapshotOlder);
}

#[test]
fn a_lone_snapshot_of_the_live_database_is_kept() {
    let root = temp_root("snapshot-lone");
    let roots = roots_in(&root, "data.db");
    write(
        &roots
            .data
            .join("data.db.pre-m249-from-m248-20261201T123407227Z.bak"),
        "only",
    );

    assert!(scan_snapshots(&roots).is_empty());
}

#[test]
fn a_dev_build_still_protects_the_release_database_rollback() {
    let root = temp_root("snapshot-dev-live");
    let roots = roots_in(&root, "data.dev.db");
    write(
        &roots
            .data
            .join("data.db.pre-m249-from-m248-20261201T123407227Z.bak"),
        "release",
    );
    write(
        &roots
            .data
            .join("data.dev.db.pre-m10-from-m9-20261001T000000000Z.bak"),
        "dev",
    );

    assert!(scan_snapshots(&roots).is_empty());
}

#[test]
fn a_snapshot_of_another_name_is_offered_whole() {
    let root = temp_root("snapshot-other");
    let roots = roots_in(&root, "data.db");
    write(
        &roots
            .data
            .join("data.ux48-try.db.pre-m244-from-m243-20261118T012448201Z.bak"),
        "dev",
    );
    write(
        &roots
            .data
            .join("data.ux48-try.db.pre-m245-from-m244-20261119T012448201Z.bak"),
        "dev2",
    );

    let found = scan_snapshots(&roots);

    assert_eq!(found.len(), 2);
    assert!(found
        .iter()
        .all(|candidate| candidate.reason == CleanupReason::SnapshotOtherName));
}

#[test]
fn a_dev_database_goes_with_its_wal_and_shm_once_idle() {
    let root = temp_root("dev-copy");
    let roots = roots_in(&root, "data.db");
    for name in [
        "data.u25-review.db",
        "data.u25-review.db-wal",
        "data.u25-review.db-shm",
    ] {
        write(&roots.data.join(name), "x");
        age(&roots.data.join(name), 5);
    }
    write(&roots.data.join("data.db"), "live");
    write(&roots.data.join("data.fresh.db"), "busy");
    age(&roots.data.join("data.fresh.db"), 0);

    let found = scan_dev_copies(&roots, NOW_MS);

    assert_eq!(ids(&found), vec!["dev-copy:data.u25-review.db".to_string()]);
    assert_eq!(found[0].paths.len(), 3);
}

#[test]
fn the_database_this_build_runs_on_is_never_a_dev_copy() {
    let root = temp_root("dev-live");
    let roots = roots_in(&root, "data.dev.db");
    write(&roots.data.join("data.dev.db"), "live");
    age(&roots.data.join("data.dev.db"), 9);

    assert!(scan_dev_copies(&roots, NOW_MS).is_empty());
}

#[test]
fn browser_stores_of_other_builds_are_offered_once_idle() {
    let root = temp_root("stores");
    let home = root.join("home");
    for parent in ["Library/WebKit", "Library/Caches"] {
        write(&home.join(parent).join("goodboy-baseline").join("db"), "x");
        write(&home.join(parent).join("goodboy-desktop").join("db"), "x");
        write(&home.join(parent).join("goodboy-busy").join("db"), "x");
    }
    write(&home.join("Library/WebKit/com.goodboy.desktop/db"), "x");
    for name in ["goodboy-baseline", "goodboy-desktop", "goodboy-busy"] {
        for parent in ["Library/WebKit", "Library/Caches"] {
            let folder = home.join(parent).join(name);
            let age_days = u64::from(name != "goodboy-busy") * 8;
            age(&folder.join("db"), age_days);
            age(&folder, age_days);
        }
    }

    let found = scan_browser_stores(&home, Some("goodboy-desktop"), NOW_MS);

    assert_eq!(
        ids(&found),
        vec!["browser-store:goodboy-baseline".to_string()]
    );
    assert_eq!(found[0].paths.len(), 2);
}

#[test]
fn trashing_moves_the_paths_and_reports_each_one() {
    let root = temp_root("trash");
    let roots = roots_in(&root, "data.db");
    write(
        &roots.data.join("scratch").join(SESSION_A).join("notes.md"),
        "a",
    );
    let request = CleanupTrashRequest {
        ids: vec![
            format!("scratch:{SESSION_A}"),
            "scratch:missing".to_string(),
        ],
        protected_session_ids: Vec::new(),
    };

    let outcomes = trash_ids(&roots, NOW_MS, &request);

    let CleanupOutcome::Moved { moves, .. } = &outcomes[0] else {
        panic!("expected a move, got {outcomes:?}");
    };
    assert!(!roots.data.join("scratch").join(SESSION_A).exists());
    assert!(Path::new(&moves[0].to).join("notes.md").is_file());
    assert_eq!(
        outcomes[1],
        CleanupOutcome::Refused {
            id: "scratch:missing".to_string(),
            reason: CleanupRefusal::NotOffered
        }
    );
}

#[test]
fn a_protected_session_scratch_stays_where_it_is() {
    let root = temp_root("protected");
    let roots = roots_in(&root, "data.db");
    write(
        &roots.data.join("scratch").join(SESSION_A).join("notes.md"),
        "a",
    );
    write(
        &roots.data.join("scratch").join(SESSION_B).join("notes.md"),
        "b",
    );
    let request = CleanupTrashRequest {
        ids: vec![
            format!("scratch:{SESSION_A}"),
            format!("scratch:{SESSION_B}"),
        ],
        protected_session_ids: vec![SESSION_A.to_string()],
    };

    let outcomes = trash_ids(&roots, NOW_MS, &request);

    assert_eq!(
        outcomes[0],
        CleanupOutcome::Refused {
            id: format!("scratch:{SESSION_A}"),
            reason: CleanupRefusal::SessionActive
        }
    );
    assert!(roots.data.join("scratch").join(SESSION_A).is_dir());
    assert!(matches!(outcomes[1], CleanupOutcome::Moved { .. }));
}

#[test]
fn a_move_that_fails_half_way_lists_what_moved_and_what_stayed() {
    let root = temp_root("half");
    let roots = roots_in(&root, "data.db");
    write(&roots.data.join("data.a.db"), "a");
    let candidate = CleanupCandidate {
        id: "dev-copy:data.a.db".to_string(),
        kind: CleanupKind::DevCopy,
        name: "data.a.db".to_string(),
        paths: vec![
            text_of(&roots.data.join("data.a.db")),
            text_of(&roots.data.join("data.a.db-wal")),
            text_of(&roots.data.join("data.a.db-shm")),
        ],
        bytes: 1,
        modified_at: 0,
        reason: CleanupReason::DevCopy,
    };

    let outcome = trash_candidate(&roots, &candidate);

    let CleanupOutcome::Failed { moved, stayed, .. } = outcome else {
        panic!("expected a failure, got {outcome:?}");
    };
    assert_eq!(moved.len(), 1);
    assert_eq!(
        stayed,
        vec![
            text_of(&roots.data.join("data.a.db-wal")),
            text_of(&roots.data.join("data.a.db-shm"))
        ]
    );
}

#[cfg(windows)]
#[test]
fn a_folder_a_program_holds_stays_whole_and_leaves_no_copy() {
    use std::os::windows::fs::OpenOptionsExt;
    let root = temp_root("held");
    let roots = roots_in(&root, "data.db");
    let folder = roots.data.join("scratch").join(SESSION_A);
    write(&folder.join("a.md"), "a");
    write(&folder.join("notes.md"), "notes");
    let held = std::fs::File::options()
        .read(true)
        .share_mode(0)
        .open(folder.join("notes.md"))
        .unwrap();
    let request = CleanupTrashRequest {
        ids: vec![format!("scratch:{SESSION_A}")],
        protected_session_ids: Vec::new(),
    };

    let refused = trash_ids(&roots, NOW_MS, &request);

    let CleanupOutcome::Failed {
        message,
        moved,
        stayed,
        ..
    } = &refused[0]
    else {
        panic!("expected a refusal, got {refused:?}");
    };
    assert!(message.contains("a program is using it"), "{message}");
    assert!(moved.is_empty());
    assert_eq!(stayed, &vec![text_of(&folder)]);
    assert!(folder.join("a.md").is_file());
    assert_eq!(child_names(&roots.trash), Vec::<String>::new());

    drop(held);
    let done = trash_ids(&roots, NOW_MS, &request);

    assert!(
        matches!(done[0], CleanupOutcome::Moved { .. }),
        "{:?}",
        done[0]
    );
    assert!(!folder.exists());
}

#[test]
fn a_copy_left_in_the_trash_stays_listed_for_undo() {
    let root = temp_root("copy-left");
    let roots = roots_in(&root, "data.db");
    let from = roots.data.join("data.a.db");
    write(&from, "a");
    let candidate = CleanupCandidate {
        id: "dev-copy:data.a.db".to_string(),
        kind: CleanupKind::DevCopy,
        name: "data.a.db".to_string(),
        paths: vec![text_of(&from)],
        bytes: 1,
        modified_at: 0,
        reason: CleanupReason::DevCopy,
    };

    let outcome = trash_candidate_with(&roots, &candidate, &mut |source, to| {
        std::fs::copy(source, to).unwrap();
        Err(trash::MoveFailure::CopiedOriginalLeft(
            std::io::Error::other("permission denied"),
        ))
    });

    let CleanupOutcome::Failed { moved, stayed, .. } = outcome else {
        panic!("expected a failure, got {outcome:?}");
    };
    assert_eq!(moved.len(), 1);
    assert!(Path::new(&moved[0].to).is_file());
    assert_eq!(stayed, vec![text_of(&from)]);
}

#[cfg(unix)]
#[test]
fn a_file_that_cannot_be_copied_is_never_removed() {
    let root = temp_root("fifo");
    let folder = root.join("scratch");
    std::fs::create_dir_all(&folder).unwrap();
    let fifo = folder.join("pipe");
    let made = std::process::Command::new("mkfifo")
        .arg(&fifo)
        .status()
        .unwrap();
    assert!(made.success());
    let target = root.join("copy");

    assert!(trash::copy_recursive(&folder, &target).is_err());
    assert!(std::fs::symlink_metadata(&fifo).is_ok());
}

#[test]
fn undo_puts_everything_back_and_refuses_a_taken_place() {
    let root = temp_root("restore");
    let roots = roots_in(&root, "data.db");
    write(
        &roots.data.join("scratch").join(SESSION_A).join("notes.md"),
        "a",
    );
    let request = CleanupTrashRequest {
        ids: vec![format!("scratch:{SESSION_A}")],
        protected_session_ids: Vec::new(),
    };
    let CleanupOutcome::Moved { moves, .. } = trash_ids(&roots, NOW_MS, &request).remove(0) else {
        panic!("expected a move");
    };
    let restore = CleanupRestoreRequest { moves };

    let first = restore_moves(&roots, &restore);
    assert!(
        matches!(first[0], CleanupRestoreOutcome::Restored { .. }),
        "{first:?}"
    );
    assert!(roots
        .data
        .join("scratch")
        .join(SESSION_A)
        .join("notes.md")
        .is_file());

    let again = restore_moves(&roots, &restore);
    assert!(matches!(
        again[0],
        CleanupRestoreOutcome::Refused {
            reason: CleanupRestoreRefusal::GoneFromTrash,
            ..
        }
    ));
}

#[test]
fn undo_refuses_a_place_goodboy_does_not_clean() {
    let root = temp_root("restore-refuse");
    let roots = roots_in(&root, "data.db");
    write(&roots.trash.join("stolen"), "x");
    let outside = root.join("elsewhere").join("stolen");
    std::fs::create_dir_all(outside.parent().unwrap()).unwrap();
    let restore = CleanupRestoreRequest {
        moves: vec![CleanupMove {
            from: text_of(&outside),
            to: text_of(&roots.trash.join("stolen")),
        }],
    };

    let outcomes = restore_moves(&roots, &restore);

    assert!(matches!(
        outcomes[0],
        CleanupRestoreOutcome::Refused {
            reason: CleanupRestoreRefusal::UnknownPlace,
            ..
        }
    ));
    assert!(roots.trash.join("stolen").is_file());
}

#[test]
fn a_trash_folder_outside_the_goodboy_trash_cannot_be_restored_from() {
    let root = temp_root("restore-from");
    let roots = roots_in(&root, "data.db");
    write(&root.join("somewhere").join("file"), "x");
    let restore = CleanupRestoreRequest {
        moves: vec![CleanupMove {
            from: text_of(&roots.data.join("data.x.db")),
            to: text_of(&root.join("somewhere").join("file")),
        }],
    };

    assert!(matches!(
        restore_moves(&roots, &restore)[0],
        CleanupRestoreOutcome::Refused {
            reason: CleanupRestoreRefusal::NotInTrash,
            ..
        }
    ));
}

#[test]
fn models_are_listed_as_kept_and_never_offered() {
    let root = temp_root("models");
    let roots = roots_in(&root, "data.db");
    write(
        &roots
            .data
            .join("models")
            .join("transcribe")
            .join("ggml.bin"),
        "model",
    );

    let kept = scan_kept(&roots);

    assert_eq!(kept.len(), 1);
    assert_eq!(kept[0].name, "transcribe");
    assert!(scan(&roots, NOW_MS).is_empty());
    let request = CleanupTrashRequest {
        ids: vec!["model:transcribe".to_string()],
        protected_session_ids: Vec::new(),
    };
    assert!(matches!(
        trash_ids(&roots, NOW_MS, &request)[0],
        CleanupOutcome::Refused { .. }
    ));
}

#[test]
fn wire_shape_cleanup_types() {
    assert_wire_value(
        &CleanupScan {
            offered: Vec::new(),
            kept: vec![CleanupKept {
                name: "transcribe".to_string(),
                bytes: 5,
            }],
        },
        json!({ "offered": [], "kept": [{ "name": "transcribe", "bytes": 5 }] }),
    );
    assert_wire_value(
        &CleanupCandidate {
            id: "dev-copy:data.a.db".to_string(),
            kind: CleanupKind::DevCopy,
            name: "data.a.db".to_string(),
            paths: vec!["/d/data.a.db".to_string()],
            bytes: 3,
            modified_at: 4,
            reason: CleanupReason::SnapshotOtherName,
        },
        json!({
            "id": "dev-copy:data.a.db",
            "kind": "dev-copy",
            "name": "data.a.db",
            "paths": ["/d/data.a.db"],
            "bytes": 3,
            "modifiedAt": 4,
            "reason": "snapshot-other-name",
        }),
    );
    assert_wire_value(
        &CleanupOutcome::Failed {
            id: "i".to_string(),
            message: "m".to_string(),
            moved: vec![CleanupMove {
                from: "a".to_string(),
                to: "b".to_string(),
            }],
            stayed: vec!["c".to_string()],
        },
        json!({
            "status": "failed",
            "id": "i",
            "message": "m",
            "moved": [{ "from": "a", "to": "b" }],
            "stayed": ["c"],
        }),
    );
    assert_wire_value(
        &CleanupOutcome::Refused {
            id: "i".to_string(),
            reason: CleanupRefusal::SessionActive,
        },
        json!({ "status": "refused", "id": "i", "reason": "session-active" }),
    );
    assert_wire_value(
        &CleanupRestoreOutcome::Failed {
            path: "t".to_string(),
            message: "m".to_string(),
        },
        json!({ "status": "failed", "path": "t", "message": "m" }),
    );
    assert_wire_value(
        &CleanupRestoreOutcome::Refused {
            path: "t".to_string(),
            reason: CleanupRestoreRefusal::PlaceTaken,
        },
        json!({ "status": "refused", "path": "t", "reason": "place-taken" }),
    );
    assert_wire_reads::<CleanupTrashRequest>(json!({ "ids": ["a"], "protectedSessionIds": ["b"] }));
    assert_wire_reads::<CleanupRestoreRequest>(json!({ "moves": [{ "from": "a", "to": "b" }] }));
}
