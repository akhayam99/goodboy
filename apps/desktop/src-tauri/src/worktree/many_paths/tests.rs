use super::*;
use crate::worktree::git::{git, git_argv_log};
use std::path::PathBuf;

fn repo(name: &str) -> PathBuf {
    let dir = std::env::temp_dir().join(format!("goodboy-many-{name}-{}", crate::util::uuid_v4()));
    std::fs::create_dir_all(dir.join("src")).unwrap();
    for args in [
        &["init", "-q", "-b", "main"][..],
        &["config", "user.name", "Harborline"],
        &["config", "user.email", "dev@harborline.test"],
        &["config", "commit.gpgsign", "false"],
        &["config", "core.autocrlf", "false"],
    ] {
        git(&dir, args).unwrap();
    }
    dir
}

fn commit_all(dir: &Path) {
    git(dir, &["add", "-A"]).unwrap();
    git(dir, &["commit", "-q", "-m", "files"]).unwrap();
}

fn hash_alone(dir: &Path, path: &str) -> String {
    git(dir, &["hash-object", "--", path])
        .unwrap()
        .trim()
        .to_string()
}

#[test]
fn every_file_gets_the_hash_git_gives_it_alone() {
    let dir = repo("hashes");
    std::fs::write(dir.join(".gitattributes"), "*.txt text eol=lf\n").unwrap();
    let names = ["src/a b.ts", "src/citt\u{e0}.ts", "src/lines.txt", "- x.ts"];
    for name in names {
        std::fs::write(dir.join(name), format!("{name}\r\n")).unwrap();
    }

    git_argv_log::reset();
    let found = hashes_of(&dir, &names);

    assert_eq!(git_argv_log::recorded().len(), 1);
    for name in names {
        assert_eq!(found[name], hash_alone(&dir, name), "{name}");
    }
    std::fs::remove_dir_all(dir).unwrap();
}

#[cfg(unix)]
#[test]
fn a_name_with_a_quote_or_a_line_break_is_read_whole() {
    let dir = repo("odd-names");
    let names = ["\"quoted\" \\.ts", "two\nlines.ts", "ends\r", "plain.ts"];
    for name in names {
        std::fs::write(dir.join(name), name).unwrap();
    }

    let found = hashes_of(&dir, &names);

    for name in names {
        assert_eq!(found[name], hash_alone(&dir, name), "{name:?}");
    }
    std::fs::remove_dir_all(dir).unwrap();
}

#[cfg(unix)]
#[test]
fn a_file_that_cannot_be_read_takes_nothing_from_the_others() {
    use std::os::unix::fs::PermissionsExt;
    let dir = repo("locked");
    let names = ["src/0.ts", "src/1.ts", "src/2.ts", "src/3.ts"];
    for name in names {
        std::fs::write(dir.join(name), "one\n").unwrap();
    }
    commit_all(&dir);
    for name in names {
        std::fs::write(dir.join(name), "one\ntwo\n").unwrap();
    }
    let locked = dir.join("src/1.ts");
    std::fs::set_permissions(&locked, std::fs::Permissions::from_mode(0o000)).unwrap();
    if std::fs::read(&locked).is_ok() {
        return;
    }

    let hashes = hashes_of(&dir, &names);
    let counts = counts_since(&dir, "HEAD", &names);

    for name in ["src/0.ts", "src/2.ts", "src/3.ts"] {
        assert_eq!(hashes[name], hash_alone(&dir, name), "{name}");
        assert_eq!(counts[name], Some((1, 0)), "{name}");
    }
    assert!(!hashes.contains_key("src/1.ts"));
    assert_eq!(counts.get("src/1.ts"), None);
    std::fs::remove_dir_all(dir).unwrap();
}

#[test]
fn a_folder_that_became_a_file_was_there_before_and_so_were_its_files() {
    let dir = repo("folder-to-file");
    std::fs::create_dir_all(dir.join("notes")).unwrap();
    std::fs::write(dir.join("notes/a.md"), "one\n").unwrap();
    std::fs::write(dir.join("src/[draft] a.ts"), "one\n").unwrap();
    commit_all(&dir);

    let found = held_by(
        &dir,
        "HEAD",
        &["notes", "notes/a.md", "notes/b.md", "src/[draft] a.ts"],
    );

    for name in ["notes", "notes/a.md", "src/[draft] a.ts"] {
        assert!(found.contains(name), "{name}");
    }
    assert!(!found.contains("notes/b.md"));
    std::fs::remove_dir_all(dir).unwrap();
}
