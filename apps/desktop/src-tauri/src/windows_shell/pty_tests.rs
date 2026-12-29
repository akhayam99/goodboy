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

fn probe_shells() -> Vec<(&'static str, PathBuf)> {
    vec![
        (
            "five",
            crate::path_env::system32()
                .join("WindowsPowerShell")
                .join("v1.0")
                .join("powershell.exe"),
        ),
        ("seven", powershell()),
    ]
}

fn probe_run(shell: &str, program: &Path, name: &str, sent: &[&str]) {
    let mut command = portable_pty::CommandBuilder::new(program);
    command.args(terminal_args(true));
    let tab = Tab::with(Road::Shell, command);
    std::thread::sleep(std::time::Duration::from_secs(6));
    let mut before = tab.text().len();
    for (step, keys) in sent.iter().enumerate() {
        tab.attached
            .input
            .send(keys.as_bytes().to_vec())
            .expect("type");
        std::thread::sleep(std::time::Duration::from_secs(3));
        let text = tab.text();
        let new: String = text.get(before..).unwrap_or(&text).to_string();
        before = text.len();
        println!("FACT {shell} {name} step={step} {new:?}");
    }
    let marks: Vec<String> = marks_of(&tab)
        .iter()
        .map(|mark| format!("{}:{:?}", mark.code, mark.command))
        .collect();
    println!("FACT {shell} {name} marks={marks:?}");
}

#[test]
fn probe_keys() {
    let shift_enter = "\u{1b}[13;28;13;1;16;1_\u{1b}[13;28;13;0;16;1_";
    let two = |between: &str| {
        format!("Write-Output one-$(1+1){between}Write-Output two-$(1+1)")
    };
    let pasted = format!("\u{1b}[200~{}\u{1b}[201~", two("\n"));
    let fed = two("\n");
    let shifted = two(shift_enter);
    for (shell, program) in probe_shells() {
        let run = |name: &str, sent: &[&str]| probe_run(shell, &program, name, sent);
        run("cancel", &["leftover words", "\u{3}cd 'C:\\Windows'\r"]);
        run("home-end", &["leftover words", "\u{1b}[1;5F\u{1b}[1;5Hcd 'C:\\Windows'\r"]);
        run("unix-kill", &["leftover words", "\u{5}\u{15}cd 'C:\\Windows'\r"]);
        run("paste", &[&pasted, "\r"]);
        run("feed", &[&fed, "\r"]);
        run("shift-enter", &[&shifted, "\r"]);
        run("then", &["cd 'C:\\Windows'; if ($?) { cmd /c exit 3 }\r"]);
        run("then-not", &["cd 'C:\\nope'; if ($?) { Write-Output ran-$(1+1) }\r"]);
        run("and", &["cd 'C:\\Windows' && Write-Output ran-$(1+1)\r"]);
        run("quotes", &["Write-Output 'Acme''s \u{e8} & 50% $x'\r", "Write-Output 'Acme\u{2019}\u{2019}s'\r"]);
    }
}
