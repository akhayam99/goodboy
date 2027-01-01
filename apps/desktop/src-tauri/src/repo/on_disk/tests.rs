use std::path::{Path, PathBuf};

use super::{is_plain_line, read, RepoOnDisk};
use crate::proc::git::Git;
use crate::proc::ownership::is_owned_by_this_user;

struct Folder(PathBuf);

impl Folder {
    fn new(name: &str) -> Self {
        let root =
            std::env::temp_dir().join(format!("goodboy-on-disk-{name}-{}", std::process::id()));
        std::fs::create_dir_all(&root).unwrap();
        Self(crate::util::native_path::canonicalize(&root).unwrap())
    }

    fn repo(&self, name: &str) -> PathBuf {
        let path = self.0.join(name);
        std::fs::create_dir_all(&path).unwrap();
        git(&path, &["init", "-b", "main"]);
        git(&path, &["config", "user.name", "Harborline Test"]);
        git(&path, &["config", "user.email", "test@example.com"]);
        git(&path, &["config", "commit.gpgsign", "false"]);
        git(&path, &["commit", "--allow-empty", "-m", "start"]);
        path
    }
}

impl Drop for Folder {
    fn drop(&mut self) {
        let _ = std::fs::remove_dir_all(&self.0);
    }
}

fn git(cwd: &Path, args: &[&str]) -> Option<String> {
    let output = Git::new().cwd(cwd).args(args).output().unwrap();
    output
        .status
        .success()
        .then(|| String::from_utf8(output.stdout).unwrap().trim().to_string())
        .filter(|text| !text.is_empty())
}

fn told_by_git(root: &Path) -> RepoOnDisk {
    let branch = git(root, &["symbolic-ref", "--quiet", "--short", "HEAD"]);
    let origin = git(root, &["symbolic-ref", "refs/remotes/origin/HEAD"])
        .and_then(|name| Some(name.strip_prefix("refs/remotes/origin/")?.to_string()));
    RepoOnDisk {
        has_commit: git(root, &["rev-parse", "--verify", "HEAD"]).is_some(),
        default_branch: origin.or_else(|| branch.clone()),
        branch,
    }
}

fn assert_reads_like_git(root: &Path) {
    let expected = is_owned_by_this_user(root).then(|| told_by_git(root));
    assert_eq!(read(root), expected, "{}", root.display());
}

#[test]
fn reads_what_git_says_about_ordinary_checkouts() {
    let folder = Folder::new("ordinary");
    let ledger = folder.repo("ledger-core");
    assert_reads_like_git(&ledger);

    git(&ledger, &["checkout", "-b", "ak/round-totals"]);
    assert_reads_like_git(&ledger);

    git(&ledger, &["pack-refs", "--all"]);
    assert_reads_like_git(&ledger);

    git(
        &ledger,
        &["update-ref", "refs/remotes/origin/trunk", "HEAD"],
    );
    git(
        &ledger,
        &[
            "symbolic-ref",
            "refs/remotes/origin/HEAD",
            "refs/remotes/origin/trunk",
        ],
    );
    assert_reads_like_git(&ledger);

    git(&ledger, &["checkout", "--detach"]);
    assert_reads_like_git(&ledger);
}

#[test]
fn reads_what_git_says_before_the_first_commit() {
    let folder = Folder::new("unborn");
    let path = folder.0.join("notify-relay");
    std::fs::create_dir_all(&path).unwrap();
    git(&path, &["init", "-b", "trunk"]);

    assert_reads_like_git(&path);
}

#[test]
fn reads_what_git_says_about_a_linked_worktree() {
    let folder = Folder::new("linked");
    let main = folder.repo("payments-api");
    let linked = folder.0.join("payments-api-fix");
    git(
        &main,
        &["worktree", "add", "-b", "ak/fix", linked.to_str().unwrap()],
    );

    assert!(linked.join(".git").is_file());
    assert_reads_like_git(&linked);
}

#[test]
fn leaves_every_odd_folder_to_git() {
    let folder = Folder::new("odd");
    let main = folder.repo("ledger-core");

    let bare = folder.0.join("ledger-core.git");
    git(&folder.0, &["init", "--bare", bare.to_str().unwrap()]);

    let holder = folder.0.join("bare-holder");
    std::fs::create_dir_all(&holder).unwrap();
    git(
        &holder,
        &["init", "--bare", holder.join(".git").to_str().unwrap()],
    );

    let apart = folder.0.join("apart");
    let elsewhere = folder.0.join("elsewhere");
    git(
        &folder.0,
        &[
            "init",
            "--separate-git-dir",
            elsewhere.to_str().unwrap(),
            apart.to_str().unwrap(),
        ],
    );

    git(
        &main,
        &[
            "-c",
            "protocol.file.allow=always",
            "submodule",
            "add",
            folder.repo("notify-relay").to_str().unwrap(),
            "relay",
        ],
    );

    let empty = folder.0.join("empty");
    std::fs::create_dir_all(empty.join(".git")).unwrap();

    let moved = folder.repo("moved");
    git(&moved, &["config", "core.worktree", "../elsewhere-tree"]);

    let included = folder.repo("included");
    git(&included, &["config", "include.path", "more"]);

    let lost = folder.0.join("lost");
    std::fs::create_dir_all(&lost).unwrap();
    std::fs::write(lost.join(".git"), "gitdir: ../gone/.git\n").unwrap();

    assert!(main.join("relay/.git").is_file());
    for path in [
        &bare,
        &holder,
        &apart,
        &main.join("relay"),
        &empty,
        &moved,
        &included,
        &lost,
        &folder.0,
    ] {
        assert_eq!(read(path), None, "{}", path.display());
    }
}

#[test]
fn only_a_config_that_moves_nothing_is_plain() {
    for line in [
        "[core]",
        "\trepositoryformatversion = 0",
        "\tbare = false",
        "[branch \"worktree-notes\"]",
        "\turl = https://example.com/acme/ledger-core.git",
        "",
    ] {
        assert!(is_plain_line(line), "{line}");
    }
    for line in [
        "\tbare = true",
        "\tbare",
        "[core] bare = true",
        "\tWorkTree = ../other",
        "[core]worktree=/a]b",
        "\trepositoryformatversion = 1",
        "[extensions]",
        "[include]",
        "[includeIf \"gitdir:~/work/\"]",
    ] {
        assert!(!is_plain_line(line), "{line}");
    }
}
