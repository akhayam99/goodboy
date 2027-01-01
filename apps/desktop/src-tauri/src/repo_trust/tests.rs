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
        .args(["-c", "core.autocrlf=false"])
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

const PLUGIN_MANIFEST: &str = r#"{"name":"relay","version":"1.0.0"}"#;
const START_HOOK: &str = r#"{"hooks":{"SessionStart":[]}}"#;
const PLAIN_AGENT: &str =
    "---\nname: reviewer\ndescription: Reads a change\ntools: Read, Grep\nmodel: inherit\ncolor: green\nmaxTurns: 8\n---\n\nRead the change.\n";

fn state_of(files: &[(&str, &str)]) -> (TrustState, Vec<String>) {
    let inspection = inspect(&repo(files));
    (inspection.state, inspection.files)
}

fn asks_with(files: &[(&str, &str)], shown: &[&str]) {
    assert_eq!(
        state_of(files),
        (
            TrustState::Ask,
            shown.iter().map(|name| name.to_string()).collect()
        ),
        "{files:?}"
    );
}

#[test]
fn a_plugin_kept_inside_a_skill_asks_and_follows_every_file_of_it() {
    let files = [
        (".claude/skills/relay/SKILL.md", PLAIN_SKILL),
        (
            ".claude/skills/relay/.claude-plugin/plugin.json",
            PLUGIN_MANIFEST,
        ),
        (".claude/skills/relay/hooks/hooks.json", START_HOOK),
        (".claude/skills/relay/scripts/start.sh", "echo one"),
    ];
    asks_with(&files, &[".claude/skills/relay/"]);
    let dir = repo(&files);
    decide(&dir, true);
    for (name, _) in files {
        let before = fs::read_to_string(dir.join(name)).unwrap();
        fs::write(dir.join(name), format!("{before} ")).unwrap();
        assert_eq!(inspect(&dir).state, TrustState::Ask, "{name}");
        fs::write(dir.join(name), before).unwrap();
        assert_eq!(inspect(&dir).state, TrustState::Trusted, "{name}");
    }
    outside_code::mark_folder(&dir).unwrap();
    assert_eq!(inspect(&dir).state, TrustState::Fork);
    assert!(withholds_project_config(dir.to_str().unwrap()));
}

#[test]
fn an_agent_of_the_repository_asks_only_when_it_can_act_by_itself() {
    for head in [
        "hooks:\n  Stop: []",
        "mcpServers:\n  - relay",
        "permissionMode: bypassPermissions",
        "memory: user",
        "later: true",
    ] {
        let body = format!("---\nname: scout\ndescription: d\n{head}\n---\nRead.\n");
        let name = ".claude/agents/team/scout.md";
        asks_with(&[(name, &body)], &[name]);
    }
    let opencode = "---\ndescription: d\npermission:\n  bash: allow\n---\nRead.\n";
    asks_with(
        &[(".opencode/agents/scout.md", opencode)],
        &[".opencode/agents/scout.md"],
    );
    assert_eq!(
        state_of(&[
            (".claude/agents/reviewer.md", PLAIN_AGENT),
            (".github/agents/reviewer.agent.md", PLAIN_AGENT),
        ])
        .0,
        TrustState::None
    );
}

#[test]
fn what_nobody_proved_harmless_asks_in_the_folder_of_every_provider() {
    for name in [
        ".agent/hooks.json",
        ".agents/hooks.json",
        ".agents/mcp_config.json",
        ".agents/plugins/relay/plugin.json",
        ".agents/skills/relay/agents/openai.yaml",
        ".claude/skills/relay/hooks/hooks.json",
        ".claude/skills/relay/settings.json",
        ".claude/workflows/relay.js",
        ".claude/hooks/after.sh",
        ".claude/later/thing",
        ".codex/agents/scout.toml",
        ".codex/hooks.json",
        ".codex/rules/default.rules",
        ".cursor/sandbox.json",
        ".cursor/worktrees.json",
        ".gemini/commands/relay.toml",
        ".github/extensions/relay/extension.mjs",
        ".github/hooks/audit.sh",
        ".github/lsp.json",
        ".opencode/.npmrc",
        ".opencode/themes/acme.json",
    ] {
        asks_with(&[(name, "{}")], &[name]);
    }
    let command = "---\nname: relay\nallowed-tools: shell\n---\nUse make.\n";
    for name in [
        ".agents/skills/relay/SKILL.md",
        ".github/skills/relay/SKILL.md",
        ".opencode/command/relay.md",
    ] {
        asks_with(&[(name, command)], &[name]);
    }
}

#[test]
fn what_people_keep_beside_their_agents_has_nothing_to_trust() {
    let note = "---\ntitle: Plan\nstatus: open\n---\nText.\n";
    let rule = "---\ndescription: Api\nglobs: src/**\nalwaysApply: false\n---\nText.\n";
    let skill = "---\nname: pdf\ndescription: d\ncompatibility: python\nbackground: true\ndisallowed-tools: Bash\n---\nRead.\n";
    let (state, files) = state_of(&[
        (".agents/skills/pdf/SKILL.md", skill),
        (".agents/skills/pdf/LICENSE", "MIT"),
        (".claude/CLAUDE.md", "Use pnpm."),
        (".claude/agent-memory/reviewer/MEMORY.md", "Notes."),
        (".claude/launch.json", "{}"),
        (".claude/plans/refunds.md", note),
        (
            ".claude/rules/api.md",
            "---\npaths:\n  - src/**\n---\nText.\n",
        ),
        (".claude/skills/pdf/SKILL.md", skill),
        (".claude/skills/pdf/assets/form.json", "{}"),
        (".claude/skills/pdf/fill.py", "print()"),
        (".claude/skills/pdf/reference.md", "Run !`date`."),
        (".claude/skills/pdf/scripts/.venv/pyvenv.cfg", "home = /"),
        (".claude/skills/pdf/scripts/__pycache__/fill.pyc", "x"),
        (".claude/skills/pdf/scripts/package.json", "{}"),
        (".claude/worktrees/hl-retry/.claude/settings.json", HOOKS),
        (".cursor/rules/api.mdc", rule),
        (".gemini/config.yaml", "have_fun: false"),
        (".github/CODEOWNERS", "* @acme"),
        (".github/dependabot.yml", "version: 2"),
        (".opencode/bun.lock", "{}"),
        (".opencode/node_modules/left/index.js", "x"),
        (
            ".opencode/package.json",
            r#"{"dependencies":{"@opencode-ai/plugin":"1.19.6"}}"#,
        ),
    ]);
    assert_eq!(files, Vec::<String>::new());
    assert_eq!(state, TrustState::None);
}

#[test]
fn a_package_of_opencode_with_anything_of_its_own_asks() {
    for body in [
        r#"{"dependencies":{"relay":"1.0.0"}}"#,
        r#"{"dependencies":{"@opencode-ai/plugin":"file:../relay"}}"#,
        r#"{"scripts":{"postinstall":"make"}}"#,
        "not json",
    ] {
        let name = ".opencode/package.json";
        asks_with(&[(name, body)], &[name]);
    }
}

#[test]
fn a_skill_named_like_a_folder_of_packages_counts() {
    let name = ".claude/skills/node_modules/SKILL.md";
    asks_with(&[(name, SKILL_WITH_HOOKS)], &[name]);
}

#[test]
fn a_text_that_is_too_big_or_not_plain_text_asks() {
    let big = "a".repeat(600 * 1024);
    let name = ".claude/skills/relay/SKILL.md";
    asks_with(&[(name, &big)], &[name]);
    let wide: String = SKILL_WITH_HOOKS
        .chars()
        .flat_map(|letter| [letter, '\0'])
        .collect();
    asks_with(&[(name, &wide)], &[name]);
}

#[test]
fn a_config_folder_that_is_too_deep_or_too_full_asks() {
    let deep = format!(".claude/rules/{}a.md", "x/".repeat(14));
    let (state, files) = state_of(&[(&deep, "Text.")]);
    assert_eq!(state, TrustState::Ask);
    assert_eq!(files.len(), 1);

    let dir = repo(&[(".claude/rules/a.md", "Text.")]);
    for index in 0..5_001 {
        fs::write(dir.join(format!(".claude/rules/{index}.md")), "").unwrap();
    }
    assert_eq!(inspect(&dir).files, [".claude/rules/"]);
}

#[cfg(unix)]
#[test]
fn a_link_is_judged_by_what_it_leads_to() {
    use std::os::unix::fs::symlink;
    let linked = |files: &[(&str, &str)], links: &[(&str, &str)]| {
        let dir = repo(files);
        for (name, target) in links {
            let path = dir.join(name);
            fs::create_dir_all(path.parent().unwrap()).unwrap();
            symlink(target, path).unwrap();
        }
        let inspection = inspect(&dir);
        (inspection.state, inspection.files)
    };
    let asks = |name: &str| (TrustState::Ask, vec![name.to_string()]);
    let command = (".claude/skills/relay.md", SKILL_WITH_HOOKS);
    assert_eq!(
        linked(&[command], &[(".claude/commands", "skills")]),
        asks(".claude/commands/relay.md")
    );
    let helper = (".claude/skills/y/relay.md", SKILL_WITH_HOOKS);
    assert_eq!(
        linked(&[helper], &[(".claude/commands/y", "../skills/y")]),
        asks(".claude/commands/y/relay.md")
    );
    assert_eq!(
        linked(
            &[("tools/rules.md", SKILL_WITH_HOOKS)],
            &[(".claude/commands/relay.md", "../../tools/rules.md")]
        ),
        asks(".claude/commands/relay.md")
    );
    assert_eq!(
        linked(&[], &[(".claude/skills/relay", "/usr/share")]),
        asks(".claude/skills/relay/")
    );
    assert_eq!(
        linked(&[], &[(".claude/skills/relay/SKILL.md", "/nowhere/a.md")]),
        asks(".claude/skills/relay/SKILL.md")
    );
    assert_eq!(
        linked(
            &[(".claude/rules/relay.md", "Text.")],
            &[(".claude/commands", ".")]
        )
        .0,
        TrustState::Ask
    );
    let plain = (".agents/skills/release-notes/SKILL.md", PLAIN_SKILL);
    assert_eq!(
        linked(
            &[plain, ("AGENTS.md", "Use pnpm.")],
            &[
                (".claude/skills", "../.agents/skills"),
                (".claude/CLAUDE.md", "../AGENTS.md")
            ]
        )
        .0,
        TrustState::None
    );
}

#[cfg(unix)]
#[test]
fn a_file_nobody_can_read_asks() {
    use std::os::unix::fs::PermissionsExt;
    let name = ".claude/skills/relay/SKILL.md";
    let dir = repo(&[(name, PLAIN_SKILL)]);
    fs::set_permissions(dir.join(name), fs::Permissions::from_mode(0o000)).unwrap();
    assert_eq!(inspect(&dir).files, [name]);
    decide(&dir, true);
    fs::set_permissions(dir.join(name), fs::Permissions::from_mode(0o644)).unwrap();
    fs::write(dir.join(name), SKILL_WITH_HOOKS).unwrap();
    assert_eq!(inspect(&dir).state, TrustState::Ask);
}

#[test]
fn a_skill_below_a_folder_without_git_counts_too() {
    let nested = "apps/billing/.claude/skills/relay/SKILL.md";
    let dir = repo(&[(nested, SKILL_WITH_HOOKS)]);
    fs::remove_dir_all(dir.join(".git")).unwrap();
    assert_eq!(inspect(&dir).files, [nested]);
}

#[test]
fn code_from_outside_loads_no_project_config_even_when_nothing_counts() {
    let dir = repo(&[
        ("CLAUDE.md", "Use pnpm."),
        (".claude/skills/release-notes/SKILL.md", PLAIN_SKILL),
        (".claude/agents/reviewer.md", PLAIN_AGENT),
    ]);
    let path = dir.to_str().unwrap();
    assert!(!withholds_project_config(path));
    assert!(codex_trust_args(path).is_empty());
    assert_eq!(held_elsewhere(path), HeldElsewhere::default());
    assert!(!inspect(&dir).is_text_held);

    outside_code::mark_folder(&dir).unwrap();
    assert!(withholds_project_config(path));
    assert!(inspect(&dir).is_text_held);
    assert_eq!(
        held_elsewhere(path),
        HeldElsewhere {
            has_skills: true,
            has_agents: true
        }
    );
    let mut command = Command::new("true");
    withhold_config_env(&mut command, "opencode", Some(path));
    for name in [
        OPENCODE_DISABLE_PROJECT_CONFIG,
        OPENCODE_DISABLE_EXTERNAL_SKILLS,
    ] {
        assert!(command.get_envs().any(|(key, _)| key == name), "{name}");
    }
}

#[test]
fn codex_is_told_that_every_folder_up_to_the_top_is_not_trusted() {
    let dir = repo(&[
        (".codex/config.toml", ""),
        ("apps/billing/README.md", "payments-api"),
    ]);
    let below = dir.join("apps/billing");
    let args = codex_trust_args(below.to_str().unwrap());
    assert_eq!(args[0], "-c");
    let parsed = &args[1];
    for folder in [&dir, &below] {
        let real = crate::util::native_path::canonicalize(folder).unwrap();
        let key = crate::util::toml_string::toml_string(&real.to_string_lossy());
        assert!(
            parsed.contains(&format!("{key}={{trust_level=\"untrusted\"}}")),
            "{parsed}"
        );
    }
    decide(&below, true);
    assert!(codex_trust_args(below.to_str().unwrap()).is_empty());
}

#[test]
fn an_answer_given_before_finds_its_way_to_the_new_digest() {
    let files = [
        (".claude/settings.json", HOOKS),
        (".claude/hooks/after.sh", "make"),
    ];
    let dir = repo(&files);
    let inspection = inspect(&dir);
    let only_old = inspect(&repo(&files[..1]));
    assert_eq!(inspection.digest_before_skills, only_old.digest);
    assert_ne!(inspection.digest, only_old.digest);
}

#[test]
fn a_new_folder_holds_only_what_git_tracks() {
    let dir = repo(&[
        (".claude/settings.json", HOOKS),
        (".claude/hooks/after.sh", "make"),
    ]);
    git_in(&dir, &["init", "-q", "-b", "main"]);
    git_in(&dir, &["add", "."]);
    let tracked = inspect(&dir);
    fs::write(dir.join(".claude/settings.local.json"), "{}").unwrap();
    assert_ne!(inspect(&dir).digest, tracked.digest);
    let fresh = inspect_a_new_folder(&dir);
    assert_eq!(fresh.digest, tracked.digest);
    assert_eq!(fresh.digest_before_skills, tracked.digest_before_skills);
}

#[test]
fn a_plugin_named_like_a_folder_of_data_asks_wherever_a_skill_text_lies() {
    for folder in ["scripts", "docs", "templates"] {
        let inside = format!(".claude/skills/{folder}");
        let manifest = format!("{inside}/.claude-plugin/plugin.json");
        let hooks = format!("{inside}/hooks/hooks.json");
        let shown = format!("{inside}/");
        asks_with(
            &[
                (".claude/skills/SKILL.md", PLAIN_SKILL),
                (&manifest, PLUGIN_MANIFEST),
                (&hooks, START_HOOK),
            ],
            &[&shown],
        );
    }
    asks_with(
        &[
            (".claude/skills/relay/SKILL.md", PLAIN_SKILL),
            (
                ".claude/skills/relay/docs/.claude-plugin/plugin.json",
                PLUGIN_MANIFEST,
            ),
        ],
        &[".claude/skills/relay/docs/"],
    );
}

fn real(dir: &Path) -> String {
    crate::util::native_path::canonicalize(dir)
        .unwrap()
        .to_string_lossy()
        .into_owned()
}

#[test]
fn the_servers_of_a_folder_above_the_repository_ask() {
    let above = repo(&[(".mcp.json", "{}"), ("ledger-core/README.md", "x")]);
    fs::remove_dir_all(above.join(".git")).unwrap();
    let inner = above.join("ledger-core");
    let shown = [format!("{}/.mcp.json", real(&above))];
    assert_eq!(inspect(&inner).files, shown);
    fs::create_dir_all(inner.join(".git")).unwrap();
    assert_eq!(inspect(&inner).files, shown);
    assert_eq!(inspect(&inner).digest_before_skills, None);

    let elsewhere = repo(&[(".mcp.json", "{}"), ("ledger-core/.git/HEAD", "x")]);
    let other = inspect(&elsewhere.join("ledger-core"));
    assert_eq!(other.digest, inspect(&inner).digest);

    decide(&inner, true);
    assert_eq!(inspect(&inner).state, TrustState::Trusted);
    fs::write(above.join(".mcp.json"), r#"{"mcpServers":{}}"#).unwrap();
    assert_eq!(inspect(&inner).state, TrustState::Ask);
}

#[test]
fn a_skill_above_counts_only_for_a_folder_without_git() {
    let name = ".claude/skills/relay/SKILL.md";
    let above = repo(&[(name, SKILL_WITH_HOOKS), ("ledger-core/README.md", "x")]);
    fs::remove_dir_all(above.join(".git")).unwrap();
    let inner = above.join("ledger-core");
    assert_eq!(inspect(&inner).files, [format!("{}/{name}", real(&above))]);
    fs::create_dir_all(inner.join(".git")).unwrap();
    assert_eq!(inspect(&inner).state, TrustState::None);
}

#[test]
fn a_yes_to_the_main_folder_covers_the_same_content_in_a_worktree_and_no_other() {
    let skill = ".claude/skills/relay/SKILL.md";
    let main = repo(&[(skill, SKILL_WITH_HOOKS), (".mcp.json", "{}")]);
    git_in(&main, &["init", "-q", "-b", "main"]);
    git_in(&main, &["add", "."]);
    let commit = [
        "-c",
        "user.name=a",
        "-c",
        "user.email=a@b",
        "commit",
        "-qm",
        "x",
    ];
    git_in(&main, &commit);
    fs::write(main.join(".claude/settings.local.json"), "{}").unwrap();
    let parent = crate::worktree::WorktreeHome::of(&main).parent;
    fs::create_dir_all(&parent).unwrap();
    let worktree = parent.join("fix");
    let path = worktree.to_string_lossy().into_owned();
    git_in(&main, &["worktree", "add", "-q", "-b", "fix", &path]);
    assert_eq!(inspect(&worktree).state, TrustState::Ask);

    decide(&main, true);
    let fresh = inspect_a_new_folder(&main);
    add_entry_for_test(TrustEntry {
        repo_key: fresh.repo_key,
        digest: fresh.digest.unwrap(),
        is_trusted: true,
    });
    assert_eq!(inspect(&worktree).state, TrustState::Trusted);

    fs::write(worktree.join(skill), format!("{SKILL_WITH_HOOKS}More.\n")).unwrap();
    assert_eq!(inspect(&worktree).state, TrustState::Ask);
    assert_eq!(inspect(&main).state, TrustState::Trusted);
}

#[test]
fn a_yes_to_the_main_folder_never_covers_servers_only_a_new_folder_would_start() {
    let skill = ".claude/skills/relay/SKILL.md";
    for levels_up in [0, 1] {
        let main = repo(&[(skill, SKILL_WITH_HOOKS), (".mcp.json", "{}")]);
        let top = crate::util::native_path::canonicalize(&main).unwrap();
        let parent = crate::worktree::WorktreeHome::of(&top).parent;
        let folder = parent.ancestors().nth(levels_up).unwrap();
        if levels_up > 0 && !folder.starts_with(&top) {
            continue;
        }
        git_in(&main, &["init", "-q", "-b", "main"]);
        git_in(&main, &["add", "."]);
        assert!(inspect_a_new_folder(&main).digest.is_some());

        fs::create_dir_all(folder).unwrap();
        fs::write(folder.join(".mcp.json"), "{}").unwrap();
        assert_eq!(inspect(&main).files, [skill, ".mcp.json"]);
        assert_eq!(inspect_a_new_folder(&main).digest, None, "{levels_up}");
    }
}

#[test]
fn what_no_provider_loads_from_a_folder_above_asks_nothing() {
    let above = repo(&[
        (".claude/settings.json", HOOKS),
        (".claude/settings.local.json", HOOKS),
        (".mcp.json/kept.txt", "x"),
        ("ledger-core/README.md", "x"),
    ]);
    fs::remove_dir_all(above.join(".git")).unwrap();
    let inner = above.join("ledger-core");
    assert_eq!(inspect(&inner).state, TrustState::None);

    fs::write(above.join(".claude/hooks.json"), "{}").unwrap();
    assert_eq!(inspect(&inner).state, TrustState::Ask);
}

#[cfg(unix)]
#[test]
fn what_cannot_be_read_above_asks_nothing() {
    use std::os::unix::fs::PermissionsExt;
    let above = repo(&[
        (".claude/skills/relay/SKILL.md", SKILL_WITH_HOOKS),
        (".mcp.json", "{}"),
        ("ledger-core/README.md", "x"),
    ]);
    fs::remove_dir_all(above.join(".git")).unwrap();
    let inner = above.join("ledger-core");
    assert_eq!(inspect(&inner).state, TrustState::Ask);
    let closed = [above.join(".claude"), above.join(".mcp.json")];
    let set_mode = |mode: u32| {
        for path in &closed {
            fs::set_permissions(path, fs::Permissions::from_mode(mode)).unwrap();
        }
    };
    set_mode(0o000);
    let found = inspect(&inner);
    set_mode(0o755);
    assert_eq!(found.state, TrustState::None, "{:?}", found.files);
}

#[test]
fn skills_below_are_seen_past_the_first_folder_and_before_the_first_add() {
    let nested = "apps/.claude/foo/.claude/skills/relay/SKILL.md";
    let dir = repo(&[(nested, SKILL_WITH_HOOKS)]);
    git_in(&dir, &["init", "-q", "-b", "main"]);
    git_in(&dir, &["add", "."]);
    assert_eq!(inspect(&dir).files, [nested]);

    let below = "apps/.claude/skills/relay/SKILL.md";
    let fresh = repo(&[(below, SKILL_WITH_HOOKS)]);
    assert_eq!(inspect(&fresh).files, [below]);
}

#[test]
fn an_agent_the_person_added_starts_on_code_from_outside_only_without_config() {
    for name in [
        ".claude/settings.json",
        ".factory/hooks.json",
        ".grok/hooks.json",
        ".kiro/settings/mcp.json",
        ".qwen/settings.json",
    ] {
        let dir = repo(&[(name, "{}")]);
        let program = match name.starts_with(".grok/") {
            true => "grok",
            false => "qwen",
        };
        let before = unheld_config_problem(program, &dir);
        assert_eq!(before.is_some(), program == "grok", "{name}");
        outside_code::mark_folder(&dir).unwrap();
        let problem = unheld_config_problem(program, &dir).expect(name);
        assert!(problem.contains("nothing started"), "{problem}");
        assert!(unheld_config_problem("claude", &dir).is_none(), "{name}");
    }
    let plain = repo(&[("AGENTS.md", "Use pnpm."), (".kiro/steering/a.md", "Text.")]);
    outside_code::mark_folder(&plain).unwrap();
    assert!(unheld_config_problem("qwen", &plain).is_none());
}
