use crate::providers::cli_args::Cli;

use super::protocol::{POWERSHELL_INVOCATION, SHELL_POWERSHELL};

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(crate) enum ToolShell {
    Posix,
    PowerShell,
}

#[derive(Debug, Clone, Copy)]
pub(crate) struct ShellFacts {
    pub is_windows: bool,
    pub has_git_bash: bool,
}

pub(crate) fn tool_shell(cli: Option<Cli>, facts: ShellFacts) -> ToolShell {
    if !facts.is_windows {
        return ToolShell::Posix;
    }
    match cli {
        Some(Cli::Claude) if facts.has_git_bash => ToolShell::Posix,
        Some(Cli::Claude) => ToolShell::PowerShell,
        Some(Cli::Codex) => ToolShell::PowerShell,
        _ => ToolShell::Posix,
    }
}

pub(crate) fn invocation_of(shell: ToolShell) -> &'static str {
    match shell {
        ToolShell::Posix => super::protocol::INVOCATION,
        ToolShell::PowerShell => POWERSHELL_INVOCATION,
    }
}

pub(crate) fn shell_name_of(shell: ToolShell) -> Option<&'static str> {
    match shell {
        ToolShell::Posix => None,
        ToolShell::PowerShell => Some(SHELL_POWERSHELL),
    }
}

#[cfg(windows)]
fn current_facts() -> ShellFacts {
    ShellFacts {
        is_windows: true,
        has_git_bash: std::env::var_os("CLAUDE_CODE_GIT_BASH_PATH").is_some()
            || crate::windows_shell::git_bash().is_some(),
    }
}

#[cfg(not(windows))]
fn current_facts() -> ShellFacts {
    ShellFacts {
        is_windows: false,
        has_git_bash: false,
    }
}

pub(crate) fn tool_shell_of(cli: Option<Cli>) -> ToolShell {
    tool_shell(cli, current_facts())
}

pub(crate) fn invocation_for_provider(provider: &str) -> &'static str {
    invocation_of(tool_shell_of(Cli::of_provider(provider)))
}

#[cfg(test)]
mod tests {
    use super::*;

    const EVERY_CLI: [Cli; 7] = [
        Cli::Claude,
        Cli::Cursor,
        Cli::Agy,
        Cli::Copilot,
        Cli::Codex,
        Cli::Opencode,
        Cli::Acp,
    ];

    fn on_unix(has_git_bash: bool) -> ShellFacts {
        ShellFacts {
            is_windows: false,
            has_git_bash,
        }
    }

    fn on_windows(has_git_bash: bool) -> ShellFacts {
        ShellFacts {
            is_windows: true,
            has_git_bash,
        }
    }

    #[test]
    fn macos_and_linux_keep_the_bash_form_for_every_provider() {
        for cli in EVERY_CLI {
            for has_git_bash in [false, true] {
                let shell = tool_shell(Some(cli), on_unix(has_git_bash));
                assert_eq!(shell, ToolShell::Posix, "{:?}", cli);
                assert_eq!(invocation_of(shell), "\"$GOODBOY_BIN\" query");
                assert_eq!(shell_name_of(shell), None);
            }
        }
        assert_eq!(tool_shell(None, on_unix(false)), ToolShell::Posix);
    }

    #[test]
    fn claude_on_windows_follows_git_bash() {
        assert_eq!(
            tool_shell(Some(Cli::Claude), on_windows(true)),
            ToolShell::Posix
        );
        assert_eq!(
            tool_shell(Some(Cli::Claude), on_windows(false)),
            ToolShell::PowerShell
        );
    }

    #[test]
    fn codex_on_windows_runs_commands_in_powershell_whatever_git_bash_says() {
        for has_git_bash in [false, true] {
            assert_eq!(
                tool_shell(Some(Cli::Codex), on_windows(has_git_bash)),
                ToolShell::PowerShell
            );
        }
    }

    #[test]
    fn a_provider_whose_shell_is_unread_keeps_the_bash_form_on_windows() {
        for cli in [Cli::Cursor, Cli::Agy, Cli::Copilot, Cli::Opencode, Cli::Acp] {
            for has_git_bash in [false, true] {
                assert_eq!(
                    tool_shell(Some(cli), on_windows(has_git_bash)),
                    ToolShell::Posix,
                    "{:?}",
                    cli
                );
            }
        }
        assert_eq!(tool_shell(None, on_windows(true)), ToolShell::Posix);
    }

    #[test]
    fn the_powershell_form_calls_the_binary_through_the_call_operator_and_env_drive() {
        let form = invocation_of(ToolShell::PowerShell);

        assert_eq!(form, "& \"$env:GOODBOY_BIN\" query");
        assert_eq!(shell_name_of(ToolShell::PowerShell), Some("powershell"));
    }

    #[test]
    fn the_command_answers_for_a_provider_id() {
        let anthropic = invocation_for_provider("anthropic");
        let unknown = invocation_for_provider("nobody");

        #[cfg(not(windows))]
        {
            assert_eq!(anthropic, "\"$GOODBOY_BIN\" query");
            assert_eq!(invocation_for_provider("codex"), anthropic);
        }
        #[cfg(windows)]
        {
            assert_eq!(
                invocation_for_provider("codex"),
                "& \"$env:GOODBOY_BIN\" query"
            );
            assert!(anthropic.ends_with(" query"));
        }
        assert_eq!(unknown, "\"$GOODBOY_BIN\" query");
    }
}
