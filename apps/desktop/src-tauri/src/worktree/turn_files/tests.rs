use super::{worktree_turn_files_blocking, TurnBefore, TurnFile, TurnFiles};
use crate::worktree::git::git_argv_log;
use crate::worktree::snapshot::worktree_snapshot_blocking;
use std::path::{Path, PathBuf};
use std::process::Command;

fn sh(cwd: &Path, args: &[&str]) -> std::process::ExitStatus {
    Command::new("git")
        .current_dir(cwd)
        .args(args)
        .env("GIT_AUTHOR_NAME", "Harborline")
        .env("GIT_AUTHOR_EMAIL", "dev@harborline.test")
        .env("GIT_COMMITTER_NAME", "Harborline")
        .env("GIT_COMMITTER_EMAIL", "dev@harborline.test")
        .env("GIT_EDITOR", "true")
        .status()
        .expect("git runs")
}

fn ok(cwd: &Path, args: &[&str]) {
    assert!(sh(cwd, args).success(), "git {args:?} failed");
}

fn write(cwd: &Path, path: &str, text: &str) {
    let target = cwd.join(path);
    if let Some(parent) = target.parent() {
        std::fs::create_dir_all(parent).expect("dir");
    }
    std::fs::write(target, text).expect("write");
}

fn repo(name: &str) -> PathBuf {
    let dir = std::env::temp_dir().join(format!(
        "goodboy-turn-files-{name}-{}-{}",
        std::process::id(),
        std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .map(|elapsed| elapsed.as_nanos())
            .unwrap_or_default()
    ));
    std::fs::create_dir_all(&dir).expect("dir");
    ok(&dir, &["init", "-q", "-b", "main"]);
    write(&dir, "kept.txt", "kept\n");
    write(&dir, "shared.txt", "one\ntwo\nthree\n");
    ok(&dir, &["add", "-A"]);
    ok(&dir, &["commit", "-q", "-m", "first"]);
    ok(&dir, &["checkout", "-q", "-b", "hl/retry-webhook"]);
    dir
}

fn before(dir: &Path) -> TurnBefore {
    let snapshot = worktree_snapshot_blocking(dir.to_string_lossy().into_owned()).expect("ok");
    TurnBefore {
        head: snapshot.head,
        entries: snapshot.entries,
    }
}

fn files(dir: &Path, before: TurnBefore) -> TurnFiles {
    worktree_turn_files_blocking(
        dir.to_string_lossy().into_owned(),
        before,
        Some("main".to_string()),
    )
    .expect("ok")
}

fn paths(own: &[TurnFile]) -> Vec<&str> {
    own.iter().map(|file| file.path.as_str()).collect()
}

fn find<'a>(own: &'a [TurnFile], path: &str) -> &'a TurnFile {
    own.iter()
        .find(|file| file.path == path)
        .unwrap_or_else(|| panic!("{path} is not in the turn"))
}

#[test]
fn edits_new_files_and_deletions_of_the_turn_are_its_own_with_counts() {
    let dir = repo("edits");
    let start = before(&dir);
    write(&dir, "shared.txt", "one\ntwo changed\nthree\nfour\n");
    write(&dir, "src/retry.ts", "a\nb\nc\n");
    std::fs::remove_file(dir.join("kept.txt")).expect("remove");

    let result = files(&dir, start);

    assert_eq!(
        paths(&result.own),
        vec!["kept.txt", "shared.txt", "src/retry.ts"]
    );
    let shared = find(&result.own, "shared.txt");
    assert_eq!(
        (shared.status, shared.additions, shared.deletions),
        ("modified", Some(2), Some(1))
    );
    let added = find(&result.own, "src/retry.ts");
    assert_eq!(
        (added.status, added.additions, added.deletions),
        ("added", Some(3), Some(0))
    );
    let deleted = find(&result.own, "kept.txt");
    assert_eq!(
        (deleted.status, deleted.additions, deleted.deletions),
        ("deleted", Some(0), Some(1))
    );
    assert!(result.from_base.is_empty());
    std::fs::remove_dir_all(&dir).expect("cleanup");
}

#[test]
fn work_that_was_already_dirty_before_the_turn_is_not_the_turns() {
    let dir = repo("predirty");
    write(&dir, "shared.txt", "one\nedited by hand\nthree\n");
    write(&dir, "notes.txt", "mine\n");
    let start = before(&dir);
    write(&dir, "src/retry.ts", "a\n");

    let untouched = files(&dir, before(&dir));
    let result = files(&dir, start);

    assert!(untouched.own.is_empty());
    assert_eq!(paths(&result.own), vec!["src/retry.ts"]);
    std::fs::remove_dir_all(&dir).expect("cleanup");
}

#[test]
fn a_file_the_turn_edited_again_over_a_dirty_start_counts() {
    let dir = repo("redirty");
    write(&dir, "shared.txt", "one\nedited by hand\nthree\n");
    let start = before(&dir);
    write(
        &dir,
        "shared.txt",
        "one\nedited by hand\nand by the agent\n",
    );

    let result = files(&dir, start);

    assert_eq!(paths(&result.own), vec!["shared.txt"]);
    std::fs::remove_dir_all(&dir).expect("cleanup");
}

#[test]
fn files_the_turn_committed_are_its_own() {
    let dir = repo("committed");
    let start = before(&dir);
    write(&dir, "src/retry.ts", "a\nb\n");
    ok(&dir, &["add", "-A"]);
    ok(&dir, &["commit", "-q", "-m", "retry"]);

    let result = files(&dir, start);

    assert_eq!(paths(&result.own), vec!["src/retry.ts"]);
    assert_eq!(result.own[0].additions, Some(2));
    assert!(result.from_base.is_empty());
    std::fs::remove_dir_all(&dir).expect("cleanup");
}

#[test]
fn a_rebase_pours_twelve_files_from_main_and_they_are_hidden_not_counted() {
    let dir = repo("rebase");
    write(&dir, "src/old.ts", "old\n");
    ok(&dir, &["add", "-A"]);
    ok(&dir, &["commit", "-q", "-m", "earlier branch work"]);
    ok(&dir, &["checkout", "-q", "main"]);
    for index in 0..12 {
        write(&dir, &format!("src/ledger/from-main-{index}.ts"), "main\n");
    }
    ok(&dir, &["add", "-A"]);
    ok(&dir, &["commit", "-q", "-m", "main moved"]);
    ok(&dir, &["checkout", "-q", "hl/retry-webhook"]);
    let start = before(&dir);
    write(&dir, "src/retry.ts", "retry\n");
    ok(&dir, &["add", "-A"]);
    ok(&dir, &["commit", "-q", "-m", "retry"]);
    ok(&dir, &["rebase", "main"]);

    let result = files(&dir, start);

    assert_eq!(paths(&result.own), vec!["src/retry.ts"]);
    assert_eq!(result.from_base.len(), 12);
    assert!(result
        .from_base
        .iter()
        .all(|path| path.starts_with("src/ledger/from-main-")));
    assert!(!result.from_base.contains(&"src/old.ts".to_string()));
    std::fs::remove_dir_all(&dir).expect("cleanup");
}

#[test]
fn a_conflict_the_turn_fixed_counts_as_its_own() {
    let dir = repo("conflict");
    write(&dir, "shared.txt", "one\ntwo from branch\nthree\n");
    ok(&dir, &["add", "-A"]);
    ok(&dir, &["commit", "-q", "-m", "branch edit"]);
    ok(&dir, &["checkout", "-q", "main"]);
    write(&dir, "shared.txt", "one\ntwo from main\nthree\n");
    write(&dir, "main-only.txt", "main\n");
    ok(&dir, &["add", "-A"]);
    ok(&dir, &["commit", "-q", "-m", "main edit"]);
    ok(&dir, &["checkout", "-q", "hl/retry-webhook"]);
    let start = before(&dir);
    assert!(!sh(&dir, &["rebase", "main"]).success());
    write(&dir, "shared.txt", "one\ntwo resolved\nthree\n");
    ok(&dir, &["add", "shared.txt"]);
    ok(&dir, &["rebase", "--continue"]);

    let result = files(&dir, start);

    assert_eq!(paths(&result.own), vec!["shared.txt"]);
    assert_eq!(result.from_base, vec!["main-only.txt".to_string()]);
    std::fs::remove_dir_all(&dir).expect("cleanup");
}

#[test]
fn without_a_base_every_committed_file_counts_because_nothing_can_be_told_apart() {
    let dir = repo("nobase");
    let start = before(&dir);
    write(&dir, "src/retry.ts", "a\n");
    ok(&dir, &["add", "-A"]);
    ok(&dir, &["commit", "-q", "-m", "retry"]);
    ok(&dir, &["branch", "-m", "main", "trunk"]);

    let result = worktree_turn_files_blocking(
        dir.to_string_lossy().into_owned(),
        start,
        Some("no-such-base".to_string()),
    )
    .expect("ok");

    assert_eq!(paths(&result.own), vec!["src/retry.ts"]);
    assert!(result.from_base.is_empty());
    std::fs::remove_dir_all(&dir).expect("cleanup");
}

#[test]
fn a_clean_turn_has_no_files_and_a_missing_folder_is_an_error() {
    let dir = repo("clean");
    let start = before(&dir);

    let result = files(&dir, start);

    assert!(result.own.is_empty());
    assert!(result.from_base.is_empty());
    assert!(!result.is_partial);
    assert!(worktree_turn_files_blocking(
        "/no/such/worktree".to_string(),
        TurnBefore {
            head: String::new(),
            entries: Vec::new(),
        },
        None,
    )
    .is_err());
    std::fs::remove_dir_all(&dir).expect("cleanup");
}

#[test]
fn the_wire_shape_is_camel_case_with_the_hidden_list() {
    use crate::util::wire_shape::assert_wire_value;
    use serde_json::json;

    assert_wire_value(
        &TurnFiles {
            own: vec![TurnFile {
                path: "src/retry.ts".to_string(),
                status: "modified",
                additions: Some(42),
                deletions: None,
            }],
            from_base: vec!["src/ledger/post.ts".to_string()],
            is_partial: false,
        },
        json!({
            "own": [{ "path": "src/retry.ts", "status": "modified", "additions": 42, "deletions": null }],
            "fromBase": ["src/ledger/post.ts"],
            "isPartial": false,
        }),
    );
}

#[test]
fn files_with_their_accent_written_apart_are_edits_and_never_deletions() {
    let dir = repo("accent");
    if !crate::util::path_spelling::does_the_disk_join_accents(&dir) {
        return;
    }
    write(&dir, "ore\u{300}.md", "first\n");
    let as_written = ["-c", "core.precomposeunicode=false", "add", "."];
    ok(&dir, &as_written);
    for name in ["Citt\u{e0}.md", "gi\u{e0}.md", "per\u{f2}.md"] {
        write(&dir, name, "first\n");
        ok(&dir, &["add", name]);
    }
    ok(&dir, &["commit", "-q", "-m", "words"]);
    let rewrite = |old: &str, new: &str, text: &str| {
        std::fs::remove_file(dir.join(old)).expect("old");
        write(&dir, new, text);
    };
    rewrite("gi\u{e0}.md", "gia\u{300}.md", "dirty\n");
    let start = before(&dir);

    rewrite("Citt\u{e0}.md", "Citta\u{300}.md", "first\nsecond\n");
    rewrite("gi\u{e0}.md", "gia\u{300}.md", "dirty\nagain\n");
    ok(&dir, &["mv", "per\u{f2}.md", "Per\u{f2}.md"]);
    rewrite("Per\u{f2}.md", "Pero\u{300}.md", "first\nthird\n");
    write(&dir, "caffe\u{300}.md", "new\n");
    write(&dir, "ore\u{300}.md", "first\nfourth\n");

    let turn = files(&dir, start);

    let found = |path: &str| {
        let file = find(&turn.own, path);
        (file.status, file.additions, file.deletions)
    };
    assert_eq!(found("Citt\u{e0}.md"), ("modified", Some(1), Some(0)));
    assert_eq!(found("gi\u{e0}.md"), ("modified", Some(2), Some(1)));
    assert_eq!(found("caff\u{e8}.md"), ("added", Some(1), Some(0)));
    assert_eq!(found("ore\u{300}.md"), ("modified", Some(1), Some(0)));
    assert_eq!(find(&turn.own, "Per\u{f2}.md").status, "added");
    std::fs::remove_dir_all(&dir).expect("cleanup");
}

#[test]
fn a_file_a_person_renamed_by_case_is_edited_and_never_deleted() {
    for is_dirty_before in [false, true] {
        let dir = repo("file-manager-case");
        if !crate::util::path_spelling::does_the_disk_ignore_case(&dir) {
            return;
        }
        write(&dir, "Docs/Readme.md", "one\n");
        ok(&dir, &["add", "-A"]);
        ok(&dir, &["commit", "-q", "-m", "words"]);
        std::fs::rename(dir.join("Docs/Readme.md"), dir.join("Docs/README.md")).expect("rename");
        if is_dirty_before {
            write(&dir, "Docs/README.md", "one\nmine\n");
        }
        let start = before(&dir);
        write(&dir, "Docs/README.md", "one\nmine\nthe agent's\n");

        let turn = files(&dir, start);

        assert_eq!(paths(&turn.own), vec!["Docs/Readme.md"]);
        assert_eq!(
            (
                turn.own[0].status,
                turn.own[0].additions,
                turn.own[0].deletions
            ),
            ("modified", Some(2), Some(0)),
            "{is_dirty_before}"
        );
        std::fs::remove_dir_all(&dir).expect("cleanup");
    }
}

#[test]
fn a_rename_by_case_that_git_was_told_is_a_new_name_and_an_old_one_that_is_gone() {
    let dir = repo("told-case");
    write(&dir, "Readme.md", "one\ntwo\nthree\n");
    ok(&dir, &["add", "-A"]);
    ok(&dir, &["commit", "-q", "-m", "words"]);
    let start = before(&dir);
    ok(&dir, &["mv", "Readme.md", "README.md"]);
    write(&dir, "README.md", "another text\n");

    let turn = files(&dir, start);

    assert_eq!(find(&turn.own, "README.md").status, "added");
    if let Some(old) = turn.own.iter().find(|file| file.path == "Readme.md") {
        assert_eq!(old.status, "deleted");
    }
    std::fs::remove_dir_all(&dir).expect("cleanup");
}

#[test]
fn a_folder_that_became_a_file_counts_the_lines_of_the_file() {
    let dir = repo("folder-to-file");
    write(&dir, "notes/a.md", "one\n");
    ok(&dir, &["add", "-A"]);
    ok(&dir, &["commit", "-q", "-m", "notes"]);
    let start = before(&dir);
    std::fs::remove_dir_all(dir.join("notes")).expect("remove");
    write(&dir, "notes", "one\ntwo\nthree\n");

    let turn = files(&dir, start);

    let counts = |path: &str| {
        let file = find(&turn.own, path);
        (file.status, file.additions, file.deletions)
    };
    assert_eq!(counts("notes"), ("modified", Some(3), Some(0)));
    assert_eq!(counts("notes/a.md"), ("deleted", Some(0), Some(1)));
    std::fs::remove_dir_all(&dir).expect("cleanup");
}

#[test]
fn thirty_uncommitted_files_cost_as_many_git_calls_as_one() {
    let spawned_for = |count: usize| {
        let dir = repo(&format!("calls-{count}"));
        for index in 0..count {
            write(&dir, &format!("src/tracked-{index}.ts"), "one\n");
        }
        ok(&dir, &["add", "-A"]);
        ok(&dir, &["commit", "-q", "-m", "files"]);
        for index in 0..count {
            write(&dir, &format!("src/tracked-{index}.ts"), "one\ntwo\n");
            write(&dir, &format!("src/new-{index}.ts"), "one\n");
        }
        git_argv_log::reset();
        let start = before(&dir);
        let first = git_argv_log::recorded().len();
        for index in 0..count {
            write(
                &dir,
                &format!("src/tracked-{index}.ts"),
                "one\ntwo\nthree\n",
            );
            write(&dir, &format!("src/new-{index}.ts"), "one\ntwo\n");
        }
        git_argv_log::reset();
        let turn = files(&dir, start);
        let second = git_argv_log::recorded();
        assert_eq!(turn.own.len(), count * 2);
        for file in &turn.own {
            let wanted = match file.path.starts_with("src/new-") {
                true => "added",
                false => "modified",
            };
            assert_eq!(
                (file.status, file.additions, file.deletions),
                (wanted, Some(2), Some(0)),
                "{}",
                file.path
            );
        }
        std::fs::remove_dir_all(&dir).expect("cleanup");
        (first, second.len(), second)
    };

    let (first, second, spawned) = spawned_for(15);

    assert_eq!((first, second), (3, 9), "{spawned:#?}");
    assert_eq!(spawned_for(1).1, second);
}
