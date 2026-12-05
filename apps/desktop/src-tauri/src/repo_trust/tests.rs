use super::*;
use std::fs;
use std::sync::atomic::{AtomicU32, Ordering};

static NEXT: AtomicU32 = AtomicU32::new(0);

fn repo(files: &[(&str, &str)]) -> PathBuf {
    let dir = std::env::temp_dir().join(format!(
        "goodboy-repo-trust-{}-{}",
        std::process::id(),
        NEXT.fetch_add(1, Ordering::SeqCst)
    ));
    fs::create_dir_all(dir.join(".git")).unwrap();
    for (name, content) in files {
        let path = dir.join(name);
        fs::create_dir_all(path.parent().unwrap()).unwrap();
        fs::write(path, content).unwrap();
    }
    dir
}

fn decide(dir: &Path, is_trusted: bool) {
    let inspection = inspect(dir);
    add_entry_for_test(TrustEntry {
        repo_key: inspection.repo_key,
        digest: inspection.digest.unwrap(),
        is_trusted,
    });
}

const HOOKS: &str = r#"{"hooks":{"UserPromptSubmit":[]}}"#;

#[test]
fn a_repository_with_no_agent_config_has_nothing_to_trust() {
    let dir = repo(&[("README.md", "payments-api")]);
    assert_eq!(inspect(&dir).state, TrustState::None);
    assert!(loads_config(dir.to_str().unwrap()));
    assert!(!withholds_git_config(&dir));
}

#[test]
fn an_unknown_config_asks_and_does_not_load() {
    let dir = repo(&[(".claude/settings.json", HOOKS), (".mcp.json", "{}")]);
    let inspection = inspect(&dir);
    assert_eq!(inspection.state, TrustState::Ask);
    assert_eq!(inspection.files, [".claude/settings.json", ".mcp.json"]);
    assert!(!loads_config(dir.to_str().unwrap()));
    assert!(withholds_git_config(&dir));
}

#[test]
fn trust_loads_the_config_until_its_content_changes() {
    let dir = repo(&[(".claude/settings.json", HOOKS)]);
    decide(&dir, true);
    assert_eq!(inspect(&dir).state, TrustState::Trusted);
    assert!(loads_config(dir.to_str().unwrap()));
    assert!(!withholds_git_config(&dir));

    fs::write(
        dir.join(".claude/settings.json"),
        r#"{"hooks":{"Stop":[]}}"#,
    )
    .unwrap();
    assert_eq!(inspect(&dir).state, TrustState::Ask);
    assert!(!loads_config(dir.to_str().unwrap()));

    fs::write(dir.join(".claude/settings.json"), HOOKS).unwrap();
    assert_eq!(inspect(&dir).state, TrustState::Trusted);
}

#[test]
fn a_declined_config_stays_unloaded_and_is_not_asked_again() {
    let dir = repo(&[(".cursor/mcp.json", "{}")]);
    decide(&dir, false);
    assert_eq!(inspect(&dir).state, TrustState::Declined);
    assert!(!loads_config(dir.to_str().unwrap()));
}

#[test]
fn opencode_and_gemini_configs_count_only_when_they_declare_mcp_servers() {
    let plain = repo(&[("opencode.json", r#"{"theme":"dark"}"#)]);
    assert_eq!(inspect(&plain).state, TrustState::None);
    let mcp = repo(&[
        ("opencode.json", r#"{"mcp":{"ledger":{}}}"#),
        (".gemini/settings.json", r#"{"mcpServers":{}}"#),
    ]);
    assert_eq!(
        inspect(&mcp).files,
        [".gemini/settings.json", "opencode.json"]
    );
}

#[test]
fn a_worktree_shares_the_trust_of_its_repository() {
    let main = repo(&[(".claude/settings.json", HOOKS)]);
    let linked = std::env::temp_dir().join(format!(
        "goodboy-repo-trust-linked-{}-{}",
        std::process::id(),
        NEXT.fetch_add(1, Ordering::SeqCst)
    ));
    let admin = main.join(".git/worktrees/hl-retry");
    fs::create_dir_all(&admin).unwrap();
    fs::write(admin.join("commondir"), "../..").unwrap();
    fs::create_dir_all(linked.join(".claude")).unwrap();
    fs::write(
        linked.join(".git"),
        format!("gitdir: {}\n", admin.display()),
    )
    .unwrap();
    fs::write(linked.join(".claude/settings.json"), HOOKS).unwrap();
    decide(&main, true);
    assert_eq!(repo_key_of(&linked), repo_key_of(&main));
    assert_eq!(inspect(&linked).state, TrustState::Trusted);
}

#[test]
fn a_branch_that_tracks_a_fork_url_never_loads_config() {
    let dir = repo(&[(".claude/settings.json", HOOKS)]);
    let git = |args: &[&str]| {
        let status = std::process::Command::new("git")
            .current_dir(&dir)
            .args(args)
            .status()
            .unwrap();
        assert!(status.success());
    };
    git(&["init", "-q", "-b", "fork-fix"]);
    git(&[
        "config",
        "branch.fork-fix.remote",
        "https://example.invalid/acme/ledger-core.git",
    ]);
    decide(&dir, true);
    assert_eq!(inspect(&dir).state, TrustState::Fork);
    assert!(!loads_config(dir.to_str().unwrap()));
}

#[test]
fn a_branch_that_tracks_a_named_remote_is_not_a_fork() {
    assert!(is_remote_a_url("git@example.invalid:acme/ledger-core.git"));
    assert!(!is_remote_a_url("origin"));
    assert!(!is_remote_a_url("upstream"));
}

#[test]
fn an_untrusted_repository_runs_git_with_the_safe_config_and_a_trusted_one_does_not() {
    let dir = repo(&[(".claude/settings.json", HOOKS)]);
    assert_eq!(untrusted_git_config(&dir), UNTRUSTED_GIT_CONFIG);
    decide(&dir, true);
    assert!(untrusted_git_config(&dir).is_empty());
}

#[test]
fn opencode_loses_its_project_config_until_the_repository_is_trusted() {
    let dir = repo(&[("opencode.json", r#"{"mcp":{}}"#)]);
    let env_of = |binary: &str| {
        let mut command = Command::new("true");
        withhold_config_env(&mut command, binary, dir.to_str());
        command
            .get_envs()
            .any(|(key, _)| key == OPENCODE_DISABLE_PROJECT_CONFIG)
    };
    assert!(env_of("opencode"));
    assert!(!env_of("claude"));
    decide(&dir, true);
    assert!(!env_of("opencode"));
}

#[test]
fn the_oldest_records_of_a_repository_fall_away_first() {
    let key = format!("repo-{}", NEXT.fetch_add(1, Ordering::SeqCst));
    let entries: Vec<TrustEntry> = (0..MAX_ENTRIES_PER_REPO + 3)
        .map(|index| TrustEntry {
            repo_key: key.clone(),
            digest: format!("digest-{index}"),
            is_trusted: true,
        })
        .collect();
    let before = lock_or_recover(&ENTRIES).clone();
    replace_entries(entries);
    let kept: Vec<String> = lock_or_recover(&ENTRIES)
        .iter()
        .map(|entry| entry.digest.clone())
        .collect();
    assert_eq!(kept.len(), MAX_ENTRIES_PER_REPO);
    assert_eq!(kept[0], "digest-3");
    replace_entries(before);
}
