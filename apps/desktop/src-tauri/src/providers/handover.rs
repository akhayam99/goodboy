use std::io::Write;
use std::path::{Path, PathBuf};

use super::cli_args::Cli;

pub(crate) const TEXT_DIR: &str = "goodboy-turn-text";
const TEXT_NAME: &str = "text.txt";
const STANDING_TEXT_FLAG: &str = "--append-system-prompt";
const STANDING_TEXT_FILE_FLAG: &str = "--append-system-prompt-file";
const PROMPT_FLAG: &str = "-p";
const SEPARATOR: &str = "--";
const STDIN_MARK: &str = "-";
const CODEX_SANDBOX: [&str; 2] = ["-c", "windows.sandbox=unelevated"];

#[derive(Debug)]
pub(crate) struct TextFile(PathBuf);

impl TextFile {
    fn holding(text: &str, temp: &Path) -> std::io::Result<Self> {
        let folder = temp.join(TEXT_DIR).join(crate::util::uuid_v4());
        std::fs::create_dir_all(&folder)?;
        let kept = Self(folder.join(TEXT_NAME));
        std::fs::File::create_new(&kept.0)?.write_all(text.as_bytes())?;
        Ok(kept)
    }
}

impl Drop for TextFile {
    fn drop(&mut self) {
        if let Some(folder) = self.0.parent() {
            let _ = std::fs::remove_dir_all(folder);
        }
    }
}

#[derive(Debug)]
pub(crate) struct Handover {
    pub(crate) args: Vec<String>,
    pub(crate) prompt: Option<String>,
    pub(crate) text_file: Option<TextFile>,
}

pub(crate) struct HandOverParams<'a> {
    pub(crate) binary: &'a str,
    pub(crate) args: Vec<String>,
    pub(crate) prompt: Option<String>,
}

fn prompt_taken_off_the_line(cli: Cli, args: &mut Vec<String>) -> Option<String> {
    let at = match cli {
        Cli::Copilot => args.iter().position(|arg| arg == PROMPT_FLAG)?,
        Cli::Claude | Cli::Codex | Cli::Opencode => args.iter().position(|arg| arg == SEPARATOR)?,
        Cli::Cursor | Cli::Agy | Cli::Acp => return None,
    };
    if at + 1 >= args.len() {
        return None;
    }
    let prompt = args.drain(at..at + 2).nth(1);
    if cli == Cli::Codex {
        args.push(STDIN_MARK.to_string());
    }
    prompt
}

fn standing_text_filed(args: &mut [String], temp: &Path) -> std::io::Result<Option<TextFile>> {
    let Some(at) = args.iter().position(|arg| arg == STANDING_TEXT_FLAG) else {
        return Ok(None);
    };
    let Some(text) = args.get(at + 1) else {
        return Ok(None);
    };
    let file = TextFile::holding(text, temp)?;
    args[at] = STANDING_TEXT_FILE_FLAG.to_string();
    args[at + 1] = file.0.to_string_lossy().into_owned();
    Ok(Some(file))
}

fn hand_over_on(
    HandOverParams {
        binary,
        mut args,
        prompt,
    }: HandOverParams<'_>,
    is_windows: bool,
    temp: &Path,
) -> std::io::Result<Handover> {
    let Some(cli) = Cli::of_binary(binary).filter(|_| is_windows) else {
        return Ok(Handover {
            args,
            prompt,
            text_file: None,
        });
    };
    let prompt = prompt.or_else(|| prompt_taken_off_the_line(cli, &mut args));
    let text_file = match cli {
        Cli::Claude => standing_text_filed(&mut args, temp)?,
        _ => None,
    };
    if cli == Cli::Codex {
        args =
            crate::codex_connectors::with_connectors_off(args, &CODEX_SANDBOX.map(str::to_string));
    }
    Ok(Handover {
        args,
        prompt,
        text_file,
    })
}

pub(crate) fn hand_over(params: HandOverParams<'_>) -> std::io::Result<Handover> {
    hand_over_on(params, cfg!(windows), &std::env::temp_dir())
}

#[cfg(test)]
mod tests {
    use super::*;

    const PROMPT: &str = "read the ledger\n-- then answer";

    fn strings(parts: &[&str]) -> Vec<String> {
        parts.iter().map(|part| part.to_string()).collect()
    }

    fn handed(binary: &str, args: &[&str], prompt: Option<&str>, is_windows: bool) -> Handover {
        hand_over_on(
            HandOverParams {
                binary,
                args: strings(args),
                prompt: prompt.map(str::to_string),
            },
            is_windows,
            &std::env::temp_dir(),
        )
        .expect("a handover")
    }

    const LINES: [(&str, &[&str]); 6] = [
        ("claude", &["-p", "--model", "m", "--", PROMPT]),
        ("codex", &["exec", "--json", "--", PROMPT]),
        ("copilot", &["-p", PROMPT, "--model", "m"]),
        ("opencode", &["run", "-m", "m", "--", PROMPT]),
        ("cursor-agent", &["-p", PROMPT, "--model", "m"]),
        ("agy", &["-p", PROMPT, "--model", "m"]),
    ];

    #[test]
    fn on_macos_and_linux_every_agent_gets_the_line_it_got_before() {
        for (binary, args) in LINES {
            let same = handed(binary, args, None, false);
            assert_eq!(same.args, strings(args), "{binary}");
            assert_eq!(same.prompt, None, "{binary}");
        }
        let standing = ["-p", "--append-system-prompt", "be brief"];
        let same = handed("claude", &standing, Some(PROMPT), false);
        assert_eq!(same.args, strings(&standing));
        assert_eq!(same.prompt.as_deref(), Some(PROMPT));
        assert!(same.text_file.is_none());
    }

    #[test]
    fn on_windows_an_agent_that_reads_its_input_gets_the_prompt_there() {
        for (binary, line) in [
            ("claude", vec!["-p", "--model", "m"]),
            (
                "codex",
                vec!["exec", "--json", "-c", "windows.sandbox=unelevated", "-"],
            ),
            ("copilot", vec!["--model", "m"]),
            ("opencode", vec!["run", "-m", "m"]),
        ] {
            let args = LINES
                .iter()
                .find(|(name, _)| *name == binary)
                .expect("a line")
                .1;
            let moved = handed(binary, args, None, true);
            assert_eq!(moved.args, strings(&line), "{binary}");
            assert_eq!(moved.prompt.as_deref(), Some(PROMPT), "{binary}");
        }
    }

    #[test]
    fn on_windows_an_agent_that_reads_no_input_keeps_the_prompt_on_its_line() {
        for (binary, args) in LINES
            .iter()
            .filter(|(name, _)| ["cursor-agent", "agy"].contains(name))
        {
            let kept = handed(binary, args, None, true);
            assert_eq!(kept.args, strings(args), "{binary}");
            assert_eq!(kept.prompt, None, "{binary}");
        }
    }

    #[test]
    fn a_codex_picture_never_takes_the_input_mark_for_a_second_picture() {
        let args = ["exec", "--image", "plan.png", "--", PROMPT];
        assert_eq!(
            handed("codex", &args, None, true).args,
            strings(&[
                "exec",
                "--image",
                "plan.png",
                "-c",
                "windows.sandbox=unelevated",
                "-"
            ])
        );
    }

    #[test]
    fn a_prompt_that_already_goes_on_the_input_is_left_there() {
        let kept = handed("codex", &["exec", "-"], Some(PROMPT), true);
        assert_eq!(
            kept.args,
            strings(&["exec", "-c", "windows.sandbox=unelevated", "-"])
        );
        assert_eq!(kept.prompt.as_deref(), Some(PROMPT));
        let kept = handed("claude", &["-p", "--model", "m"], Some(PROMPT), true);
        assert_eq!(kept.args, strings(&["-p", "--model", "m"]));
        assert_eq!(kept.prompt.as_deref(), Some(PROMPT));
    }

    #[test]
    fn on_windows_the_standing_text_of_claude_waits_in_a_file_that_ends_with_the_run() {
        let standing = format!("perché \"no\"\r\n{}", "x".repeat(40_000));
        let args = [
            "-p",
            "--append-system-prompt",
            standing.as_str(),
            "--effort",
            "high",
        ];
        let filed = handed("claude", &args, Some(PROMPT), true);
        let path = PathBuf::from(&filed.args[2]);
        assert_eq!(filed.args[1], "--append-system-prompt-file");
        assert_eq!(filed.args[3..], strings(&["--effort", "high"]));
        assert_eq!(std::fs::read_to_string(&path).expect("the text"), standing);
        drop(filed);
        assert!(!path.parent().expect("its folder").exists());
    }

    #[test]
    fn a_standing_text_left_by_a_crash_goes_at_the_next_start() {
        let temp = std::env::temp_dir().join(format!("goodboy-text-{}", crate::util::uuid_v4()));
        let left = TextFile::holding("be brief", &temp).expect("the text");
        let folder = left.0.parent().expect("its folder").to_path_buf();
        std::mem::forget(left);
        let max_age = std::time::Duration::from_secs(60);
        let sweep = |now| crate::proc::reap::sweep_stale_turn_dirs(&temp, now, max_age);

        assert_eq!(sweep(std::time::SystemTime::now()), 0);
        assert!(folder.is_dir());

        assert_eq!(sweep(std::time::SystemTime::now() + max_age * 2), 1);
        assert!(!folder.exists());
        std::fs::remove_dir_all(temp).expect("clean up");
    }

    #[test]
    fn a_program_that_is_no_agent_of_ours_is_left_alone() {
        let args = ["log", "--", "ledger.ts"];
        assert_eq!(handed("git", &args, None, true).args, strings(&args));
    }
}
