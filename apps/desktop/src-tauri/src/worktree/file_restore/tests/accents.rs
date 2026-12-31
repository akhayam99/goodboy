use super::*;
use crate::util::path_spelling::does_the_disk_join_accents;

const JOINED: &str = "Citt\u{e0}.md";
const APART: &str = "Citta\u{300}.md";
const JOINED_CAPITALS: &str = "CITT\u{c0}.md";
const APART_CAPITALS: &str = "CITTA\u{300}.md";

fn tracked(name: &str) -> Option<PathBuf> {
    let root = repo(name);
    if !does_the_disk_join_accents(&root) {
        std::fs::remove_dir_all(root).unwrap();
        return None;
    }
    std::fs::write(root.join(JOINED), "main\n").unwrap();
    git_ok(&root, &["add", "."]);
    git_ok(&root, &["commit", "--quiet", "-m", "a city"]);
    git_ok(&root, &["branch", "-f", "main", "HEAD"]);
    Some(root)
}

fn saved_by_a_program(root: &Path, name: &str, text: &str) {
    if root.join(name).exists() {
        std::fs::remove_file(root.join(name)).unwrap();
    }
    std::fs::write(root.join(name), text).unwrap();
}

fn cities_in(root: &Path) -> Vec<String> {
    names_in(root)
        .into_iter()
        .filter(|name| name != "ledger.ts")
        .collect()
}

#[test]
fn a_tracked_file_saved_with_its_accent_apart_comes_back_and_undo_gives_the_text_again() {
    let Some(root) = tracked("accent-tracked") else {
        return;
    };
    saved_by_a_program(&root, APART, "not committed\n");
    assert_eq!(
        git_ok(&root, &["diff", "--name-only", "-z"]),
        format!("{JOINED}\0")
    );

    let done = restore(&root, JOINED);

    assert_eq!(read(&root, JOINED), "main\n");
    put_back(&root, JOINED, done);
    assert_eq!(read(&root, JOINED), "not committed\n");
    assert_eq!(cities_in(&root), [APART]);
    std::fs::remove_dir_all(root).unwrap();
}

#[test]
fn an_accent_written_apart_is_no_change_of_its_own() {
    let Some(root) = tracked("accent-same") else {
        return;
    };
    saved_by_a_program(&root, APART, "main\n");

    assert_eq!(restore(&root, JOINED), FileRestoreOutcome::SameAlready);
    std::fs::remove_dir_all(root).unwrap();
}

#[test]
fn a_new_file_with_its_accent_apart_is_taken_away_and_undo_brings_it_back() {
    let Some(root) = tracked("accent-new") else {
        return;
    };
    let new = "caff\u{e8}.md";
    saved_by_a_program(&root, "caffe\u{300}.md", "draft\n");

    let done = restore(&root, new);

    assert!(!root.join(new).exists());
    put_back(&root, new, done);
    assert_eq!(read(&root, new), "draft\n");
    assert!(cities_in(&root).contains(&"caffe\u{300}.md".to_string()));
    std::fs::remove_dir_all(root).unwrap();
}

#[test]
fn a_file_renamed_by_case_with_its_accent_apart_comes_back_from_either_name() {
    for (name, asked) in [("old", JOINED), ("new", JOINED_CAPITALS)] {
        let Some(root) = tracked(&format!("accent-case-{name}")) else {
            return;
        };
        if !does_the_disk_ignore_case(&root) {
            return;
        }
        git_ok(&root, &["mv", "--force", JOINED, JOINED_CAPITALS]);
        git_ok(&root, &["commit", "--quiet", "-m", "a new name"]);
        saved_by_a_program(&root, APART_CAPITALS, "not committed\n");

        let done = restore(&root, asked);

        assert_eq!(cities_in(&root), [JOINED], "{name}");
        assert_eq!(read(&root, JOINED), "main\n", "{name}");
        put_back(&root, asked, done);
        assert_eq!(cities_in(&root), [APART_CAPITALS], "{name}");
        assert_eq!(read(&root, JOINED), "not committed\n", "{name}");
        std::fs::remove_dir_all(root).unwrap();
    }
}

#[test]
fn a_file_the_repository_itself_keeps_with_its_accent_apart_is_never_taken_away() {
    let Some(root) = tracked("accent-repository") else {
        return;
    };
    let apart = "caffe\u{300}.md";
    std::fs::write(root.join(apart), "main\n").unwrap();
    git_ok(
        &root,
        &["-c", "core.precomposeunicode=false", "add", "--", apart],
    );
    git_ok(&root, &["commit", "--quiet", "-m", "a drink"]);
    git_ok(&root, &["branch", "-f", "main", "HEAD"]);

    for asked in ["caff\u{e8}.md", apart] {
        assert_eq!(
            restore(&root, asked),
            FileRestoreOutcome::SameAlready,
            "{asked:?}"
        );
        std::fs::write(root.join(apart), "edited\n").unwrap();
        let done = restore(&root, asked);
        assert_eq!(read(&root, apart), "main\n");
        put_back(&root, asked, done);
        assert_eq!(read(&root, apart), "edited\n");
        std::fs::write(root.join(apart), "main\n").unwrap();
    }
    std::fs::remove_dir_all(root).unwrap();
}
