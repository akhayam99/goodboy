use super::keeps_change;
use crate::worktree::git::git;
use std::path::{Path, PathBuf};

fn write(root: &Path, relative: &str) {
    let path = root.join(relative);
    std::fs::create_dir_all(path.parent().unwrap()).unwrap();
    std::fs::write(path, "x\n").unwrap();
}

fn folder(name: &str) -> PathBuf {
    let root = std::env::temp_dir().join(format!(
        "goodboy-keeps-{name}-{}-{}",
        std::process::id(),
        std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .unwrap()
            .as_nanos()
    ));
    std::fs::create_dir_all(root.join("ledger-core")).unwrap();
    root
}

fn repository(name: &str) -> (PathBuf, PathBuf) {
    let root = folder(name);
    let repo = root.join("ledger-core");
    git(&repo, &["init", "-b", "main"]).unwrap();
    std::fs::write(repo.join(".gitignore"), ".env*\nlocal/\n").unwrap();
    write(&repo, "src/refund.ts");
    (root, repo)
}

#[test]
fn a_file_git_sees_is_kept_new_or_old_relative_or_whole() {
    let (_, repo) = repository("seen");
    assert!(keeps_change(&repo, Path::new("src/refund.ts")));
    assert!(keeps_change(&repo, &repo.join("src/refund.ts")));
    assert!(keeps_change(&repo, &repo.join("src/new/credit.ts")));
}

#[test]
fn a_file_git_ignores_or_owns_is_not_kept() {
    let (_, repo) = repository("ignored");
    for path in [
        ".env",
        ".env.local",
        "local/notes.md",
        ".git/hooks/pre-commit",
        ".GIT/config",
    ] {
        assert!(!keeps_change(&repo, &repo.join(path)), "{path}");
    }
}

#[test]
fn a_file_outside_the_folder_is_not_kept_whatever_way_it_is_reached() {
    let (root, repo) = repository("outside");
    write(&root, "ledger-core-old/a.ts");
    assert!(!keeps_change(&repo, &root.join("ledger-core-old/a.ts")));
    assert!(!keeps_change(&repo, &repo.join("../ledger-core-old/a.ts")));
    assert!(!keeps_change(&repo, &repo));
    #[cfg(unix)]
    {
        std::os::unix::fs::symlink(root.join("ledger-core-old"), repo.join("link")).unwrap();
        std::os::unix::fs::symlink(root.join("nowhere"), repo.join("broken")).unwrap();
        assert!(!keeps_change(&repo, &repo.join("link/a.ts")));
        assert!(!keeps_change(&repo, &repo.join("link/new.ts")));
        assert!(!keeps_change(&repo, &repo.join("broken")));
    }
}

#[test]
fn a_folder_with_no_repository_keeps_nothing() {
    let root = folder("plain");
    let plain = root.join("ledger-core");
    write(&plain, "a.ts");
    assert!(!keeps_change(&plain, &plain.join("a.ts")));
}
