use super::claude_version::version_number;
use super::cli_args::Cli;

const BASH_TOOL: &str = "Bash";
const POWERSHELL_TOOL: &str = "PowerShell";
const POWERSHELL_SWITCH: &str = "CLAUDE_CODE_USE_POWERSHELL_TOOL";
const NEEDS_GIT_BASH: &str = "Claude needs Git for Windows. Install it, then try again.";

pub(crate) struct ClaudeHost {
    pub is_windows: bool,
    pub version: Option<String>,
}

impl ClaudeHost {
    pub(crate) fn here(binary: &str, has_once_allows: bool) -> Self {
        let is_windows = cfg!(windows);
        let version = (is_windows && has_once_allows)
            .then(|| super::cli_probe::version_cached(binary))
            .flatten()
            .and_then(|line| version_number(&line));
        Self {
            is_windows,
            version,
        }
    }
}

fn twin_of(rule: &str) -> Option<String> {
    let rule = rule.trim();
    if rule == BASH_TOOL {
        return Some(POWERSHELL_TOOL.to_string());
    }
    let (tool, command) = rule.split_once('(')?;
    match tool {
        BASH_TOOL => Some(format!("{POWERSHELL_TOOL}({command}")),
        POWERSHELL_TOOL => Some(format!("{BASH_TOOL}({command}")),
        _ => None,
    }
}

pub(crate) fn deny_list(mut rules: Vec<String>, is_windows: bool) -> String {
    let twins: Vec<String> = is_windows
        .then(|| POWERSHELL_TOOL.to_string())
        .into_iter()
        .chain(rules.iter().filter_map(|rule| twin_of(rule)))
        .collect();
    for twin in twins {
        if !rules.contains(&twin) {
            rules.push(twin);
        }
    }
    rules.join(",")
}

#[derive(Debug, Clone, Copy)]
pub(crate) struct HostShells {
    pub is_windows: bool,
    pub has_git_bash: bool,
}

impl HostShells {
    fn here() -> Self {
        Self {
            is_windows: cfg!(windows),
            has_git_bash: crate::path_env::has_git_bash(),
        }
    }

    fn is_bash_missing(self) -> bool {
        self.is_windows && !self.has_git_bash
    }
}

fn switch_for(binary: &str, facts: HostShells) -> Option<(&'static str, &'static str)> {
    let is_held = Cli::of_binary(binary) == Some(Cli::Claude) && !facts.is_bash_missing();
    is_held.then_some((POWERSHELL_SWITCH, "0"))
}

fn refusal_for(binary: &str, facts: HostShells) -> Option<&'static str> {
    let is_refused = Cli::of_binary(binary) == Some(Cli::Claude) && facts.is_bash_missing();
    is_refused.then_some(NEEDS_GIT_BASH)
}

pub(crate) fn hold_one_shell(command: &mut std::process::Command, binary: &str) {
    if Cli::of_binary(binary) != Some(Cli::Claude) {
        return;
    }
    if let Some((name, value)) = switch_for(binary, HostShells::here()) {
        command.env(name, value);
    }
}

pub(crate) fn start_refusal(binary: &str) -> Option<&'static str> {
    if Cli::of_binary(binary) != Some(Cli::Claude) {
        return None;
    }
    refusal_for(binary, HostShells::here())
}

#[cfg(test)]
mod tests {
    use super::*;

    const MAC: HostShells = HostShells {
        is_windows: false,
        has_git_bash: false,
    };
    const WINDOWS: HostShells = HostShells {
        is_windows: true,
        has_git_bash: true,
    };
    const WINDOWS_WITHOUT_GIT: HostShells = HostShells {
        is_windows: true,
        has_git_bash: false,
    };

    fn strings(parts: &[&str]) -> Vec<String> {
        parts.iter().map(|part| part.to_string()).collect()
    }

    #[test]
    fn on_windows_every_denied_bash_rule_is_denied_in_powershell_too() {
        let rules = strings(&["Bash", "Bash(git push:*)", "Bash(*--no-verify*)", "mcp__*"]);
        assert_eq!(
            deny_list(rules, true),
            "Bash,Bash(git push:*),Bash(*--no-verify*),mcp__*,PowerShell,PowerShell(git push:*),PowerShell(*--no-verify*)"
        );
    }

    #[test]
    fn on_windows_powershell_is_denied_even_when_no_rule_names_bash() {
        assert_eq!(deny_list(Vec::new(), true), "PowerShell");
        assert_eq!(
            deny_list(strings(&["mcp__*", "PowerShell"]), true),
            "mcp__*,PowerShell"
        );
    }

    #[test]
    fn a_denied_command_is_denied_in_the_other_shell_both_ways_on_every_system() {
        for (rule, twin) in [
            ("Bash(git push *)", "PowerShell(git push *)"),
            ("PowerShell(git push *)", "Bash(git push *)"),
            ("Bash(*)", "PowerShell(*)"),
            ("Bash", "PowerShell"),
        ] {
            for is_windows in [true, false] {
                let list = deny_list(strings(&[rule, "mcp__*"]), is_windows);
                let denied: Vec<&str> = list.split(',').collect();
                assert!(denied.contains(&rule), "{rule}: {list}");
                assert!(denied.contains(&twin), "{rule}: {list}");
            }
        }
        let both = strings(&["Bash(rm *)", "PowerShell(rm *)"]);
        assert_eq!(deny_list(both, false), "Bash(rm *),PowerShell(rm *)");
    }

    #[test]
    fn denying_the_second_shell_leaves_the_first_one() {
        assert_eq!(deny_list(strings(&["PowerShell"]), false), "PowerShell");
        assert_eq!(deny_list(strings(&["PowerShell"]), true), "PowerShell");
    }

    #[test]
    fn elsewhere_a_list_that_names_no_command_is_the_one_it_was_given() {
        let rules = strings(&["WebFetch", "Read(~/.ssh/**)", "mcp__*"]);
        assert_eq!(deny_list(rules, false), "WebFetch,Read(~/.ssh/**),mcp__*");
        assert_eq!(deny_list(Vec::new(), false), "");
    }

    #[test]
    fn claude_starts_with_its_second_shell_off_and_no_other_agent_is_touched() {
        let off = Some(("CLAUDE_CODE_USE_POWERSHELL_TOOL", "0"));
        for binary in ["claude", "claude.exe", "claude.cmd"] {
            assert_eq!(switch_for(binary, WINDOWS), off, "{binary}");
            assert_eq!(switch_for(binary, MAC), off, "{binary}");
            assert_eq!(switch_for(binary, WINDOWS_WITHOUT_GIT), None, "{binary}");
        }
        for binary in ["codex", "cursor-agent", "git"] {
            assert_eq!(switch_for(binary, WINDOWS), None, "{binary}");
        }
    }

    #[test]
    fn the_switch_is_on_every_claude_command_we_make() {
        let command = crate::path_env::command("claude");
        let has_switch = command
            .get_envs()
            .any(|(name, value)| name == POWERSHELL_SWITCH && value == Some("0".as_ref()));
        assert_eq!(has_switch, !HostShells::here().is_bash_missing());
        let other = crate::path_env::command("codex");
        assert!(!other.get_envs().any(|(name, _)| name == POWERSHELL_SWITCH));
    }

    #[test]
    fn a_claude_turn_without_git_bash_says_what_to_install() {
        assert_eq!(
            refusal_for("claude", WINDOWS_WITHOUT_GIT),
            Some("Claude needs Git for Windows. Install it, then try again.")
        );
        assert_eq!(refusal_for("claude", WINDOWS), None);
        assert_eq!(refusal_for("claude", MAC), None);
        assert_eq!(refusal_for("codex", WINDOWS_WITHOUT_GIT), None);
    }
}
