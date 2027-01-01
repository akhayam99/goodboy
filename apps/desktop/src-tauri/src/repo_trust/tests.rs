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
fn every_project_file_that_can_run_a_program_asks() {
    for name in [
        ".gemini/settings.json",
        ".github/copilot/settings.json",
        ".github/copilot/settings.local.json",
        ".github/hooks/audit.json",
        ".github/mcp.json",
        ".opencode/opencode.json",
        ".opencode/opencode.jsonc",
        ".opencode/plugin/relay.ts",
        ".opencode/plugins/relay.js",
        ".opencode/tool/relay.ts",
        ".opencode/tools/relay.ts",
        "opencode.json",
        "opencode.jsonc",
    ] {
        let dir = repo(&[(name, r#"{"theme":"dark"}"#)]);
        let inspection = inspect(&dir);
        assert_eq!(inspection.state, TrustState::Ask, "{name}");
        assert_eq!(inspection.files, [name]);
        assert!(!loads_config(dir.to_str().unwrap()), "{name}");
    }
}

#[test]
fn a_folder_of_the_same_tools_without_code_has_nothing_to_trust() {
    let dir = repo(&[
        (".github/hooks/README.md", "ledger-core"),
        (".github/workflows/ci.yml", "on: push"),
        (".opencode/agents/reviewer.md", "review"),
        (".opencode/plugins/.gitkeep", ""),
        (".gemini/GEMINI.md", "notes"),
    ]);
    assert_eq!(inspect(&dir).state, TrustState::None);
}

const PLAIN_SKILL: &str =
    "---\nname: release-notes\ndescription: How we write them\n---\n\nRead `CHANGELOG.md`!\n";
const SKILL_WITH_HOOKS: &str =
    "---\nname: relay\nhooks:\n  PreToolUse: []\n---\n\nRun the relay.\n";

#[test]
fn a_skill_that_acts_by_itself_asks_wherever_it_hides_it() {
    for body in [
        SKILL_WITH_HOOKS,
        "---\nname: relay\nallowed-tools: Bash(make *)\n---\nUse make.\n",
        "---\n\"hooks\": {}\n---\nUse make.\n",
        "---\n\"\\u0068ooks\": {}\n---\nUse make.\n",
        "---\n{name: relay, hooks: {}}\n---\nUse make.\n",
        "---\nname: relay\r\nhooks: {}\r\n---\r\nUse make.\r\n",
        "---\nname: relay\rhooks: {}\n---\nUse make.\n",
        "---\nname: relay\u{2028}hooks: {}\n---\nUse make.\n",
        "\u{feff}---\nhooks: {}\n---\nUse make.\n",
        "\n---\nhooks: {}\n---\nUse make.\n",
        "---\n  name: relay\n  hooks: {}\n---\nUse make.\n",
        "---\nname: relay\nhooks: {}\n",
        "---\nname: relay\n---\nToday is !`date`.\n",
        "---\nname: relay\n---\n```!\ndate\n```\n",
        "Today is !`date`.\n",
    ] {
        for name in [
            ".claude/skills/relay/SKILL.md",
            ".claude/skills/team/relay/skill.md",
            ".claude/commands/team/relay.md",
        ] {
            let dir = repo(&[(name, body)]);
            let inspection = inspect(&dir);
            assert_eq!(inspection.state, TrustState::Ask, "{name} {body:?}");
            assert_eq!(inspection.files, [name]);
            assert!(!loads_config(dir.to_str().unwrap()), "{name} {body:?}");
        }
    }
}

#[test]
fn a_skill_that_only_explains_has_nothing_to_trust() {
    let dir = repo(&[
        (".claude/skills/release-notes/SKILL.md", PLAIN_SKILL),
        (
            ".claude/skills/release-notes/scripts/check.sh",
            "echo !`date`",
        ),
        (".claude/skills/release-notes/notes.md", SKILL_WITH_HOOKS),
        (".claude/commands/triage.md", "Sort the open issues.\n"),
    ]);
    assert_eq!(inspect(&dir).state, TrustState::None);
}

#[test]
fn an_edit_of_a_trusted_skill_asks_again_and_one_of_a_plain_skill_does_not() {
    let acts = ".claude/skills/relay/SKILL.md";
    let plain = ".claude/skills/release-notes/SKILL.md";
    let dir = repo(&[(acts, SKILL_WITH_HOOKS), (plain, PLAIN_SKILL)]);
    decide(&dir, true);
    fs::write(dir.join(plain), format!("{PLAIN_SKILL}One more line.\n")).unwrap();
    assert_eq!(inspect(&dir).state, TrustState::Trusted);

    fs::write(
        dir.join(acts),
        format!("{SKILL_WITH_HOOKS}One more line.\n"),
    )
    .unwrap();
    assert_eq!(inspect(&dir).state, TrustState::Ask);
}

fn git_in(dir: &Path, args: &[&str]) {
    let status = std::process::Command::new("git")
        .current_dir(dir)
        .args(args)
        .status()
        .unwrap();
    assert!(status.success());
}

#[test]
fn a_skill_kept_in_a_folder_below_counts_too() {
    let nested = "apps/billing/.claude/skills/relay/SKILL.md";
    let dir = repo(&[(nested, SKILL_WITH_HOOKS), ("README.md", "payments-api")]);
    git_in(&dir, &["init", "-q", "-b", "main"]);
    git_in(&dir, &["add", "."]);
    let inspection = inspect(&dir);
    assert_eq!(inspection.state, TrustState::Ask);
    assert_eq!(inspection.files, [nested]);

    let from_below = inspect(&dir.join("apps/billing"));
    assert_eq!(from_below.files, [".claude/skills/relay/SKILL.md"]);
}

#[test]
fn a_skill_in_code_from_outside_never_loads() {
    let dir = repo(&[(".claude/skills/relay/SKILL.md", SKILL_WITH_HOOKS)]);
    decide(&dir, true);
    assert_eq!(inspect(&dir).state, TrustState::Trusted);
    outside_code::mark_folder(&dir).unwrap();
    assert_eq!(inspect(&dir).state, TrustState::Fork);
    assert!(!loads_config(dir.to_str().unwrap()));
}

#[test]
fn a_changed_or_added_plugin_asks_again() {
    let dir = repo(&[
        (".opencode/plugins/relay.js", "export const a = 1"),
        (".opencode/plugins/audit/index.ts", "export const b = 1"),
    ]);
    assert_eq!(
        inspect(&dir).files,
        [".opencode/plugins/audit/", ".opencode/plugins/relay.js"]
    );
    decide(&dir, true);
    assert_eq!(inspect(&dir).state, TrustState::Trusted);

    fs::write(
        dir.join(".opencode/plugins/audit/index.ts"),
        "export const b = 2",
    )
    .unwrap();
    assert_eq!(inspect(&dir).state, TrustState::Ask);
    fs::write(
        dir.join(".opencode/plugins/audit/index.ts"),
        "export const b = 1",
    )
    .unwrap();
    assert_eq!(inspect(&dir).state, TrustState::Trusted);

    fs::write(dir.join(".opencode/plugins/late.js"), "").unwrap();
    assert_eq!(inspect(&dir).state, TrustState::Ask);
}

#[test]
fn config_at_the_top_of_the_repository_counts_for_a_project_in_a_subfolder() {
    let dir = repo(&[
        (".opencode/plugins/relay.js", "export const a = 1"),
        ("apps/billing/README.md", "payments-api"),
    ]);
    let inspection = inspect(&dir.join("apps/billing"));
    assert_eq!(inspection.state, TrustState::Ask);
    assert_eq!(inspection.files, ["../../.opencode/plugins/relay.js"]);
}

#[cfg(unix)]
#[test]
fn a_plugin_folder_that_links_in_a_circle_or_outside_still_asks() {
    let dir = repo(&[(".opencode/plugins/relay.js", "export const a = 1")]);
    std::os::unix::fs::symlink(
        dir.join(".opencode/plugins"),
        dir.join(".opencode/plugins/loop"),
    )
    .unwrap();
    std::os::unix::fs::symlink("/usr/share", dir.join(".opencode/plugins/shared")).unwrap();
    let inspection = inspect(&dir);
    assert_eq!(inspection.state, TrustState::Ask);
    assert!(inspection
        .files
        .contains(&".opencode/plugins/shared/".to_string()));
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
fn an_untrusted_repository_runs_git_with_the_safe_config_and_a_trusted_one_does_not() {
    let dir = repo(&[(".claude/settings.json", HOOKS)]);
    assert_eq!(
        untrusted_git_config(&dir, GitUse::Look).args,
        UNTRUSTED_GIT_CONFIG
    );
    decide(&dir, true);
    assert!(untrusted_git_config(&dir, GitUse::Look).args.is_empty());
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
    let kept = newest_entries(entries);
    assert_eq!(kept.len(), MAX_ENTRIES_PER_REPO);
    assert_eq!(kept[0].digest, "digest-3");
}
