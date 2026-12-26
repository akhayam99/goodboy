use super::{change_facts, PresentText};
use crate::worktree::git::git;
use std::path::{Path, PathBuf};

fn keeps_change(repo: &Path, path: &Path) -> bool {
    change_facts(repo, path, false).is_kept
}

fn commit(repo: &Path) {
    git(repo, &["add", "."]).unwrap();
    git(
        repo,
        &[
            "-c",
            "user.name=t",
            "-c",
            "user.email=t@example.com",
            "-c",
            "commit.gpgsign=false",
            "commit",
            "-m",
            "a",
        ],
    )
    .unwrap();
}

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

#[test]
fn a_whole_file_is_kept_only_when_git_has_the_text_it_replaces() {
    let (_, repo) = repository("replaced");
    let replaced = |path: &str| change_facts(&repo, Path::new(path), true);
    assert!(!replaced("src/refund.ts").is_kept);
    commit(&repo);
    let facts = replaced("src/refund.ts");
    assert!(facts.is_kept);
    assert_eq!(facts.present, PresentText::Text("x\n".to_string()));
    std::fs::write(repo.join("src/refund.ts"), "not saved\n").unwrap();
    let facts = replaced("src/refund.ts");
    assert!(!facts.is_kept);
    assert_eq!(facts.present, PresentText::Text("not saved\n".to_string()));
    write(&repo, "plan.md");
    assert!(!replaced("plan.md").is_kept);
    assert!(keeps_change(&repo, Path::new("plan.md")));
    let facts = replaced("src/new.ts");
    assert!(facts.is_kept);
    assert_eq!(facts.present, PresentText::None);
}

#[test]
fn a_text_that_may_be_a_secret_or_is_outside_is_never_read() {
    let (root, repo) = repository("secret");
    write(&repo, ".env");
    write(&root, "notes.md");
    for path in [repo.join(".env"), root.join("notes.md")] {
        assert_eq!(
            change_facts(&repo, &path, true).present,
            PresentText::Unread
        );
    }
    std::fs::write(repo.join("big.txt"), "x".repeat(300 * 1024)).unwrap();
    assert_eq!(
        change_facts(&repo, Path::new("big.txt"), true).present,
        PresentText::Unread
    );
}

#[test]
fn a_file_of_a_repository_or_submodule_inside_is_not_kept() {
    let (_, repo) = repository("nested");
    write(&repo, "vendor/relay/a.ts");
    assert!(keeps_change(&repo, Path::new("vendor/relay/a.ts")));
    let inner = repo.join("vendor/relay");
    git(&inner, &["init", "-b", "main"]).unwrap();
    assert!(!keeps_change(&repo, Path::new("vendor/relay/a.ts")));
    assert!(!keeps_change(&repo, Path::new("vendor/relay/new/b.ts")));
    commit(&inner);
    git(&repo, &["add", "vendor/relay"]).unwrap();
    assert!(!keeps_change(&repo, Path::new("vendor/relay/a.ts")));
    assert!(keeps_change(&repo, Path::new("vendor/other.ts")));
}

#[test]
fn a_file_that_acts_by_itself_is_not_kept() {
    let (_, repo) = repository("acts");
    write(&repo, "tools/hooks/pre-commit");
    assert!(keeps_change(&repo, Path::new("tools/hooks/pre-commit")));
    git(&repo, &["config", "core.hooksPath", "tools/hooks"]).unwrap();
    for path in [
        "tools/hooks/pre-commit",
        ".claude/settings.json",
        ".mcp.json",
        ".github/workflows/ci.yml",
    ] {
        assert!(!keeps_change(&repo, Path::new(path)), "{path}");
    }
}

#[test]
fn a_text_git_does_not_have_is_told_apart_for_every_change() {
    let (_, repo) = repository("saved");
    let edited = |path: &str| change_facts(&repo, Path::new(path), false);
    assert!(edited("src/refund.ts").is_kept);
    assert!(!edited("src/refund.ts").is_saved);
    commit(&repo);
    assert!(edited("src/refund.ts").is_saved);
    std::fs::write(repo.join("src/refund.ts"), "not saved\n").unwrap();
    assert!(!edited("src/refund.ts").is_saved);
    assert!(edited("src/new.ts").is_saved);
}

#[test]
fn the_first_hook_of_a_folder_that_is_set_and_not_there_yet_acts_by_itself() {
    let (_, repo) = repository("new-hooks");
    git(&repo, &["config", "core.hooksPath", "tools/hooks"]).unwrap();
    assert!(!keeps_change(&repo, Path::new("tools/hooks/pre-commit")));
    assert!(!keeps_change(&repo, Path::new("Tools/Hooks/pre-commit")));
    assert!(keeps_change(&repo, Path::new("tools/hooks-old/pre-commit")));
}

#[cfg(unix)]
#[test]
fn the_file_such_a_path_links_to_acts_by_itself() {
    use std::os::unix::fs::symlink;
    let (_, repo) = repository("links");
    write(&repo, "config/claude.json");
    write(&repo, "config/other.json");
    write(&repo, "scripts/pre-commit");
    write(&repo, "shared/after.sh");
    write(&repo, "agents/settings.json");
    std::fs::create_dir_all(repo.join(".claude")).unwrap();
    std::fs::create_dir_all(repo.join(".git/hooks")).unwrap();
    symlink("../config/claude.json", repo.join(".claude/settings.json")).unwrap();
    symlink("../shared", repo.join(".claude/hooks")).unwrap();
    symlink("agents", repo.join(".codex")).unwrap();
    symlink(
        "../../scripts/pre-commit",
        repo.join(".git/hooks/pre-commit"),
    )
    .unwrap();
    for path in [
        "config/claude.json",
        "shared/after.sh",
        "shared/new.sh",
        "agents/settings.json",
        "scripts/pre-commit",
        ".claude/settings.json",
    ] {
        assert!(!keeps_change(&repo, Path::new(path)), "{path}");
    }
    assert!(keeps_change(&repo, Path::new("config/other.json")));
}

#[test]
fn a_name_the_disk_reads_as_such_a_file_acts_by_itself() {
    let (_, repo) = repository("folding");
    for path in [
        ".mcp.j\u{17f}on",
        ".hu\u{17f}ky/pre-commit",
        ".hus\u{212a}y/pre-push",
        ".MCP.JSON",
        "./.claude//settings.json",
    ] {
        assert!(!keeps_change(&repo, Path::new(path)), "{path}");
    }
    assert!(keeps_change(&repo, Path::new("docs/città.md")));
}
