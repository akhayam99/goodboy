use super::{
    lead_edit_apply_blocking, lead_edit_undo_blocking, LeadEditApplyArgs, LeadEditError,
    LeadEditPartArgs, LeadEditUndoArgs,
};
use crate::worktree::git::git;
use std::path::{Path, PathBuf};

fn temp_root(name: &str) -> PathBuf {
    let root = std::env::temp_dir().join(format!(
        "goodboy-{name}-{}-{}",
        std::process::id(),
        std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .unwrap()
            .as_nanos()
    ));
    std::fs::create_dir_all(&root).unwrap();
    root
}

fn git_ok(cwd: &Path, args: &[&str]) -> String {
    git(cwd, args)
        .unwrap_or_else(|err| panic!("git {} failed: {err}", args.join(" ")))
        .trim()
        .to_string()
}

fn repo_with(name: &str, file: &str, body: &str) -> PathBuf {
    let root = temp_root(name);
    git_ok(&root, &["init", "-b", "main"]);
    git_ok(&root, &["config", "user.email", "test@example.com"]);
    git_ok(&root, &["config", "user.name", "test"]);
    git_ok(&root, &["config", "commit.gpgsign", "false"]);
    git_ok(&root, &["config", "core.autocrlf", "false"]);
    std::fs::write(root.join(file), body).unwrap();
    git_ok(&root, &["add", file]);
    git_ok(&root, &["commit", "-m", "base"]);
    git_ok(&root, &["checkout", "-b", "ak/webhook-docs"]);
    root
}

fn part(file: &str, old: &str, new: &str) -> LeadEditPartArgs {
    LeadEditPartArgs {
        file: file.to_string(),
        old_text: old.to_string(),
        new_text: new.to_string(),
    }
}

fn args(root: &Path, edits: Vec<LeadEditPartArgs>) -> LeadEditApplyArgs {
    LeadEditApplyArgs {
        worktree_path: root.to_string_lossy().to_string(),
        expected_branch: "ak/webhook-docs".to_string(),
        base_branch: Some("main".to_string()),
        edit_key: "lead-edit:run-1".to_string(),
        message: "docs: fix receive".to_string(),
        edits,
    }
}

fn code_of(error: LeadEditError) -> &'static str {
    match error {
        LeadEditError::Refused { code, .. } => code,
        LeadEditError::Git { .. } => "git",
        LeadEditError::Io(_) => "io",
    }
}

const README: &str = "# notify-relay\n\nWe recieve webhooks from payments-api.\n";

#[test]
fn an_exact_edit_is_written_and_committed_with_the_subject_the_lead_gave() {
    let root = repo_with("lead-edit-apply", "README.md", README);

    let applied =
        lead_edit_apply_blocking(args(&root, vec![part("README.md", "recieve", "receive")]))
            .unwrap();

    assert_eq!(
        std::fs::read_to_string(root.join("README.md")).unwrap(),
        "# notify-relay\n\nWe receive webhooks from payments-api.\n"
    );
    assert_eq!(applied.sha, git_ok(&root, &["rev-parse", "HEAD"]));
    assert_eq!(applied.parent_sha, git_ok(&root, &["rev-parse", "HEAD^"]));
    assert_eq!(applied.branch, "ak/webhook-docs");
    assert_eq!(applied.files.len(), 1);
    assert_eq!(applied.files[0].path, "README.md");
    assert_eq!((applied.files[0].added, applied.files[0].removed), (1, 1));
    assert_eq!(
        git_ok(&root, &["log", "-1", "--format=%s"]),
        "docs: fix receive"
    );
    assert_eq!(git_ok(&root, &["status", "--porcelain"]), "");
}

#[test]
fn an_edit_of_several_lines_lands_in_a_file_with_windows_line_ends() {
    let body = README.replace('\n', "\r\n");
    let root = repo_with("lead-edit-crlf", "README.md", &body);

    lead_edit_apply_blocking(args(
        &root,
        vec![part(
            "README.md",
            "# notify-relay\n\nWe recieve",
            "# notify-relay\n\nNew here.\nWe receive",
        )],
    ))
    .unwrap();

    assert_eq!(
        std::fs::read_to_string(root.join("README.md")).unwrap(),
        "# notify-relay\r\n\r\nNew here.\r\nWe receive webhooks from payments-api.\r\n"
    );
}

#[test]
fn a_file_with_mixed_line_ends_is_matched_as_written() {
    let root = repo_with("lead-edit-mixed", "a.md", "one\r\ntwo\nthree\n");

    lead_edit_apply_blocking(args(&root, vec![part("a.md", "two\nthree", "two\nfour")])).unwrap();
    let error = lead_edit_apply_blocking(LeadEditApplyArgs {
        edit_key: "lead-edit:run-2".to_string(),
        ..args(&root, vec![part("a.md", "one\ntwo", "uno\ntwo")])
    })
    .unwrap_err();

    assert_eq!(code_of(error), "stale");
    assert_eq!(
        std::fs::read_to_string(root.join("a.md")).unwrap(),
        "one\r\ntwo\nfour\n"
    );
}

#[test]
fn old_text_that_no_longer_matches_is_refused_and_nothing_is_written() {
    let root = repo_with("lead-edit-stale", "README.md", README);
    let head = git_ok(&root, &["rev-parse", "HEAD"]);

    let error = lead_edit_apply_blocking(args(&root, vec![part("README.md", "recive", "receive")]))
        .unwrap_err();

    assert_eq!(code_of(error), "stale");
    assert_eq!(
        std::fs::read_to_string(root.join("README.md")).unwrap(),
        README
    );
    assert_eq!(git_ok(&root, &["rev-parse", "HEAD"]), head);
}

#[test]
fn old_text_found_twice_is_refused() {
    let root = repo_with("lead-edit-ambiguous", "a.md", "recieve and recieve\n");

    let error = lead_edit_apply_blocking(args(&root, vec![part("a.md", "recieve", "receive")]))
        .unwrap_err();

    assert_eq!(code_of(error), "ambiguous");
    assert_eq!(
        std::fs::read_to_string(root.join("a.md")).unwrap(),
        "recieve and recieve\n"
    );
}

#[test]
fn a_second_edit_of_the_same_file_sees_the_text_the_first_one_wrote() {
    let root = repo_with("lead-edit-two", "a.md", "one two\n");

    let applied = lead_edit_apply_blocking(args(
        &root,
        vec![
            part("a.md", "one", "uno"),
            part("a.md", "uno two", "uno due"),
        ],
    ))
    .unwrap();

    assert_eq!(
        std::fs::read_to_string(root.join("a.md")).unwrap(),
        "uno due\n"
    );
    assert_eq!(applied.files.len(), 1);
}

#[test]
fn a_file_with_a_change_not_committed_is_refused_and_keeps_that_change() {
    let root = repo_with("lead-edit-dirty", "README.md", README);
    let dirty = format!("{README}my own line\n");
    std::fs::write(root.join("README.md"), &dirty).unwrap();

    let error =
        lead_edit_apply_blocking(args(&root, vec![part("README.md", "recieve", "receive")]))
            .unwrap_err();

    assert_eq!(code_of(error), "not_clean");
    assert_eq!(
        std::fs::read_to_string(root.join("README.md")).unwrap(),
        dirty
    );
}

#[test]
fn a_change_in_another_file_does_not_block_and_is_not_committed() {
    let root = repo_with("lead-edit-other-dirty", "README.md", README);
    std::fs::write(root.join("notes.txt"), "mine\n").unwrap();

    lead_edit_apply_blocking(args(&root, vec![part("README.md", "recieve", "receive")])).unwrap();

    assert_eq!(git_ok(&root, &["status", "--porcelain"]), "?? notes.txt");
}

#[test]
fn a_file_that_is_not_tracked_or_not_there_is_refused() {
    let root = repo_with("lead-edit-new", "README.md", README);
    std::fs::write(root.join("fresh.md"), "recieve\n").unwrap();

    let untracked =
        lead_edit_apply_blocking(args(&root, vec![part("fresh.md", "recieve", "receive")]))
            .unwrap_err();
    let missing =
        lead_edit_apply_blocking(args(&root, vec![part("gone.md", "recieve", "receive")]))
            .unwrap_err();

    assert_eq!(code_of(untracked), "not_tracked");
    assert_eq!(code_of(missing), "not_tracked");
}

#[test]
fn a_path_outside_the_folder_is_refused() {
    let root = repo_with("lead-edit-escape", "README.md", README);

    for file in ["../outside.md", "/etc/hosts", "docs/../README.md", ""] {
        let error = lead_edit_apply_blocking(args(&root, vec![part(file, "a", "b")])).unwrap_err();
        assert_eq!(code_of(error), "bad_path", "{file}");
    }
}

#[test]
fn a_folder_that_moved_to_another_branch_is_refused() {
    let root = repo_with("lead-edit-moved", "README.md", README);
    git_ok(&root, &["checkout", "-b", "ak/other"]);

    let error =
        lead_edit_apply_blocking(args(&root, vec![part("README.md", "recieve", "receive")]))
            .unwrap_err();

    assert_eq!(code_of(error), "branch_moved");
}

#[test]
fn your_own_folder_on_its_base_branch_is_refused_and_on_another_branch_is_allowed() {
    let root = repo_with("lead-edit-own", "README.md", README);
    let on_feature = args(&root, vec![part("README.md", "recieve", "receive")]);
    lead_edit_apply_blocking(on_feature).unwrap();

    git_ok(&root, &["checkout", "main"]);
    let mut on_base = args(&root, vec![part("README.md", "We receive", "We get")]);
    on_base.expected_branch = "main".to_string();
    let error = lead_edit_apply_blocking(on_base).unwrap_err();

    assert_eq!(code_of(error), "base_branch");
}

#[test]
fn your_own_folder_with_no_known_base_branch_is_refused() {
    let root = repo_with("lead-edit-no-base", "README.md", README);
    git_ok(&root, &["branch", "-m", "main", "trunk"]);
    let mut request = args(&root, vec![part("README.md", "recieve", "receive")]);
    request.base_branch = None;

    let error = lead_edit_apply_blocking(request).unwrap_err();

    assert_eq!(code_of(error), "base_unknown");
}

#[test]
fn a_base_written_as_origin_main_still_guards_main() {
    let root = repo_with("lead-edit-origin-base", "README.md", README);
    git_ok(&root, &["checkout", "main"]);
    let mut request = args(&root, vec![part("README.md", "recieve", "receive")]);
    request.expected_branch = "main".to_string();
    request.base_branch = Some("origin/main".to_string());

    let error = lead_edit_apply_blocking(request).unwrap_err();

    assert_eq!(code_of(error), "base_branch");
    assert_eq!(
        std::fs::read_to_string(root.join("README.md")).unwrap(),
        README
    );
}

#[test]
fn a_linked_worktree_on_the_base_branch_is_refused() {
    let root = repo_with("lead-edit-linked", "README.md", README);
    let linked = temp_root("lead-edit-linked-wt").join("wt");
    git_ok(
        &root,
        &["worktree", "add", &linked.to_string_lossy(), "main"],
    );
    let mut request = args(&linked, vec![part("README.md", "recieve", "receive")]);
    request.expected_branch = "main".to_string();

    let error = lead_edit_apply_blocking(request).unwrap_err();

    assert_eq!(code_of(error), "base_branch");
    assert_eq!(
        git_ok(&root, &["rev-parse", "main"]),
        git_ok(&linked, &["rev-parse", "HEAD"])
    );
}

#[test]
fn a_base_the_webview_got_wrong_is_still_guarded_by_the_repository() {
    let root = repo_with("lead-edit-wrong-base", "README.md", README);
    git_ok(&root, &["checkout", "main"]);
    let mut request = args(&root, vec![part("README.md", "recieve", "receive")]);
    request.expected_branch = "main".to_string();
    request.base_branch = Some("release".to_string());

    let error = lead_edit_apply_blocking(request).unwrap_err();

    assert_eq!(code_of(error), "base_branch");
}

#[test]
fn the_same_edit_key_never_commits_twice() {
    let root = repo_with("lead-edit-replay", "README.md", README);
    let edits = || vec![part("README.md", "recieve", "recieve twice")];
    let first = lead_edit_apply_blocking(args(&root, edits())).unwrap();

    let again = lead_edit_apply_blocking(args(&root, edits())).unwrap();

    assert_eq!(again, first);
    assert_eq!(git_ok(&root, &["rev-list", "--count", "main..HEAD"]), "1");
    assert!(
        git_ok(&root, &["log", "-1", "--format=%B"]).contains("Goodboy-Lead-Edit: lead-edit:run-1")
    );
    let mut other = args(&root, vec![part("README.md", "recieve twice", "recieve")]);
    other.edit_key = "lead-edit:run-2".to_string();
    assert_ne!(lead_edit_apply_blocking(other).unwrap().sha, first.sha);
}

#[cfg(unix)]
#[test]
fn a_second_file_that_cannot_be_written_puts_the_first_back() {
    use std::os::unix::fs::PermissionsExt;
    let root = repo_with("lead-edit-half", "README.md", README);
    std::fs::write(root.join("GUIDE.md"), "we recieve\n").unwrap();
    git_ok(&root, &["add", "GUIDE.md"]);
    git_ok(&root, &["commit", "-m", "guide"]);
    std::fs::set_permissions(
        root.join("GUIDE.md"),
        std::fs::Permissions::from_mode(0o444),
    )
    .unwrap();
    let head = git_ok(&root, &["rev-parse", "HEAD"]);

    let error = lead_edit_apply_blocking(args(
        &root,
        vec![
            part("README.md", "recieve", "receive"),
            part("GUIDE.md", "recieve", "receive"),
        ],
    ))
    .unwrap_err();

    assert_eq!(code_of(error), "commit_failed");
    assert_eq!(
        std::fs::read_to_string(root.join("README.md")).unwrap(),
        README
    );
    assert_eq!(
        std::fs::read_to_string(root.join("GUIDE.md")).unwrap(),
        "we recieve\n"
    );
    assert_eq!(git_ok(&root, &["rev-parse", "HEAD"]), head);
    assert_eq!(git_ok(&root, &["status", "--porcelain"]), "");
}

fn repo_with_user_work(name: &str) -> PathBuf {
    let root = repo_with(name, "README.md", README);
    std::fs::write(root.join("other.txt"), "one\n").unwrap();
    std::fs::write(root.join("third.txt"), "one\n").unwrap();
    git_ok(&root, &["add", "other.txt", "third.txt"]);
    git_ok(&root, &["commit", "-m", "more files"]);
    std::fs::write(root.join("other.txt"), "staged\n").unwrap();
    git_ok(&root, &["add", "other.txt"]);
    std::fs::write(root.join("third.txt"), "edited\n").unwrap();
    root
}

const USER_WORK: &str = "M  other.txt\n M third.txt";

#[test]
fn a_staged_and_a_changed_tracked_file_of_the_user_survive_apply_and_undo() {
    let root = repo_with_user_work("lead-edit-user-work");

    let applied =
        lead_edit_apply_blocking(args(&root, vec![part("README.md", "recieve", "receive")]))
            .unwrap();

    assert_eq!(git_ok(&root, &["status", "--porcelain"]), USER_WORK);
    assert_eq!(
        git_ok(&root, &["show", "--name-only", "--format=", "HEAD"]),
        "README.md"
    );
    lead_edit_undo_blocking(undo_args(&root, &applied.sha, &applied.parent_sha)).unwrap();
    assert_eq!(git_ok(&root, &["status", "--porcelain"]), USER_WORK);
}

#[cfg(unix)]
#[test]
fn a_staged_and_a_changed_tracked_file_of_the_user_survive_a_failed_hook() {
    use std::os::unix::fs::PermissionsExt;
    let root = repo_with_user_work("lead-edit-user-work-hook");
    let hook = root.join(".git").join("hooks").join("pre-commit");
    std::fs::create_dir_all(hook.parent().unwrap()).unwrap();
    std::fs::write(&hook, "#!/bin/sh\necho no >&2\nexit 1\n").unwrap();
    std::fs::set_permissions(&hook, std::fs::Permissions::from_mode(0o755)).unwrap();

    let error =
        lead_edit_apply_blocking(args(&root, vec![part("README.md", "recieve", "receive")]))
            .unwrap_err();

    assert_eq!(code_of(error), "commit_failed");
    assert_eq!(git_ok(&root, &["status", "--porcelain"]), USER_WORK);
}

#[test]
fn a_merge_in_progress_is_refused() {
    let root = repo_with("lead-edit-merge", "README.md", README);
    let head = git_ok(&root, &["rev-parse", "HEAD"]);
    std::fs::write(root.join(".git").join("MERGE_HEAD"), format!("{head}\n")).unwrap();

    let error =
        lead_edit_apply_blocking(args(&root, vec![part("README.md", "recieve", "receive")]))
            .unwrap_err();

    assert_eq!(code_of(error), "operation_in_progress");
}

#[cfg(unix)]
#[test]
fn a_hook_that_rejects_the_commit_leaves_the_file_as_it_was() {
    use std::os::unix::fs::PermissionsExt;
    let root = repo_with("lead-edit-hook", "README.md", README);
    let hook = root.join(".git").join("hooks").join("pre-commit");
    std::fs::create_dir_all(hook.parent().unwrap()).unwrap();
    std::fs::write(&hook, "#!/bin/sh\necho no >&2\nexit 1\n").unwrap();
    std::fs::set_permissions(&hook, std::fs::Permissions::from_mode(0o755)).unwrap();
    let head = git_ok(&root, &["rev-parse", "HEAD"]);

    let error =
        lead_edit_apply_blocking(args(&root, vec![part("README.md", "recieve", "receive")]))
            .unwrap_err();

    assert_eq!(code_of(error), "commit_failed");
    assert_eq!(
        std::fs::read_to_string(root.join("README.md")).unwrap(),
        README
    );
    assert_eq!(git_ok(&root, &["rev-parse", "HEAD"]), head);
    assert_eq!(git_ok(&root, &["status", "--porcelain"]), "");
}

fn undo_args(root: &Path, sha: &str, parent: &str) -> LeadEditUndoArgs {
    LeadEditUndoArgs {
        worktree_path: root.to_string_lossy().to_string(),
        expected_branch: "ak/webhook-docs".to_string(),
        sha: sha.to_string(),
        parent_sha: parent.to_string(),
    }
}

#[test]
fn undo_takes_the_edit_back_before_anything_was_pushed() {
    let root = repo_with("lead-edit-undo", "README.md", README);
    let applied =
        lead_edit_apply_blocking(args(&root, vec![part("README.md", "recieve", "receive")]))
            .unwrap();

    lead_edit_undo_blocking(undo_args(&root, &applied.sha, &applied.parent_sha)).unwrap();

    assert_eq!(
        std::fs::read_to_string(root.join("README.md")).unwrap(),
        README
    );
    assert_eq!(git_ok(&root, &["rev-parse", "HEAD"]), applied.parent_sha);
}

#[test]
fn undo_is_refused_once_a_newer_commit_sits_on_top() {
    let root = repo_with("lead-edit-undo-newer", "README.md", README);
    let applied =
        lead_edit_apply_blocking(args(&root, vec![part("README.md", "recieve", "receive")]))
            .unwrap();
    std::fs::write(root.join("later.md"), "later\n").unwrap();
    git_ok(&root, &["add", "later.md"]);
    git_ok(&root, &["commit", "-m", "later"]);

    let error =
        lead_edit_undo_blocking(undo_args(&root, &applied.sha, &applied.parent_sha)).unwrap_err();

    assert_eq!(code_of(error), "head_moved");
}

#[test]
fn undo_is_refused_when_a_file_of_the_edit_has_a_newer_change() {
    for is_staged in [false, true] {
        let root = repo_with("lead-edit-undo-newer", "README.md", README);
        let applied =
            lead_edit_apply_blocking(args(&root, vec![part("README.md", "recieve", "receive")]))
                .unwrap();
        let by_hand = "# notify-relay\n\nWe receive hooks by hand.\n";
        std::fs::write(root.join("README.md"), by_hand).unwrap();
        if is_staged {
            git_ok(&root, &["add", "README.md"]);
        }

        let error = lead_edit_undo_blocking(undo_args(&root, &applied.sha, &applied.parent_sha))
            .unwrap_err();

        assert_eq!(code_of(error), "not_clean");
        assert_eq!(git_ok(&root, &["rev-parse", "HEAD"]), applied.sha);
        assert_eq!(
            std::fs::read_to_string(root.join("README.md")).unwrap(),
            by_hand
        );
    }
}

#[test]
fn undo_is_refused_once_the_edit_was_pushed() {
    let root = repo_with("lead-edit-undo-pushed", "README.md", README);
    let applied =
        lead_edit_apply_blocking(args(&root, vec![part("README.md", "recieve", "receive")]))
            .unwrap();
    let remote = root.join("remote.git");
    git_ok(&root, &["init", "--bare", remote.to_str().unwrap()]);
    git_ok(
        &root,
        &["remote", "add", "origin", remote.to_str().unwrap()],
    );
    git_ok(&root, &["push", "-u", "origin", "ak/webhook-docs"]);

    let error =
        lead_edit_undo_blocking(undo_args(&root, &applied.sha, &applied.parent_sha)).unwrap_err();

    assert_eq!(code_of(error), "pushed");
    assert_eq!(git_ok(&root, &["rev-parse", "HEAD"]), applied.sha);
}

#[test]
fn undo_keeps_a_change_made_by_hand_in_another_file() {
    let root = repo_with("lead-edit-undo-keep", "README.md", README);
    let applied =
        lead_edit_apply_blocking(args(&root, vec![part("README.md", "recieve", "receive")]))
            .unwrap();
    std::fs::write(root.join("notes.txt"), "mine\n").unwrap();

    lead_edit_undo_blocking(undo_args(&root, &applied.sha, &applied.parent_sha)).unwrap();

    assert_eq!(
        std::fs::read_to_string(root.join("notes.txt")).unwrap(),
        "mine\n"
    );
}

#[test]
fn the_wire_shapes_are_the_ones_the_webview_reads() {
    use super::{LeadEditApplied, LeadEditFileStat};
    use crate::util::wire_shape::{assert_wire_reads, assert_wire_value};
    use serde_json::json;

    assert_wire_value(
        &LeadEditApplied {
            sha: "a1f3c9e".to_string(),
            parent_sha: "b2e4d8f".to_string(),
            branch: "ak/webhook-docs".to_string(),
            files: vec![LeadEditFileStat {
                path: "README.md".to_string(),
                added: 1,
                removed: 1,
            }],
        },
        json!({
            "sha": "a1f3c9e",
            "parentSha": "b2e4d8f",
            "branch": "ak/webhook-docs",
            "files": [{ "path": "README.md", "added": 1, "removed": 1 }],
        }),
    );
    assert_wire_reads::<LeadEditApplyArgs>(json!({
        "worktreePath": "/work/notify-relay",
        "expectedBranch": "ak/webhook-docs",
        "baseBranch": "main",
        "editKey": "lead-edit:run-1",
        "message": "docs: fix receive",
        "edits": [{ "file": "README.md", "oldText": "recieve", "newText": "receive" }],
    }));
    assert_wire_reads::<LeadEditUndoArgs>(json!({
        "worktreePath": "/work/notify-relay",
        "expectedBranch": "ak/webhook-docs",
        "sha": "a1f3c9e",
        "parentSha": "b2e4d8f",
    }));
    assert_wire_value(
        &super::refused("stale", "read the file again"),
        json!({ "kind": "stale", "message": "read the file again" }),
    );
}
