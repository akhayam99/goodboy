use super::*;
use crate::proc::pty::contract_tests::Tab;
use crate::proc::tree::Road;
use crate::terminal_exit_mark::{ExitMark, ExitMarks};

fn marks_of(tab: &Tab) -> Vec<ExitMark> {
    let mut marks = ExitMarks::default();
    tab.heard()
        .chunks(512)
        .filter_map(|chunk| marks.feed(chunk))
        .collect()
}

fn typed(tab: &Tab, line: &str) {
    tab.attached
        .input
        .send(format!("{line}\r").into_bytes())
        .expect("type a line");
}

fn wait_for_code(tab: &Tab, code: i32, command: &str) {
    tab.wait_until(command, |tab| {
        marks_of(tab)
            .iter()
            .any(|mark| mark.code == code && mark.command.as_deref() == Some(command))
    });
}

#[test]
fn the_terminal_is_powershell_and_marks_how_each_command_ended() {
    let mut tab = Tab::with(Road::Shell, terminal_command(true));

    for (command, code) in [
        ("cmd /c exit 3", 3),
        ("Write-Output goodboy-$(6*7)", 0),
        ("Get-Item C:\\goodboy\\no\\such\\file", 1),
        ("cmd /c exit 5", 5),
        ("Write-Output caff\u{e8}", 0),
    ] {
        typed(&tab, command);
        wait_for_code(&tab, code, command);
    }

    assert!(tab.text().contains("goodboy-42"));
    typed(&tab, "exit 0");
    assert_eq!(tab.exit_code(), 0);
    assert!(tab.is_heard_to_its_end());
}

#[test]
fn a_prompt_of_the_person_still_reads_how_the_command_ended() {
    let mut tab = Tab::with(Road::Shell, terminal_command(true));

    typed(
        &tab,
        "function prompt { 'mine-' + $? + $LASTEXITCODE + '> ' }",
    );
    typed(&tab, terminal_args(true).last().expect("the exit mark"));
    typed(&tab, "cmd /c exit 6");

    tab.wait_for("mine-False6>");
    wait_for_code(&tab, 6, "cmd /c exit 6");
    typed(&tab, "exit 0");
    assert_eq!(tab.exit_code(), 0);
}

#[test]
fn a_terminal_without_marks_is_plain_powershell() {
    let mut tab = Tab::with(Road::Shell, terminal_command(false));

    typed(&tab, "cmd /c exit 4");
    typed(&tab, "Write-Output goodboy-$(2*21)");
    tab.wait_for("goodboy-42");

    assert!(marks_of(&tab).is_empty());
    typed(&tab, "exit 0");
    assert_eq!(tab.exit_code(), 0);
}

#[test]
fn a_script_runs_in_git_bash() {
    let bash = git_bash().expect("the runner has Git for Windows");
    assert!(bash.ends_with("bin\\bash.exe"), "{}", bash.display());
    let script = "echo \"goodboy-$((40+2))\"\nexit 5";

    let mut tab = Tab::with(Road::Run, script_command(script).expect("git bash"));

    assert_eq!(tab.exit_code(), 5);
    assert!(tab.is_heard_to_its_end());
    assert!(tab.text().contains("goodboy-42"), "{:?}", tab.text());
}

#[test]
fn a_hidden_script_arrives_whole_with_its_quotes_and_lines() {
    let script = "$word = 'good'\nWrite-Output \"$word boy, 50% \u{e8}\"\nexit 9";

    let mut tab = Tab::with(Road::Shell, hidden_script_command(script));

    assert_eq!(tab.exit_code(), 9);
    assert!(tab.is_heard_to_its_end());
    assert!(
        tab.text().contains("good boy, 50% \u{e8}"),
        "{:?}",
        tab.text()
    );
}

#[test]
fn the_agent_env_points_claude_at_git_bash() {
    if std::env::var_os("CLAUDE_CODE_GIT_BASH_PATH").is_some() {
        return;
    }
    let command = crate::path_env::command("git");
    let named = command
        .get_envs()
        .find(|(key, _)| *key == "CLAUDE_CODE_GIT_BASH_PATH")
        .and_then(|(_, value)| value.map(PathBuf::from));

    assert_eq!(named, git_bash());
}
