use super::super::folder_restore::is_put_back;
use super::*;
use crate::util::path_spelling::{
    does_the_disk_ignore_case, does_the_disk_join_accents, is_spelled_so,
};

fn rename(fx: &Fixture, from: &str, to: &str) {
    fs::rename(fx.folder.join(from), fx.folder.join(to)).unwrap();
}

fn assert_there(fx: &Fixture, relative: &str, bytes: &[u8]) {
    assert_eq!(fx.read(relative).as_deref(), Some(bytes), "{relative}");
    assert!(
        is_spelled_so(&fx.folder, relative),
        "{relative} in {:?}",
        fx.folder_entries()
    );
}

#[test]
fn undo_of_a_rename_by_case_keeps_the_file_and_gives_its_old_name_back() {
    let fx = Fixture::new("case-file");
    fx.write("Readme.md", b"ledger");
    fx.turn(SESSION, RUN_1, |fx| rename(fx, "Readme.md", "README.md"));

    let outcome = fx.restore(RUN_1, RESTORE_1, None, false).unwrap();

    assert_eq!(outcome.status, RestoreStatus::Restored);
    assert!(outcome.changed_since.is_empty());
    assert_there(&fx, "Readme.md", b"ledger");
    assert_eq!(fx.folder_entries(), vec!["Readme.md"]);

    fx.restore(RESTORE_1, RESTORE_2, None, false).unwrap();

    assert_there(&fx, "README.md", b"ledger");
    assert_eq!(fx.folder_entries(), vec!["README.md"]);
}

#[test]
fn undo_of_a_rename_by_case_with_new_text_gives_the_old_text_and_the_old_name() {
    let fx = Fixture::new("case-text");
    fx.write("Readme.md", b"ledger");
    fx.turn(SESSION, RUN_1, |fx| {
        rename(fx, "Readme.md", "README.md");
        fx.write("README.md", b"ledger, rewritten");
    });

    fx.restore(RUN_1, RESTORE_1, None, false).unwrap();
    assert_there(&fx, "Readme.md", b"ledger");
    assert_eq!(fx.folder_entries(), vec!["Readme.md"]);

    fx.restore(RESTORE_1, RESTORE_2, None, false).unwrap();
    assert_there(&fx, "README.md", b"ledger, rewritten");
    assert_eq!(fx.folder_entries(), vec!["README.md"]);
}

#[test]
fn undo_of_a_folder_renamed_by_case_brings_its_name_and_files_back() {
    let fx = Fixture::new("case-folder");
    fx.write("Docs/plan.md", b"plan");
    fx.write("Docs/notes.md", b"notes");
    fx.turn(SESSION, RUN_1, |fx| {
        rename(fx, "Docs", "docs");
        fx.write("docs/added.md", b"added");
    });

    fx.restore(RUN_1, RESTORE_1, None, false).unwrap();
    assert_there(&fx, "Docs/plan.md", b"plan");
    assert_there(&fx, "Docs/notes.md", b"notes");
    assert!(fx.read("Docs/added.md").is_none());

    fx.restore(RESTORE_1, RESTORE_2, None, false).unwrap();
    assert_there(&fx, "docs/plan.md", b"plan");
    assert_there(&fx, "docs/notes.md", b"notes");
    assert_there(&fx, "docs/added.md", b"added");
}

#[test]
fn either_half_of_a_rename_by_case_brings_the_file_back_whole() {
    for (name, half) in [("case-old", "Readme.md"), ("case-new", "README.md")] {
        let fx = Fixture::new(name);
        if !does_the_disk_ignore_case(&fx.folder) {
            return;
        }
        fx.write("Readme.md", b"ledger");
        fx.turn(SESSION, RUN_1, |fx| rename(fx, "Readme.md", "README.md"));

        fx.restore(RUN_1, RESTORE_1, Some(vec![half]), false)
            .unwrap();

        assert_there(&fx, "Readme.md", b"ledger");
    }
}

#[test]
fn two_files_that_differ_only_by_case_stay_two_where_the_disk_tells_them_apart() {
    let fx = Fixture::new("case-two");
    if does_the_disk_ignore_case(&fx.folder) {
        return;
    }
    fx.write("Readme.md", b"small");
    fx.turn(SESSION, RUN_1, |fx| {
        fs::remove_file(fx.folder.join("Readme.md")).unwrap();
        fx.write("README.md", b"capital");
    });

    fx.restore(RUN_1, RESTORE_1, None, false).unwrap();
    assert_eq!(fx.folder_entries(), vec!["Readme.md"]);
    assert_there(&fx, "Readme.md", b"small");
}

#[test]
fn a_name_given_by_hand_after_the_turn_is_kept_before_it_is_replaced() {
    let fx = Fixture::new("case-hand");
    if !does_the_disk_ignore_case(&fx.folder) {
        return;
    }
    fx.write("Readme.md", b"ledger");
    fx.turn(SESSION, RUN_1, |fx| rename(fx, "Readme.md", "README.md"));
    rename(&fx, "README.md", "ReadMe.md");
    fx.write("ReadMe.md", b"written by hand");

    let asked = fx.restore(RUN_1, RESTORE_1, None, false).unwrap();
    assert_eq!(asked.status, RestoreStatus::ChangedSince);
    assert_there(&fx, "ReadMe.md", b"written by hand");

    fx.restore(RUN_1, RESTORE_1, None, true).unwrap();
    assert_there(&fx, "Readme.md", b"ledger");
    fx.restore(RESTORE_1, RESTORE_2, None, false).unwrap();
    assert_there(&fx, "Readme.md", b"written by hand");
}

#[test]
fn the_kept_copy_of_a_file_renamed_by_case_outlives_the_turn() {
    let fx = Fixture::new("case-mirror");
    fx.write("Readme.md", b"ledger");
    fx.turn(SESSION, RUN_1, |fx| rename(fx, "Readme.md", "README.md"));

    let next = fx.begin(SESSION, RUN_2);

    assert_eq!(next.copied, 0);
}

#[test]
fn a_project_folder_renamed_by_case_keeps_its_saved_versions() {
    let fx = Fixture::new("case-rekey");
    fx.write("plan.md", b"before");
    fx.turn(SESSION, RUN_1, |fx| fx.write("plan.md", b"after"));
    let renamed = fx.base.join("Acme-Notes");
    fs::rename(&fx.folder, &renamed).unwrap();
    let renamed = crate::util::native_path::canonicalize(&renamed).unwrap();

    assert!(rekey_folder(&fx.store, &fx.folder, &renamed).unwrap());

    let turns = list_folder_turns(
        &fx.store,
        FolderSessionArgs {
            folder_path: renamed.to_string_lossy().into_owned(),
            session_id: SESSION.to_string(),
        },
    )
    .unwrap();
    assert_eq!(turns.len(), 1);
}

fn program_saves(fx: &Fixture, old: &str, new: &str, bytes: &[u8]) {
    fs::remove_file(fx.folder.join(old)).unwrap();
    fx.write(new, bytes);
}

#[test]
fn undo_gives_back_a_file_a_program_saved_with_its_accent_apart() {
    let fx = Fixture::new("accent-saved");
    if !does_the_disk_join_accents(&fx.folder) {
        return;
    }
    fx.write("Citt\u{e0}.md", b"before");
    fx.turn(SESSION, RUN_1, |fx| {
        program_saves(fx, "Citt\u{e0}.md", "Citta\u{300}.md", b"after");
    });

    fx.restore(RUN_1, RESTORE_1, None, false).unwrap();
    assert_eq!(fx.folder_entries(), vec!["Citt\u{e0}.md"]);
    assert_there(&fx, "Citt\u{e0}.md", b"before");

    fx.restore(RESTORE_1, RESTORE_2, None, false).unwrap();
    assert_eq!(fx.folder_entries(), vec!["Citta\u{300}.md"]);
    assert_there(&fx, "Citta\u{300}.md", b"after");
}

#[test]
fn a_file_given_back_is_known_by_its_entry_and_not_by_its_spelling() {
    let fx = Fixture::new("accent-entry");
    if !does_the_disk_join_accents(&fx.folder) {
        return;
    }
    fx.write("Citta\u{300}.md", b"before");
    fx.write("plan.md", b"plan");
    let is_kept = |written: &str| {
        is_put_back(
            &fx.folder,
            "Citta\u{300}.md",
            &std::collections::HashSet::from([written]),
        )
    };

    assert!(is_kept("Citt\u{e0}.md"));
    assert!(!is_kept("plan.md"));
    assert!(!is_kept("Citta.md"));
}

#[test]
fn undo_takes_a_new_file_with_its_accent_apart_away_and_brings_it_back() {
    let fx = Fixture::new("accent-new");
    fx.write("plan.md", b"plan");
    fx.turn(SESSION, RUN_1, |fx| fx.write("caffe\u{300}.md", b"new"));

    fx.restore(RUN_1, RESTORE_1, None, false).unwrap();
    assert_eq!(fx.folder_entries(), vec!["plan.md"]);

    fx.restore(RESTORE_1, RESTORE_2, None, false).unwrap();
    assert_there(&fx, "caffe\u{300}.md", b"new");
}

#[test]
fn undo_of_a_rename_by_case_with_its_accent_apart_gives_the_old_name_back() {
    let fx = Fixture::new("accent-case");
    if !does_the_disk_join_accents(&fx.folder) {
        return;
    }
    fx.write("citt\u{e0}.md", b"before");
    fx.turn(SESSION, RUN_1, |fx| {
        program_saves(fx, "citt\u{e0}.md", "CITTA\u{300}.md", b"after");
    });

    fx.restore(RUN_1, RESTORE_1, None, false).unwrap();
    assert_eq!(fx.folder_entries(), vec!["citt\u{e0}.md"]);
    assert_there(&fx, "citt\u{e0}.md", b"before");

    fx.restore(RESTORE_1, RESTORE_2, None, false).unwrap();
    assert_eq!(fx.folder_entries(), vec!["CITTA\u{300}.md"]);
    assert_there(&fx, "CITTA\u{300}.md", b"after");
}

#[test]
fn a_file_saved_again_by_hand_with_its_accent_apart_is_kept_before_undo() {
    let fx = Fixture::new("accent-hand");
    if !does_the_disk_join_accents(&fx.folder) {
        return;
    }
    fx.write("Citt\u{e0}.md", b"before");
    fx.turn(SESSION, RUN_1, |fx| fx.write("Citt\u{e0}.md", b"after"));
    program_saves(&fx, "Citt\u{e0}.md", "Citta\u{300}.md", b"by hand");

    let asked = fx.restore(RUN_1, RESTORE_1, None, false).unwrap();
    assert_eq!(asked.status, RestoreStatus::ChangedSince);
    assert_there(&fx, "Citta\u{300}.md", b"by hand");

    fx.restore(RUN_1, RESTORE_1, None, true).unwrap();
    assert_there(&fx, "Citt\u{e0}.md", b"before");
    fx.restore(RESTORE_1, RESTORE_2, None, false).unwrap();
    assert_there(&fx, "Citt\u{e0}.md", b"by hand");
}

#[test]
fn a_session_file_saved_with_its_accent_apart_is_changed_and_not_deleted() {
    let fx = Fixture::new("accent-session");
    if !does_the_disk_join_accents(&fx.folder) {
        return;
    }
    fx.write("Citta\u{300}.md", b"after");

    let found = crate::file_versions::current_file_hash(&fx.folder, "Citt\u{e0}.md").unwrap();

    assert!(found.is_some());
}
