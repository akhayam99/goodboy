use super::{
    link_remote, publish_main, unlink_remote, without_password, LinkedRemote, PublishError,
    PublishOutcome, PublishStep,
};
use crate::folder_git::history::LookedAt;
use crate::folder_git::publish_plan::{commit_everything, commit_looked_at, publish_plan_blocking};
use crate::worktree::git;
use std::path::{Path, PathBuf};
use std::time::Duration;

fn temp_root(name: &str) -> PathBuf {
    let root = std::env::temp_dir().join(format!(
        "goodboy-publish-{name}-{}-{}",
        std::process::id(),
        std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .unwrap()
            .as_nanos()
    ));
    std::fs::create_dir_all(&root).unwrap();
    root
}

fn git_ok(cwd: &Path, args: &[&str]) -> String {
    git(cwd, args)
        .unwrap_or_else(|err| panic!("git {} failed: {err}", args.join(" ")))
        .trim()
        .to_string()
}

fn local_repo(root: &Path) -> PathBuf {
    let repo = root.join("work");
    std::fs::create_dir_all(&repo).unwrap();
    git_ok(&repo, &["init", "-b", "main"]);
    git_ok(&repo, &["config", "user.email", "test@example.com"]);
    git_ok(&repo, &["config", "user.name", "test"]);
    git_ok(&repo, &["config", "commit.gpgsign", "false"]);
    std::fs::write(repo.join("a.txt"), "a").unwrap();
    git_ok(&repo, &["add", "a.txt"]);
    git_ok(&repo, &["commit", "-m", "first"]);
    repo
}

fn bare_remote(root: &Path) -> PathBuf {
    let remote = root.join("remote.git");
    git_ok(
        root,
        &["init", "--bare", "-b", "main", remote.to_str().unwrap()],
    );
    remote
}

fn add_origin(repo: &Path, url: &str) {
    git_ok(repo, &["remote", "add", "origin", url]);
}

fn publish(repo: &Path) -> PublishOutcome {
    let head = git(repo, &["rev-parse", "HEAD"]).unwrap_or_default();
    publish_commit(repo, head.trim())
}

fn publish_commit(repo: &Path, commit: &str) -> PublishOutcome {
    publish_looked_at(repo, commit, &[])
}

fn publish_looked_at(repo: &Path, commit: &str, looked_at: &[LookedAt]) -> PublishOutcome {
    publish_main(
        repo.to_str().unwrap(),
        commit,
        looked_at,
        None,
        Duration::from_secs(30),
    )
    .unwrap()
}

#[test]
fn publishing_pushes_main_with_upstream_and_sets_the_remote_head() {
    let root = temp_root("push");
    let repo = local_repo(&root);
    let remote = bare_remote(&root);
    add_origin(&repo, remote.to_str().unwrap());
    let head = git_ok(&repo, &["rev-parse", "HEAD"]);

    let outcome = publish(&repo);

    assert_eq!(
        outcome,
        PublishOutcome::Published {
            branch: "main".to_string(),
            sha: head.clone(),
        }
    );
    assert_eq!(git_ok(&remote, &["rev-parse", "main"]), head);
    assert_eq!(
        git_ok(&repo, &["rev-parse", "--abbrev-ref", "main@{upstream}"]),
        "origin/main"
    );
    assert_eq!(
        git_ok(&repo, &["symbolic-ref", "refs/remotes/origin/HEAD"]),
        "refs/remotes/origin/main"
    );
    std::fs::remove_dir_all(&root).unwrap();
}

#[test]
fn a_remote_that_already_has_main_is_never_pushed_to() {
    let root = temp_root("clash");
    let repo = local_repo(&root);
    let remote = bare_remote(&root);
    let other = root.join("other");
    git_ok(
        &root,
        &[
            "clone",
            "--quiet",
            remote.to_str().unwrap(),
            other.to_str().unwrap(),
        ],
    );
    git_ok(&other, &["config", "user.email", "test@example.com"]);
    git_ok(&other, &["config", "user.name", "test"]);
    git_ok(&other, &["config", "commit.gpgsign", "false"]);
    git_ok(&other, &["checkout", "-b", "main"]);
    std::fs::write(other.join("readme.md"), "theirs").unwrap();
    git_ok(&other, &["add", "readme.md"]);
    git_ok(&other, &["commit", "-m", "theirs"]);
    git_ok(&other, &["push", "--quiet", "origin", "main"]);
    let theirs = git_ok(&remote, &["rev-parse", "main"]);
    add_origin(&repo, remote.to_str().unwrap());

    let outcome = publish(&repo);

    assert_eq!(
        outcome,
        PublishOutcome::RemoteHasMain {
            branch: "main".to_string()
        }
    );
    assert_eq!(git_ok(&remote, &["rev-parse", "main"]), theirs);
    std::fs::remove_dir_all(&root).unwrap();
}

#[test]
fn a_project_without_origin_reports_no_remote() {
    let root = temp_root("noremote");
    let repo = local_repo(&root);

    assert_eq!(publish(&repo), PublishOutcome::NoRemote);
    std::fs::remove_dir_all(&root).unwrap();
}

#[test]
fn a_project_whose_only_remote_is_upstream_reports_no_remote() {
    let root = temp_root("upstream-only");
    let repo = local_repo(&root);
    let remote = bare_remote(&root);
    git_ok(
        &repo,
        &["remote", "add", "upstream", remote.to_str().unwrap()],
    );

    assert_eq!(publish(&repo), PublishOutcome::NoRemote);
    assert!(git(&remote, &["rev-parse", "--verify", "refs/heads/main"]).is_err());
    std::fs::remove_dir_all(&root).unwrap();
}

#[test]
fn a_repository_without_a_commit_has_nothing_to_publish() {
    let root = temp_root("unborn");
    let repo = root.join("work");
    std::fs::create_dir_all(&repo).unwrap();
    git_ok(&repo, &["init", "-b", "main"]);

    assert_eq!(publish(&repo), PublishOutcome::NothingToPublish);
    std::fs::remove_dir_all(&root).unwrap();
}

#[test]
fn a_feature_branch_is_never_published_as_main() {
    let root = temp_root("feature");
    let repo = local_repo(&root);
    git_ok(&repo, &["checkout", "-b", "feat/side"]);

    let outcome = publish(&repo);

    assert!(matches!(
        outcome,
        PublishOutcome::Failed {
            step: PublishStep::Check,
            ..
        }
    ));
    std::fs::remove_dir_all(&root).unwrap();
}

#[test]
fn an_unreadable_remote_fails_at_the_check_step() {
    let root = temp_root("broken");
    let repo = local_repo(&root);
    add_origin(&repo, root.join("missing.git").to_str().unwrap());

    assert!(matches!(
        publish(&repo),
        PublishOutcome::Failed {
            step: PublishStep::Check,
            ..
        }
    ));
    std::fs::remove_dir_all(&root).unwrap();
}

#[test]
fn linking_adds_origin_once_and_is_idempotent_for_the_same_address() {
    let root = temp_root("link");
    let repo = local_repo(&root);
    let url = "https://example.com/dana/cascadia.git";

    let first = link_remote(repo.to_str().unwrap(), url).unwrap();
    let second = link_remote(repo.to_str().unwrap(), url).unwrap();

    assert_eq!(
        first,
        LinkedRemote {
            remote_url: url.to_string(),
            added: true,
            previous_url: None,
        }
    );
    assert_eq!(
        second,
        LinkedRemote {
            remote_url: url.to_string(),
            added: false,
            previous_url: Some(url.to_string()),
        }
    );
    std::fs::remove_dir_all(&root).unwrap();
}

#[test]
fn linking_a_different_address_is_refused_once_the_project_is_online() {
    let root = temp_root("other");
    let repo = local_repo(&root);
    add_origin(&repo, "https://example.com/dana/cascadia.git");
    git_ok(&repo, &["update-ref", "refs/remotes/origin/main", "HEAD"]);

    let result = link_remote(repo.to_str().unwrap(), "https://example.com/a/b.git");
    let back = unlink_remote(
        repo.to_str().unwrap(),
        "https://example.com/dana/cascadia.git",
        None,
    );

    assert!(matches!(result, Err(PublishError::RemoteExists(_))));
    assert!(matches!(back, Err(PublishError::AlreadyOnline(_))));
    assert_eq!(
        git_ok(&repo, &["config", "remote.origin.url"]),
        "https://example.com/dana/cascadia.git"
    );
    std::fs::remove_dir_all(&root).unwrap();
}

#[test]
fn linking_refuses_unsupported_addresses() {
    let root = temp_root("invalid");
    let repo = local_repo(&root);

    assert!(matches!(
        link_remote(repo.to_str().unwrap(), "--upload-pack=x"),
        Err(PublishError::InvalidRemote(_))
    ));
    std::fs::remove_dir_all(&root).unwrap();
}

const ADDRESS: &str = "https://example.com/acme/harborline.git";

fn answers_from(repo: &Path, remote: &Path) {
    let key = format!("url.{}.insteadOf", remote.to_string_lossy());
    git_ok(repo, &["config", &key, ADDRESS]);
}

fn origin(repo: &Path) -> Option<String> {
    git(repo, &["config", "--get", "remote.origin.url"])
        .ok()
        .map(|raw| raw.trim().to_string())
}

fn is_untouched(remote: &Path) -> bool {
    git_ok(remote, &["for-each-ref"]).is_empty()
}

#[test]
fn a_folder_without_git_goes_online_in_four_steps() {
    let root = temp_root("whole");
    let folder = root.join("harborline");
    std::fs::create_dir_all(folder.join("src")).unwrap();
    std::fs::write(folder.join("README.md"), "# harborline").unwrap();
    std::fs::write(folder.join("src").join("index.ts"), "export {};").unwrap();
    std::fs::write(folder.join(".env"), "TOKEN=northwind").unwrap();
    std::fs::write(folder.join("salaries.md"), "private").unwrap();
    let remote = bare_remote(&root);
    let path = folder.to_str().unwrap();

    let plan = publish_plan_blocking(path).unwrap();
    let made = commit_everything(path, &["salaries.md"]).unwrap();
    answers_from(&folder, &remote);
    let linked = link_remote(path, ADDRESS).unwrap();
    let outcome = publish(&folder);
    let again = publish(&folder);

    assert!(plan.list.secrets_in_history.is_empty());
    assert!(linked.added);
    let published = PublishOutcome::Published {
        branch: "main".to_string(),
        sha: made.made.commit.clone(),
    };
    assert_eq!(outcome, published);
    assert_eq!(again, published);
    assert_eq!(git_ok(&remote, &["rev-parse", "main"]), made.made.commit);
    let online = git_ok(&remote, &["ls-tree", "-r", "--name-only", "main"]);
    assert_eq!(
        online.lines().collect::<Vec<_>>(),
        [".gitignore", "README.md", "src/index.ts"]
    );
    let history = git_ok(&remote, &["grep", "-l", "", "main"]);
    assert!(!history.contains("salaries"));
    assert_eq!(
        git_ok(&remote, &["show", "main:.gitignore"])
            .lines()
            .filter(|line| line.contains("salaries"))
            .count(),
        0
    );
    std::fs::remove_dir_all(&root).unwrap();
}

#[test]
fn a_secret_committed_long_ago_never_reaches_the_other_side() {
    let root = temp_root("old-secret");
    let repo = local_repo(&root);
    std::fs::write(repo.join("server.pem"), "northwind").unwrap();
    git_ok(&repo, &["add", "server.pem"]);
    git_ok(&repo, &["commit", "-m", "key"]);
    git_ok(&repo, &["rm", "-q", "server.pem"]);
    git_ok(&repo, &["commit", "-m", "no key"]);
    let remote = bare_remote(&root);
    add_origin(&repo, remote.to_str().unwrap());

    let outcome = publish(&repo);

    assert_eq!(
        outcome,
        PublishOutcome::Failed {
            step: PublishStep::Check,
            message: "server.pem is in an earlier commit and would go online.".to_string(),
        }
    );
    assert!(is_untouched(&remote));
    std::fs::remove_dir_all(&root).unwrap();
}

#[test]
fn a_refused_push_leaves_the_project_offline_and_retry_sends_the_same_commit() {
    let root = temp_root("refused");
    let repo = local_repo(&root);
    let remote = bare_remote(&root);
    answers_from(&repo, &remote);
    let path = repo.to_str().unwrap();
    link_remote(path, ADDRESS).unwrap();
    let objects = remote.join("objects");
    let away = remote.join("objects-away");
    std::fs::rename(&objects, &away).unwrap();
    std::fs::write(&objects, "not a folder").unwrap();

    let refused = publish(&repo);
    let was_online = crate::folder_git::has_remote_branch(&repo).unwrap();
    unlink_remote(path, ADDRESS, None).unwrap();
    let origin_after = origin(&repo);
    std::fs::remove_file(&objects).unwrap();
    std::fs::rename(&away, &objects).unwrap();
    link_remote(path, ADDRESS).unwrap();
    let retried = publish(&repo);

    assert!(matches!(refused, PublishOutcome::Failed { .. }));
    assert!(!was_online);
    assert_eq!(origin_after, None);
    assert_eq!(
        retried,
        PublishOutcome::Published {
            branch: "main".to_string(),
            sha: git_ok(&repo, &["rev-parse", "HEAD"]),
        }
    );
    std::fs::remove_dir_all(&root).unwrap();
}

#[cfg(unix)]
#[test]
fn a_push_a_hook_turns_down_fails_at_the_push_step_and_can_be_retried() {
    use std::os::unix::fs::PermissionsExt;
    let root = temp_root("hook");
    let repo = local_repo(&root);
    let remote = bare_remote(&root);
    add_origin(&repo, remote.to_str().unwrap());
    let hook = remote.join("hooks").join("pre-receive");
    std::fs::create_dir_all(hook.parent().unwrap()).unwrap();
    std::fs::write(&hook, "#!/bin/sh\necho no thanks >&2\nexit 1\n").unwrap();
    std::fs::set_permissions(&hook, std::fs::Permissions::from_mode(0o755)).unwrap();

    let refused = publish(&repo);
    let was_online = crate::folder_git::has_remote_branch(&repo).unwrap();
    std::fs::remove_file(&hook).unwrap();
    let retried = publish(&repo);

    assert!(matches!(
        refused,
        PublishOutcome::Failed {
            step: PublishStep::Push,
            ..
        }
    ));
    assert!(!was_online);
    assert!(matches!(retried, PublishOutcome::Published { .. }));
    std::fs::remove_dir_all(&root).unwrap();
}

#[test]
fn a_repository_with_only_another_branch_or_a_tag_already_has_files() {
    let root = temp_root("has-files");
    let repo = local_repo(&root);
    let remote = bare_remote(&root);
    let theirs = root.join("theirs");
    std::fs::create_dir_all(&theirs).unwrap();
    let other = local_repo(&theirs);
    git_ok(
        &other,
        &[
            "push",
            "-q",
            remote.to_str().unwrap(),
            "main:refs/heads/trunk",
        ],
    );
    add_origin(&repo, remote.to_str().unwrap());

    let outcome = publish(&repo);

    assert_eq!(
        outcome,
        PublishOutcome::RemoteHasMain {
            branch: "trunk".to_string()
        }
    );
    assert!(!crate::folder_git::has_remote_branch(&repo).unwrap());
    assert!(git(&remote, &["rev-parse", "--verify", "refs/heads/main"]).is_err());
    std::fs::remove_dir_all(&root).unwrap();
}

#[test]
fn only_main_goes_up_and_no_tag_goes_with_it() {
    let root = temp_root("only-main");
    let repo = local_repo(&root);
    git_ok(&repo, &["config", "push.followTags", "true"]);
    git_ok(&repo, &["tag", "-a", "v1", "-m", "one"]);
    git_ok(&repo, &["branch", "feat/retry"]);
    let remote = bare_remote(&root);
    add_origin(&repo, remote.to_str().unwrap());

    publish(&repo);

    assert_eq!(
        git_ok(&remote, &["for-each-ref", "--format=%(refname)"]),
        "refs/heads/main"
    );
    std::fs::remove_dir_all(&root).unwrap();
}

#[test]
fn unlink_removes_only_what_it_added() {
    let root = temp_root("unlink");
    let repo = local_repo(&root);
    let path = repo.to_str().unwrap();
    let previous = "https://dana:northwind@example.com/dana/cascadia.git";
    add_origin(&repo, previous);

    let linked = link_remote(path, ADDRESS).unwrap();
    unlink_remote(path, "https://example.com/someone/else.git", None).unwrap();
    let kept = origin(&repo);
    unlink_remote(path, ADDRESS, linked.previous_url.as_deref()).unwrap();

    assert_eq!(
        linked.previous_url.as_deref(),
        Some("https://example.com/dana/cascadia.git")
    );
    assert_eq!(kept.as_deref(), Some(ADDRESS));
    assert_eq!(origin(&repo).as_deref(), Some(previous));
    assert!(git(&repo, &["config", "--get", "goodboy.previousorigin"]).is_err());

    git_ok(&repo, &["remote", "remove", "origin"]);
    link_remote(path, ADDRESS).unwrap();
    unlink_remote(path, ADDRESS, None).unwrap();
    unlink_remote(path, ADDRESS, None).unwrap();
    assert_eq!(origin(&repo), None);
    std::fs::remove_dir_all(&root).unwrap();
}

#[test]
fn a_folder_that_pushes_to_two_addresses_is_refused() {
    let root = temp_root("two-addresses");
    let repo = local_repo(&root);
    add_origin(&repo, ADDRESS);
    git_ok(
        &repo,
        &[
            "config",
            "remote.origin.pushurl",
            "https://example.com/a/b.git",
        ],
    );

    let linked = link_remote(repo.to_str().unwrap(), ADDRESS);

    assert!(matches!(linked, Err(PublishError::ManyAddresses)));
    assert!(matches!(
        publish(&repo),
        PublishOutcome::Failed {
            step: PublishStep::Check,
            ..
        }
    ));
    std::fs::remove_dir_all(&root).unwrap();
}

#[test]
fn an_address_is_shown_without_its_password() {
    for (typed, shown) in [
        (
            "https://dana:northwind@example.com/a/b.git",
            "https://example.com/a/b.git",
        ),
        ("https://northwind@example.com", "https://example.com"),
        (
            "ssh://git:northwind@example.com:22/a/b.git",
            "ssh://git@example.com:22/a/b.git",
        ),
        ("git@example.com:a/b.git", "git@example.com:a/b.git"),
        ("https://example.com/a@b.git", "https://example.com/a@b.git"),
    ] {
        assert_eq!(without_password(typed), shown);
    }
}

#[test]
fn a_commit_made_after_the_checked_one_never_goes_online() {
    let root = temp_root("in-between");
    let repo = local_repo(&root);
    let remote = bare_remote(&root);
    add_origin(&repo, remote.to_str().unwrap());
    let checked = commit_everything(repo.to_str().unwrap(), &[]).unwrap();
    std::fs::write(repo.join("salaries.md"), "private").unwrap();
    git_ok(&repo, &["add", "salaries.md"]);
    git_ok(&repo, &["commit", "-m", "by an editor"]);

    let stopped = publish_commit(&repo, &checked.made.commit);
    let unknown = ["HEAD", "", "--all", &"0".repeat(40)].map(|name| publish_commit(&repo, name));

    assert_eq!(stopped, PublishOutcome::Changed);
    assert!(unknown
        .iter()
        .all(|outcome| *outcome == PublishOutcome::Changed));
    assert!(is_untouched(&remote));
    std::fs::remove_dir_all(&root).unwrap();
}

#[test]
fn a_retry_after_main_is_up_finishes_with_the_same_commit() {
    let root = temp_root("same-commit");
    let repo = local_repo(&root);
    let remote = bare_remote(&root);
    add_origin(&repo, remote.to_str().unwrap());
    let checked = git_ok(&repo, &["rev-parse", "HEAD"]);
    std::fs::write(repo.join(".git/config.lock"), "").unwrap();
    let halfway = publish_commit(&repo, &checked);
    std::fs::remove_file(repo.join(".git/config.lock")).unwrap();
    std::fs::write(repo.join("later.md"), "later").unwrap();
    git_ok(&repo, &["add", "later.md"]);
    git_ok(&repo, &["commit", "-m", "by an editor"]);

    let finished = publish_commit(&repo, &checked);

    assert!(matches!(
        halfway,
        PublishOutcome::Failed {
            step: PublishStep::Head,
            ..
        }
    ));
    assert!(matches!(finished, PublishOutcome::Published { ref sha, .. } if *sha == checked));
    assert_eq!(git_ok(&remote, &["rev-parse", "main"]), checked);
    assert_eq!(
        git_ok(&repo, &["rev-parse", "refs/remotes/origin/main"]),
        checked
    );
    std::fs::remove_dir_all(&root).unwrap();
}

#[test]
fn a_file_the_person_looked_at_passes_all_three_checks() {
    let root = temp_root("looked-at");
    let repo = local_repo(&root);
    let path = repo.to_str().unwrap();
    let remote = bare_remote(&root);
    add_origin(&repo, remote.to_str().unwrap());
    std::fs::write(repo.join(".npmrc"), "_authToken=${NPM_TOKEN}\n").unwrap();
    git_ok(&repo, &["add", ".npmrc"]);
    git_ok(&repo, &["commit", "-m", "Add registry"]);
    std::fs::write(repo.join("secrets.md"), "how we rotate them").unwrap();
    let looked_at: Vec<LookedAt> = publish_plan_blocking(path)
        .unwrap()
        .history_secrets
        .iter()
        .map(|secret| LookedAt {
            path: secret.path.clone(),
            blobs: secret
                .versions
                .iter()
                .map(|found| found.blob.clone())
                .collect(),
        })
        .collect();

    let refused = commit_looked_at(path, &[], &[]).unwrap_err();
    let agreed = commit_looked_at(path, &["secrets.md"], &looked_at).unwrap();
    let unseen = publish_looked_at(&repo, &agreed.made.commit, &looked_at);
    let untouched = is_untouched(&remote);
    let published = publish_looked_at(&repo, &agreed.made.commit, &agreed.looked_at);

    assert_eq!(
        refused.to_string(),
        ".npmrc is in an earlier commit and would go online."
    );
    assert!(matches!(
        unseen,
        PublishOutcome::Failed { step: PublishStep::Check, ref message }
            if message == "secrets.md is in an earlier commit and would go online."
    ));
    assert!(untouched);
    assert!(matches!(published, PublishOutcome::Published { .. }));
    std::fs::remove_dir_all(&root).unwrap();
}

#[test]
fn a_key_sent_as_looked_at_is_never_pushed() {
    let root = temp_root("looked-at-key");
    let repo = local_repo(&root);
    let remote = bare_remote(&root);
    add_origin(&repo, remote.to_str().unwrap());
    let token = format!("//registry/:_authToken=npm_{}", "a1".repeat(18));
    std::fs::write(repo.join(".npmrc"), token).unwrap();
    git_ok(&repo, &["add", ".npmrc"]);
    git_ok(&repo, &["commit", "-m", "Add registry"]);
    let commit = git_ok(&repo, &["rev-parse", "HEAD"]);
    let blob = git_ok(&repo, &["rev-parse", "HEAD:.npmrc"]);
    let looked_at = [LookedAt {
        path: ".npmrc".to_string(),
        blobs: vec![blob],
    }];

    let outcome = publish_looked_at(&repo, &commit, &looked_at);
    let refused = commit_looked_at(repo.to_str().unwrap(), &[], &looked_at).unwrap_err();

    let line = ".npmrc holds an access token and would go online.";
    assert!(matches!(
        outcome,
        PublishOutcome::Failed { step: PublishStep::Check, ref message } if message == line
    ));
    assert_eq!(refused.to_string(), line);
    assert!(is_untouched(&remote));
    std::fs::remove_dir_all(&root).unwrap();
}
