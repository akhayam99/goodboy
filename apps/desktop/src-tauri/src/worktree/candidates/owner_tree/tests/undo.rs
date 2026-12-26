use super::super::super::undo_landing::{
    landings_now, undo_landing, LandingNow, UndoLandingOutcome,
};
use super::*;
use crate::worktree::signed_commit::tests::{
    sign_with_a_key_of_the_test, sign_with_a_missing_key, SIGNATURE,
};

const LOCAL_LEDGER: &str = "export const round = 'up';\nexport const header = 'Harborline';\n";

fn clean_note_fix(name: &str) -> Landed {
    let owner = clean_owner(name);
    let (copy, made) = note_copy(&owner, None);
    agent_commit(&copy, "payments-api.ts", "export const api = 2;\n");
    let candidate = quarantine(&copy, "note", &made.base, true, false).unwrap();
    crate::history::discard_copy(&copy.to_string_lossy());
    Landed { owner, candidate }
}

fn landing(root: &Path, id: &str) -> Option<LandingNow> {
    landings_now(root, &[id.to_string()])
        .unwrap()
        .get(id)
        .copied()
}

#[test]
fn undo_takes_a_fix_out_of_the_open_files_and_leaves_the_owner_work() {
    let landed = two_file_note_fix("undo-files");
    let root = &landed.owner.root;
    let before = status(root);
    integrate(root, "two-files", &landed.candidate, &landed.owner.base).unwrap();
    git_ok(root, &["gc", "--quiet", "--prune=now"]);

    assert_eq!(
        undo_landing(root, "two-files").unwrap(),
        UndoLandingOutcome::Undone
    );

    assert_eq!(read(root, "ledger.ts"), LOCAL_LEDGER);
    assert_eq!(read(root, "payments-api.ts"), "export const api = 1;\n");
    assert_eq!(status(root), before);
    assert_eq!(
        undo_landing(root, "two-files").unwrap(),
        UndoLandingOutcome::Undone,
        "an undo that could not be saved elsewhere cannot be tried again"
    );
    assert_eq!(landing(root, "two-files"), Some(LandingNow::Files));
    assert_eq!(status(root), before);
    integrate(root, "two-files", &landed.candidate, &landed.owner.base).unwrap();
    assert_eq!(read(root, "payments-api.ts"), "export const api = 2;\n");
}

#[test]
fn undo_refuses_when_the_owner_edited_a_file_of_the_fix_and_writes_nothing() {
    let landed = two_file_note_fix("undo-edited");
    let root = &landed.owner.root;
    integrate(root, "two-files", &landed.candidate, &landed.owner.base).unwrap();
    write(root, "payments-api.ts", "export const api = 3;\n");
    let ledger = read(root, "ledger.ts");

    assert_eq!(
        undo_landing(root, "two-files").unwrap(),
        UndoLandingOutcome::ChangedSince
    );
    assert_eq!(read(root, "payments-api.ts"), "export const api = 3;\n");
    assert_eq!(read(root, "ledger.ts"), ledger);
}

#[test]
fn undo_keeps_what_the_owner_changed_elsewhere_and_refuses_once_the_fix_is_committed() {
    let landed = two_file_note_fix("undo-elsewhere");
    let root = &landed.owner.root;
    integrate(root, "two-files", &landed.candidate, &landed.owner.base).unwrap();
    write(root, "refund.ts", "export const refund = 1;\n");
    git_ok(root, &["add", "refund.ts"]);
    git_ok(root, &["commit", "--no-verify", "-m", "refund alone"]);
    assert_eq!(landing(root, "two-files"), Some(LandingNow::Files));

    assert_eq!(
        undo_landing(root, "two-files").unwrap(),
        UndoLandingOutcome::Undone
    );
    assert_eq!(read(root, "refund.ts"), "export const refund = 1;\n");
    assert_eq!(read(root, "payments-api.ts"), "export const api = 1;\n");

    let other = two_file_note_fix("undo-committed");
    let root = &other.owner.root;
    integrate(root, "two-files", &other.candidate, &other.owner.base).unwrap();
    git_ok(root, &["add", "--all"]);
    git_ok(root, &["commit", "--no-verify", "-m", "everything"]);
    assert_eq!(landing(root, "two-files"), None);

    assert_eq!(
        undo_landing(root, "two-files").unwrap(),
        UndoLandingOutcome::CommittedSince
    );
    assert_eq!(read(root, "payments-api.ts"), "export const api = 2;\n");
}

#[test]
fn undo_of_a_committed_fix_moves_the_branch_back_and_refuses_in_every_other_case() {
    let landed = clean_note_fix("undo-commit");
    let root = &landed.owner.root;
    let base = &landed.owner.base;
    let tip = integrate(root, "note", &landed.candidate, base).unwrap();
    assert_eq!(git_ok(root, &["rev-parse", "HEAD"]), tip);
    assert_eq!(landing(root, "note"), Some(LandingNow::Commit));

    write(root, "payments-api.ts", "export const api = 9;\n");
    assert_eq!(
        undo_landing(root, "note").unwrap(),
        UndoLandingOutcome::ChangedSince
    );
    write(root, "payments-api.ts", "export const api = 2;\n");

    git_ok(root, &["update-ref", "refs/remotes/origin/main", &tip]);
    assert_eq!(
        undo_landing(root, "note").unwrap(),
        UndoLandingOutcome::Online
    );
    assert_eq!(landing(root, "note"), None);
    git_ok(root, &["update-ref", "-d", "refs/remotes/origin/main"]);

    git_ok(root, &["checkout", "--quiet", "-b", "other"]);
    assert_eq!(
        undo_landing(root, "note").unwrap(),
        UndoLandingOutcome::OtherBranch
    );
    git_ok(root, &["checkout", "--quiet", "main"]);

    write(root, "ledger.ts", LOCAL_LEDGER);
    assert_eq!(
        undo_landing(root, "note").unwrap(),
        UndoLandingOutcome::Undone
    );
    assert_eq!(&git_ok(root, &["rev-parse", "HEAD"]), base);
    assert_eq!(read(root, "payments-api.ts"), "export const api = 1;\n");
    assert_eq!(read(root, "ledger.ts"), LOCAL_LEDGER);
    assert_eq!(status(root), "M ledger.ts");
}

#[test]
fn undo_of_a_committed_fix_refuses_under_a_later_commit() {
    let landed = clean_note_fix("undo-buried");
    let root = &landed.owner.root;
    integrate(root, "note", &landed.candidate, &landed.owner.base).unwrap();
    git_ok(
        root,
        &["commit", "--no-verify", "--allow-empty", "-m", "later"],
    );
    let head = git_ok(root, &["rev-parse", "HEAD"]);

    assert_eq!(
        undo_landing(root, "note").unwrap(),
        UndoLandingOutcome::Buried
    );
    assert_eq!(git_ok(root, &["rev-parse", "HEAD"]), head);
}

#[test]
fn a_second_accept_of_a_committed_fix_answers_the_same_commit() {
    let landed = clean_note_fix("commit-replay");
    let root = &landed.owner.root;
    let first = integrate(root, "note", &landed.candidate, &landed.owner.base).unwrap();
    let second = integrate(root, "note", &landed.candidate, &landed.owner.base).unwrap();

    assert_eq!(first, second);
    assert_eq!(
        git_ok(root, &["rev-list", "--count", "HEAD"]),
        "2",
        "the fix was committed twice"
    );
}

#[test]
fn undo_of_a_commit_can_be_repeated_and_never_takes_out_a_second_one() {
    let landed = clean_note_fix("undo-twice");
    let root = &landed.owner.root;
    integrate(root, "note", &landed.candidate, &landed.owner.base).unwrap();
    assert_eq!(
        undo_landing(root, "note").unwrap(),
        UndoLandingOutcome::Undone
    );
    git_ok(
        root,
        &["commit", "--no-verify", "--allow-empty", "-m", "after"],
    );
    let head = git_ok(root, &["rev-parse", "HEAD"]);

    assert_eq!(landing(root, "note"), Some(LandingNow::Commit));
    assert_eq!(
        undo_landing(root, "note").unwrap(),
        UndoLandingOutcome::Undone
    );
    assert_eq!(git_ok(root, &["rev-parse", "HEAD"]), head);
}

#[test]
fn a_fix_lands_signed_for_a_person_who_signs() {
    let landed = clean_note_fix("landing-signed");
    let root = &landed.owner.root;
    sign_with_a_key_of_the_test(root);

    let made = integrate_with(root, "note", &landed.candidate, &landed.owner.base, false).unwrap();

    assert_eq!(made.landing, IntegrationLanding::Commits);
    assert_eq!(made.not_signed, None);
    assert!(git_ok(root, &["cat-file", "commit", "HEAD"]).contains(SIGNATURE));
}

#[test]
fn a_fix_that_cannot_be_signed_stays_in_the_folder_with_the_reason() {
    let landed = clean_note_fix("landing-unsigned");
    let root = &landed.owner.root;
    sign_with_a_missing_key(root);

    let made = integrate_with(root, "note", &landed.candidate, &landed.owner.base, false).unwrap();

    assert_eq!(made.landing, IntegrationLanding::WorkingTree);
    assert!(made.not_signed.is_some_and(|reason| !reason.is_empty()));
    assert_eq!(git_ok(root, &["rev-parse", "HEAD"]), landed.owner.base);
    assert_eq!(read(root, "payments-api.ts"), "export const api = 2;\n");
}
