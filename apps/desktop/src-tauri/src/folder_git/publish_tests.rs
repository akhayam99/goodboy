use std::path::{Path, PathBuf};

use super::plan::EntryKind;
use super::publish_commit::commit_all_blocking;
use super::publish_plan::{publish_plan_blocking, CommitAllArgs, CommitAllAuthor};
use super::tests::{acme_web, committed, git_out, temp_root, write};
use super::{FirstCommitPlan, FolderGitError, PlanEntry, PlanStart};

pub(super) fn harborline(name: &str) -> PathBuf {
    let root = temp_root(name);
    git_out(&root, &["init", "-q"]);
    git_out(&root, &["symbolic-ref", "HEAD", "refs/heads/main"]);
    git_out(&root, &["config", "user.name", "Dana Reyes"]);
    git_out(&root, &["config", "user.email", "dana@acme.dev"]);
    git_out(&root, &["config", "commit.gpgsign", "false"]);
    write(&root, "README.md", "# harborline");
    write(&root, "src/index.ts", "export {};");
    save(&root, "first");
    root
}

pub(super) fn save(root: &Path, message: &str) {
    git_out(root, &["add", "--all", "--force"]);
    git_out(root, &["commit", "-q", "-m", message]);
}

pub(super) fn head(root: &Path) -> String {
    git_out(root, &["rev-parse", "HEAD"])
}

pub(super) fn plan(root: &Path) -> FirstCommitPlan {
    publish_plan_blocking(&root.to_string_lossy()).unwrap().list
}

pub(super) fn row<'a>(plan: &'a FirstCommitPlan, key: &str) -> &'a PlanEntry {
    plan.entries.iter().find(|entry| entry.key == key).unwrap()
}

pub(super) fn args(root: &Path, include: &[&str], leave_out: &[&str]) -> CommitAllArgs {
    let owned = |keys: &[&str]| keys.iter().map(|key| (*key).to_string()).collect();
    CommitAllArgs {
        path: root.to_string_lossy().into_owned(),
        list_id: publish_plan_blocking(&root.to_string_lossy())
            .map(|plan| plan.list_id)
            .unwrap_or_default(),
        include: owned(include),
        leave_out: owned(leave_out),
        looked_at: Vec::new(),
        message: "Update harborline".to_string(),
        author: Some(CommitAllAuthor {
            name: "Dana Reyes".to_string(),
            email: "dana@acme.dev".to_string(),
        }),
    }
}

fn exclude(root: &Path) -> String {
    std::fs::read_to_string(root.join(".git/info/exclude")).unwrap_or_default()
}

#[test]
fn a_folder_without_git_shows_each_root_file_and_one_row_per_folder() {
    let root = acme_web("publish-no-git");

    let plan = plan(&root);

    assert_eq!(plan.start, PlanStart::NoGit);
    let going: Vec<(&str, u32, bool)> = plan
        .entries
        .iter()
        .filter(|entry| !entry.is_left_out)
        .map(|entry| (entry.key.as_str(), entry.files, entry.can_toggle))
        .collect();
    assert_eq!(
        going,
        [
            ("src/", 2, true),
            ("README.md", 1, true),
            ("package.json", 1, true),
            ("public/", 1, true),
        ]
    );
    assert!(!root.join(".git").exists());
    std::fs::remove_dir_all(root).unwrap();
}

#[test]
fn a_changed_tracked_file_goes_in() {
    let root = harborline("publish-changed");
    write(&root, "README.md", "# harborline, again");
    write(&root, "src/boats.ts", "export {};");
    write(&root, "ideas.md", "later");

    let seen = plan(&root);
    let refused = commit_all_blocking(&args(&root, &[], &["README.md"])).unwrap_err();
    let made = commit_all_blocking(&args(&root, &[], &[])).unwrap();

    assert_eq!(seen.start, PlanStart::Changes);
    let readme = row(&seen, "README.md");
    assert!(readme.is_changed && !readme.can_toggle);
    let src = row(&seen, "src/");
    assert_eq!(
        (src.files, src.is_changed, src.can_toggle),
        (2, true, false)
    );
    assert!(row(&seen, "ideas.md").can_toggle);
    assert!(matches!(refused, FolderGitError::UnknownEntry(_)));
    assert_eq!(made.made.files, 4);
    assert_eq!(
        git_out(&root, &["show", "HEAD:README.md"]),
        "# harborline, again"
    );
    assert_eq!(
        git_out(&root, &["log", "-1", "--format=%s by %an"]),
        "Update harborline by Dana Reyes"
    );
    std::fs::remove_dir_all(root).unwrap();
}

#[test]
fn a_left_out_file_is_named_only_in_exclude() {
    let root = harborline("publish-left-out");
    write(&root, "salaries [2026].md", "private");
    write(&root, "drafts/plan.md", "private");
    write(&root, "notes.md", "hello");
    git_out(&root, &["add", "salaries [2026].md"]);

    commit_all_blocking(&args(&root, &[], &["salaries [2026].md", "drafts/"])).unwrap();

    assert_eq!(committed(&root), ["README.md", "notes.md", "src/index.ts"]);
    let kept = exclude(&root);
    assert!(kept.contains("/salaries\\ \\[2026].md"));
    assert!(kept.contains("/drafts/"));
    assert!(!root.join(".gitignore").exists());
    assert_eq!(git_out(&root, &["status", "--porcelain"]), "");
    assert!(root.join("salaries [2026].md").exists());
    std::fs::remove_dir_all(root).unwrap();
}

#[test]
fn an_example_env_file_goes_online_and_never_stops_a_publish() {
    let root = harborline("publish-example");
    write(&root, ".env.example", "TOKEN=");
    write(&root, "app/.env.local.example", "TOKEN=");
    save(&root, "examples");
    write(&root, ".env.sample", "TOKEN=");
    write(&root, ".env", "TOKEN=northwind");

    let seen = plan(&root);
    commit_all_blocking(&args(&root, &[], &[])).unwrap();

    assert!(seen.secrets_in_history.is_empty());
    assert!(!row(&seen, ".env.sample").is_left_out);
    assert!(row(&seen, ".env").is_left_out);
    assert_eq!(
        committed(&root),
        [
            ".env.example",
            ".env.sample",
            ".gitignore",
            "README.md",
            "app/.env.local.example",
            "src/index.ts",
        ]
    );
    std::fs::remove_dir_all(root).unwrap();
}

#[test]
fn a_real_env_file_in_an_old_commit_still_stops_a_publish() {
    for name in [".env", ".env.local", ".env.production"] {
        let root = harborline("publish-real-env");
        write(&root, name, "TOKEN=northwind");
        save(&root, "oops");

        let refused = commit_all_blocking(&args(&root, &[], &[])).unwrap_err();

        assert_eq!(plan(&root).secrets_in_history, [name]);
        assert!(matches!(refused, FolderGitError::SecretInHistory(_)));
        std::fs::remove_dir_all(root).unwrap();
    }
}

#[test]
fn an_example_env_file_can_be_left_out_next_to_a_real_one() {
    let root = harborline("publish-example-out");
    write(&root, ".env", "TOKEN=northwind");
    write(&root, ".env.example", "TOKEN=");
    write(&root, "app/.env.example", "TOKEN=");

    commit_all_blocking(&args(&root, &[], &[".env.example"])).unwrap();

    assert_eq!(
        committed(&root),
        [
            ".gitignore",
            "README.md",
            "app/.env.example",
            "src/index.ts"
        ]
    );
    assert_eq!(git_out(&root, &["status", "--porcelain"]), "");
    std::fs::remove_dir_all(root).unwrap();
}

#[test]
fn a_file_the_person_ignores_never_goes_online_because_of_our_own_lines() {
    let root = harborline("publish-own-rules");
    write(&root, "src/credentials/form.ts", "export {};");
    write(
        &root,
        ".gitignore",
        "/app/.env.example\n.env.sample\n/src/credentials/\n",
    );
    save(&root, "own rules");
    write(&root, "src/credentials/dana.json", "{}");
    write(&root, "app/.env.example", "TOKEN=northwind");
    write(&root, ".env.sample", "TOKEN=northwind");
    write(&root, ".env.example", "TOKEN=");
    write(&root, ".env", "TOKEN=northwind");
    write(&root, "credentials", "northwind");

    commit_all_blocking(&args(&root, &[], &[])).unwrap();

    assert_eq!(
        committed(&root),
        [
            ".env.example",
            ".gitignore",
            "README.md",
            "src/credentials/form.ts",
            "src/index.ts"
        ]
    );
    std::fs::remove_dir_all(root).unwrap();
}

#[test]
fn a_new_folder_named_like_a_secret_goes_online_as_the_list_says() {
    let root = harborline("publish-secret-folder");
    write(&root, "src/credentials/form.ts", "export {};");
    write(&root, "credentials", "northwind");

    let seen = plan(&root);
    let made = commit_all_blocking(&args(&root, &[], &[])).unwrap();

    assert_eq!(row(&seen, "src/").files, 2);
    assert_eq!(made.made.files, 4);
    assert_eq!(
        committed(&root),
        [
            ".gitignore",
            "README.md",
            "src/credentials/form.ts",
            "src/index.ts"
        ]
    );
    std::fs::remove_dir_all(root).unwrap();
}

#[test]
fn a_secret_in_an_old_commit_stops_before_anything() {
    let root = harborline("publish-old-secret");
    write(&root, "config/.ENV", "TOKEN=northwind");
    save(&root, "oops");
    std::fs::remove_file(root.join("config/.ENV")).unwrap();
    save(&root, "take it back");
    write(&root, "notes.md", "hello");
    let before = head(&root);

    let seen = plan(&root);
    let refused = commit_all_blocking(&args(&root, &[], &[])).unwrap_err();

    assert_eq!(seen.secrets_in_history, ["config/.ENV"]);
    assert_eq!(
        refused.to_string(),
        "config/.ENV is in an earlier commit and would go online."
    );
    assert_eq!(head(&root), before);
    assert_eq!(git_out(&root, &["status", "--porcelain"]), "?? notes.md");
    std::fs::remove_dir_all(root).unwrap();
}

#[test]
fn a_secret_that_came_in_with_a_merge_or_shares_its_bytes_is_found_too() {
    let root = harborline("publish-merge-secret");
    write(&root, "sample.txt", "TOKEN=northwind");
    save(&root, "a file with the same bytes");
    git_out(&root, &["checkout", "-q", "-b", "side"]);
    write(&root, "keys/server.pem", "TOKEN=northwind");
    save(&root, "key");
    std::fs::remove_file(root.join("keys/server.pem")).unwrap();
    save(&root, "no key");
    git_out(&root, &["checkout", "-q", "main"]);
    write(&root, "notes.md", "hello");
    save(&root, "notes");
    git_out(&root, &["merge", "-q", "--no-ff", "--no-commit", "side"]);
    write(&root, ".npmrc", "northwind");
    save(&root, "merge with a file of its own");
    std::fs::remove_file(root.join(".npmrc")).unwrap();
    save(&root, "clean");

    assert_eq!(
        plan(&root).secrets_in_history,
        [".npmrc", "keys/server.pem"]
    );
    std::fs::remove_dir_all(root).unwrap();
}

#[test]
fn a_secret_added_to_git_and_never_committed_is_left_out() {
    let root = harborline("publish-staged-secret");
    write(&root, ".env", "TOKEN=northwind");
    write(&root, "notes.md", "hello");
    git_out(&root, &["add", ".env"]);

    commit_all_blocking(&args(&root, &[], &[])).unwrap();

    assert_eq!(
        committed(&root),
        [".gitignore", "README.md", "notes.md", "src/index.ts"]
    );
    assert!(root.join(".env").exists());
    assert!(super::is_ignored(&root, ".env").unwrap());
    std::fs::remove_dir_all(root).unwrap();
}

#[test]
fn a_secret_can_never_be_ticked_and_a_dependency_folder_can() {
    let root = acme_web("publish-tick");

    let refused = commit_all_blocking(&args(&root, &[".env"], &[])).unwrap_err();
    commit_all_blocking(&args(&root, &["node_modules/"], &[])).unwrap();

    assert!(matches!(refused, FolderGitError::UnknownEntry(_)));
    let files = committed(&root);
    assert!(files.contains(&"node_modules/left-pad/index.js".to_string()));
    assert!(files
        .iter()
        .all(|path| !super::history::is_secret_path(path)));
    std::fs::remove_dir_all(root).unwrap();
}

#[test]
fn a_clean_repository_gets_no_commit() {
    let root = harborline("publish-clean");
    let before = head(&root);

    let made = commit_all_blocking(&args(&root, &[], &[])).unwrap();

    assert_eq!((made.made.commit, made.made.files), (before, 2));
    assert!(!root.join(".gitignore").exists());
    std::fs::remove_dir_all(root).unwrap();
}

#[test]
fn a_project_inside_the_project_stays_here_and_is_named_only_here() {
    let root = harborline("publish-nested");
    write(&root, "app/index.ts", "export {};");
    git_out(&root.join("app"), &["init", "-q"]);

    let seen = plan(&root);
    commit_all_blocking(&args(&root, &[], &[])).unwrap();

    assert_eq!(seen.nested, ["app"]);
    assert_eq!(row(&seen, "app/").kind, EntryKind::Repository);
    assert_eq!(committed(&root), ["README.md", "src/index.ts"]);
    assert!(exclude(&root).contains("/app/"));
    std::fs::remove_dir_all(root).unwrap();
}

#[test]
fn a_removed_file_goes_away_with_the_commit() {
    let root = harborline("publish-removed");
    write(&root, "old.md", "bye");
    save(&root, "old");
    std::fs::remove_file(root.join("old.md")).unwrap();

    let seen = plan(&root);
    let made = commit_all_blocking(&args(&root, &[], &[])).unwrap();

    let old = row(&seen, "old.md");
    assert_eq!((old.files, old.is_changed), (0, true));
    assert_eq!(made.made.files, 2);
    std::fs::remove_dir_all(root).unwrap();
}

#[test]
fn another_branch_no_branch_and_work_in_progress_are_refused() {
    let root = harborline("publish-branch");
    let refusal = || {
        publish_plan_blocking(&root.to_string_lossy())
            .unwrap_err()
            .to_string()
    };

    git_out(&root, &["checkout", "-q", "-b", "feat/retry"]);
    let other = refusal();
    git_out(&root, &["checkout", "-q", "--detach"]);
    let none = refusal();
    git_out(&root, &["checkout", "-q", "main"]);
    write(&root, "README.md", "ours");
    save(&root, "ours");
    git_out(&root, &["checkout", "-q", "feat/retry"]);
    write(&root, "README.md", "theirs");
    save(&root, "theirs");
    git_out(&root, &["checkout", "-q", "main"]);
    git_out(&root, &["merge", "-q", "feat/retry"]);
    let merging = refusal();

    assert_eq!(
        other,
        "Publishing pushes main. Check out main first, this folder is on feat/retry."
    );
    assert_eq!(
        none,
        "Publishing pushes main. Check out main first, this folder is on no branch."
    );
    assert_eq!(
        merging,
        "A merge is in progress in this folder. Finish it, then retry."
    );
    std::fs::remove_dir_all(root).unwrap();
}

#[test]
fn an_empty_folder_has_nothing_to_publish_and_stays_without_git() {
    let root = temp_root("publish-empty");

    let refused = commit_all_blocking(&args(&root, &[], &[])).unwrap_err();

    assert!(matches!(refused, FolderGitError::NothingToPublish));
    assert_eq!(std::fs::read_dir(&root).unwrap().count(), 0);
    std::fs::remove_dir_all(root).unwrap();
}

#[cfg(unix)]
#[test]
fn a_failed_commit_leaves_the_folder_as_it_was() {
    use std::os::unix::fs::PermissionsExt;
    let root = harborline("publish-undo");
    write(&root, ".env", "TOKEN=northwind");
    write(&root, "notes.md", "hello");
    write(&root, "private.md", "mine");
    git_out(&root, &["add", "notes.md"]);
    let locked = root.join("locked.md");
    std::fs::write(&locked, "draft").unwrap();
    std::fs::set_permissions(&locked, std::fs::Permissions::from_mode(0o000)).unwrap();
    let before = (
        head(&root),
        git_out(&root, &["status", "--porcelain"]),
        exclude(&root),
    );

    let failed = commit_all_blocking(&args(&root, &[], &["private.md"]));

    std::fs::set_permissions(&locked, std::fs::Permissions::from_mode(0o644)).unwrap();
    assert!(failed.is_err());
    let after = (
        head(&root),
        git_out(&root, &["status", "--porcelain"]),
        exclude(&root),
    );
    assert_eq!(after, before);
    assert!(!root.join(".gitignore").exists());
    std::fs::remove_dir_all(root).unwrap();
}

#[cfg(unix)]
#[test]
fn a_hook_that_adds_a_secret_takes_the_commit_back() {
    use std::os::unix::fs::PermissionsExt;
    let root = harborline("publish-hook");
    let hook = root.join(".git/hooks/pre-commit");
    std::fs::create_dir_all(hook.parent().unwrap()).unwrap();
    std::fs::write(
        &hook,
        "#!/bin/sh\nprintf x > made.pem\ngit add -f made.pem\n",
    )
    .unwrap();
    std::fs::set_permissions(&hook, std::fs::Permissions::from_mode(0o755)).unwrap();
    write(&root, "notes.md", "hello");
    let before = head(&root);

    let refused = commit_all_blocking(&args(&root, &[], &[])).unwrap_err();

    assert!(matches!(refused, FolderGitError::SecretStaged(_)));
    assert_eq!(head(&root), before);
    std::fs::remove_dir_all(root).unwrap();
}
