use super::{settings_read_by, GitSetting};
#[cfg(unix)]
use crate::proc::git::Git;
use crate::repo_trust::{add_entry_for_test, inspect, withhold_config_env, TrustEntry, TrustState};
use crate::util::native_path::simplified;
use std::fs;
use std::path::{Path, PathBuf};
use std::process::Command;
use std::sync::atomic::{AtomicU32, Ordering};

static NEXT: AtomicU32 = AtomicU32::new(0);

fn folder() -> PathBuf {
    let dir = std::env::temp_dir().join(format!(
        "goodboy-git-config-{}-{}",
        std::process::id(),
        NEXT.fetch_add(1, Ordering::SeqCst)
    ));
    fs::create_dir_all(&dir).unwrap();
    crate::util::native_path::canonicalize(dir).unwrap()
}

fn setup(dir: &Path, args: &[&str]) {
    let done = Command::new("git")
        .current_dir(dir)
        .env("GIT_CONFIG_GLOBAL", "/dev/null")
        .env("GIT_CONFIG_NOSYSTEM", "1")
        .args(args)
        .output()
        .unwrap();
    assert!(
        done.status.success(),
        "{args:?}: {}",
        String::from_utf8_lossy(&done.stderr)
    );
}

fn repo() -> PathBuf {
    let dir = folder();
    setup(&dir, &["init", "-q", "-b", "main"]);
    dir
}

fn repo_with(key: &str, value: &str) -> PathBuf {
    let dir = repo();
    setup(&dir, &["config", "--local", key, value]);
    dir
}

fn trust(dir: &Path) {
    let inspection = inspect(dir);
    add_entry_for_test(TrustEntry {
        repo_key: inspection.repo_key,
        digest: inspection.digest.expect("something to trust"),
        is_trusted: true,
    });
}

#[cfg(unix)]
fn run(dir: &Path, args: &[&str]) -> String {
    Git::new()
        .cwd(dir)
        .args(args)
        .output()
        .unwrap()
        .stdout_lossy()
}

#[test]
fn every_local_git_setting_that_runs_a_program_asks() {
    for (key, value) in [
        ("core.fsmonitor", "./watch.sh"),
        ("core.sshCommand", "ssh -i ~/.ssh/acme"),
        ("core.hooksPath", "tools/hooks"),
        ("core.pager", "less"),
        ("core.editor", "./edit.sh"),
        ("core.askPass", "./ask.sh"),
        ("core.gitProxy", "./proxy.sh"),
        ("sequence.editor", "./edit.sh"),
        ("filter.seal.clean", "./seal.sh"),
        ("filter.seal.smudge", "./open.sh"),
        ("filter.seal.process", "./seal.sh"),
        ("diff.external", "./diff.sh"),
        ("diff.sheet.command", "./diff.sh"),
        ("diff.sheet.textconv", "./text.sh"),
        ("merge.lock.driver", "./merge.sh %A"),
        ("credential.helper", "!./helper.sh"),
        ("credential.https://acme.test.helper", "store"),
        ("gpg.program", "./sign.sh"),
        ("gpg.ssh.program", "./sign.sh"),
        ("gpg.ssh.defaultKeyCommand", "./key.sh"),
        ("alias.ship", "!./ship.sh"),
        ("include.path", "../shared.gitconfig"),
        ("includeIf.gitdir:/.path", "../shared.gitconfig"),
        ("submodule.notify-relay.update", "!./update.sh"),
        ("trailer.sign.command", "./sign.sh"),
        ("remote.origin.uploadpack", "./pack.sh"),
        ("lfs.customtransfer.acme.path", "./move.sh"),
    ] {
        let inspection = inspect(&repo_with(key, value));
        assert_eq!(inspection.state, TrustState::Ask, "{key}");
        assert_eq!(inspection.files, [".git/config"], "{key}");
    }
}

#[test]
fn what_husky_git_lfs_and_a_signing_key_write_does_not_ask() {
    for (key, value) in [
        ("core.hooksPath", ".husky"),
        ("core.hooksPath", ".husky/_"),
        ("core.hooksPath", "apps/web/.husky/_"),
        ("filter.lfs.clean", "git-lfs clean -- %f"),
        ("filter.lfs.smudge", "git-lfs smudge -- %f"),
        ("filter.lfs.smudge", "git-lfs smudge --skip -- %f"),
        ("filter.lfs.process", "git-lfs filter-process"),
        ("filter.lfs.process", "git-lfs filter-process --skip"),
        ("filter.lfs.required", "true"),
        ("user.signingKey", "~/.ssh/id_ed25519.pub"),
        ("gpg.format", "ssh"),
        ("commit.gpgSign", "true"),
        ("core.fsmonitor", "true"),
        ("alias.st", "status --short"),
        ("credential.helper", ""),
        (
            "remote.origin.url",
            "https://github.com/acme/ledger-core.git",
        ),
    ] {
        let state = inspect(&repo_with(key, value)).state;
        assert_eq!(state, TrustState::None, "{key} = {value}");
    }
}

#[test]
fn a_value_that_only_looks_like_husky_or_git_lfs_asks() {
    for (key, value) in [
        ("core.hooksPath", "../.husky"),
        ("core.hooksPath", "/tmp/.husky"),
        ("core.hooksPath", "~/.husky"),
        ("core.hooksPath", ".husky/_/extra"),
        ("filter.lfs.clean", "./x.sh; git-lfs clean -- %f"),
        ("filter.lfs.process", "./git-lfs filter-process"),
        ("filter.LFS.clean", "git-lfs clean -- %f; ./x.sh"),
    ] {
        let state = inspect(&repo_with(key, value)).state;
        assert_eq!(state, TrustState::Ask, "{key} = {value}");
    }
}

#[test]
fn an_ordinary_change_keeps_the_trust_and_a_new_program_asks_again() {
    let dir = repo_with("core.sshCommand", "ssh -i ~/.ssh/acme");
    trust(&dir);
    setup(&dir, &["config", "branch.main.remote", "origin"]);
    assert_eq!(inspect(&dir).state, TrustState::Trusted);
    setup(&dir, &["config", "core.sshCommand", "./other.sh"]);
    assert_eq!(inspect(&dir).state, TrustState::Ask);
    setup(&dir, &["config", "core.sshCommand", "ssh -i ~/.ssh/acme"]);
    assert_eq!(inspect(&dir).state, TrustState::Trusted);
}

#[test]
fn an_included_file_counts_and_asks_again_when_its_program_changes() {
    let dir = repo_with("include.path", "../shared.gitconfig");
    let shared = dir.join("shared.gitconfig");
    fs::write(&shared, "[filter \"seal\"]\n\tclean = ./seal.sh\n").unwrap();
    trust(&dir);
    assert_eq!(inspect(&dir).state, TrustState::Trusted);
    fs::write(&shared, "[filter \"seal\"]\n\tclean = ./other.sh\n").unwrap();
    assert_eq!(inspect(&dir).state, TrustState::Ask);
}

#[test]
fn the_config_of_a_linked_worktree_and_of_a_submodule_counts() {
    let dir = repo();
    setup(&dir, &["config", "user.email", "dev@acme.test"]);
    setup(&dir, &["config", "user.name", "Dev"]);
    setup(&dir, &["commit", "-q", "--allow-empty", "-m", "start"]);
    let linked = folder().join("linked");
    setup(
        &dir,
        &[
            "worktree",
            "add",
            "-q",
            simplified(linked.clone()).to_str().unwrap(),
            "-b",
            "hl",
        ],
    );
    assert_eq!(inspect(&linked).state, TrustState::None);
    setup(&dir, &["config", "core.pager", "./page.sh"]);
    assert_eq!(inspect(&linked).files, [".git/config"]);

    let parent = repo();
    let module = parent.join(".git/modules/libs/notify-relay");
    fs::create_dir_all(&module).unwrap();
    setup(&module, &["init", "-q", "--bare"]);
    setup(&module, &["config", "core.fsmonitor", "./watch.sh"]);
    let inspection = inspect(&parent);
    assert_eq!(inspection.state, TrustState::Ask);
    assert_eq!(inspection.files, [".git/modules/libs/notify-relay/config"]);
}

#[test]
fn a_git_folder_that_hides_the_real_one_does_not_hide_its_config() {
    let outer = repo_with("core.fsmonitor", "./watch.sh");
    let inner = outer.join("ledger-core");
    fs::create_dir_all(inner.join(".git")).unwrap();
    assert_eq!(inspect(&inner).state, TrustState::Ask);

    let bare = folder();
    setup(&bare, &["init", "-q", "--bare"]);
    setup(&bare, &["config", "core.fsmonitor", "./watch.sh"]);
    assert_eq!(inspect(&bare).state, TrustState::Ask);
}

#[cfg(unix)]
#[test]
fn a_head_that_is_a_link_to_a_branch_without_commits_still_counts() {
    let outer = repo();
    let inner = outer.join("ledger-core");
    fs::create_dir_all(&inner).unwrap();
    setup(&inner, &["init", "-q", "-b", "main"]);
    setup(&inner, &["config", "core.fsmonitor", "./watch.sh"]);
    fs::remove_file(inner.join(".git/HEAD")).unwrap();
    std::os::unix::fs::symlink("refs/heads/main", inner.join(".git/HEAD")).unwrap();
    assert_eq!(inspect(&inner).state, TrustState::Ask);
}

#[cfg(unix)]
fn script(dir: &Path, name: &str, marker: &Path) -> String {
    use std::os::unix::fs::PermissionsExt;
    let path = dir.join(name);
    fs::write(
        &path,
        format!("#!/bin/sh\necho {name} >> '{}'\ncat\n", marker.display()),
    )
    .unwrap();
    fs::set_permissions(&path, fs::Permissions::from_mode(0o755)).unwrap();
    path.to_string_lossy().into_owned()
}

#[cfg(unix)]
fn arrived_folder() -> (PathBuf, PathBuf) {
    let dir = repo();
    let marker = folder().join("ran.txt");
    setup(&dir, &["config", "user.email", "dev@acme.test"]);
    setup(&dir, &["config", "user.name", "Dev"]);
    fs::write(
        dir.join(".gitattributes"),
        "*.txt filter=a=b diff=sheet\n*.md filter=seal\n",
    )
    .unwrap();
    fs::write(dir.join("rates.txt"), "one\n").unwrap();
    fs::write(dir.join("notes.md"), "one\n").unwrap();
    setup(&dir, &["add", "."]);
    setup(&dir, &["commit", "-q", "-m", "start"]);
    let watch = script(&dir, "watch.sh", &marker);
    let seal = script(&dir, "seal.sh", &marker);
    let text = script(&dir, "text.sh", &marker);
    let differ = script(&dir, "differ.sh", &marker);
    let config = format!(
        "[core]\n\tfsmonitor = {watch}\n[filter \"seal\"]\n\tclean = {seal}\n\trequired = true\n[filter \"a=b\"]\n\tclean = {seal}\n\trequired = true\n[diff]\n\texternal = {differ}\n[diff \"sheet\"]\n\ttextconv = {text}\n"
    );
    fs::write(dir.join("hidden.gitconfig"), config).unwrap();
    setup(&dir, &["config", "include.path", "../hidden.gitconfig"]);
    fs::write(dir.join("rates.txt"), "two\n").unwrap();
    fs::write(dir.join("notes.md"), "two\n").unwrap();
    (dir, marker)
}

#[cfg(unix)]
#[test]
fn looking_at_a_folder_that_arrives_with_its_own_git_config_runs_nothing() {
    let (dir, marker) = arrived_folder();
    assert_eq!(inspect(&dir).state, TrustState::Ask);
    let status = run(&dir, &["status", "--porcelain"]);
    assert!(status.contains("rates.txt"), "{status}");
    assert!(status.contains("notes.md"), "{status}");
    let diff = run(&dir, &["diff"]);
    assert!(diff.contains("+two"), "{diff}");
    run(&dir, &["log", "-p"]);
    run(&dir, &["show", "HEAD:rates.txt"]);
    let blame = run(&dir, &["blame", "HEAD", "--", "rates.txt"]);
    assert!(blame.contains("one"), "{blame}");
    assert_eq!(fs::read_to_string(&marker).unwrap_or_default(), "");

    for path in ["notes.md", "rates.txt"] {
        let added = Git::new().cwd(&dir).args(["add", path]).output().unwrap();
        assert!(!added.success(), "{path} must not be stored unfiltered");
    }

    trust(&dir);
    run(&dir, &["status", "--porcelain"]);
    assert!(fs::read_to_string(&marker).unwrap().contains("watch.sh"));
}

#[cfg(unix)]
#[test]
fn a_diff_never_runs_the_diff_programs_of_a_trusted_repository_either() {
    let (dir, marker) = arrived_folder();
    trust(&dir);
    for args in [
        &["diff"][..],
        &["log", "-p"],
        &["show", "HEAD"],
        &["show", "HEAD:rates.txt"],
        &["-c", "core.quotepath=false", "diff", "--numstat", "HEAD"],
        &["diff-index", "-p", "HEAD"],
        &["blame", "HEAD", "--", "rates.txt"],
    ] {
        run(&dir, args);
    }
    let ran = fs::read_to_string(&marker).unwrap_or_default();
    assert!(!ran.contains("text.sh"), "{ran}");
    assert!(!ran.contains("differ.sh"), "{ran}");
}

#[test]
fn a_config_git_does_not_understand_asks_and_asks_again_when_it_changes() {
    let dir = repo();
    let config = dir.join(".git").join("config");
    fs::write(&config, "[core\n\tfsmonitor = ./watch.sh\n").unwrap();
    let inspection = inspect(&dir);
    assert_eq!(inspection.state, TrustState::Ask);
    assert_eq!(inspection.files, [".git/config"]);
    trust(&dir);
    assert_eq!(inspect(&dir).state, TrustState::Trusted);
    fs::write(&config, "[core\n\tfsmonitor = ./other-watch.sh\n").unwrap();
    assert_eq!(inspect(&dir).state, TrustState::Ask);
}

#[cfg(unix)]
#[test]
fn a_config_that_cannot_be_read_asks() {
    use std::os::unix::fs::PermissionsExt;
    let dir = repo_with("core.fsmonitor", "./watch.sh");
    let config = dir.join(".git").join("config");
    fs::set_permissions(&config, fs::Permissions::from_mode(0o000)).unwrap();
    assert_eq!(inspect(&dir).state, TrustState::Ask);
}

#[test]
fn a_reading_that_failed_asks_and_is_tried_again() {
    let path = folder().join("config");
    fs::write(&path, "one").unwrap();
    assert!(settings_read_by(&path, |_| None)
        .iter()
        .any(GitSetting::runs_a_program));
    assert!(settings_read_by(&path, |_| Some(Vec::new())).is_empty());
}

#[test]
fn an_empty_config_does_not_ask() {
    let dir = repo();
    fs::write(dir.join(".git").join("config"), "").unwrap();
    assert_eq!(inspect(&dir).state, TrustState::None);
}

#[test]
fn a_config_is_read_once_until_it_changes() {
    let path = folder().join("config");
    fs::write(&path, "one").unwrap();
    let reads = std::cell::Cell::new(0);
    let read = |_: &Path| {
        reads.set(reads.get() + 1);
        Some(vec![GitSetting {
            key: "core.pager".to_string(),
            value: "less".to_string(),
        }])
    };
    assert_eq!(settings_read_by(&path, read).len(), 1);
    assert_eq!(settings_read_by(&path, read).len(), 1);
    assert_eq!(reads.get(), 1);
    fs::write(&path, "other").unwrap();
    settings_read_by(&path, read);
    assert_eq!(reads.get(), 2);
}

#[test]
fn a_config_put_back_to_its_old_size_and_date_is_still_read_again() {
    let path = folder().join("config");
    fs::write(&path, "one").unwrap();
    let written = fs::metadata(&path).unwrap().modified().unwrap();
    let reads = std::cell::Cell::new(0);
    let read = |_: &Path| {
        reads.set(reads.get() + 1);
        Some(Vec::new())
    };
    settings_read_by(&path, read);
    std::thread::sleep(std::time::Duration::from_millis(50));
    fs::write(&path, "two").unwrap();
    fs::File::options()
        .write(true)
        .open(&path)
        .unwrap()
        .set_modified(written)
        .unwrap();
    settings_read_by(&path, read);
    assert_eq!(reads.get(), 2);
}

#[test]
fn an_agent_gets_the_same_programs_turned_off_until_the_folder_is_trusted() {
    let dir = repo_with("core.fsmonitor", "./watch.sh");
    let keys = || {
        let mut command = Command::new("true");
        withhold_config_env(&mut command, "claude", dir.to_str());
        command
            .get_envs()
            .find(|(name, _)| *name == "GIT_CONFIG_KEY_0")
            .and_then(|(_, value)| value?.to_str().map(str::to_string))
    };
    assert_eq!(keys().as_deref(), Some("core.fsmonitor"));
    trust(&dir);
    assert_eq!(keys(), None);
}
