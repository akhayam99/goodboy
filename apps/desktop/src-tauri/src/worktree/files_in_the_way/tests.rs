use super::{files_in_the_way, files_in_the_way_sentence};

fn names(count: usize) -> Vec<String> {
    (1..=count).map(|at| format!("file-{at}.txt")).collect()
}

#[test]
fn reads_the_changed_and_the_untracked_files_git_names() {
    let stderr = "error: Your local changes to the following files would be overwritten by merge:\n\tsrc/ledger export.ts\n\tsrc/totals.ts\nPlease commit your changes or stash them before you merge.\nerror: The following untracked working tree files would be overwritten by merge:\n\tnotes.md\nPlease move or remove them before you merge.\nAborting\n";

    assert_eq!(
        files_in_the_way(stderr),
        vec!["src/ledger export.ts", "src/totals.ts", "notes.md"]
    );
}

#[test]
fn reads_the_untracked_file_a_deletion_would_remove() {
    let stderr = "error: The following untracked working tree files would be removed by merge:\n\tgone.txt\nPlease move or remove them before you merge.\nAborting\n";

    assert_eq!(files_in_the_way(stderr), vec!["gone.txt"]);
}

#[test]
fn names_no_file_for_another_refusal() {
    assert!(files_in_the_way("fatal: Not possible to fast-forward, aborting.\n").is_empty());
    assert!(files_in_the_way("hint: diverged\n\tgit merge --no-ff\n").is_empty());
}

#[test]
fn names_three_files_and_counts_the_rest() {
    assert_eq!(
        files_in_the_way_sentence(&names(1)),
        "The new commits also change file-1.txt. Commit or move your copy, then pull again."
    );
    assert_eq!(
        files_in_the_way_sentence(&names(3)),
        "The new commits also change file-1.txt, file-2.txt, file-3.txt. Commit or move your copies, then pull again."
    );
    assert_eq!(
        files_in_the_way_sentence(&names(5)),
        "The new commits also change file-1.txt, file-2.txt, file-3.txt and 2 more. Commit or move your copies, then pull again."
    );
}
