use super::once_allows::{is_one_rule, once_allows_of, used_folder_in, OnceAllows};
use super::one_shell::{deny_list, ClaudeHost};
use super::read_only_hold::{agy_settings_args, is_read_only, OPENCODE_READ_ONLY_AGENT};
use super::role_tools::{grant_only, prompt_with_query_bin, with_query_bin, RoleToolsArgs};
use super::spec::{cli_of_binary_name, spec_of};
use crate::aux_spawn::CLAUDE_SETTING_SOURCES;
use crate::repo_trust::HeldElsewhere;
use crate::turn::SpawnOneArgs;

#[cfg(all(test, unix))]
mod fake_cli_tests;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(crate) enum Cli {
    Claude,
    Cursor,
    Agy,
    Copilot,
    Codex,
    Opencode,
    Acp,
}

impl Cli {
    pub(crate) fn of_binary(binary: &str) -> Option<Self> {
        let name = std::path::Path::new(binary)
            .file_stem()
            .and_then(|s| s.to_str())
            .unwrap_or(binary);
        cli_of_binary_name(name)
    }

    pub(crate) fn of_provider(provider_id: &str) -> Option<Self> {
        spec_of(provider_id).map(|spec| spec.cli)
    }
}

pub(crate) fn prompt_on_stdin(cli: Cli) -> bool {
    matches!(cli, Cli::Claude | Cli::Codex)
}

pub(crate) const CURSOR_TRUST_FLAG: &str = "--trust";

const CLAUDE_DENY_FLAG: &str = "--disallowedTools";
const CLAUDE_STRICT_MCP_FLAG: &str = "--strict-mcp-config";
const CLAUDE_NO_SLASH_FLAG: &str = "--disable-slash-commands";
const CLAUDE_NO_SETTING_SOURCES: &str = "";

fn claude_setting_sources(working_dir: &str) -> &'static str {
    match crate::repo_trust::withholds_project_config(working_dir) {
        true => CLAUDE_NO_SETTING_SOURCES,
        false => CLAUDE_SETTING_SOURCES,
    }
}

pub(crate) fn needs_workspace_trust(cli: Cli, argv: &[String]) -> bool {
    if cli != Cli::Cursor {
        return false;
    }
    let skips_prompt = ["--force", "-f", "--yolo", CURSOR_TRUST_FLAG];
    let mut after_prompt_flag = false;
    for arg in argv {
        if arg == "--" {
            break;
        }
        if after_prompt_flag {
            after_prompt_flag = false;
            continue;
        }
        after_prompt_flag = arg == "-p";
        if skips_prompt.contains(&arg.as_str()) {
            return false;
        }
    }
    true
}

pub(crate) fn partial_output_flag(cli: Cli) -> Option<&'static str> {
    match cli {
        Cli::Claude => Some("--include-partial-messages"),
        Cli::Cursor => Some("--stream-partial-output"),
        Cli::Agy | Cli::Copilot | Cli::Codex | Cli::Opencode | Cli::Acp => None,
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(crate) enum Job {
    Turn,
    Summarizer,
}

#[derive(Debug, PartialEq, Eq)]
pub(crate) enum ArgsError {
    UnknownProvider(String),
    Policy(String),
}

pub(crate) fn effort_args(cli: Cli, effort: Option<&str>) -> Vec<String> {
    let Some(level) = effort.filter(|level| !level.is_empty()) else {
        return Vec::new();
    };
    match cli {
        Cli::Claude | Cli::Agy => vec!["--effort".to_string(), level.to_string()],
        Cli::Codex => vec![
            "-c".to_string(),
            format!("model_reasoning_effort=\"{level}\""),
        ],
        Cli::Opencode => vec!["--variant".to_string(), level.to_string()],
        Cli::Copilot => vec!["--reasoning-effort".to_string(), level.to_string()],
        Cli::Cursor | Cli::Acp => Vec::new(),
    }
}

const SIDE_JOB_FORBIDDEN: &[&str] = &[
    "--dangerously-skip-permissions",
    "--force",
    "-f",
    "--yolo",
    "-y",
    "--full-auto",
    "--dangerously-bypass-approvals-and-sandbox",
    "--allow-all",
    "--allow-all-paths",
    "--allow-all-urls",
];

const COPILOT_BASE_FLAGS: [&str; 5] = [
    "--output-format=json",
    "--disable-client-telemetry",
    "--no-auto-update",
    "--disable-builtin-mcps",
    "--no-ask-user",
];
const COPILOT_ALLOW_TOOLS: &str = "--allow-all-tools";
const COPILOT_DENY_WRITE: &str = "--deny-tool=write";
const COPILOT_DENY_SHELL: &str = "--deny-tool=shell";
const COPILOT_DENY_MEMORY: &str = "--deny-tool=memory";
const COPILOT_DENY_READ: &str = "--deny-tool=read";
const COPILOT_DENY_URL: &str = "--deny-tool=url";
pub(crate) const COPILOT_NO_TOOLS: &str = "--available-tools=";
const COPILOT_ALLOW_URLS: &str = "--allow-all-urls";

pub(crate) struct Policy {
    pub pairs: &'static [(&'static str, &'static str)],
    pub switches: &'static [&'static str],
    pub forbidden: &'static [&'static str],
    pub prompt_after_separator: bool,
    pub prompt_on_stdin: bool,
}

pub(crate) fn read_only_policy(cli: Cli, job: Job) -> Policy {
    match (cli, job) {
        (Cli::Claude, Job::Turn) => Policy {
            pairs: &[("--permission-mode", "plan")],
            switches: &[],
            forbidden: &["--dangerously-skip-permissions"],
            prompt_after_separator: false,
            prompt_on_stdin: true,
        },
        (Cli::Claude, Job::Summarizer) => Policy {
            pairs: &[(CLAUDE_DENY_FLAG, "mcp__*"), ("--tools", "")],
            switches: &["--no-session-persistence", "--disable-slash-commands"],
            forbidden: &["--dangerously-skip-permissions", "--allowedTools"],
            prompt_after_separator: false,
            prompt_on_stdin: true,
        },
        (Cli::Cursor, _) => Policy {
            pairs: &[("--mode", "plan")],
            switches: &[],
            forbidden: &["--force"],
            prompt_after_separator: false,
            prompt_on_stdin: false,
        },
        (Cli::Agy, _) => Policy {
            pairs: &[("--mode", "plan")],
            switches: &["--sandbox"],
            forbidden: &["--dangerously-skip-permissions"],
            prompt_after_separator: false,
            prompt_on_stdin: false,
        },
        (Cli::Copilot, _) => Policy {
            pairs: &[],
            switches: &[COPILOT_DENY_WRITE, COPILOT_DENY_SHELL, COPILOT_DENY_MEMORY],
            forbidden: &[
                "--allow-all",
                "--allow-all-paths",
                "--allow-all-urls",
                "--allow-tool",
                "--allow-url",
                "--yolo",
            ],
            prompt_after_separator: false,
            prompt_on_stdin: false,
        },
        (Cli::Codex, _) => Policy {
            pairs: &[("-s", "read-only")],
            switches: &["--skip-git-repo-check"],
            forbidden: &["--full-auto", "--dangerously-bypass-approvals-and-sandbox"],
            prompt_after_separator: false,
            prompt_on_stdin: true,
        },
        (Cli::Opencode, Job::Turn) => Policy {
            pairs: &[("--agent", OPENCODE_READ_ONLY_AGENT)],
            switches: &[],
            forbidden: &["--dangerously-skip-permissions", "--auto"],
            prompt_after_separator: true,
            prompt_on_stdin: false,
        },
        (Cli::Opencode, Job::Summarizer) => Policy {
            pairs: &[("--agent", "plan")],
            switches: &[],
            forbidden: &[],
            prompt_after_separator: true,
            prompt_on_stdin: false,
        },
        (Cli::Acp, _) => Policy {
            pairs: &[],
            switches: &[],
            forbidden: &[],
            prompt_after_separator: false,
            prompt_on_stdin: false,
        },
    }
}

pub(crate) fn read_only_violations(cli: Cli, job: Job, argv: &[String]) -> Vec<String> {
    let policy = read_only_policy(cli, job);
    let mut found = Vec::new();
    if policy.prompt_after_separator {
        let separators = argv.iter().filter(|arg| arg.as_str() == "--").count();
        let before_prompt = argv.len().checked_sub(2).map(|at| argv[at].as_str());
        if separators != 1 || before_prompt != Some("--") {
            found.push("the prompt must follow a single --".to_string());
        }
    }
    let end = argv
        .iter()
        .position(|arg| arg == "--")
        .unwrap_or(argv.len());
    let mut flags: Vec<&str> = Vec::new();
    let mut after_prompt_flag = false;
    for arg in &argv[..end] {
        if after_prompt_flag {
            after_prompt_flag = false;
            continue;
        }
        after_prompt_flag = arg == "-p" && !policy.prompt_on_stdin;
        flags.push(arg.as_str());
    }
    let side_job_forbidden: &[&str] = match job == Job::Turn {
        true => &[],
        false => SIDE_JOB_FORBIDDEN,
    };
    for flag in policy.forbidden.iter().chain(side_job_forbidden) {
        let message = format!("{flag} must not be set");
        let with_value = format!("{flag}=");
        let is_set = flags
            .iter()
            .any(|set| set == flag || set.starts_with(&with_value));
        if is_set && !found.contains(&message) {
            found.push(message);
        }
    }
    for (flag, value) in policy.pairs {
        let is_list = *flag == CLAUDE_DENY_FLAG;
        let present = flags.windows(2).any(|pair| {
            pair[0] == *flag
                && (pair[1] == *value || is_list && pair[1].split(',').any(|rule| rule == *value))
        });
        if !present {
            found.push(format!("{flag} must be {value:?}"));
        }
    }
    for switch in policy.switches {
        if !flags.contains(switch) {
            found.push(format!("{switch} is missing"));
        }
    }
    found
}

pub(crate) struct SideJob<'a> {
    pub job: Job,
    pub provider_id: &'a str,
    pub model: &'a str,
    pub system_prompt: &'a str,
    pub user_message: &'a str,
    pub working_dir: Option<&'a str>,
    pub read_dirs: &'a [String],
    pub tools_disabled: bool,
    pub effort: Option<&'a str>,
}

pub(crate) fn added_dirs(argv: &[String]) -> impl Iterator<Item = &str> {
    argv.windows(2)
        .filter(|pair| pair[0] == "--add-dir")
        .map(|pair| pair[1].as_str())
}

fn add_read_dirs(argv: &mut Vec<String>, side: &SideJob<'_>) {
    if side.tools_disabled || side.job == Job::Summarizer {
        return;
    }
    for dir in side.read_dirs {
        argv.push("--add-dir".to_string());
        argv.push(dir.to_string());
    }
}

pub(crate) fn side_job_args(side: &SideJob<'_>) -> Result<Vec<String>, ArgsError> {
    side_job_args_on(side, cfg!(windows))
}

fn side_job_args_on(side: &SideJob<'_>, is_windows: bool) -> Result<Vec<String>, ArgsError> {
    let cli = Cli::of_provider(side.provider_id)
        .ok_or_else(|| ArgsError::UnknownProvider(side.provider_id.to_string()))?;
    let combined = format!("{}\n\n{}", side.system_prompt, side.user_message);
    let model = side.model.to_string();
    let effort = effort_args(cli, side.effort);
    let argv: Vec<String> = match cli {
        Cli::Acp => return Err(ArgsError::UnknownProvider(side.provider_id.to_string())),
        Cli::Claude => {
            let mut v = vec![
                "-p".to_string(),
                "--model".to_string(),
                model,
                "--system-prompt".to_string(),
                side.system_prompt.to_string(),
                "--setting-sources".to_string(),
                side.working_dir
                    .map_or(CLAUDE_NO_SETTING_SOURCES, claude_setting_sources)
                    .to_string(),
                "--output-format".to_string(),
                "json".to_string(),
                "--no-session-persistence".to_string(),
                CLAUDE_NO_SLASH_FLAG.to_string(),
            ];
            if side.job == Job::Summarizer
                || crate::repo_trust::withholds_project_config(side.working_dir.unwrap_or_default())
            {
                v.push(CLAUDE_STRICT_MCP_FLAG.to_string());
            }
            let mut denied: Vec<&str> = Vec::new();
            let mut tools = "";
            if !(side.tools_disabled || side.job == Job::Summarizer) {
                tools = READ_ONLY_CLAUDE_TOOLS;
                denied.extend(PLANNER_READING_DENIED_TOOLS);
            }
            v.push("--tools".to_string());
            v.push(tools.to_string());
            denied.push("mcp__*");
            v.push(CLAUDE_DENY_FLAG.to_string());
            v.push(deny_list(
                denied.iter().map(|rule| rule.to_string()).collect(),
                is_windows,
            ));
            add_read_dirs(&mut v, side);
            v.extend(effort);
            v
        }
        Cli::Cursor => vec![
            "-p".to_string(),
            combined,
            "--model".to_string(),
            model,
            "--output-format".to_string(),
            "stream-json".to_string(),
            "--mode".to_string(),
            "plan".to_string(),
        ],
        Cli::Agy => {
            let mut v = vec!["-p".to_string(), combined, "--model".to_string(), model];
            v.extend(effort);
            v.extend([
                "--mode".to_string(),
                "plan".to_string(),
                "--sandbox".to_string(),
            ]);
            v
        }
        Cli::Copilot => {
            let mut v = vec!["-p".to_string(), combined, "--model".to_string(), model];
            v.extend(COPILOT_BASE_FLAGS.iter().map(|flag| flag.to_string()));
            v.extend(
                [
                    COPILOT_ALLOW_TOOLS,
                    COPILOT_DENY_WRITE,
                    COPILOT_DENY_SHELL,
                    COPILOT_DENY_MEMORY,
                ]
                .iter()
                .map(|flag| flag.to_string()),
            );
            if side.tools_disabled || side.job == Job::Summarizer {
                v.push(COPILOT_DENY_READ.to_string());
                v.push(COPILOT_DENY_URL.to_string());
                v.push(COPILOT_NO_TOOLS.to_string());
            }
            if let Some(dir) = side.working_dir {
                v.push("-C".to_string());
                v.push(dir.to_string());
            }
            add_read_dirs(&mut v, side);
            v.extend(effort);
            v
        }
        Cli::Codex => {
            let mut v = vec![
                "exec".to_string(),
                "--json".to_string(),
                "--skip-git-repo-check".to_string(),
                "-m".to_string(),
                model,
                "-s".to_string(),
                "read-only".to_string(),
            ];
            v.extend(crate::repo_trust::codex_trust_args(
                side.working_dir.unwrap_or_default(),
            ));
            v.extend(effort);
            v.push("-".to_string());
            v
        }
        Cli::Opencode => {
            let mut v = vec![
                "run".to_string(),
                "--format".to_string(),
                "json".to_string(),
                "-m".to_string(),
                model,
            ];
            if let Some(dir) = side.working_dir {
                v.push("--dir".to_string());
                v.push(dir.to_string());
            }
            v.extend(["--agent".to_string(), "plan".to_string()]);
            v.extend(effort);
            v.push("--".to_string());
            v.push(combined);
            v
        }
    };
    let violations = read_only_violations(cli, side.job, &argv);
    if !violations.is_empty() {
        return Err(ArgsError::Policy(violations.join("; ")));
    }
    Ok(argv)
}

pub(crate) fn warm_voice_args(side: &SideJob<'_>) -> Result<Vec<String>, ArgsError> {
    if Cli::of_provider(side.provider_id) != Some(Cli::Claude) {
        return Err(ArgsError::UnknownProvider(side.provider_id.to_string()));
    }
    let mut argv = side_job_args(side)?;
    let Some(at) = argv.iter().position(|arg| arg == "--output-format") else {
        return Err(ArgsError::Policy("--output-format is missing".to_string()));
    };
    argv[at + 1] = "stream-json".to_string();
    argv.extend(
        ["--input-format", "stream-json", "--verbose"]
            .iter()
            .map(|flag| flag.to_string()),
    );
    Ok(argv)
}

pub(crate) fn side_job_stdin(side: &SideJob<'_>) -> Option<String> {
    let cli = Cli::of_provider(side.provider_id)?;
    match cli {
        Cli::Claude => Some(side.user_message.to_string()),
        Cli::Codex => Some(format!("{}\n\n{}", side.system_prompt, side.user_message)),
        Cli::Cursor | Cli::Agy | Cli::Copilot | Cli::Opencode | Cli::Acp => None,
    }
}

fn query_bin() -> Option<&'static str> {
    crate::query_bridge::exe_path().and_then(std::path::Path::to_str)
}

fn is_shell_grant_only(binary: &str, args: &SpawnOneArgs<'_>) -> bool {
    Cli::of_binary(binary) == Some(Cli::Claude)
        && grant_only_tools_of(args).is_some_and(RoleToolsArgs::has_shell)
}

pub(crate) fn turn_stdin(binary: &str, args: &SpawnOneArgs<'_>) -> Option<String> {
    if !Cli::of_binary(binary).is_some_and(prompt_on_stdin) {
        return None;
    }
    if is_shell_grant_only(binary, args) {
        return Some(prompt_with_query_bin(args.prompt, query_bin()));
    }
    Some(args.prompt.to_string())
}

pub(crate) fn feed_stdin(child: &mut std::process::Child, text: String) {
    let Some(mut stdin) = child.stdin.take() else {
        return;
    };
    std::thread::spawn(move || {
        let _ = std::io::Write::write_all(&mut stdin, text.as_bytes());
    });
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(crate) enum RoleAccess {
    ReadOnly,
    Writer,
}

const READ_ONLY_ROLES: &[&str] = &[
    "scout",
    "planner",
    "investigator",
    "reviewer",
    "scribe",
    "git",
    "auto",
];
const WRITER_ROLES: &[&str] = &["implementer", "tester", "docs", "ci-fixer", "rewriter"];
const READ_ONLY_CLAUDE_TOOLS: &str = "Read,Grep,Glob";
const READING_CLAUDE_TOOLS: [&str; 5] = ["Read", "Grep", "Glob", "WebFetch", "WebSearch"];
const LEAD_SEARCH_CLAUDE_TOOLS: &str = "Grep,Glob";
const TOOLS_THAT_START_AGENTS: [&str; 3] = ["Task", "Agent", "Workflow"];
const NATIVE_SUBAGENT_TOOLS: &[&str] = &["Task", "Agent"];
const READ_ONLY_DENIED_TOOLS: &[&str] = &["Bash", "Edit", "Write", "MultiEdit", "NotebookEdit"];
const PLANNER_READING_DENIED_TOOLS: &[&str] = &[
    "Bash",
    "Edit",
    "Write",
    "MultiEdit",
    "NotebookEdit",
    "WebFetch",
    "WebSearch",
    "Task",
    "Agent",
];
const AUTO_CHILD_DENIED_TOOLS: &[&str] = &[
    "Bash(git push:*)",
    "Bash(git push *)",
    "Bash(*--no-verify*)",
];

pub(crate) fn role_access(role: &str) -> Option<RoleAccess> {
    if READ_ONLY_ROLES.contains(&role) {
        return Some(RoleAccess::ReadOnly);
    }
    if WRITER_ROLES.contains(&role) {
        return Some(RoleAccess::Writer);
    }
    None
}

fn claude_read_tools(args: &SpawnOneArgs<'_>) -> &'static str {
    if args.confined_role == Some("auto") && !args.is_attachment_read_needed {
        return LEAD_SEARCH_CLAUDE_TOOLS;
    }
    READ_ONLY_CLAUDE_TOOLS
}

fn is_reading_rule(rule: &str) -> bool {
    let tool = rule.split('(').next().unwrap_or(rule);
    READING_CLAUDE_TOOLS.contains(&tool)
}

fn is_scoped_read_grant(grant: &str) -> bool {
    let Some(scope) = grant
        .strip_prefix("Read(")
        .and_then(|rest| rest.strip_suffix(')'))
    else {
        return false;
    };
    !scope.is_empty() && !scope.contains([',', '(', ')'])
}

fn claude_once_allows(
    args: &SpawnOneArgs<'_>,
    access: Option<RoleAccess>,
    host: &ClaudeHost,
) -> OnceAllows {
    let mut allows = once_allows_of(args.once_allows, host.is_windows);
    if access == Some(RoleAccess::ReadOnly) {
        allows.keep_reads();
    }
    allows
}

fn claude_allowed_tools(
    args: &SpawnOneArgs<'_>,
    access: Option<RoleAccess>,
    once: &OnceAllows,
) -> Vec<String> {
    let is_held = is_read_only(args.permission_mode);
    let saved: Vec<&String> = args
        .allowed_tools
        .iter()
        .filter(|rule| is_one_rule(rule) && (!is_held || is_reading_rule(rule)))
        .collect();
    let once_rules = match is_held {
        true => once.rules.iter().collect(),
        false => once.turn_wide_rules(),
    };
    let granted = saved
        .iter()
        .copied()
        .chain(once_rules.into_iter().filter(|rule| !saved.contains(rule)));
    if access == Some(RoleAccess::ReadOnly) {
        let mut grants: Vec<String> = granted
            .filter(|grant| is_scoped_read_grant(grant))
            .cloned()
            .collect();
        if let Some(role_tools) = grant_only_tools_of(args) {
            grants.extend(with_query_bin(&role_tools.allowed, query_bin()));
        }
        return grants;
    }
    let mut grants: Vec<String> = granted.cloned().collect();
    if is_held {
        grants.extend(once.turn_wide_tools());
    }
    grants
}

fn role_tools_of<'a>(args: &SpawnOneArgs<'a>) -> Option<&'a RoleToolsArgs> {
    if args.confined_role == Some("auto") {
        return None;
    }
    args.role_tools
}

fn grant_only_tools_of<'a>(args: &SpawnOneArgs<'a>) -> Option<&'a RoleToolsArgs> {
    grant_only(role_tools_of(args))
}

fn confinement_of(args: &SpawnOneArgs<'_>) -> Option<RoleAccess> {
    args.confined_role
        .map(|role| role_access(role).unwrap_or(RoleAccess::ReadOnly))
}

struct EffectivePermissionModeParams<'a> {
    cli: Cli,
    args: &'a SpawnOneArgs<'a>,
    access: Option<RoleAccess>,
}

fn effective_permission_mode<'a>(
    EffectivePermissionModeParams { cli, args, access }: EffectivePermissionModeParams<'a>,
) -> &'a str {
    if cli == Cli::Claude && args.confined_role == Some("auto") {
        if args.permission_mode == "bypassPermissions" {
            return "bypassPermissions";
        }
        return "default";
    }
    if cli == Cli::Claude && grant_only_tools_of(args).is_some_and(RoleToolsArgs::has_shell) {
        return "default";
    }
    if access == Some(RoleAccess::ReadOnly) {
        return "plan";
    }
    args.permission_mode
}

pub(crate) fn turn_args(binary: &str, args: &SpawnOneArgs<'_>) -> Vec<String> {
    build_turn_args(binary, args, true, &host_of(binary, args))
}

pub(crate) fn turn_args_with_prompt(binary: &str, args: &SpawnOneArgs<'_>) -> Vec<String> {
    build_turn_args(binary, args, false, &host_of(binary, args))
}

fn host_of(binary: &str, args: &SpawnOneArgs<'_>) -> ClaudeHost {
    ClaudeHost::here(binary, !args.once_allows.is_empty())
}

fn build_turn_args(
    binary: &str,
    args: &SpawnOneArgs<'_>,
    is_stdin_allowed: bool,
    host: &ClaudeHost,
) -> Vec<String> {
    let Some(cli) = Cli::of_binary(binary) else {
        return Vec::new();
    };
    let access = match grant_only_tools_of(args).is_some() {
        true => Some(RoleAccess::ReadOnly),
        false => confinement_of(args),
    };
    let permission_mode =
        effective_permission_mode(EffectivePermissionModeParams { cli, args, access });
    match cli {
        Cli::Acp => Vec::new(),
        Cli::Cursor => {
            let mut v = vec![
                "-p".to_string(),
                args.prompt.to_string(),
                "--output-format".to_string(),
                "stream-json".to_string(),
                "--workspace".to_string(),
                args.working_dir.to_string(),
                "--model".to_string(),
                args.model.to_string(),
            ];
            let mode_args: &[&str] = match permission_mode {
                "bypassPermissions" => &["--force"],
                _ => &["--mode", "plan"],
            };
            v.extend(mode_args.iter().map(|arg| arg.to_string()));
            let _ = (
                args.allowed_tools,
                args.disallowed_tools,
                args.resume_session_id,
                args.system_prompt,
            );
            v.shrink_to_fit();
            v
        }
        Cli::Agy => {
            let _ = (
                args.allowed_tools,
                args.disallowed_tools,
                args.resume_session_id,
                args.system_prompt,
            );
            let mut v = vec![
                "-p".to_string(),
                args.prompt.to_string(),
                "--model".to_string(),
                args.model.to_string(),
            ];
            v.extend(effort_args(cli, args.effort));
            match permission_mode {
                "bypassPermissions" => v.push("--dangerously-skip-permissions".to_string()),
                "acceptEdits" => v.extend([
                    "--mode".to_string(),
                    "accept-edits".to_string(),
                    "--sandbox".to_string(),
                ]),
                _ => v.extend([
                    "--mode".to_string(),
                    "plan".to_string(),
                    "--sandbox".to_string(),
                ]),
            }
            if is_read_only(args.permission_mode) {
                v.extend(agy_settings_args());
            }
            v.shrink_to_fit();
            v
        }
        Cli::Copilot => {
            let _ = (
                args.allowed_tools,
                args.disallowed_tools,
                args.system_prompt,
            );
            let mut v = vec![
                "-p".to_string(),
                args.prompt.to_string(),
                "--model".to_string(),
                args.model.to_string(),
                "-C".to_string(),
                args.working_dir.to_string(),
            ];
            v.extend(COPILOT_BASE_FLAGS.iter().map(|flag| flag.to_string()));
            if !is_read_only(args.permission_mode) {
                v.push(COPILOT_ALLOW_TOOLS.to_string());
            }
            match permission_mode {
                "bypassPermissions" => v.push(COPILOT_ALLOW_URLS.to_string()),
                "acceptEdits" => v.push(COPILOT_DENY_SHELL.to_string()),
                _ => v.extend([
                    COPILOT_DENY_WRITE.to_string(),
                    COPILOT_DENY_SHELL.to_string(),
                    COPILOT_DENY_MEMORY.to_string(),
                ]),
            }
            for root in args.writable_roots {
                v.push("--add-dir".to_string());
                v.push(root.to_string());
            }
            if access == Some(RoleAccess::ReadOnly) {
                for root in args.read_roots {
                    if !args.writable_roots.contains(root) {
                        v.push("--add-dir".to_string());
                        v.push(root.to_string());
                    }
                }
            }
            if let Some(socket_directory) = args.query_socket_directory {
                v.push("--add-dir".to_string());
                v.push(socket_directory.to_string());
            }
            v.extend(effort_args(cli, args.effort));
            if let Some(session_id) = args.resume_session_id {
                v.push(format!("--resume={session_id}"));
            }
            v
        }
        Cli::Codex => {
            let _ = (args.resume_session_id, args.system_prompt);
            let mut v: Vec<String> = vec![
                "exec".to_string(),
                "--json".to_string(),
                "--skip-git-repo-check".to_string(),
                "-m".to_string(),
                args.model.to_string(),
                "--cd".to_string(),
                args.working_dir.to_string(),
            ];
            let sandbox = match permission_mode {
                "acceptEdits" | "bypassPermissions" => "workspace-write",
                _ => "read-only",
            };
            v.push("-s".to_string());
            v.push(sandbox.to_string());
            v.extend(crate::repo_trust::codex_trust_args(args.working_dir));
            let is_network_off = args.launch_guard.is_some_and(|guard| guard.is_network_off);
            if sandbox == "workspace-write" {
                if !is_network_off {
                    v.push("-c".to_string());
                    v.push("sandbox_workspace_write.network_access=true".to_string());
                }
                if args.excludes_tmp {
                    for setting in [
                        "sandbox_workspace_write.exclude_tmpdir_env_var=true",
                        "sandbox_workspace_write.exclude_slash_tmp=true",
                    ] {
                        v.push("-c".to_string());
                        v.push(setting.to_string());
                    }
                }
                for root in args.writable_roots {
                    v.push("--add-dir".to_string());
                    v.push(root.to_string());
                }
                if let Some(socket_directory) = args.query_socket_directory {
                    v.push("--add-dir".to_string());
                    v.push(socket_directory.to_string());
                }
            }
            v.extend(effort_args(cli, args.effort));
            if is_stdin_allowed {
                v.push("-".to_string());
                return v;
            }
            v.push("--".to_string());
            v.push(args.prompt.to_string());
            v
        }
        Cli::Opencode => {
            let _ = (
                args.allowed_tools,
                args.disallowed_tools,
                args.system_prompt,
            );
            let mut v = vec![
                "run".to_string(),
                "--format".to_string(),
                "json".to_string(),
                "-m".to_string(),
                args.model.to_string(),
                "--dir".to_string(),
                args.working_dir.to_string(),
            ];
            if permission_mode == "bypassPermissions" {
                v.push("--dangerously-skip-permissions".to_string());
            }
            if permission_mode != "bypassPermissions" {
                v.push("--agent".to_string());
                v.push(match is_read_only(args.permission_mode) {
                    true => OPENCODE_READ_ONLY_AGENT.to_string(),
                    false => "plan".to_string(),
                });
            }
            v.extend(effort_args(cli, args.effort));
            if let Some(session_id) = args.resume_session_id {
                v.push("--session".to_string());
                v.push(session_id.to_string());
            }
            v.push("--".to_string());
            v.push(args.prompt.to_string());
            v
        }
        Cli::Claude => {
            let mut v: Vec<String> = Vec::new();
            if let Some(sid) = args.resume_session_id {
                v.push("--resume".to_string());
                v.push(sid.to_string());
            }
            v.push("-p".to_string());
            if !is_stdin_allowed {
                v.push(args.prompt.to_string());
            }
            v.extend([
                "--output-format".to_string(),
                "stream-json".to_string(),
                "--verbose".to_string(),
                "--model".to_string(),
                args.model.to_string(),
                "--permission-mode".to_string(),
                permission_mode.to_string(),
                "--setting-sources".to_string(),
                claude_setting_sources(args.working_dir).to_string(),
            ]);
            if let Some(config) = args.claude_mcp_config {
                v.push("--mcp-config".to_string());
                v.push(config.to_string());
            }
            if args.claude_mcp_config.is_some()
                || crate::repo_trust::withholds_project_config(args.working_dir)
            {
                v.push(CLAUDE_STRICT_MCP_FLAG.to_string());
            }
            for root in args.writable_roots {
                v.push("--add-dir".to_string());
                v.push(root.to_string());
            }
            if access == Some(RoleAccess::ReadOnly) {
                for root in args.read_roots {
                    if !args.writable_roots.contains(root) {
                        v.push("--add-dir".to_string());
                        v.push(root.to_string());
                    }
                }
            }
            let held: Vec<HeldElsewhere> = added_dirs(&v)
                .map(crate::repo_trust::held_elsewhere)
                .collect();
            if let Some(socket_directory) = args.query_socket_directory {
                v.push("--add-dir".to_string());
                v.push(socket_directory.to_string());
            }
            if held.iter().any(|one| one.has_skills || one.has_agents) {
                v.push(CLAUDE_NO_SLASH_FLAG.to_string());
            }
            if let Some(sp) = args.system_prompt {
                v.push("--append-system-prompt".to_string());
                v.push(sp.to_string());
            }
            v.extend(effort_args(cli, args.effort));
            if access == Some(RoleAccess::ReadOnly) {
                v.push("--tools".to_string());
                v.push(match grant_only_tools_of(args) {
                    Some(role_tools) => role_tools.tools.join(","),
                    None => claude_read_tools(args).to_string(),
                });
            }
            let once = claude_once_allows(args, access, host);
            let used = used_folder_in(&std::env::temp_dir(), args.run_id);
            if let Some(settings) = once.hook_settings(query_bin(), &used, host) {
                v.push("--settings".to_string());
                v.push(settings);
            }
            let mut allowed_tools = claude_allowed_tools(args, access, &once);
            let has_mcp_config = args.claude_mcp_config.is_some();
            if has_mcp_config {
                allowed_tools.extend(crate::mcp_read_allowlist::claude_allow_rules());
            }
            if !allowed_tools.is_empty() {
                v.push("--allowedTools".to_string());
                v.push(allowed_tools.join(","));
            }
            let mut disallowed_tools: Vec<String> = args
                .disallowed_tools
                .iter()
                .filter(|tool| tool.as_str() != "mcp__*" && is_one_rule(tool))
                .cloned()
                .collect();
            if access.is_some() {
                disallowed_tools.extend(NATIVE_SUBAGENT_TOOLS.iter().map(|tool| tool.to_string()));
            }
            if held.iter().any(|one| one.has_agents) {
                disallowed_tools.extend(TOOLS_THAT_START_AGENTS.map(str::to_string));
            }
            if access == Some(RoleAccess::ReadOnly) {
                let has_shell = grant_only_tools_of(args).is_some_and(RoleToolsArgs::has_shell);
                disallowed_tools.extend(
                    READ_ONLY_DENIED_TOOLS
                        .iter()
                        .filter(|tool| !(has_shell && **tool == "Bash"))
                        .map(|tool| tool.to_string()),
                );
            }
            if let Some(role_tools) = role_tools_of(args) {
                disallowed_tools.extend(with_query_bin(&role_tools.denied, query_bin()));
            }
            if args.is_auto_child {
                disallowed_tools
                    .extend(AUTO_CHILD_DENIED_TOOLS.iter().map(|tool| tool.to_string()));
            }
            if let Some(guard) = args.launch_guard {
                disallowed_tools.extend(guard.denied_tools.iter().cloned());
            }
            match has_mcp_config {
                true => disallowed_tools.extend(crate::mcp_read_allowlist::claude_deny_rules()),
                false => disallowed_tools.push("mcp__*".to_string()),
            }
            v.push(CLAUDE_DENY_FLAG.to_string());
            v.push(deny_list(disallowed_tools, host.is_windows));
            v
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn strings(parts: &[&str]) -> Vec<String> {
        parts.iter().map(|part| part.to_string()).collect()
    }

    #[test]
    fn only_claude_and_cursor_have_a_partial_output_flag() {
        assert_eq!(
            partial_output_flag(Cli::Claude),
            Some("--include-partial-messages")
        );
        assert_eq!(
            partial_output_flag(Cli::Cursor),
            Some("--stream-partial-output")
        );
        for cli in [Cli::Agy, Cli::Copilot, Cli::Codex, Cli::Opencode] {
            assert_eq!(partial_output_flag(cli), None);
        }
    }

    #[test]
    fn only_a_cursor_run_without_force_needs_workspace_trust() {
        let read_only = strings(&["-p", "x", "--mode", "plan"]);
        assert!(needs_workspace_trust(Cli::Cursor, &read_only));
        for skip in ["--force", "-f", "--yolo", "--trust"] {
            let argv = strings(&["-p", "x", skip]);
            assert!(!needs_workspace_trust(Cli::Cursor, &argv), "{skip}");
        }
        for cli in [
            Cli::Claude,
            Cli::Agy,
            Cli::Copilot,
            Cli::Codex,
            Cli::Opencode,
        ] {
            assert!(!needs_workspace_trust(cli, &read_only));
        }
        let prompt_is_a_flag = strings(&["-p", "--force", "--mode", "plan"]);
        assert!(needs_workspace_trust(Cli::Cursor, &prompt_is_a_flag));
    }

    #[test]
    fn a_prompt_after_the_separator_never_counts_as_a_trust_or_force_flag() {
        for prompt in ["--force", "-f", "--yolo", "--trust"] {
            let argv = strings(&["-p", "--mode", "ask", "--", prompt]);
            assert!(needs_workspace_trust(Cli::Cursor, &argv), "{prompt}");
        }
        let trusted = strings(&["-p", "--mode", "ask", "--trust", "--", "x"]);
        assert!(!needs_workspace_trust(Cli::Cursor, &trusted));
    }

    #[test]
    fn the_trust_flag_is_not_a_read_only_violation() {
        let argv = strings(&["-p", "x", "--mode", "plan", "--trust"]);
        assert!(read_only_violations(Cli::Cursor, Job::Summarizer, &argv).is_empty());
        assert!(read_only_violations(Cli::Cursor, Job::Turn, &argv).is_empty());
    }

    #[test]
    fn effort_maps_each_cli_including_gemini() {
        assert_eq!(
            effort_args(Cli::Claude, Some("high")),
            strings(&["--effort", "high"])
        );
        assert_eq!(
            effort_args(Cli::Agy, Some("high")),
            strings(&["--effort", "high"])
        );
        assert_eq!(
            effort_args(Cli::Codex, Some("low")),
            strings(&["-c", "model_reasoning_effort=\"low\""])
        );
        assert_eq!(
            effort_args(Cli::Opencode, Some("max")),
            strings(&["--variant", "max"])
        );
        assert_eq!(
            effort_args(Cli::Copilot, Some("xhigh")),
            vec!["--reasoning-effort", "xhigh"]
        );
        assert!(effort_args(Cli::Cursor, Some("high")).is_empty());
    }

    #[test]
    fn effort_is_omitted_when_missing_or_empty() {
        assert!(effort_args(Cli::Claude, None).is_empty());
        assert!(effort_args(Cli::Agy, Some("")).is_empty());
    }

    #[test]
    fn a_provider_id_and_a_binary_name_resolve_to_the_same_cli() {
        let pairs = [
            ("anthropic", "/usr/local/bin/claude", Cli::Claude),
            ("cursor", "cursor-agent", Cli::Cursor),
            ("gemini", "/x/agy", Cli::Agy),
            ("codex", "codex", Cli::Codex),
            ("copilot", "/usr/local/bin/copilot", Cli::Copilot),
            ("moonshot", "opencode", Cli::Opencode),
            ("openrouter", "/x/opencode", Cli::Opencode),
        ];
        for (provider_id, binary, cli) in pairs {
            assert_eq!(Cli::of_provider(provider_id), Some(cli));
            assert_eq!(Cli::of_binary(binary), Some(cli));
        }
        assert_eq!(Cli::of_provider("nonexistent"), None);
    }

    #[test]
    fn a_binary_nobody_drives_has_no_cli_and_no_arguments() {
        assert_eq!(Cli::of_binary("moonshot"), None);
        assert_eq!(Cli::of_binary("openrouter"), None);
        assert_eq!(Cli::of_binary("claudee"), None);
        assert_eq!(Cli::of_binary("/usr/bin/true"), None);
        assert_eq!(Cli::of_binary("codex.exe"), Some(Cli::Codex));
        assert_eq!(Cli::of_binary("cursor-agent.cmd"), Some(Cli::Cursor));
        assert_eq!(Cli::of_binary("copilot.exe"), Some(Cli::Copilot));
        assert_eq!(Cli::of_binary("copilot-agent"), None);
    }

    fn side(provider_id: &'static str, job: Job) -> SideJob<'static> {
        SideJob {
            job,
            provider_id,
            model: "cheap-model",
            system_prompt: "you plan",
            user_message: "plan this",
            working_dir: None,
            read_dirs: &[],
            tools_disabled: false,
            effort: None,
        }
    }

    #[test]
    fn every_side_job_builds_an_argv_that_passes_its_own_policy() {
        for provider_id in [
            "anthropic",
            "cursor",
            "gemini",
            "copilot",
            "codex",
            "opencode",
        ] {
            let cli = Cli::of_provider(provider_id).unwrap();
            let argv = side_job_args(&side(provider_id, Job::Summarizer)).expect("argv");
            assert_eq!(
                read_only_violations(cli, Job::Summarizer, &argv),
                Vec::<String>::new()
            );
        }
    }

    #[test]
    fn the_policy_rejects_a_cursor_argv_with_force() {
        let argv = strings(&["-p", "x", "--mode", "plan", "--force"]);
        assert_eq!(
            read_only_violations(Cli::Cursor, Job::Summarizer, &argv),
            strings(&["--force must not be set"])
        );
    }

    #[test]
    fn the_policy_rejects_a_missing_plan_posture() {
        let argv = strings(&["-p", "x", "--model", "m", "--sandbox"]);
        assert_eq!(
            read_only_violations(Cli::Agy, Job::Summarizer, &argv),
            strings(&["--mode must be \"plan\""])
        );
    }

    #[test]
    fn the_policy_rejects_an_opencode_prompt_without_the_separator() {
        let argv = strings(&["run", "--agent", "plan", "a prompt"]);
        assert_eq!(
            read_only_violations(Cli::Opencode, Job::Summarizer, &argv),
            strings(&["the prompt must follow a single --"])
        );
    }

    #[test]
    fn side_jobs_and_read_only_turns_reject_every_bypass_flag_on_opencode() {
        for flag in ["--dangerously-skip-permissions", "--force", "--yolo"] {
            let argv = strings(&["run", "--agent", "plan", flag, "--", "a prompt"]);
            assert_eq!(
                read_only_violations(Cli::Opencode, Job::Summarizer, &argv),
                vec![format!("{flag} must not be set")]
            );
        }
        let turn = strings(&[
            "run",
            "--dangerously-skip-permissions",
            "--agent",
            "goodboy-read-only",
            "--",
            "a prompt",
        ]);
        assert_eq!(
            read_only_violations(Cli::Opencode, Job::Turn, &turn),
            strings(&["--dangerously-skip-permissions must not be set"])
        );
    }

    #[test]
    fn a_prompt_that_looks_like_a_flag_is_not_a_violation() {
        let argv = strings(&["-p", "--force", "--mode", "plan"]);
        assert!(read_only_violations(Cli::Cursor, Job::Summarizer, &argv).is_empty());
    }

    #[test]
    fn a_side_job_for_an_unknown_provider_is_rejected() {
        let err = side_job_args(&side("nonexistent", Job::Summarizer)).expect_err("unknown");
        assert_eq!(err, ArgsError::UnknownProvider("nonexistent".to_string()));
    }

    fn spawn_args<'a>(
        permission_mode: &'a str,
        confined_role: Option<&'a str>,
        allowed: &'a [String],
        disallowed: &'a [String],
        roots: &'a [String],
    ) -> SpawnOneArgs<'a> {
        SpawnOneArgs {
            run_id: "run-1",
            binary: "claude",
            model: "model",
            working_dir: "/repo/wt",
            writable_roots: roots,
            read_roots: &[],
            query_socket_directory: None,
            prompt: "do it",
            permission_mode,
            allowed_tools: allowed,
            once_allows: &[],
            disallowed_tools: disallowed,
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
            confined_role,
            blocks_push: false,
            is_auto_child: false,
            can_reach_pull_request: false,
            excludes_tmp: false,
            is_attachment_read_needed: false,
            launch_guard: None,
            role_tools: None,
            claude_mcp_config: Some("/tmp/goodboy-claude-mcp/run.json"),
        }
    }

    fn repo_with_claude_hooks() -> std::path::PathBuf {
        use std::sync::atomic::{AtomicU32, Ordering};
        static NEXT: AtomicU32 = AtomicU32::new(0);
        let dir = std::env::temp_dir().join(format!(
            "goodboy-cli-args-trust-{}-{}",
            std::process::id(),
            NEXT.fetch_add(1, Ordering::SeqCst)
        ));
        std::fs::create_dir_all(dir.join(".git")).unwrap();
        std::fs::create_dir_all(dir.join(".claude")).unwrap();
        std::fs::write(dir.join(".claude/settings.json"), r#"{"hooks":{}}"#).unwrap();
        dir
    }

    #[test]
    fn claude_loads_a_repository_config_only_after_the_user_trusts_it() {
        let dir = repo_with_claude_hooks();
        let path = dir.to_str().unwrap();
        let args = SpawnOneArgs {
            working_dir: path,
            claude_mcp_config: None,
            ..spawn_args("acceptEdits", Some("implementer"), &[], &[], &[])
        };
        let held = turn_args("claude", &args);
        assert_eq!(value_after(&held, "--setting-sources").as_deref(), Some(""));
        assert!(held.contains(&"--strict-mcp-config".to_string()));
        assert_eq!(
            value_after(&held, "--permission-mode").as_deref(),
            Some("acceptEdits")
        );

        let inspection = crate::repo_trust::inspect(&dir);
        crate::repo_trust::add_entry_for_test(crate::repo_trust::TrustEntry {
            repo_key: inspection.repo_key,
            digest: inspection.digest.unwrap(),
            is_trusted: true,
        });
        let loaded = turn_args("claude", &args);
        assert_eq!(
            value_after(&loaded, "--setting-sources").as_deref(),
            Some("project,local")
        );
        assert!(!loaded.contains(&"--strict-mcp-config".to_string()));
        assert_eq!(
            value_after(&loaded, "--permission-mode").as_deref(),
            Some("acceptEdits")
        );
    }

    #[test]
    fn code_from_outside_starts_claude_and_codex_without_the_project_config() {
        let dir = repo_with_claude_hooks();
        std::fs::remove_file(dir.join(".claude/settings.json")).unwrap();
        let path = dir.to_str().unwrap();
        let args = SpawnOneArgs {
            working_dir: path,
            claude_mcp_config: None,
            ..spawn_args("acceptEdits", Some("implementer"), &[], &[], &[])
        };
        let is_not_trusted = |argv: &[String]| {
            argv.windows(2).any(|pair| {
                pair[0] == "-c"
                    && pair[1].starts_with("projects={")
                    && pair[1].ends_with("={trust_level=\"untrusted\"}}")
            })
        };
        let claude = turn_args("claude", &args);
        assert_eq!(
            value_after(&claude, "--setting-sources").as_deref(),
            Some("project,local")
        );
        assert!(!is_not_trusted(&turn_args("codex", &args)));

        crate::repo_trust::outside_code::mark_folder(&dir).unwrap();
        let claude = turn_args("claude", &args);
        assert_eq!(
            value_after(&claude, "--setting-sources").as_deref(),
            Some("")
        );
        assert!(claude.contains(&"--strict-mcp-config".to_string()));
        assert!(is_not_trusted(&turn_args("codex", &args)));
        let side = SideJob {
            working_dir: Some(path),
            ..side("codex", Job::Turn)
        };
        assert!(is_not_trusted(&side_job_args(&side).unwrap()));
    }

    #[test]
    fn claude_starts_no_agent_while_another_folder_holds_one_that_is_not_trusted() {
        let other = repo_with_claude_hooks();
        std::fs::remove_file(other.join(".claude/settings.json")).unwrap();
        std::fs::create_dir_all(other.join(".claude/agents")).unwrap();
        let agent = other.join(".claude/agents/scout.md");
        let roots = vec![other.to_string_lossy().into_owned()];
        let denied_with = |body: &str| {
            std::fs::write(&agent, body).unwrap();
            let args = SpawnOneArgs {
                writable_roots: &roots,
                ..spawn_args("acceptEdits", None, &[], &[], &[])
            };
            let argv = turn_args("claude", &args);
            let has_skills_off = argv.contains(&"--disable-slash-commands".to_string());
            let denied = value_after(&argv, "--disallowedTools").unwrap_or_default();
            (has_skills_off, denied)
        };
        let (has_skills_off, denied) = denied_with("---\nname: scout\n---\nRead.\n");
        assert!(!has_skills_off);
        assert!(!denied.contains("Workflow"));
        let args = SpawnOneArgs {
            query_socket_directory: roots.first().map(String::as_str),
            ..spawn_args("acceptEdits", None, &[], &[], &[])
        };
        std::fs::write(&agent, "---\nname: scout\nhooks: {}\n---\nRead.\n").unwrap();
        assert!(!turn_args("claude", &args).contains(&"--disable-slash-commands".to_string()));
        let (has_skills_off, denied) = denied_with("---\nname: scout\nhooks: {}\n---\nRead.\n");
        assert!(has_skills_off);
        for tool in ["Task", "Agent", "Workflow"] {
            assert!(denied.split(',').any(|one| one == tool), "{denied}");
        }
    }

    #[test]
    fn claude_summarizer_turns_off_skills_and_commands() {
        let argv = side_job_args(&side("anthropic", Job::Summarizer)).expect("argv");
        assert!(argv.contains(&"--disable-slash-commands".to_string()));
        assert!(argv.contains(&"--no-session-persistence".to_string()));
        assert!(argv.contains(&"--strict-mcp-config".to_string()));
        assert_eq!(value_after(&argv, "--tools").as_deref(), Some(""));
        assert!(read_only_violations(Cli::Claude, Job::Summarizer, &argv).is_empty());
    }

    #[test]
    fn warm_voice_args_stream_json_both_ways_with_the_lean_flags() {
        let argv = warm_voice_args(&side("anthropic", Job::Summarizer)).expect("argv");
        assert_eq!(
            value_after(&argv, "--output-format").as_deref(),
            Some("stream-json")
        );
        assert_eq!(
            value_after(&argv, "--input-format").as_deref(),
            Some("stream-json")
        );
        assert!(argv.contains(&"--verbose".to_string()));
        assert!(argv.contains(&"--disable-slash-commands".to_string()));
        assert!(argv.contains(&"--no-session-persistence".to_string()));
        assert_eq!(value_after(&argv, "--tools").as_deref(), Some(""));
        assert!(read_only_violations(Cli::Claude, Job::Summarizer, &argv).is_empty());
    }

    #[test]
    fn warm_voice_args_refuse_a_cli_without_streaming_input() {
        for provider in ["cursor", "codex", "gemini", "opencode", "nonexistent"] {
            assert!(warm_voice_args(&side(provider, Job::Summarizer)).is_err());
        }
    }

    fn value_after(argv: &[String], flag: &str) -> Option<String> {
        argv.windows(2)
            .find(|pair| pair[0] == flag)
            .map(|pair| pair[1].clone())
    }

    fn mcp_grants() -> Vec<String> {
        crate::mcp_read_allowlist::claude_allow_rules()
    }

    fn allowed_of(argv: &[String]) -> Vec<String> {
        value_after(argv, "--allowedTools")
            .map(|value| value.split(',').map(str::to_string).collect())
            .unwrap_or_default()
    }

    #[test]
    fn a_grant_that_holds_a_second_rule_never_reaches_the_argument_list() {
        let saved = strings(&["Bash(x),Bash( *)", "Bash(pnpm test *)"]);
        let denied = strings(&["Bash(foo( *)", "Bash(git push *)"]);
        let once = strings(&[
            "Bash(echo a),Bash(*)",
            "Bash(rm -rf build/*)",
            "Bash(pnpm build)",
        ]);
        let mut args = spawn_args("default", None, &saved, &denied, &[]);
        args.once_allows = &once;
        let argv = turn_args("claude", &args);
        let settings = value_after(&argv, "--settings").expect("hook settings");
        assert!(settings.contains(r#""matcher":"Bash""#));
        assert!(!settings.contains("build"));
        let mut expected = strings(&["Bash(pnpm test *)"]);
        expected.extend(mcp_grants());
        assert_eq!(allowed_of(&argv), expected);
        let deny_list = value_after(&argv, "--disallowedTools").expect("deny list");
        assert!(!deny_list.contains("foo("));
        assert!(deny_list.contains("Bash(git push *)"));
    }

    #[test]
    fn an_exact_grant_goes_through_the_hook_and_not_the_list() {
        let command = r#"exact:{"tool":"Bash","field":"command","value":"rm -rf build*"}"#;
        let read = r#"exact:{"tool":"Read","field":"file_path","value":"/work/[id]/a.ts"}"#;
        let once = strings(&[command, read]);
        let mut args = spawn_args("default", None, &[], &[], &[]);
        args.once_allows = &once;
        let argv = turn_args("claude", &args);
        assert_eq!(allowed_of(&argv), mcp_grants());
        let settings = value_after(&argv, "--settings").expect("hook settings");
        assert!(settings.contains(r#""matcher":"Bash|Read""#));
        assert!(!argv.iter().any(|arg| arg.contains("rm -rf")));

        let mut reading = spawn_args("default", Some("auto"), &[], &[], &[]);
        reading.once_allows = &once;
        let settings =
            value_after(&turn_args("claude", &reading), "--settings").expect("hook settings");
        assert!(settings.contains(r#""matcher":"Read""#));
    }

    fn windows_host() -> ClaudeHost {
        ClaudeHost {
            is_windows: true,
            version: Some("2.1.354".to_string()),
        }
    }

    fn windows_denies(args: &SpawnOneArgs<'_>) -> Vec<String> {
        let on_stdin = build_turn_args("claude", args, true, &windows_host());
        let with_prompt = build_turn_args("claude", args, false, &windows_host());
        let denied = value_after(&on_stdin, "--disallowedTools").expect("deny list");
        assert_eq!(
            value_after(&with_prompt, "--disallowedTools"),
            Some(denied.clone())
        );
        denied.split(',').map(str::to_string).collect()
    }

    fn assert_held_in_both_shells(denied: &[String], place: &str) {
        assert!(denied.contains(&"PowerShell".to_string()), "{place}");
        for rule in denied {
            let Some(rest) = rule.strip_prefix("Bash(git ") else {
                continue;
            };
            assert!(
                denied.contains(&format!("Bash(git.exe {rest}")),
                "{place}: {rule}"
            );
        }
    }

    #[test]
    fn on_windows_what_an_agent_may_never_do_holds_in_both_shells() {
        let own = strings(&["Bash(terraform apply *)", "Bash(rm *)"]);
        let guard = crate::providers::launch_guard::LaunchGuardArgs {
            denied_tools: strings(&["Bash(pnpm add:*)", "Bash(pnpm add *)"]),
            ..Default::default()
        };
        let role = RoleToolsArgs {
            tools: strings(&["Read", "Bash"]),
            allowed: strings(&["Bash(git diff:*)"]),
            denied: strings(&["Bash(gh pr merge:*)", "Bash(git commit *)"]),
            is_grant_only: true,
        };
        let person = spawn_args("bypassPermissions", None, &[], &own, &[]);
        let denied = windows_denies(&person);
        assert!(denied.contains(&"Bash(terraform.exe apply *)".to_string()));
        assert_held_in_both_shells(&denied, "the person");

        let mut child = spawn_args("acceptEdits", Some("implementer"), &[], &own, &[]);
        child.is_auto_child = true;
        child.launch_guard = Some(&guard);
        let denied = windows_denies(&child);
        for rule in [
            "Bash(git.exe push:*)",
            "Bash(git.exe push *)",
            "Bash(*--no-verify*)",
            "Bash(pnpm.exe add:*)",
        ] {
            assert!(denied.contains(&rule.to_string()), "{rule}");
        }
        assert_held_in_both_shells(&denied, "a child of a Lead");

        let mut reviewer = spawn_args("default", Some("reviewer"), &[], &[], &[]);
        reviewer.role_tools = Some(&role);
        let denied = windows_denies(&reviewer);
        assert!(!denied.contains(&"Bash".to_string()));
        assert!(denied.contains(&"Bash(gh.exe pr merge:*)".to_string()));
        assert_held_in_both_shells(&denied, "a role");

        for name in ["scout", "auto"] {
            let reading = spawn_args("default", Some(name), &[], &[], &[]);
            assert_held_in_both_shells(&windows_denies(&reading), name);
        }
        let bare = spawn_args("bypassPermissions", None, &[], &[], &[]);
        assert_held_in_both_shells(&windows_denies(&bare), "a turn with no rule");
    }

    #[test]
    fn on_windows_a_side_job_never_gets_the_second_shell() {
        for job in [Job::Summarizer, Job::Turn] {
            for tools_disabled in [true, false] {
                let mut side = side("anthropic", job);
                side.tools_disabled = tools_disabled;
                let Ok(argv) = side_job_args_on(&side, true) else {
                    continue;
                };
                let denied = value_after(&argv, "--disallowedTools").expect("deny list");
                let denied: Vec<String> = denied.split(',').map(str::to_string).collect();
                assert_held_in_both_shells(&denied, "a side job");
                assert!(denied.contains(&"mcp__*".to_string()));
            }
        }
        assert!(side_job_args_on(&side("anthropic", Job::Summarizer), true).is_ok());
        let argv = side_job_args_on(&side("anthropic", Job::Summarizer), false).expect("argv");
        assert_eq!(
            value_after(&argv, "--disallowedTools").as_deref(),
            Some("mcp__*")
        );
    }

    #[test]
    fn an_allow_for_bash_never_becomes_an_allow_for_powershell() {
        let saved = strings(&["Bash(pnpm test *)", "Bash"]);
        let once = strings(&["Bash(git status)"]);
        for mode in ["default", "plan", "bypassPermissions"] {
            let mut args = spawn_args(mode, None, &saved, &[], &[]);
            args.once_allows = &once;
            let argv = build_turn_args("claude", &args, true, &windows_host());
            assert!(!allowed_of(&argv)
                .iter()
                .any(|rule| rule.contains("PowerShell")));
            let settings = value_after(&argv, "--settings").expect("hook settings");
            assert!(settings.contains(r#""matcher":"Bash""#));
            assert!(settings.contains(r#""onFailure":"block""#));
        }
    }

    #[test]
    fn a_named_call_widens_to_its_tool_only_where_the_hook_is_ignored() {
        let grant =
            r#"exact:{"tool":"WebFetch","field":"*","value":"{\"url\":\"https://acme.test\"}"}"#;
        let once = strings(&[grant]);
        let allowed_in = |mode: &str| {
            let mut args = spawn_args(mode, None, &[], &[], &[]);
            args.once_allows = &once;
            allowed_of(&turn_args("claude", &args))
        };
        assert_eq!(allowed_in("default"), mcp_grants());
        assert!(allowed_in("plan").contains(&"WebFetch".to_string()));
        let once = strings(&["Bash(git status)"]);
        let has_rule = |mode: &str| {
            let mut args = spawn_args(mode, None, &[], &[], &[]);
            args.once_allows = &once;
            allowed_of(&turn_args("claude", &args)).contains(&once[0])
        };
        assert!(!has_rule("default"));
        assert!(has_rule("plan"));
    }

    #[test]
    fn a_read_only_claude_role_keeps_only_a_scoped_read_grant() {
        let allowed = strings(&[
            "Read(//notify-relay/README.md)",
            "Read",
            "Read()",
            "Read(x),Bash(rm *)",
            "Bash(ls:*)",
            "Edit(src/main.rs)",
        ]);
        let disallowed = strings(&["Read(.env)"]);
        let args = spawn_args("default", Some("auto"), &allowed, &disallowed, &[]);
        let argv = turn_args("claude", &args);
        let mut expected = strings(&["Read(//notify-relay/README.md)"]);
        expected.extend(mcp_grants());
        assert_eq!(allowed_of(&argv), expected);
        assert_eq!(value_after(&argv, "--tools").as_deref(), Some("Grep,Glob"));
        let denied = value_after(&argv, "--disallowedTools").expect("deny list");
        for tool in ["Read(.env)", "Bash", "Edit", "Write"] {
            assert!(denied.split(',').any(|entry| entry == tool));
        }
    }

    #[test]
    fn a_read_only_claude_role_keeps_a_directory_read_grant_and_drops_a_bare_search_grant() {
        let allowed = strings(&[
            "Read(//ledger-core/apps/billing/**)",
            "Grep",
            "Glob",
            "Grep(//ledger-core/apps/billing/**)",
            "Glob(/ledger-core/**)",
        ]);
        let args = spawn_args("bypassPermissions", Some("auto"), &allowed, &[], &[]);
        let argv = turn_args("claude", &args);
        let mut expected = strings(&["Read(//ledger-core/apps/billing/**)"]);
        expected.extend(mcp_grants());
        assert_eq!(allowed_of(&argv), expected);
        let only_search = strings(&["Grep", "Glob"]);
        let bare = spawn_args("default", Some("auto"), &only_search, &[], &[]);
        assert_eq!(allowed_of(&turn_args("claude", &bare)), mcp_grants());
    }

    #[test]
    fn a_read_only_claude_role_gets_an_add_dir_per_project_read_root() {
        let reads = strings(&[
            "/work/ledger-core",
            "/work/ledger-core-wt",
            "/work/payments-api",
        ]);
        let writable = strings(&["/work/ledger-core-wt"]);
        for role in ["auto", "scout", "planner", "investigator", "reviewer"] {
            let mut args = spawn_args("bypassPermissions", Some(role), &[], &[], &writable);
            args.read_roots = &reads;
            let argv = turn_args("claude", &args);
            let added: Vec<&str> = argv
                .windows(2)
                .filter(|pair| pair[0] == "--add-dir")
                .map(|pair| pair[1].as_str())
                .collect();
            assert_eq!(
                added,
                vec![
                    "/work/ledger-core-wt",
                    "/work/ledger-core",
                    "/work/payments-api"
                ],
                "{role}"
            );
        }
    }

    #[test]
    fn a_read_only_copilot_role_gets_an_add_dir_per_read_root_and_a_writer_gets_none() {
        let reads = strings(&["/scratch/session-harborline/.goodboy/attachments"]);
        let mut auto = spawn_args("default", Some("auto"), &[], &[], &[]);
        auto.read_roots = &reads;
        let argv = turn_args("copilot", &auto);
        assert_eq!(
            value_after(&argv, "--add-dir").as_deref(),
            Some("/scratch/session-harborline/.goodboy/attachments")
        );
        let mut writer = spawn_args("acceptEdits", Some("implementer"), &[], &[], &[]);
        writer.read_roots = &reads;
        assert!(!turn_args("copilot", &writer).contains(&"--add-dir".to_string()));
    }

    #[test]
    fn a_writer_role_and_a_plain_turn_get_no_read_root() {
        let reads = strings(&["/work/ledger-core"]);
        for role in [Some("implementer"), None] {
            let mut args = spawn_args("acceptEdits", role, &[], &[], &[]);
            args.read_roots = &reads;
            let argv = turn_args("claude", &args);
            assert!(!argv.contains(&"--add-dir".to_string()));
        }
    }

    #[test]
    fn a_read_only_claude_role_gets_a_built_in_tool_list_whatever_the_session_mode() {
        let allowed = strings(&["Bash(ls:*)"]);
        let disallowed = strings(&["Read(.env)"]);
        for mode in ["default", "acceptEdits", "bypassPermissions", "plan"] {
            for role in ["scout", "planner", "investigator", "reviewer"] {
                let args = spawn_args(mode, Some(role), &allowed, &disallowed, &[]);
                let argv = turn_args("claude", &args);
                assert_eq!(
                    value_after(&argv, "--tools").as_deref(),
                    Some("Read,Grep,Glob")
                );
                assert_eq!(
                    value_after(&argv, "--permission-mode").as_deref(),
                    Some("plan")
                );
                assert_eq!(allowed_of(&argv), mcp_grants());
                let denied = value_after(&argv, "--disallowedTools").expect("deny list");
                assert!(!denied.split(',').any(|entry| entry == "mcp__*"));
                for tool in ["Read(.env)", "Task", "Agent", "Bash", "Edit", "Write"] {
                    assert!(
                        denied.split(',').any(|entry| entry == tool),
                        "{tool} in {denied}"
                    );
                }
            }
        }
    }

    #[test]
    fn a_reading_role_turn_the_person_starts_never_carries_the_shell_tool() {
        let allowed = strings(&["Bash", "Bash(ls:*)", "Read(src/**)"]);
        for role in ["scout", "planner", "investigator", "reviewer"] {
            let args = spawn_args("bypassPermissions", Some(role), &allowed, &[], &[]);
            let argv = turn_args("claude", &args);
            let tools = value_after(&argv, "--tools").expect("tool list");
            assert!(!tools.split(',').any(|tool| tool.starts_with("Bash")));
            assert!(argv
                .iter()
                .all(|arg| arg != "--dangerously-skip-permissions"));
            assert_eq!(
                value_after(&argv, "--permission-mode").as_deref(),
                Some("plan")
            );
        }
    }

    fn role_tools(is_grant_only: bool) -> RoleToolsArgs {
        RoleToolsArgs {
            tools: strings(&["Read", "Grep", "Glob", "Bash"]),
            allowed: strings(&["Bash(git diff:*)", "Bash(gh pr comment:*)"]),
            denied: strings(&["Bash(gh pr merge:*)"]),
            is_grant_only,
        }
    }

    #[test]
    fn a_grant_only_role_gets_its_tools_grants_and_denials_from_the_table() {
        let allowed = strings(&["Bash(rm:*)", "Read(src/**)"]);
        let table = role_tools(true);
        for role in ["reviewer", "scribe"] {
            let mut args = spawn_args("bypassPermissions", Some(role), &allowed, &[], &[]);
            args.role_tools = Some(&table);
            let argv = turn_args("claude", &args);
            assert_eq!(
                value_after(&argv, "--tools").as_deref(),
                Some("Read,Grep,Glob,Bash"),
                "{role}"
            );
            assert_eq!(
                value_after(&argv, "--permission-mode").as_deref(),
                Some("default"),
                "{role}"
            );
            let granted = value_after(&argv, "--allowedTools").expect("allow list");
            assert!(
                granted.starts_with("Read(src/**),Bash(git diff:*),Bash(gh pr comment:*)"),
                "{role}"
            );
            assert!(!granted.contains("Bash(rm:*)"), "{role}");
            let denied = value_after(&argv, "--disallowedTools").expect("deny list");
            let entries: Vec<&str> = denied.split(',').collect();
            assert!(entries.contains(&"Bash(gh pr merge:*)"), "{role}");
            assert!(entries.contains(&"Edit"), "{role}");
            assert!(!entries.contains(&"Bash"), "{role}");
        }
    }

    #[cfg(not(windows))]
    #[test]
    fn a_reading_role_may_run_the_query_tool_by_its_path_and_is_told_the_path() {
        let exe = query_bin().expect("test binary path").to_string();
        let table = RoleToolsArgs {
            tools: strings(&["Read", "Grep", "Glob", "Bash"]),
            allowed: strings(&["Bash(\"$GOODBOY_BIN\" query github pr-comments:*)"]),
            denied: strings(&["Bash(\"$GOODBOY_BIN\" query github pr-thread-reply:*)"]),
            is_grant_only: true,
        };
        let mut args = spawn_args("bypassPermissions", Some("scribe"), &[], &[], &[]);
        args.role_tools = Some(&table);
        args.prompt = "Read threads with `\"$GOODBOY_BIN\" query github pr-comments`.";
        let argv = turn_args("claude", &args);
        let granted = value_after(&argv, "--allowedTools").expect("allow list");
        assert!(granted.contains(&format!("Bash('{exe}' query github pr-comments:*)")));
        let denied = value_after(&argv, "--disallowedTools").expect("deny list");
        assert!(denied.contains(&format!("Bash('{exe}' query github pr-thread-reply:*)")));
        assert_eq!(
            turn_stdin("claude", &args),
            Some(format!(
                "Read threads with `'{exe}' query github pr-comments`."
            ))
        );
        let mut writer = spawn_args("acceptEdits", Some("implementer"), &[], &[], &[]);
        writer.prompt = args.prompt;
        assert_eq!(turn_stdin("claude", &writer), Some(args.prompt.to_string()));
    }

    #[test]
    fn a_writer_role_keeps_its_tools_and_takes_only_the_denials_of_the_table() {
        let table = RoleToolsArgs {
            denied: strings(&["Bash(gh pr merge:*)"]),
            ..RoleToolsArgs::default()
        };
        let mut args = spawn_args("acceptEdits", Some("implementer"), &[], &[], &[]);
        args.role_tools = Some(&table);
        let argv = turn_args("claude", &args);
        assert!(!argv.contains(&"--tools".to_string()));
        assert_eq!(
            value_after(&argv, "--permission-mode").as_deref(),
            Some("acceptEdits")
        );
        let denied = value_after(&argv, "--disallowedTools").expect("deny list");
        assert!(denied
            .split(',')
            .any(|entry| entry == "Bash(gh pr merge:*)"));
        assert!(!denied.split(',').any(|entry| entry == "Edit"));
    }

    #[test]
    fn the_lead_and_other_providers_never_take_the_role_table() {
        let table = role_tools(true);
        let mut lead = spawn_args("default", Some("auto"), &[], &[], &[]);
        lead.role_tools = Some(&table);
        let argv = turn_args("claude", &lead);
        assert_eq!(value_after(&argv, "--tools").as_deref(), Some("Grep,Glob"));
        let mut codex = spawn_args("bypassPermissions", Some("scribe"), &[], &[], &[]);
        codex.role_tools = Some(&table);
        let argv = turn_args("codex", &codex);
        assert!(!argv.iter().any(|arg| arg.contains("Bash")));
        assert_eq!(value_after(&argv, "-s").as_deref(), Some("read-only"));
    }

    #[test]
    fn a_writer_role_keeps_the_session_mode_and_loses_native_subagents() {
        let roots = strings(&["/repo/.meta"]);
        let args = spawn_args("acceptEdits", Some("implementer"), &[], &[], &roots);
        let argv = turn_args("claude", &args);
        assert_eq!(
            value_after(&argv, "--permission-mode").as_deref(),
            Some("acceptEdits")
        );
        assert!(!argv.contains(&"--tools".to_string()));
        assert_eq!(
            value_after(&argv, "--add-dir").as_deref(),
            Some("/repo/.meta")
        );
        let denied = value_after(&argv, "--disallowedTools").expect("deny list");
        assert!(denied.split(',').any(|entry| entry == "Task"));
        assert!(!denied.split(',').any(|entry| entry == "Bash"));
    }

    #[test]
    fn an_auto_child_on_claude_denies_git_push_and_no_verify_and_other_turns_do_not() {
        let mut child = spawn_args("acceptEdits", Some("implementer"), &[], &[], &[]);
        child.is_auto_child = true;
        let denied = value_after(&turn_args("claude", &child), "--disallowedTools").expect("deny");
        for rule in [
            "Bash(git push:*)",
            "Bash(git push *)",
            "Bash(*--no-verify*)",
        ] {
            assert!(denied.split(',').any(|entry| entry == rule), "{rule}");
        }
        let hand = spawn_args("acceptEdits", Some("implementer"), &[], &[], &[]);
        let hand_denied =
            value_after(&turn_args("claude", &hand), "--disallowedTools").expect("deny");
        assert!(!hand_denied.contains("git push"));
        assert!(!hand_denied.contains("--no-verify"));
    }

    #[test]
    fn a_turn_with_no_confined_role_builds_the_arguments_it_always_did() {
        let allowed = strings(&["Bash(ls:*)"]);
        let args = SpawnOneArgs {
            claude_mcp_config: None,
            ..spawn_args("bypassPermissions", None, &allowed, &[], &[])
        };
        let elsewhere = ClaudeHost {
            is_windows: false,
            version: None,
        };
        let argv = build_turn_args("claude", &args, true, &elsewhere);
        assert!(!argv.contains(&"--tools".to_string()));
        assert_eq!(
            value_after(&argv, "--permission-mode").as_deref(),
            Some("bypassPermissions")
        );
        assert_eq!(
            value_after(&argv, "--allowedTools").as_deref(),
            Some("Bash(ls:*)")
        );
        assert_eq!(
            value_after(&argv, "--disallowedTools").as_deref(),
            Some("mcp__*")
        );
        assert_eq!(windows_denies(&args), ["mcp__*", "PowerShell"]);
    }

    #[test]
    fn a_read_only_role_runs_codex_in_the_read_only_sandbox_even_when_bypassing() {
        let roots = strings(&["/repo/.meta"]);
        let args = spawn_args("bypassPermissions", Some("reviewer"), &[], &[], &roots);
        let argv = turn_args("codex", &args);
        assert_eq!(value_after(&argv, "-s").as_deref(), Some("read-only"));
        assert!(!argv.contains(&"--add-dir".to_string()));
        let writer = spawn_args("acceptEdits", Some("tester"), &[], &[], &roots);
        let writer_argv = turn_args("codex", &writer);
        assert_eq!(
            value_after(&writer_argv, "-s").as_deref(),
            Some("workspace-write")
        );
        assert_eq!(
            value_after(&writer_argv, "--add-dir").as_deref(),
            Some("/repo/.meta")
        );
    }

    #[test]
    fn every_reading_role_keeps_codex_in_the_read_only_sandbox_in_every_mode() {
        let roots = strings(&["/repo/.meta"]);
        for role in ["scout", "planner", "investigator", "reviewer"] {
            for mode in ["default", "plan", "acceptEdits", "bypassPermissions"] {
                let args = spawn_args(mode, Some(role), &[], &[], &roots);
                let argv = turn_args("codex", &args);
                assert_eq!(value_after(&argv, "-s").as_deref(), Some("read-only"));
                assert!(argv.iter().all(|arg| arg != "--add-dir"
                    && !arg.starts_with("sandbox_workspace_write")
                    && !arg.contains("dangerously")));
            }
        }
    }

    #[test]
    fn a_codex_writer_in_a_linked_worktree_gets_the_common_and_the_own_git_dir() {
        let roots = strings(&[
            "/repo/api/.git",
            "/repo/api/.git/worktrees/first",
            "/repo/api/.git/worktrees/second",
        ]);
        let args = spawn_args("acceptEdits", Some("implementer"), &[], &[], &roots);
        let argv = turn_args("codex", &args);
        let added: Vec<&str> = argv
            .windows(2)
            .filter(|pair| pair[0] == "--add-dir")
            .map(|pair| pair[1].as_str())
            .collect();
        assert_eq!(value_after(&argv, "-s").as_deref(), Some("workspace-write"));
        assert_eq!(
            added,
            vec![
                "/repo/api/.git",
                "/repo/api/.git/worktrees/first",
                "/repo/api/.git/worktrees/second"
            ]
        );
    }

    #[test]
    fn a_read_only_role_never_gets_the_bypass_flags_of_cursor_gemini_or_opencode() {
        let args = spawn_args("bypassPermissions", Some("scout"), &[], &[], &[]);
        let cursor = turn_args("cursor-agent", &args);
        assert!(!cursor.contains(&"--force".to_string()));
        assert_eq!(value_after(&cursor, "--mode").as_deref(), Some("plan"));
        let agy = turn_args("agy", &args);
        assert!(!agy.contains(&"--dangerously-skip-permissions".to_string()));
        assert_eq!(value_after(&agy, "--mode").as_deref(), Some("plan"));
        assert!(agy.contains(&"--sandbox".to_string()));
        let opencode = turn_args("opencode", &args);
        assert_eq!(value_after(&opencode, "--agent").as_deref(), Some("plan"));
        assert!(!opencode.contains(&"--dangerously-skip-permissions".to_string()));
    }

    #[test]
    fn a_read_only_session_runs_opencode_on_the_agent_that_only_reads() {
        for role in [None, Some("scout"), Some("implementer"), Some("auto")] {
            let argv = turn_args("opencode", &spawn_args("plan", role, &[], &[], &[]));
            assert_eq!(
                value_after(&argv, "--agent").as_deref(),
                Some("goodboy-read-only"),
                "{role:?}"
            );
        }
    }

    #[test]
    fn a_read_only_session_denies_antigravity_every_way_to_write() {
        let argv = turn_args("agy", &spawn_args("plan", None, &[], &[], &[]));
        let settings = value_after(&argv, "--settings").expect("settings");
        for rule in ["command(*)", "write_file(*)", "mcp(*)"] {
            assert!(settings.contains(rule), "{rule}");
        }
        let edits = turn_args("agy", &spawn_args("acceptEdits", None, &[], &[], &[]));
        assert!(!edits.contains(&"--settings".to_string()));
    }

    #[test]
    fn a_read_only_session_gives_copilot_no_blanket_allow() {
        let argv = turn_args("copilot", &spawn_args("plan", None, &[], &[], &[]));
        assert!(!argv.contains(&COPILOT_ALLOW_TOOLS.to_string()));
        assert!(argv.contains(&COPILOT_DENY_SHELL.to_string()));
        let edits = turn_args("copilot", &spawn_args("acceptEdits", None, &[], &[], &[]));
        assert!(edits.contains(&COPILOT_ALLOW_TOOLS.to_string()));
    }

    #[test]
    fn a_read_only_session_drops_the_saved_rules_that_run_or_write_on_claude() {
        let saved = strings(&["Bash(pnpm build:*)", "Edit", "Read(//repo/**)", "WebFetch"]);
        let argv = turn_args("claude", &spawn_args("plan", None, &saved, &[], &[]));
        let allowed = value_after(&argv, "--allowedTools").expect("rules");
        assert!(allowed.starts_with("Read(//repo/**),WebFetch"));
        assert!(!allowed.contains("Bash") && !allowed.contains("Edit"));
        let loose = turn_args("claude", &spawn_args("default", None, &saved, &[], &[]));
        assert!(value_after(&loose, "--allowedTools")
            .expect("rules")
            .contains("Bash(pnpm build:*)"));
    }

    #[test]
    fn opencode_follows_the_level_and_only_full_access_gets_the_bypass_flag() {
        let modes = ["default", "plan", "acceptEdits", "bypassPermissions"];
        for mode in modes {
            for role in [
                "scout",
                "planner",
                "investigator",
                "reviewer",
                "auto",
                "custom",
            ] {
                let args = spawn_args(mode, Some(role), &[], &[], &[]);
                let argv = turn_args("opencode", &args);
                assert!(
                    !argv.contains(&"--dangerously-skip-permissions".to_string()),
                    "{role} in {mode}: {argv:?}"
                );
                let agent = match mode {
                    "plan" => "goodboy-read-only",
                    _ => "plan",
                };
                assert_eq!(value_after(&argv, "--agent").as_deref(), Some(agent));
            }
            for role in [Some("implementer"), Some("tester"), Some("docs"), None] {
                let args = spawn_args(mode, role, &[], &[], &[]);
                let argv = turn_args("opencode", &args);
                assert_eq!(
                    argv.contains(&"--dangerously-skip-permissions".to_string()),
                    mode == "bypassPermissions",
                    "{role:?} in {mode}: {argv:?}"
                );
                let agent = value_after(&argv, "--agent");
                if mode == "bypassPermissions" {
                    assert_eq!(agent, None);
                    continue;
                }
                let reading = match mode {
                    "plan" => "goodboy-read-only",
                    _ => "plan",
                };
                assert_eq!(agent.as_deref(), Some(reading));
            }
        }
    }

    #[test]
    fn no_reading_role_gets_a_bypass_flag_on_any_provider() {
        let bypass_flags = [
            "--dangerously-skip-permissions",
            "--dangerously-bypass-approvals-and-sandbox",
            "--force",
            "--yolo",
            "--full-auto",
            "--allow-all",
            "--allow-all-paths",
            "--allow-all-urls",
        ];
        let roots = strings(&["/repo/.meta"]);
        for role in ["scout", "planner", "investigator", "reviewer", "auto"] {
            for mode in ["default", "plan", "acceptEdits", "bypassPermissions"] {
                for binary in [
                    "claude",
                    "codex",
                    "cursor-agent",
                    "agy",
                    "copilot",
                    "opencode",
                ] {
                    let args = spawn_args(mode, Some(role), &[], &[], &roots);
                    for argv in [
                        turn_args(binary, &args),
                        turn_args_with_prompt(binary, &args),
                    ] {
                        let end = argv
                            .iter()
                            .position(|arg| arg == "--")
                            .unwrap_or(argv.len());
                        let flags = &argv[..end];
                        for flag in bypass_flags {
                            assert!(
                                !flags.iter().any(|arg| arg == flag),
                                "{binary} {role} in {mode}: {argv:?}"
                            );
                        }
                    }
                }
            }
        }
    }

    #[test]
    fn a_copilot_turn_always_carries_its_non_interactive_flags() {
        for mode in ["default", "plan", "acceptEdits", "bypassPermissions"] {
            let args = spawn_args(mode, None, &[], &[], &[]);
            let argv = turn_args("copilot", &args);
            assert_eq!(&argv[..2], ["-p", "do it"], "{mode}");
            assert_eq!(value_after(&argv, "--model").as_deref(), Some("model"));
            assert_eq!(value_after(&argv, "-C").as_deref(), Some("/repo/wt"));
            for flag in [
                "--output-format=json",
                "--disable-client-telemetry",
                "--no-auto-update",
                "--disable-builtin-mcps",
                "--no-ask-user",
            ] {
                assert!(argv.contains(&flag.to_string()), "{mode} lacks {flag}");
            }
            assert_eq!(
                argv.contains(&"--allow-all-tools".to_string()),
                mode != "plan",
                "{mode}"
            );
            assert!(!argv.contains(&"--allow-all".to_string()), "{mode}");
            assert!(!argv.contains(&"--yolo".to_string()), "{mode}");
            assert!(!argv.contains(&"--allow-all-paths".to_string()), "{mode}");
        }
    }

    #[test]
    fn a_copilot_turn_denies_what_its_mode_does_not_allow() {
        let denied = |mode: &str| -> Vec<String> {
            let args = spawn_args(mode, None, &[], &[], &[]);
            turn_args("copilot", &args)
                .into_iter()
                .filter(|arg| arg.starts_with("--deny-tool="))
                .collect()
        };
        for mode in ["default", "dontAsk", "plan", "anything-unknown"] {
            assert_eq!(
                denied(mode),
                strings(&[
                    "--deny-tool=write",
                    "--deny-tool=shell",
                    "--deny-tool=memory"
                ]),
                "{mode}"
            );
        }
        assert_eq!(denied("acceptEdits"), strings(&["--deny-tool=shell"]));
        assert!(denied("bypassPermissions").is_empty());
    }

    #[test]
    fn a_copilot_full_access_turn_allows_urls_and_no_other_turn_does() {
        let allows_urls = |mode: &str| {
            let args = spawn_args(mode, None, &[], &[], &[]);
            turn_args("copilot", &args).contains(&"--allow-all-urls".to_string())
        };
        assert!(allows_urls("bypassPermissions"));
        for mode in ["default", "plan", "acceptEdits"] {
            assert!(!allows_urls(mode), "{mode}");
        }
    }

    #[test]
    fn a_read_only_copilot_role_never_gets_the_full_access_flags() {
        let args = spawn_args("bypassPermissions", Some("scout"), &[], &[], &[]);
        let argv = turn_args("copilot", &args);
        assert!(!argv.contains(&"--allow-all-urls".to_string()));
        assert!(argv.contains(&"--deny-tool=write".to_string()));
        assert!(argv.contains(&"--deny-tool=shell".to_string()));
        assert!(read_only_violations(Cli::Copilot, Job::Turn, &argv).is_empty());
    }

    #[test]
    fn a_copilot_turn_names_its_roots_its_effort_and_its_session() {
        let roots = strings(&["/repo/.meta", "/repo/wt-2"]);
        let mut args = spawn_args("default", None, &[], &[], &roots);
        args.effort = Some("high");
        args.resume_session_id = Some("session-ledger-core-1");
        args.query_socket_directory = Some("/run/goodboy");
        let argv = turn_args("copilot", &args);
        let added: Vec<&str> = argv
            .windows(2)
            .filter(|pair| pair[0] == "--add-dir")
            .map(|pair| pair[1].as_str())
            .collect();
        assert_eq!(added, ["/repo/.meta", "/repo/wt-2", "/run/goodboy"]);
        assert_eq!(
            value_after(&argv, "--reasoning-effort").as_deref(),
            Some("high")
        );
        assert!(argv.contains(&"--resume=session-ledger-core-1".to_string()));
        let fresh = turn_args("copilot", &spawn_args("default", None, &[], &[], &[]));
        assert!(!fresh.iter().any(|arg| arg.starts_with("--resume")));
        assert!(!fresh.contains(&"--reasoning-effort".to_string()));
    }

    #[test]
    fn a_copilot_turn_keeps_the_prompt_in_argv_and_off_stdin() {
        assert!(!prompt_on_stdin(Cli::Copilot));
        let args = spawn_args("default", None, &[], &[], &[]);
        assert_eq!(turn_stdin("copilot", &args), None);
    }

    #[test]
    fn the_copilot_policy_rejects_a_missing_deny_and_a_blanket_grant() {
        let missing = strings(&["-p", "plan", "--allow-all-tools", "--deny-tool=write"]);
        let found = read_only_violations(Cli::Copilot, Job::Summarizer, &missing);
        assert!(found.contains(&"--deny-tool=shell is missing".to_string()));
        assert!(found.contains(&"--deny-tool=memory is missing".to_string()));
        let granted = strings(&[
            "-p",
            "plan",
            "--allow-all-tools",
            "--deny-tool=write",
            "--deny-tool=shell",
            "--deny-tool=memory",
            "--allow-all-urls",
            "--allow-all-paths",
            "--yolo",
        ]);
        let found = read_only_violations(Cli::Copilot, Job::Summarizer, &granted);
        for flag in ["--allow-all-urls", "--allow-all-paths", "--yolo"] {
            assert!(
                found.contains(&format!("{flag} must not be set")),
                "{flag}: {found:?}"
            );
        }
    }

    #[test]
    fn the_copilot_policy_rejects_a_forbidden_flag_set_with_a_value() {
        for flag in [
            "--allow-all=true",
            "--allow-all-paths=true",
            "--allow-all-urls=true",
            "--allow-tool=write",
            "--allow-tool",
            "--allow-url=example.com",
            "--yolo=1",
        ] {
            let argv = strings(&[
                "-p",
                "plan",
                "--allow-all-tools",
                "--deny-tool=write",
                "--deny-tool=shell",
                "--deny-tool=memory",
                flag,
            ]);
            let found = read_only_violations(Cli::Copilot, Job::Turn, &argv);
            let name = flag.split('=').next().expect("name");
            assert!(
                found.contains(&format!("{name} must not be set")),
                "{flag}: {found:?}"
            );
        }
        let clean = strings(&[
            "-p",
            "plan",
            "--allow-all-tools",
            "--deny-tool=write",
            "--deny-tool=shell",
            "--deny-tool=memory",
        ]);
        assert!(read_only_violations(Cli::Copilot, Job::Turn, &clean).is_empty());
    }

    #[test]
    fn a_copilot_side_job_has_no_tool_and_denies_reads_and_urls() {
        let summarizer = side_job_args(&side("copilot", Job::Summarizer)).expect("argv");
        assert!(summarizer.contains(&"--deny-tool=read".to_string()));
        assert!(summarizer.contains(&"--deny-tool=url".to_string()));
        assert!(summarizer.contains(&"--available-tools=".to_string()));
    }

    #[test]
    fn auto_is_a_read_only_role_like_a_scout() {
        assert_eq!(role_access("auto"), Some(RoleAccess::ReadOnly));
        assert_eq!(role_access("auto"), role_access("scout"));
    }

    #[test]
    fn auto_gets_the_argv_of_a_scout_on_other_providers() {
        let roots = strings(&["/repo/.meta"]);
        let allowed = strings(&["Bash(rm:*)"]);
        let disallowed = strings(&["Read(.env)"]);
        for mode in ["default", "acceptEdits", "bypassPermissions", "plan"] {
            for binary in ["codex", "cursor-agent", "agy", "copilot", "opencode"] {
                let auto = spawn_args(mode, Some("auto"), &allowed, &disallowed, &roots);
                let scout = spawn_args(mode, Some("scout"), &allowed, &disallowed, &roots);
                assert_eq!(
                    turn_args(binary, &auto),
                    turn_args(binary, &scout),
                    "{binary} in {mode}"
                );
            }
        }
    }

    #[test]
    fn auto_on_claude_runs_default_but_bypass_only_in_full_access_and_keeps_only_the_read_tools() {
        let allowed = strings(&["Bash(rm:*)"]);
        let disallowed = strings(&["Read(.env)"]);
        for mode in [
            "default",
            "acceptEdits",
            "bypassPermissions",
            "plan",
            "dontAsk",
        ] {
            let args = spawn_args(mode, Some("auto"), &allowed, &disallowed, &[]);
            for argv in [
                turn_args("claude", &args),
                turn_args_with_prompt("claude", &args),
            ] {
                assert_eq!(value_after(&argv, "--tools").as_deref(), Some("Grep,Glob"));
                let expected = match mode {
                    "bypassPermissions" => "bypassPermissions",
                    _ => "default",
                };
                assert_eq!(
                    value_after(&argv, "--permission-mode").as_deref(),
                    Some(expected),
                    "{mode}"
                );
                assert_eq!(allowed_of(&argv), mcp_grants());
                assert!(argv.iter().all(|arg| !arg.contains("Bash(")));
                assert!(argv.iter().all(|arg| !arg.contains("query agent")));
                let denied = value_after(&argv, "--disallowedTools").expect("deny list");
                for tool in [
                    "Read(.env)",
                    "Task",
                    "Agent",
                    "Bash",
                    "Edit",
                    "Write",
                    "MultiEdit",
                    "NotebookEdit",
                ] {
                    assert!(
                        denied.split(',').any(|entry| entry == tool),
                        "{tool} in {denied}"
                    );
                }
                assert!(!denied.split(',').any(|entry| entry == "mcp__*"), "{mode}");
                for rule in crate::mcp_read_allowlist::claude_deny_rules() {
                    assert!(denied.split(',').any(|entry| entry == rule), "{rule}");
                }
            }
        }
    }

    #[test]
    fn a_figma_write_tool_is_never_allowed_for_any_claude_role_or_mode() {
        let modes = ["default", "acceptEdits", "plan", "bypassPermissions"];
        let roles = [None, Some("scout"), Some("implementer"), Some("auto")];
        for mode in modes {
            for role in roles {
                let args = spawn_args(mode, role, &[], &[], &[]);
                let argv = turn_args("claude", &args);
                let allowed = allowed_of(&argv);
                for tool in ["use_figma", "add_code_connect_map", "generate_figma_design"] {
                    assert!(
                        !allowed.iter().any(|grant| grant.ends_with(tool)),
                        "{tool} in {mode} {role:?}"
                    );
                }
                assert!(allowed.iter().all(|grant| !grant.contains('*')));
                assert!(allowed.contains(&"mcp__figma__get_metadata".to_string()));
                let denied = value_after(&argv, "--disallowedTools").unwrap_or_default();
                for tool in ["use_figma", "add_code_connect_map", "generate_figma_design"] {
                    assert!(
                        denied
                            .split(',')
                            .any(|entry| entry == format!("mcp__figma__{tool}")),
                        "{tool} in {mode} {role:?}"
                    );
                }
            }
        }
    }

    #[test]
    fn an_auto_child_of_every_role_holds_the_figma_read_tools_on_claude_under_both_server_keys() {
        for role in ["scout", "planner", "reviewer", "implementer", "tester"] {
            for key in ["figma", "plugin_figma_figma"] {
                let mut args = spawn_args("default", Some(role), &[], &[], &[]);
                args.is_auto_child = true;
                let argv = turn_args("claude", &args);
                let allowed = allowed_of(&argv);
                for tool in ["get_design_context", "get_screenshot", "get_metadata"] {
                    assert!(
                        allowed.contains(&format!("mcp__{key}__{tool}")),
                        "{key} {tool} for {role}"
                    );
                }
                assert!(argv.contains(&"--strict-mcp-config".to_string()));
                assert_eq!(
                    value_after(&argv, "--mcp-config").as_deref(),
                    Some("/tmp/goodboy-claude-mcp/run.json")
                );
                let denied = value_after(&argv, "--disallowedTools").unwrap_or_default();
                assert!(!denied.split(',').any(|entry| entry == "mcp__*"), "{role}");
            }
        }
    }

    #[test]
    fn an_auto_child_on_cursor_and_codex_gets_no_flag_that_hides_mcp_tools() {
        for binary in ["cursor-agent", "codex"] {
            for role in ["scout", "reviewer", "implementer"] {
                let mut args = spawn_args("default", Some(role), &[], &[], &[]);
                args.is_auto_child = true;
                let argv = turn_args(binary, &args);
                assert!(
                    argv.iter()
                        .all(|arg| !arg.contains("mcp__") && !arg.contains("--strict-mcp-config")),
                    "{binary} {role}"
                );
                assert!(
                    !argv.contains(&"--disable-builtin-mcps".to_string()),
                    "{binary} {role}"
                );
            }
        }
    }

    #[test]
    fn a_run_with_a_generated_mcp_config_loads_only_that_config() {
        let args = spawn_args("bypassPermissions", None, &[], &[], &[]);
        let argv = turn_args("claude", &args);
        assert_eq!(
            value_after(&argv, "--mcp-config").as_deref(),
            Some("/tmp/goodboy-claude-mcp/run.json")
        );
        assert_eq!(
            argv.iter()
                .filter(|arg| *arg == "--strict-mcp-config")
                .count(),
            1
        );
    }

    #[test]
    fn a_run_without_a_generated_config_denies_every_mcp_tool() {
        let args = SpawnOneArgs {
            claude_mcp_config: None,
            ..spawn_args("default", None, &[], &[], &[])
        };
        let argv = turn_args("claude", &args);
        assert!(!argv.contains(&"--mcp-config".to_string()));
        assert!(allowed_of(&argv).is_empty());
        assert!(value_after(&argv, "--disallowedTools")
            .unwrap_or_default()
            .split(',')
            .any(|entry| entry == "mcp__*"));
    }

    #[test]
    fn auto_on_another_cli_never_gets_a_bypass_flag_or_a_write_sandbox() {
        let roots = strings(&["/repo/.meta"]);
        let args = spawn_args("bypassPermissions", Some("auto"), &[], &[], &roots);
        let codex = turn_args("codex", &args);
        assert_eq!(value_after(&codex, "-s").as_deref(), Some("read-only"));
        assert!(!codex.contains(&"--add-dir".to_string()));
        let cursor = turn_args("cursor-agent", &args);
        assert!(!cursor.contains(&"--force".to_string()));
        assert_eq!(value_after(&cursor, "--mode").as_deref(), Some("plan"));
        let agy = turn_args("agy", &args);
        assert!(!agy.contains(&"--dangerously-skip-permissions".to_string()));
        assert_eq!(value_after(&agy, "--mode").as_deref(), Some("plan"));
        assert!(agy.contains(&"--sandbox".to_string()));
        let opencode = turn_args("opencode", &args);
        assert_eq!(value_after(&opencode, "--agent").as_deref(), Some("plan"));
    }

    #[test]
    fn the_writer_roles_match_the_write_jobs_of_core() {
        let source = include_str!("../../../../../packages/core/src/auto/jobs.ts");
        let start = source.find("export const JOBS = {").expect("JOBS in core");
        let mut job = "";
        let mut core: Vec<&str> = vec!["rewriter"];
        let mut reading: Vec<&str> = Vec::new();
        for line in source[start..].lines().skip(1) {
            if line.starts_with("} as const") {
                break;
            }
            if let Some(name) = line
                .strip_prefix("  ")
                .and_then(|rest| rest.strip_suffix(": {"))
            {
                job = name.trim_matches('\'');
            }
            if let Some(set) = line.strip_prefix("    set: '") {
                match set.trim_end_matches("',") {
                    "write" => core.push(job),
                    _ => reading.push(job),
                }
            }
        }
        let mut rust: Vec<&str> = WRITER_ROLES.to_vec();
        core.sort_unstable();
        rust.sort_unstable();
        assert_eq!(core, rust);
        assert_eq!(reading.len(), 6);
        for role in reading {
            assert_eq!(role_access(role), Some(RoleAccess::ReadOnly), "{role}");
        }
        for role in ["ci-fixer", "rewriter"] {
            assert_eq!(role_access(role), Some(RoleAccess::Writer));
            let args = spawn_args("acceptEdits", Some(role), &[], &[], &[]);
            let argv = turn_args("claude", &args);
            assert_eq!(value_after(&argv, "--tools"), None);
            assert_ne!(
                value_after(&argv, "--permission-mode").as_deref(),
                Some("plan")
            );
        }
    }

    #[test]
    fn the_lead_reads_no_file_unless_the_message_carries_one() {
        for mode in ["default", "bypassPermissions"] {
            let mut args = spawn_args(mode, Some("auto"), &[], &[], &[]);
            let argv = turn_args("claude", &args);
            assert_eq!(value_after(&argv, "--tools").as_deref(), Some("Grep,Glob"));
            args.is_attachment_read_needed = true;
            let argv = turn_args("claude", &args);
            assert_eq!(
                value_after(&argv, "--tools").as_deref(),
                Some("Read,Grep,Glob")
            );
        }
    }

    #[test]
    fn a_scout_keeps_the_read_tool_whatever_the_message_carries() {
        let args = spawn_args("default", Some("scout"), &[], &[], &[]);
        let argv = turn_args("claude", &args);
        assert_eq!(
            value_after(&argv, "--tools").as_deref(),
            Some("Read,Grep,Glob")
        );
    }

    #[test]
    fn an_unknown_confined_role_is_treated_as_read_only() {
        assert_eq!(role_access("custom"), None);
        let args = spawn_args("bypassPermissions", Some("custom"), &[], &[], &[]);
        let argv = turn_args("claude", &args);
        assert_eq!(
            value_after(&argv, "--tools").as_deref(),
            Some("Read,Grep,Glob")
        );
    }
}
