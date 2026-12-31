use std::os::unix::fs::{symlink, PermissionsExt};
use std::path::{Path, PathBuf};
use std::process::Command;

use crate::app_paths::{data_dir_under, DataDirUnderParams};
use crate::cursor_config::{chat_config, chat_denied_rules, write_run_config, RunConfigParams};
use crate::providers::cli_args::{
    side_job_args, side_job_stdin, turn_args, turn_args_with_prompt, turn_stdin, warm_voice_args,
    Job, SideJob,
};
use crate::providers::launch_guard::LaunchGuardArgs;
use crate::providers::role_tools::RoleToolsArgs;
use crate::repo_trust::{
    add_entry_for_test, inspect, repo_key_of, untrusted_git_config, withhold_config_env, GitUse,
    TrustEntry, TrustState,
};
use crate::turn::SpawnOneArgs;
use crate::worktree::{
    collect_orphans, contained_worktrees_parent, worktree_create, worktree_git_common_dir,
    worktree_git_dir, worktree_inspect, worktree_list_registered, CreateArgs,
};

const BINARIES: [&str; 6] = [
    "claude",
    "cursor-agent",
    "codex",
    "agy",
    "copilot",
    "opencode",
];
const MODES: [&str; 4] = ["default", "acceptEdits", "plan", "bypassPermissions"];

struct Record {
    name: &'static str,
    masks: Vec<(String, &'static str)>,
    lines: Vec<String>,
}

impl Record {
    fn new(name: &'static str) -> Self {
        let mut record = Self {
            name,
            masks: Vec::new(),
            lines: Vec::new(),
        };
        let exe = std::env::current_exe().expect("the test program");
        record.mask(&exe, "{exe}");
        record
    }

    fn mask(&mut self, path: &Path, name: &'static str) {
        let canonical = std::fs::canonicalize(path).unwrap_or_else(|_| path.to_path_buf());
        for form in [canonical, path.to_path_buf()] {
            self.masks.push((
                form.to_string_lossy().trim_end_matches('/').to_string(),
                name,
            ));
        }
        self.masks
            .sort_by_key(|(text, _)| std::cmp::Reverse(text.len()));
    }

    fn mask_apart(&mut self, path: &Path, name: &'static str) {
        self.masks.push((path.to_string_lossy().into_owned(), name));
        self.masks
            .sort_by_key(|(text, _)| std::cmp::Reverse(text.len()));
    }

    fn tell(&mut self, label: &str, value: impl std::fmt::Debug) {
        let mut text = format!("{value:?}");
        for (from, to) in &self.masks {
            text = text.replace(from.as_str(), to);
        }
        self.lines.push(format!("{label}: {text}"));
    }

    fn check(self) {
        let file = Path::new(env!("CARGO_MANIFEST_DIR"))
            .join("tests/golden/mac-and-linux")
            .join(format!("{}.txt", self.name));
        let found = format!("{}\n", self.lines.join("\n"));
        if !file.exists() && std::env::var_os("CI").is_none() {
            std::fs::create_dir_all(file.parent().expect("a folder")).expect("create the folder");
            std::fs::write(&file, &found).expect("write the golden text");
            return;
        }
        let kept = std::fs::read_to_string(&file).expect("read the golden text");
        let changed: Vec<String> = kept
            .lines()
            .zip(found.lines())
            .filter(|(old, new)| old != new)
            .map(|(old, new)| format!("- {old}\n+ {new}"))
            .collect();
        assert!(
            changed.is_empty(),
            "{} lines moved in {}:\n{}",
            changed.len(),
            self.name,
            changed.join("\n")
        );
        assert_eq!(kept, found);
    }
}

fn strings(parts: &[&str]) -> Vec<String> {
    parts.iter().map(|part| part.to_string()).collect()
}

fn plain_args<'a>(binary: &'a str, mode: &'a str) -> SpawnOneArgs<'a> {
    SpawnOneArgs {
        run_id: "run-1",
        binary,
        model: "model-1",
        working_dir: "/work/ledger-core",
        writable_roots: &[],
        read_roots: &[],
        query_socket_directory: Some("/work/.goodboy/query"),
        prompt: "say hi",
        permission_mode: mode,
        allowed_tools: &[],
        once_allows: &[],
        disallowed_tools: &[],
        resume_session_id: None,
        system_prompt: None,
        effort: None,
        api_key_env: None,
        credential_id: None,
        custom_run: None,
        acp_run: None,
        workspace_id: None,
        session_id: None,
        mount_id: None,
        agent_id: None,
        workflow_run_id: None,
        cursor_max_mode: false,
        writer_lease: None,
        write_set_lease: None,
        confined_role: None,
        blocks_push: false,
        is_auto_child: false,
        can_reach_pull_request: false,
        excludes_tmp: false,
        is_attachment_read_needed: false,
        launch_guard: None,
        role_tools: None,
        claude_mcp_config: None,
    }
}

fn scratch(tag: &str) -> PathBuf {
    let dir = std::env::temp_dir().join(format!("goodboy-golden-{tag}-{}", std::process::id()));
    let _ = std::fs::remove_dir_all(&dir);
    std::fs::create_dir_all(&dir).expect("create the scratch folder");
    dir
}

fn run_git(dir: &Path, args: &[&str]) {
    let output = Command::new("git")
        .arg("-C")
        .arg(dir)
        .args([
            "-c",
            "user.name=Harborline",
            "-c",
            "user.email=dev@example.com",
        ])
        .args(args)
        .env("GIT_CONFIG_GLOBAL", "/dev/null")
        .env("GIT_CONFIG_SYSTEM", "/dev/null")
        .env("GIT_AUTHOR_DATE", "2026-01-01T00:00:00Z")
        .env("GIT_COMMITTER_DATE", "2026-01-01T00:00:00Z")
        .output()
        .expect("run git");
    assert!(
        output.status.success(),
        "git {args:?}: {}",
        String::from_utf8_lossy(&output.stderr)
    );
}

fn repo_at(path: &Path) {
    std::fs::create_dir_all(path).expect("create the repository folder");
    run_git(path, &["init", "-q", "-b", "main"]);
    std::fs::write(path.join("README.md"), "ledger\n").expect("write a file");
    run_git(path, &["add", "."]);
    run_git(path, &["commit", "-q", "-m", "first"]);
}

fn create_args(repo: &str, branch: &str, parent: Option<String>) -> CreateArgs {
    CreateArgs {
        repo_path: repo.to_string(),
        branch_name: branch.to_string(),
        parent_dir: parent,
        existing_branch: None,
        fallback_ref: None,
        base_branch: Some("main".to_string()),
        dir_name: None,
    }
}

fn env_of(command: &Command) -> Vec<(String, Option<String>)> {
    let mut env: Vec<(String, Option<String>)> = command
        .get_envs()
        .map(|(key, value)| {
            (
                key.to_string_lossy().into_owned(),
                value.map(|text| text.to_string_lossy().into_owned()),
            )
        })
        .collect();
    env.sort();
    env
}

#[test]
fn every_agent_starts_with_the_same_words() {
    let mut record = Record::new("agent-args");
    record.mask(&std::env::temp_dir(), "{temp}");
    let allowed = strings(&[
        "Bash(git status *)",
        "Read(//work/ledger-core/**)",
        "Edit",
        "Bash(a),Bash(b)",
    ]);
    let denied = strings(&["Bash", "Bash(git push *)", "WebFetch", "mcp__*"]);
    let once = strings(&[
        "Bash(pnpm test --filter ledger-core)",
        "Read(//work/notify-relay/README.md)",
        r#"exact:{"tool":"Edit","field":"*","value":"{\"file_path\":\"src/a.ts\",\"new_string\":\"2\",\"old_string\":\"1\"}"}"#,
        "exact:{\"tool\":\"Bash\",\"field\":\"command\",\"value\":\"rm -rf build/*\"}",
        r#"exact:{"tool":"mcp__payments__refund","field":"*","value":"{\"order\":\"a-1\"}"}"#,
    ]);
    let writable = strings(&["/work/notify relay", "/work/payments-api/"]);
    let readable = strings(&["/work/payments-api/", "/work/café"]);
    let shell_role = RoleToolsArgs {
        tools: strings(&["Read", "Grep", "Glob", "Bash"]),
        allowed: strings(&[
            "Bash(\"$GOODBOY_BIN\" query github pr:*)",
            "Bash(git log:*)",
        ]),
        denied: strings(&["Bash(git push:*)", "WebFetch"]),
        is_grant_only: true,
    };
    let reading_role = RoleToolsArgs {
        tools: strings(&["Read", "Grep"]),
        allowed: Vec::new(),
        denied: strings(&["Bash"]),
        is_grant_only: true,
    };
    let guard = LaunchGuardArgs {
        denied_tools: strings(&["Bash(gh pr merge:*)"]),
        env: Vec::new(),
        is_network_off: true,
    };
    for binary in BINARIES {
        for mode in MODES {
            let plain = || plain_args(binary, mode);
            let cases = [
                ("plain", plain()),
                (
                    "rules",
                    SpawnOneArgs {
                        allowed_tools: &allowed,
                        disallowed_tools: &denied,
                        ..plain()
                    },
                ),
                (
                    "once",
                    SpawnOneArgs {
                        allowed_tools: &allowed,
                        once_allows: &once,
                        ..plain()
                    },
                ),
                (
                    "once in a reading role",
                    SpawnOneArgs {
                        allowed_tools: &allowed,
                        once_allows: &once,
                        confined_role: Some("reviewer"),
                        ..plain()
                    },
                ),
                (
                    "folders",
                    SpawnOneArgs {
                        writable_roots: &writable,
                        read_roots: &readable,
                        confined_role: Some("scout"),
                        excludes_tmp: true,
                        ..plain()
                    },
                ),
                (
                    "writer",
                    SpawnOneArgs {
                        writable_roots: &writable,
                        read_roots: &readable,
                        confined_role: Some("implementer"),
                        is_auto_child: true,
                        launch_guard: Some(&guard),
                        excludes_tmp: true,
                        ..plain()
                    },
                ),
                (
                    "lead",
                    SpawnOneArgs {
                        confined_role: Some("auto"),
                        resume_session_id: Some("resume-1"),
                        system_prompt: Some("You lead."),
                        effort: Some("high"),
                        ..plain()
                    },
                ),
                (
                    "shell role",
                    SpawnOneArgs {
                        confined_role: Some("git"),
                        role_tools: Some(&shell_role),
                        prompt: "run \"$GOODBOY_BIN\" query github pr",
                        ..plain()
                    },
                ),
                (
                    "reading role",
                    SpawnOneArgs {
                        confined_role: Some("scout"),
                        role_tools: Some(&reading_role),
                        ..plain()
                    },
                ),
                (
                    "with servers",
                    SpawnOneArgs {
                        claude_mcp_config: Some("/work/.goodboy/mcp.json"),
                        disallowed_tools: &denied,
                        ..plain()
                    },
                ),
            ];
            for (name, args) in &cases {
                record.tell(&format!("{binary} {mode} {name}"), turn_args(binary, args));
                record.tell("  stdin", turn_stdin(binary, args));
            }
            let args = plain();
            record.tell(
                &format!("{binary} {mode} prompt in the words"),
                turn_args_with_prompt(binary, &args),
            );
        }
    }
    record.check();
}

#[test]
fn every_side_job_starts_with_the_same_words() {
    let mut record = Record::new("side-job-args");
    let read_dirs = strings(&["/work/notify relay", "/work/café"]);
    for provider in [
        "anthropic",
        "cursor",
        "codex",
        "gemini",
        "copilot",
        "opencode",
        "openrouter",
        "moonshot",
        "custom",
        "acp",
        "unknown",
    ] {
        for job in [Job::Turn, Job::Summarizer] {
            for tools_disabled in [false, true] {
                let side = SideJob {
                    job,
                    provider_id: provider,
                    model: "model-1",
                    system_prompt: "Be short.",
                    user_message: "What changed?",
                    working_dir: Some("/work/ledger-core"),
                    read_dirs: &read_dirs,
                    tools_disabled,
                    effort: Some("low"),
                };
                let label = format!("{provider} {job:?} tools off {tools_disabled}");
                record.tell(&label, side_job_args(&side));
                record.tell("  stdin", side_job_stdin(&side));
                record.tell("  warm voice", warm_voice_args(&side));
            }
        }
    }
    record.check();
}

#[test]
fn every_agent_program_starts_with_the_same_environment() {
    let mut record = Record::new("agent-env");
    record.mask_apart(Path::new(crate::path_env::resolved_path()), "{path}");
    for binary in
        BINARIES
            .into_iter()
            .chain(["/opt/tools/claude", "git", "gh", "node", "goodboy-acp"])
    {
        let command = crate::path_env::command(binary);
        record.tell(
            binary,
            (
                command.get_program(),
                env_of(&command),
                command.get_current_dir(),
            ),
        );
    }
    record.tell(
        "the login path has no doubles",
        crate::path_env::resolved_path()
            .split(':')
            .collect::<std::collections::HashSet<_>>()
            .len()
            == crate::path_env::resolved_path().split(':').count(),
    );
    record.tell("a program with a slash", crate::path_env::which("/opt/x/y"));
    record.tell("sh", crate::path_env::which("sh").is_some());
    record.check();
}

#[test]
fn the_folders_of_the_app_keep_their_names() {
    let mut record = Record::new("app-folders");
    let home = dirs::home_dir().expect("a home");
    record.mask(&home, "{home}");
    let data = crate::app_paths::data_dir().expect("a data dir");
    record.mask(data.parent().expect("a home for the tests"), "{home}");
    for typed in ["/home/rowan", "/home/rowan/", "/", "/home/Ro Wan é"] {
        record.tell(
            typed,
            data_dir_under(DataDirUnderParams {
                home: Path::new(typed),
            }),
        );
    }
    record.tell("data", crate::app_paths::data_dir());
    record.tell("query", crate::query_bridge::socket_directory());
    record.tell("resolve copy", crate::history::resolve_copy_path_of("a-1"));
    record.tell("reservations", crate::history::reservations_dir());
    record.tell("claude", crate::mcp_claude_config::user_config_path());
    record.tell("claude plugins", crate::mcp_claude_config::plugins_path());
    record.tell(
        "once",
        crate::providers::once_allows::used_folder_in(Path::new("/tmp"), "run-1"),
    );
    record.tell(
        "chat images",
        crate::chat_images::turn_root_in(Path::new("/tmp"), "run-1"),
    );
    record.tell(
        "scrollback",
        crate::terminal_scrollback::dir_in(Path::new("/data/app")),
    );
    record.check();
}

#[test]
fn a_new_worktree_is_saved_under_the_same_path() {
    let mut record = Record::new("worktree-paths");
    let root = scratch("trees");
    let real = std::fs::canonicalize(&root).expect("the real folder");
    record.mask_apart(&real, "{real}");
    if real != root {
        record.mask_apart(&root, "{typed}");
    }
    let typed_root = real.to_string_lossy().into_owned();
    for name in ["ledger-core", "Notify Relay", "payments'api", "ünïcode é"] {
        repo_at(&real.join(name));
    }
    symlink(real.join("ledger-core"), real.join("linked")).expect("link the repository");
    let repo = |name: &str| format!("{typed_root}/{name}");
    let inside = |name: &str| format!("{typed_root}/{name}/.goodboy/worktrees");
    let cases: Vec<(&str, String, Option<String>)> = vec![
        ("no parent", repo("ledger-core"), None),
        (
            "asked parent",
            repo("ledger-core"),
            Some(inside("ledger-core")),
        ),
        (
            "asked parent, last slash",
            repo("ledger-core"),
            Some(format!("{}/", inside("ledger-core"))),
        ),
        (
            "asked parent, double slash",
            repo("ledger-core"),
            Some(format!("{}//.goodboy//worktrees", repo("ledger-core"))),
        ),
        (
            "asked parent, dot",
            repo("ledger-core"),
            Some(format!("{}/./.goodboy/worktrees", repo("ledger-core"))),
        ),
        (
            "asked parent, up and down",
            repo("ledger-core"),
            Some(format!(
                "{}/../ledger-core/.goodboy/worktrees",
                repo("ledger-core")
            )),
        ),
        (
            "repository, last slash",
            format!("{}/", repo("ledger-core")),
            None,
        ),
        (
            "repository, last slash, asked parent",
            format!("{}/", repo("ledger-core")),
            Some(inside("ledger-core")),
        ),
        (
            "repository, double slash",
            format!("{typed_root}//ledger-core"),
            None,
        ),
        ("through a link", repo("linked"), None),
        (
            "through a link, real parent",
            repo("linked"),
            Some(inside("ledger-core")),
        ),
        (
            "another parent",
            repo("ledger-core"),
            Some(format!("{typed_root}/My Trees")),
        ),
        ("spaces", repo("Notify Relay"), None),
        ("a quote", repo("payments'api"), None),
        ("accents", repo("ünïcode é"), None),
    ];
    for (index, (label, repository, parent)) in cases.into_iter().enumerate() {
        let branch = format!("feat/Case {index} É").replace(' ', "-");
        let made = tauri::async_runtime::block_on(worktree_create(create_args(
            &repository,
            &branch,
            parent.clone(),
        )));
        record.tell(label, made.as_ref().map_err(ToString::to_string));
        let Ok(made) = made else {
            continue;
        };
        let again = tauri::async_runtime::block_on(worktree_create(create_args(
            &repository,
            &branch,
            parent,
        )));
        record.tell("  again", again.map_err(|error| error.to_string()));
        record.tell(
            "  inspected",
            tauri::async_runtime::block_on(worktree_inspect(
                repository.clone(),
                made.worktree_path.clone(),
            ))
            .map_err(|error| error.to_string()),
        );
        record.tell(
            "  git folder",
            tauri::async_runtime::block_on(worktree_git_dir(made.worktree_path.clone())),
        );
        record.tell(
            "  shared git folder",
            tauri::async_runtime::block_on(worktree_git_common_dir(repository.clone())),
        );
        record.tell(
            "  git file",
            std::fs::read_to_string(Path::new(&made.worktree_path).join(".git")).ok(),
        );
    }
    for name in [
        "ledger-core",
        "ledger-core/",
        "linked",
        "Notify Relay",
        "ünïcode é",
    ] {
        let repository = repo(name);
        record.tell(
            &format!("parent of {name}"),
            contained_worktrees_parent(Path::new(&repository)),
        );
        record.tell(
            &format!("orphans of {name}"),
            collect_orphans(Path::new(&repository), &[], &[]),
        );
        let known: Vec<String> = collect_orphans(Path::new(&repository), &[], &[])
            .into_iter()
            .map(|orphan| format!("{}/", orphan.path))
            .collect();
        record.tell(
            &format!("orphans of {name}, all known with a last slash"),
            collect_orphans(Path::new(&repository), &[], &known),
        );
        record.tell(
            &format!("registered in {name}"),
            tauri::async_runtime::block_on(worktree_list_registered(repository, known))
                .map_err(|error| error.to_string()),
        );
    }
    record.tell(
        "excluded",
        std::fs::read_to_string(real.join("ledger-core/.git/info/exclude"))
            .unwrap_or_default()
            .lines()
            .filter(|line| !line.starts_with('#'))
            .map(str::to_string)
            .collect::<Vec<_>>(),
    );
    let _ = std::fs::remove_dir_all(&root);
    record.check();
}

#[test]
fn a_folder_trusted_before_stays_trusted() {
    let mut record = Record::new("folder-trust");
    let root = scratch("trust");
    let real = std::fs::canonicalize(&root).expect("the real folder");
    record.mask(&real, "{root}");
    let repo = real.join("Ledger Core é");
    repo_at(&repo);
    record.tell("nothing to run", inspect(&repo));
    std::fs::create_dir_all(repo.join(".claude")).expect("create a folder");
    std::fs::write(repo.join(".claude/settings.json"), "{\"hooks\":{}}\n").expect("write settings");
    std::fs::write(repo.join(".mcp.json"), "{\r\n}\r\n").expect("write servers");
    record.tell("agent files", inspect(&repo));
    for setting in [
        ["core.fsmonitor", "./watch.sh"],
        ["diff.ledger.textconv", "~/bin/show it"],
        ["filter.Ledger.clean", "sed \"s/a/b/\""],
        ["alias.st", "!echo hi"],
    ] {
        run_git(&repo, &["config", setting[0], setting[1]]);
    }
    let asked = inspect(&repo);
    record.tell("agent files and git programs", &asked);
    for git_use in [GitUse::Look, GitUse::Write] {
        record.tell("held back", untrusted_git_config(&repo, git_use));
    }
    for binary in ["claude", "opencode"] {
        let mut command = Command::new(binary);
        withhold_config_env(&mut command, binary, repo.to_str());
        record.tell(&format!("held back from {binary}"), env_of(&command));
    }
    let saved = format!(
        "[{{\"repoKey\":{:?},\"digest\":{:?},\"isTrusted\":true}}]",
        asked.repo_key,
        asked.digest.clone().unwrap_or_default()
    );
    record.tell("saved row", &saved);
    let rows: Vec<TrustEntry> = serde_json::from_str(&saved).expect("read the saved row");
    for row in rows {
        add_entry_for_test(row);
    }
    let made = tauri::async_runtime::block_on(worktree_create(create_args(
        &repo.to_string_lossy(),
        "feat/one",
        None,
    )))
    .expect("make a worktree");
    symlink(&repo, real.join("linked")).expect("link the repository");
    for dir in [
        repo.clone(),
        PathBuf::from(format!("{}/", repo.display())),
        real.join("linked"),
        PathBuf::from(&made.worktree_path),
    ] {
        record.tell(
            &format!("key of {}", dir.display()).replace(real.to_string_lossy().as_ref(), "{root}"),
            repo_key_of(&dir),
        );
        record.tell("  state", inspect(&dir));
    }
    assert_eq!(inspect(&repo).state, TrustState::Trusted);
    let _ = std::fs::remove_dir_all(&root);
    record.check();
}

#[test]
fn the_files_a_chat_never_reads_keep_their_names() {
    let mut record = Record::new("cursor-rules");
    for home in [
        "/home/rowan",
        "/home/rowan/",
        "/home/Ro Wan é",
        "/home//rowan",
        "/",
    ] {
        record.tell(home, chat_denied_rules(Some(Path::new(home))));
    }
    record.tell("no home", chat_denied_rules(None));
    record.tell(
        "config",
        chat_config(Some(Path::new("/home/rowan")), true).to_string(),
    );
    let root = scratch("cursor");
    let source = root.join("source");
    std::fs::create_dir_all(&source).expect("create the source");
    std::fs::write(
        source.join("cli-config.json"),
        r#"{"permissions":{"allow":["Shell(ls)","Mcp(x:y)"],"deny":["Shell(rm)"]},"model":"m"}"#,
    )
    .expect("write a config");
    for (is_force, is_read_only) in [(false, false), (true, false), (false, true)] {
        let target = root.join(format!("target-{is_force}-{is_read_only}"));
        write_run_config(RunConfigParams {
            source: &source,
            target: &target,
            is_max_mode: true,
            is_force,
            is_read_only,
        })
        .expect("write the run config");
        record.tell(
            &format!("run config force {is_force} reading {is_read_only}"),
            std::fs::read_to_string(target.join("cli-config.json")).expect("read it back"),
        );
        record.tell(
            "  mode",
            std::fs::metadata(target.join("cli-config.json"))
                .expect("its facts")
                .permissions()
                .mode()
                & 0o777,
        );
    }
    let _ = std::fs::remove_dir_all(&root);
    record.check();
}

#[test]
fn a_terminal_gets_the_same_startup_files() {
    let mut record = Record::new("terminal-hook");
    let root = scratch("terminal");
    record.mask(&root, "{root}");
    for shell in ["/bin/zsh", "/opt/homebrew/bin/zsh", "/bin/bash", "fish"] {
        record.tell(
            shell,
            crate::terminal_shell_hook::hook_env(
                shell,
                &root,
                None,
                Some("/home/rowan".to_string()),
            ),
        );
    }
    for name in [".zshenv", ".zprofile", ".zshrc", ".zlogin"] {
        record.tell(
            name,
            std::fs::read_to_string(root.join("zsh").join(name)).expect("read a startup file"),
        );
    }
    let _ = std::fs::remove_dir_all(&root);
    record.check();
}

#[cfg(target_os = "macos")]
#[test]
fn an_accent_typed_in_another_way_keeps_its_path_on_a_mac() {
    let mut record = Record::new("worktree-accents-on-mac");
    let root = scratch("accents");
    let real = std::fs::canonicalize(&root).expect("the real folder");
    record.mask(&real, "{root}");
    let joined = "caf\u{e9}";
    let apart = "cafe\u{301}";
    for (index, (kept, typed)) in [
        (joined, joined),
        (joined, apart),
        (apart, joined),
        (apart, apart),
    ]
    .into_iter()
    .enumerate()
    {
        let folder = real.join(format!("case-{index}"));
        repo_at(&folder.join(kept));
        let repository = folder.join(typed);
        let made = tauri::async_runtime::block_on(worktree_create(create_args(
            &repository.to_string_lossy(),
            "feat/one",
            None,
        )))
        .expect("make a worktree");
        let bytes = |text: &str| text.escape_unicode().to_string().replace("\\u{", "{");
        let tail = |text: &str| bytes(text.rsplit_once("case-").expect("a case").1);
        record.tell(&format!("case {index}"), tail(&made.worktree_path));
        let again = tauri::async_runtime::block_on(worktree_create(create_args(
            &repository.to_string_lossy(),
            "feat/one",
            None,
        )));
        record.tell(
            "  again",
            again
                .map(|found| (found.reused, tail(&found.worktree_path)))
                .map_err(|error| error.to_string().contains("already")),
        );
        let inspected = tauri::async_runtime::block_on(worktree_inspect(
            repository.to_string_lossy().into_owned(),
            made.worktree_path.clone(),
        ))
        .expect("look at the worktree");
        record.tell(
            "  inspected",
            serde_json::to_value(&inspected).expect("json")["path"]
                .as_str()
                .map(tail),
        );
        record.tell("  key", tail(&repo_key_of(&repository)));
        record.tell(
            "  left behind",
            collect_orphans(&repository, &[], std::slice::from_ref(&made.worktree_path)).len(),
        );
    }
    let _ = std::fs::remove_dir_all(&root);
    record.check();
}

fn tell_saved_folders(record: &mut Record, file: &Path) {
    let conn = crate::db::open_connection(file).expect("open the saved database");
    let mut roots = crate::gh_allowlist::registered_roots(&conn).expect("the saved folders");
    roots.sort();
    record.tell("folders a tool may work in", roots);
    record.tell(
        "worktrees with a port",
        crate::mount_port::live_mount_ids(&conn),
    );
    for path in [
        "/Users/rowan/repos/ledger-core/.goodboy/worktrees/ak-refunds-gb-a1b2c3",
        "/Users/rowan/repos//ledger-core/.goodboy/worktrees/ak-refunds-gb-a1b2c3",
        "/Users/rowan/repos/ledger-core/.goodboy/worktrees/ak-refunds-gb-a1b2c3/",
        "/Users/rowan/repos/Ledger-Core/.goodboy/worktrees/ak-refunds-gb-a1b2c3",
    ] {
        record.tell(
            &format!("base branch kept safe at {path}"),
            crate::push_guard::mount_bases(&conn, path),
        );
    }
}

#[test]
fn a_database_saved_before_opens_with_the_same_folders() {
    let folder = scratch("saved-database");
    let file = folder.join("goodboy.db");
    {
        let conn = crate::db::open_connection(&file).expect("make the database");
        crate::test_support::apply_migrated_schema(&conn);
        let doubled = ["/home/rowan/repos", "/notify-relay/"].join("/");
        conn.execute_batch(&format!(
            "INSERT INTO workspaces (id, name, slug, created_at, updated_at)
               VALUES ('w', 'Harborline', 'harborline', 1, 1);
             INSERT INTO projects (id, workspace_id, name, root_path, kind, created_at, updated_at)
               VALUES ('p1', 'w', 'ledger-core', '/Users/rowan/repos/ledger-core', 'repo', 1, 1),
                      ('p2', 'w', 'notify-relay', '{doubled}', 'repo', 1, 1),
                      ('p3', 'w', 'caffè', '/Users/rowan/repos/caffè', 'folder', 1, 1);
             INSERT INTO sessions (id, workspace_id, goal, state_kind, created_at, updated_at)
               VALUES ('s', 'w', 'Refunds', 'idle', 1, 1);
             INSERT INTO session_worktrees
                 (id, session_id, worktree_path, branch, base_branch, project_id, created_at, is_attached)
               VALUES ('m1', 's', '/Users/rowan/repos/ledger-core/.goodboy/worktrees/ak-refunds-gb-a1b2c3', 'ak/refunds', 'main', 'p1', 1, 1),
                      ('m2', 's', '/private/var/work/wt', 'ak/totals', 'main', 'p2', 2, 1),
                      ('m3', 's', '/w/old', 'ak/old', 'main', 'p2', 3, 0);",
        ))
        .expect("save the rows");
    }
    let mut record = Record::new("saved-folders");
    tell_saved_folders(&mut record, &file);
    std::fs::remove_dir_all(&folder).expect("remove the folder");
    record.check();
}
