use std::path::{Path, PathBuf};

use super::publish_commit::{commit_all_blocking, commit_read};
use super::publish_plan::{publish_plan_blocking, read_publish};
use super::publish_tests::{args, harborline, head, plan, row};
use super::tests::{acme_web, committed, git_out, temp_root, write};
use super::{first_commit_plan_blocking, make_first_commit_blocking, FirstCommitArgs};

#[cfg(unix)]
fn hook(root: &Path, name: &str, script: &str) {
    use std::os::unix::fs::PermissionsExt;
    let hook = root.join(".git/hooks").join(name);
    std::fs::create_dir_all(hook.parent().unwrap()).unwrap();
    std::fs::write(&hook, format!("#!/bin/sh\n{script}\n")).unwrap();
    std::fs::set_permissions(&hook, std::fs::Permissions::from_mode(0o755)).unwrap();
}

fn commit_after(root: &Path, meanwhile: impl Fn()) -> String {
    let read = read_publish(&root.to_string_lossy()).unwrap();
    meanwhile();
    commit_read(&read, &args(root, &[], &[]))
        .map(|made| format!("made {} files", made.made.files))
        .unwrap_or_else(|error| error.to_string())
}

const CHANGED: &str = "The files changed since you looked. Check the list, then press Publish.";

#[test]
fn a_file_that_appears_while_the_commit_is_made_is_never_in_it() {
    for root in [acme_web("appears-no-git"), harborline("appears")] {
        let had_git = root.join(".git").exists();

        let said = commit_after(&root, || write(&root, "salaries.md", "private"));

        assert_eq!(said, CHANGED);
        assert_eq!(root.join(".git").exists(), had_git);
        assert!(root.join("salaries.md").exists());
        std::fs::remove_dir_all(root).unwrap();
    }
}

#[test]
fn a_file_that_goes_away_or_changes_while_the_commit_is_made_stops_it() {
    let gone = harborline("goes-away");
    write(&gone, "notes.md", "hello");
    let edited = harborline("edited");
    write(&edited, "notes.md", "hello");
    let before = head(&edited);

    let first = commit_after(&gone, || {
        std::fs::remove_file(gone.join("notes.md")).unwrap();
    });
    let second = commit_after(&edited, || write(&edited, "README.md", "not in the list"));

    assert_eq!([first.as_str(), second.as_str()], [CHANGED, CHANGED]);
    assert_eq!(head(&edited), before);
    std::fs::remove_dir_all(gone).unwrap();
    std::fs::remove_dir_all(edited).unwrap();
}

#[test]
fn a_commit_an_editor_made_meanwhile_stops_it_and_is_kept() {
    let root = harborline("editor-before");
    write(&root, "notes.md", "hello");

    let said = commit_after(&root, || {
        git_out(
            &root,
            &["commit", "-q", "--allow-empty", "-m", "by an editor"],
        );
    });

    assert_eq!(said, CHANGED);
    assert_eq!(
        git_out(&root, &["log", "-1", "--format=%s"]),
        "by an editor"
    );
    assert_eq!(git_out(&root, &["status", "--porcelain"]), "?? notes.md");
    std::fs::remove_dir_all(root).unwrap();
}

#[test]
fn git_that_another_tool_started_meanwhile_is_kept() {
    let root = temp_root("tool-starts-git");
    write(&root, "notes.md", "hello");

    let said = commit_after(&root, || {
        git_out(&root, &["init", "-q", "-b", "main"]);
        git_out(&root, &["config", "user.name", "Sam Rivera"]);
        git_out(&root, &["config", "user.email", "sam@acme.dev"]);
        git_out(&root, &["commit", "-q", "--allow-empty", "-m", "by a tool"]);
    });

    assert_eq!(said, CHANGED);
    assert_eq!(git_out(&root, &["log", "--format=%s"]), "by a tool");
    assert_eq!(git_out(&root, &["status", "--porcelain"]), "?? notes.md");
    std::fs::remove_dir_all(root).unwrap();
}

#[cfg(unix)]
#[test]
fn a_hook_that_adds_a_file_nobody_saw_takes_the_commit_back() {
    let root = harborline("hook-adds");
    hook(&root, "pre-commit", "echo x > made.md; git add made.md");
    write(&root, "notes.md", "hello");
    let before = head(&root);

    let refused = commit_all_blocking(&args(&root, &[], &[])).unwrap_err();

    assert_eq!(refused.to_string(), CHANGED);
    assert_eq!(head(&root), before);
    assert!(row(&plan(&root), "made.md").can_toggle);
    std::fs::remove_dir_all(root).unwrap();
}

#[cfg(unix)]
#[test]
fn a_failed_publish_never_takes_back_the_commit_of_an_editor() {
    let root = harborline("editor-after");
    hook(&root, "pre-commit", "echo x > made.md; git add made.md");
    hook(
        &root,
        "post-commit",
        "[ -n \"$BY_EDITOR\" ] && exit 0\necho mine > work.md\ngit add work.md\nBY_EDITOR=1 git commit -q --no-verify -m 'by an editor'",
    );
    write(&root, "notes.md", "hello");

    commit_all_blocking(&args(&root, &[], &[])).unwrap_err();

    assert_eq!(
        git_out(&root, &["log", "-1", "--format=%s"]),
        "by an editor"
    );
    assert_eq!(git_out(&root, &["status", "--porcelain"]), "");
    std::fs::remove_dir_all(root).unwrap();
}

const LIKELY_SECRETS: [&str; 11] = [
    ".git-credentials",
    "config/client_secret.json",
    "config/prod.env",
    "config/secrets.yaml",
    "config/service-account.json",
    "deploy/AuthKey_9.p8",
    "deploy/id_rsa_work",
    "deploy/kubeconfig",
    "infra/prod.tfvars",
    "infra/terraform.tfstate",
    "notes/passwords.csv",
];

fn with_likely_secrets(name: &str) -> PathBuf {
    let root = temp_root(name);
    write(&root, "config/app.json", "{}");
    for path in LIKELY_SECRETS {
        write(&root, path, "northwind");
    }
    root
}

#[test]
fn a_file_that_may_hold_a_secret_has_its_own_row_and_goes_only_when_ticked() {
    let root = with_likely_secrets("likely");

    let seen = plan(&root);
    for path in LIKELY_SECRETS {
        let found = row(&seen, path);
        assert!(found.is_left_out && found.can_toggle, "{path}");
    }
    commit_all_blocking(&args(&root, &["config/secrets.yaml"], &[])).unwrap();

    assert_eq!(
        committed(&root),
        [".gitignore", "config/app.json", "config/secrets.yaml"]
    );
    let shared = std::fs::read_to_string(root.join(".gitignore")).unwrap();
    assert!(!shared.contains("passwords"), "{shared}");
    assert_eq!(git_out(&root, &["status", "--porcelain"]), "");
    std::fs::remove_dir_all(root).unwrap();
}

#[test]
fn the_first_commit_leaves_out_what_may_hold_a_secret_too() {
    let root = with_likely_secrets("likely-first");
    let path = root.to_string_lossy().into_owned();

    let seen = first_commit_plan_blocking(&path).unwrap();
    make_first_commit_blocking(&FirstCommitArgs {
        path,
        include: vec!["deploy/kubeconfig".to_string()],
    })
    .unwrap();

    assert!(row(&seen, "config/prod.env").can_toggle);
    assert_eq!(
        committed(&root),
        [".gitignore", "config/app.json", "deploy/kubeconfig"]
    );
    std::fs::remove_dir_all(root).unwrap();
}

#[test]
fn every_copy_of_an_env_file_stays_out() {
    let copies = [
        ".env~",
        ".env copy",
        ".env2",
        ".envlocal",
        ".env (1)",
        "app/.envprod",
    ];
    for root in [temp_root("env-copies"), harborline("env-copies-tracked")] {
        for name in copies {
            write(&root, name, "TOKEN=northwind");
        }
        write(&root, "notes.md", "hello");

        commit_all_blocking(&args(&root, &[], &[])).unwrap();

        let files = committed(&root);
        for name in copies {
            assert!(super::is_secret_name(name.rsplit('/').next().unwrap()));
            assert!(!files.contains(&name.to_string()), "{name}");
            assert!(super::is_ignored(&root, name).unwrap(), "{name}");
        }
        assert!(files.contains(&"notes.md".to_string()));
        std::fs::remove_dir_all(root).unwrap();
    }
}

#[cfg(unix)]
#[test]
fn an_ignore_file_that_is_a_link_is_never_written_through() {
    let outside = temp_root("linked-outside");
    write(&outside, "profile", "export A=1\n");
    let root = temp_root("linked-ignore");
    write(&root, "notes.md", "hello");
    std::os::unix::fs::symlink(outside.join("profile"), root.join(".gitignore")).unwrap();

    let published = commit_all_blocking(&args(&root, &[], &[])).map(|made| made.made.files);
    let tracked = make_first_commit_blocking(&FirstCommitArgs {
        path: root.to_string_lossy().into_owned(),
        include: Vec::new(),
    })
    .map(|made| made.files);

    assert_eq!(
        std::fs::read_to_string(outside.join("profile")).unwrap(),
        "export A=1\n"
    );
    for refused in [published, tracked] {
        assert_eq!(
            refused.unwrap_err().to_string(),
            "The .gitignore here is a link, so git does not read it. Put a file in its place, then retry."
        );
    }
    assert!(!root.join(".git").exists());
    std::fs::remove_dir_all(root).unwrap();
    std::fs::remove_dir_all(outside).unwrap();
}

#[test]
fn a_name_with_an_accent_written_apart_is_not_taken_for_a_change() {
    for root in [temp_root("accent"), harborline("accent-tracked")] {
        write(&root, "cafe\u{301}/men\u{fc}.md", "hello");
        write(&root, "re\u{301}sume\u{301}.md", "hello");

        let made = commit_all_blocking(&args(&root, &[], &[]));

        assert!(made.is_ok(), "{made:?}");
        std::fs::remove_dir_all(root).unwrap();
    }
}

#[test]
fn a_file_added_to_git_and_deleted_before_any_commit_is_not_in_the_list() {
    let root = temp_root("added-then-deleted");
    git_out(&root, &["init", "-q", "-b", "main"]);
    write(&root, "old.md", "bye");
    write(&root, "notes.md", "hello");
    git_out(&root, &["add", "old.md"]);
    std::fs::remove_file(root.join("old.md")).unwrap();

    let seen = plan(&root);
    let made = commit_all_blocking(&args(&root, &[], &[])).unwrap();

    assert!(seen.entries.iter().all(|entry| entry.key != "old.md"));
    assert_eq!(made.made.files, 2);
    std::fs::remove_dir_all(root).unwrap();
}

#[test]
fn a_list_other_than_the_one_that_was_shown_is_never_committed() {
    let root = harborline("another-list");
    write(&root, "src/boats.ts", "export {};");
    let shown = args(&root, &[], &[]);
    std::fs::rename(root.join("src/boats.ts"), root.join("src/salaries.ts")).unwrap();
    let before = head(&root);

    let refused = commit_all_blocking(&shown).unwrap_err();

    assert_eq!(refused.to_string(), CHANGED);
    assert_eq!(head(&root), before);
    std::fs::remove_dir_all(root).unwrap();
}

#[test]
fn a_commit_is_settled_until_something_else_would_go_online() {
    let root = harborline("settled");
    write(&root, "notes.md", "hello");
    write(&root, "private.md", "mine");
    let path = root.to_string_lossy().into_owned();
    let settled = || publish_plan_blocking(&path).unwrap().settled_commit;

    let first = settled();
    let made = commit_all_blocking(&args(&root, &[], &["private.md"])).unwrap();
    let second = settled();
    write(&root, ".env", "TOKEN=northwind");
    let third = settled();
    write(&root, "README.md", "again");
    let fourth = settled();

    assert_eq!(first, None);
    assert_eq!(
        [second, third],
        [Some(made.made.commit.clone()), Some(made.made.commit)]
    );
    assert_eq!(fourth, None);
    std::fs::remove_dir_all(root).unwrap();
}
