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

fn bash_twin_of(rule: &str) -> Option<String> {
    let command = rule
        .trim()
        .strip_prefix(POWERSHELL_TOOL)?
        .strip_prefix('(')?;
    Some(format!("{BASH_TOOL}({command}"))
}

fn exe_twin_of(rule: &str) -> Option<String> {
    let command = rule.trim().strip_prefix(BASH_TOOL)?.strip_prefix('(')?;
    let end = command.find([' ', ':', ')', '*'])?;
    let (program, rest) = command.split_at(end);
    let is_plain = !program.is_empty()
        && !rest.starts_with('*')
        && program
            .chars()
            .all(|letter| letter.is_ascii_alphanumeric() || "-_".contains(letter));
    is_plain.then(|| format!("{BASH_TOOL}({program}.exe{rest}"))
}

fn with_twins(mut rules: Vec<String>, twin_of: fn(&str) -> Option<String>) -> Vec<String> {
    let twins: Vec<String> = rules.iter().filter_map(|rule| twin_of(rule)).collect();
    for twin in twins {
        if !rules.contains(&twin) {
            rules.push(twin);
        }
    }
    rules
}

pub(crate) fn deny_list(mut rules: Vec<String>, is_windows: bool) -> String {
    if !is_windows {
        return rules.join(",");
    }
    if !rules.iter().any(|rule| rule == POWERSHELL_TOOL) {
        rules.push(POWERSHELL_TOOL.to_string());
    }
    with_twins(with_twins(rules, bash_twin_of), exe_twin_of).join(",")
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
    let has_one_shell = facts.is_windows && facts.has_git_bash;
    let is_held = Cli::of_binary(binary) == Some(Cli::Claude) && has_one_shell;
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
    fn on_windows_the_second_shell_is_denied_whole_after_the_rules_it_was_given() {
        let rules = strings(&["Bash", "Bash(git push:*)", "Bash(*--no-verify*)", "mcp__*"]);
        assert_eq!(
            deny_list(rules, true),
            "Bash,Bash(git push:*),Bash(*--no-verify*),mcp__*,PowerShell,Bash(git.exe push:*)"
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
    fn on_windows_a_command_denied_in_powershell_is_denied_in_bash() {
        assert_eq!(
            deny_list(strings(&["PowerShell(git push *)", "mcp__*"]), true),
            "PowerShell(git push *),mcp__*,PowerShell,Bash(git push *),Bash(git.exe push *)"
        );
    }

    #[test]
    fn on_windows_a_denied_program_is_denied_under_its_file_name_too() {
        for (rule, twin) in [
            ("Bash(git push *)", Some("Bash(git.exe push *)")),
            ("Bash(rm:*)", Some("Bash(rm.exe:*)")),
            ("Bash(make)", Some("Bash(make.exe)")),
            ("Bash(git*)", None),
            ("Bash(*--no-verify*)", None),
            ("Bash(./build.sh *)", None),
            ("Bash(git.exe push *)", None),
            ("Bash", None),
            ("Read(//c/work/**)", None),
        ] {
            assert_eq!(exe_twin_of(rule).as_deref(), twin, "{rule}");
        }
    }

    #[test]
    fn denying_the_second_shell_leaves_the_first_one() {
        assert_eq!(deny_list(strings(&["PowerShell"]), false), "PowerShell");
        assert_eq!(deny_list(strings(&["PowerShell"]), true), "PowerShell");
    }

    #[test]
    fn elsewhere_the_list_is_the_one_it_was_given() {
        let rules = strings(&["Bash", "Bash(git push:*)", "Read(~/.ssh/**)", "mcp__*"]);
        assert_eq!(
            deny_list(rules, false),
            "Bash,Bash(git push:*),Read(~/.ssh/**),mcp__*"
        );
        assert_eq!(deny_list(Vec::new(), false), "");
    }

    #[test]
    fn on_windows_claude_starts_with_its_second_shell_off_and_nothing_else_is_touched() {
        let off = Some(("CLAUDE_CODE_USE_POWERSHELL_TOOL", "0"));
        for binary in ["claude", "claude.exe", "claude.cmd"] {
            assert_eq!(switch_for(binary, WINDOWS), off, "{binary}");
            assert_eq!(switch_for(binary, MAC), None, "{binary}");
            assert_eq!(switch_for(binary, WINDOWS_WITHOUT_GIT), None, "{binary}");
        }
        for binary in ["codex", "cursor-agent", "git"] {
            assert_eq!(switch_for(binary, WINDOWS), None, "{binary}");
        }
    }

    #[test]
    fn on_windows_the_switch_is_on_every_claude_command_we_make() {
        let command = crate::path_env::command("claude");
        let has_switch = command
            .get_envs()
            .any(|(name, value)| name == POWERSHELL_SWITCH && value == Some("0".as_ref()));
        assert_eq!(has_switch, cfg!(windows) && HostShells::here().has_git_bash);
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
