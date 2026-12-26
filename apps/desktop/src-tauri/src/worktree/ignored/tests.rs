use super::{ignored_files_at_risk, ignored_files_at_risk_with};
use crate::worktree::error::WorktreeError;
use crate::worktree::git::git;
use std::path::{Path, PathBuf};

const IGNORES: &str =
    "node_modules/\ndist/\ntarget/\nvendor/*\n.cache/\n*.tsbuildinfo\n.env*\n*.db\nlocal/\n.goodboy/\nnext-env.d.ts\ngenerated/\n";

fn git_ok(cwd: &Path, args: &[&str]) {
    git(cwd, args).unwrap_or_else(|error| panic!("git {} failed: {error}", args.join(" ")));
}

fn write(root: &Path, relative: &str, content: &str) {
    let path = root.join(relative);
    std::fs::create_dir_all(path.parent().unwrap()).unwrap();
    std::fs::write(path, content).unwrap();
}

fn repo_with_worktree(name: &str) -> (PathBuf, PathBuf) {
    let root = std::env::temp_dir().join(format!(
        "goodboy-ignored-{name}-{}-{}",
        std::process::id(),
        std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .unwrap()
            .as_nanos()
    ));
    let main = root.join("ledger-core");
    std::fs::create_dir_all(&main).unwrap();
    git_ok(&main, &["init", "-b", "main"]);
    git_ok(&main, &["config", "user.email", "test@example.com"]);
    git_ok(&main, &["config", "user.name", "test"]);
    write(&main, ".gitignore", IGNORES);
    write(&main, "packages/api/index.ts", "export {};\n");
    git_ok(&main, &["add", "."]);
    git_ok(&main, &["commit", "-m", "base"]);
    let worktree = root.join("fx-rates");
    git_ok(
        &main,
        &["worktree", "add", "-b", "fx", worktree.to_str().unwrap()],
    );
    (main, worktree)
}

fn at_risk(folder: &Path) -> Vec<String> {
    let found = ignored_files_at_risk(folder).unwrap();
    assert_eq!(found.count as usize, found.samples.len());
    found.samples
}

#[test]
fn rebuilt_folders_and_caches_are_no_risk_at_any_depth() {
    let (_, worktree) = repo_with_worktree("rebuilt");
    for relative in [
        "node_modules/dep/index.js",
        "packages/api/node_modules/dep/index.js",
        "packages/api/dist/index.js",
        "packages/api/target/debug/app",
        "packages/api/tsconfig.tsbuildinfo",
        "vendor/autoload.php",
        ".cache/entry",
        "apps/web/next-env.d.ts",
        "packages/api/generated/client.ts",
    ] {
        write(&worktree, relative, "x");
    }

    assert!(at_risk(&worktree).is_empty());
}

#[test]
fn a_file_of_the_user_is_a_risk_and_is_named_once() {
    let (_, worktree) = repo_with_worktree("own");
    write(&worktree, ".env.local", "TOKEN=1\n");
    write(&worktree, "config/dev.db", "rows");
    write(&worktree, "vendor/.env", "TOKEN=1\n");

    assert_eq!(
        at_risk(&worktree),
        vec![".env.local", "vendor/.env", "config/dev.db"]
    );
}

#[test]
fn a_file_of_the_user_in_a_build_folder_of_the_project_is_a_risk() {
    let (_, worktree) = repo_with_worktree("project-build");
    write(&worktree, "tools/build/index.ts", "export {};\n");
    git_ok(&worktree, &["add", "tools"]);
    write(&worktree, "tools/build/local.db", "rows");
    write(&worktree, "tools/build/local/rates.json", "{}");
    write(&worktree, "out/rows.db", "rows");

    assert_eq!(
        at_risk(&worktree),
        vec!["out/rows.db", "tools/build/local/", "tools/build/local.db"]
    );
}

#[test]
fn an_identical_copy_of_the_main_checkout_is_no_risk_until_it_changes() {
    let (main, worktree) = repo_with_worktree("copy");
    for root in [&main, &worktree] {
        write(root, ".env", "TOKEN=1\n");
        write(root, "local/settings/dev.json", "{}");
    }
    assert!(at_risk(&worktree).is_empty());

    write(&worktree, ".env", "TOKEN=2\n");
    write(&worktree, "local/settings/mine.json", "{}");

    assert_eq!(at_risk(&worktree), vec![".env", "local/"]);
}

#[test]
fn a_copy_too_large_to_compare_stays_a_risk() {
    let (main, worktree) = repo_with_worktree("large");
    let content = "x".repeat(10 * 1024 * 1024 + 1);
    write(&main, "rows.db", &content);
    write(&worktree, "rows.db", &content);

    assert_eq!(at_risk(&worktree), vec!["rows.db"]);
}

#[test]
fn the_main_checkout_is_never_compared_with_itself() {
    let (main, _) = repo_with_worktree("main");
    write(&main, ".env", "TOKEN=1\n");

    assert_eq!(at_risk(&main), vec![".env"]);
}

#[test]
fn an_empty_ignored_folder_and_the_attachments_of_goodboy_are_no_risk() {
    let (_, worktree) = repo_with_worktree("empty");
    std::fs::create_dir_all(worktree.join("local")).unwrap();
    write(&worktree, ".goodboy/attachments/shot.png", "png");
    assert!(at_risk(&worktree).is_empty());

    write(&worktree, ".goodboy/worktrees/other/notes.txt", "mine");

    assert_eq!(at_risk(&worktree), vec![".goodboy/"]);
}

#[test]
fn an_ignore_rule_for_the_attachments_alone_is_no_risk() {
    let (main, worktree) = repo_with_worktree("attachments");
    let ignores = IGNORES.replace(".goodboy/\n", ".goodboy/attachments/\n");
    write(&main, ".gitignore", &ignores);
    write(&worktree, ".gitignore", &ignores);
    write(&worktree, ".goodboy/attachments/shot.png", "png");

    assert!(at_risk(&worktree).is_empty());
}

#[test]
fn a_failed_listing_is_unknown_and_never_reads_as_none() {
    let (_, worktree) = repo_with_worktree("unread");

    let found = ignored_files_at_risk_with(&worktree, &mut |_, _| {
        Err(WorktreeError::Git {
            message: "index file corrupt".to_string(),
        })
    });

    assert!(found.is_none());
}

#[test]
fn a_tool_folder_git_lists_file_by_file_is_no_risk() {
    let (_, worktree) = repo_with_worktree("file-by-file");
    write(
        &worktree,
        ".gitignore",
        &format!("{IGNORES}*.log\n.turbo/*\n.next/*\n.vite/*\n"),
    );
    write(&worktree, ".husky/_/.gitignore", "*\n");
    for relative in [
        ".turbo/turbo-build.log",
        "packages/api/.turbo/turbo-lint$colon$css.log",
        "packages/api/.turbo/preferences/tui.json",
        "apps/web/.next/trace",
        "apps/web/.next/server/app.js",
        "apps/web/.vite/deps/react.js",
        ".husky/_/pre-commit",
        "apps/web/.husky/_/husky.sh",
    ] {
        write(&worktree, relative, "x");
    }

    assert_eq!(at_risk(&worktree), Vec::<String>::new());
}

#[test]
fn a_file_of_the_user_next_to_a_tool_folder_is_still_a_risk() {
    let (_, worktree) = repo_with_worktree("beside-tools");
    write(
        &worktree,
        ".gitignore",
        &format!("{IGNORES}*.log\n.turbo/*\n_/\n"),
    );
    write(&worktree, ".turbo/turbo-build.log", "x");
    write(&worktree, ".turbo/.env.local", "TOKEN=1\n");
    write(&worktree, "notes.log", "x");
    write(&worktree, "scripts/_/rates.json", "{}");

    assert_eq!(
        at_risk(&worktree),
        vec!["notes.log", "scripts/_/", ".turbo/.env.local"]
    );
}
