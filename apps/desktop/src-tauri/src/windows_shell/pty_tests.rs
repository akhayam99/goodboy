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

const CLEAR_LINE: &str = "\u{1b}[1;5F\u{1b}[1;5H";
const SHIFT_ENTER: &str = "\u{1b}[13;28;13;1;16;1_\u{1b}[13;28;13;0;16;1_";

fn every_powershell() -> [PathBuf; 2] {
    let built_in = crate::path_env::system32()
        .join("WindowsPowerShell")
        .join("v1.0")
        .join("powershell.exe");
    [built_in, powershell()]
}

fn marked_args() -> Vec<String> {
    terminal_args(TerminalArgs {
        is_marked: true,
        needs_policy: false,
    })
}

fn marked(shell: &Path) -> Tab {
    let mut command = portable_pty::CommandBuilder::new(shell);
    command.args(marked_args());
    let tab = Tab::with(Road::Shell, command);
    tab.wait_for("PS ");
    tab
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
    typed(&tab, marked_args().last().expect("the exit mark"));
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
fn a_script_of_npm_starts_in_the_inbox_powershell_when_nobody_set_a_policy() {
    let [inbox, _] = every_powershell();
    let mut command = portable_pty::CommandBuilder::new(inbox);
    command.args(terminal_args(TerminalArgs {
        is_marked: true,
        needs_policy: true,
    }));
    let folder = std::env::temp_dir().join(format!("harborline policy {}", crate::util::uuid_v4()));
    std::fs::create_dir_all(&folder).expect("a folder");
    let script = folder.join("harborline.ps1");
    std::fs::write(&script, "'goodboy-' + (6 * 7)").expect("a script");
    let mut tab = Tab::with(Road::Shell, command);

    typed(&tab, &format!("& '{}'", script.display()));
    tab.wait_for("goodboy-42");
    typed(&tab, "'policy-' + (Get-ExecutionPolicy -Scope Process)");
    tab.wait_for("policy-RemoteSigned");

    typed(&tab, "exit 0");
    assert_eq!(tab.exit_code(), 0);
    std::fs::remove_dir_all(folder).expect("clean up");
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

#[test]
fn the_first_mark_is_the_first_command_of_the_person() {
    for shell in every_powershell() {
        let tab = marked(&shell);
        typed(&tab, "cmd /c exit 3");
        wait_for_code(&tab, 3, "cmd /c exit 3");

        assert_eq!(marks_of(&tab).len(), 1, "{}", shell.display());
    }
}

#[test]
fn a_typed_command_goes_on_only_after_the_folder() {
    for shell in every_powershell() {
        let tab = marked(&shell);

        let ran = "cd 'C:\\Windows'; if ($?) { cmd /c exit 3 }";
        typed(&tab, ran);
        wait_for_code(&tab, 3, ran);

        let kept = "cd 'C:\\acme no'; if ($?) { Write-Output ran-$(6*7) }";
        typed(&tab, kept);
        wait_for_code(&tab, 1, kept);
        assert!(!tab.text().contains("ran-42"), "{}", shell.display());
    }
}

#[test]
fn lines_typed_together_keep_their_order_and_wait_for_enter() {
    for shell in every_powershell() {
        let tab = marked(&shell);
        let both =
            format!("Write-Output one-$(6*7){SHIFT_ENTER}Write-Output two-$(6*7); cmd /c exit 4");

        tab.attached
            .input
            .send(both.into_bytes())
            .expect("type two lines");
        std::thread::sleep(std::time::Duration::from_secs(2));
        assert!(!tab.text().contains("one-42"), "{}", shell.display());

        typed(&tab, "");
        tab.wait_for("two-42");
        let text = tab.text();
        assert!(text.find("one-42") < text.find("two-42"), "{text:?}");
    }
}

#[test]
fn a_folder_change_clears_what_was_typed() {
    for shell in every_powershell() {
        let tab = marked(&shell);

        tab.attached
            .input
            .send(b"leftover words".to_vec())
            .expect("type some words");
        tab.wait_for("words");
        typed(&tab, &format!("{CLEAR_LINE}cd 'C:\\Windows'"));

        wait_for_code(&tab, 0, "cd 'C:\\Windows'");
    }
}
