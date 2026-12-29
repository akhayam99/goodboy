#![cfg_attr(not(windows), allow(dead_code))]

use std::ffi::OsStr;
use std::path::Path;
use std::process::Command;

use thiserror::Error;

use super::launch::is_batch;

const LONGEST_LINE: usize = 32_766;
const LONGEST_BATCH_LINE: usize = 8_191;
const BATCH_PREFIX: usize = 48;
const BATCH_QUOTES: usize = 2;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Error)]
#[error("the command is too long for Windows: {length} characters, and {longest} fit")]
pub struct TooLong {
    pub(crate) length: usize,
    pub(crate) longest: usize,
}

impl TooLong {
    pub(crate) fn behind(error: &std::io::Error) -> Option<Self> {
        error
            .get_ref()
            .and_then(|inner| inner.downcast_ref::<Self>())
            .copied()
    }
}

fn length_of(arg: &OsStr) -> usize {
    let text = arg.to_string_lossy();
    let mut length = 0;
    let mut slashes = 0;
    for unit in text.encode_utf16() {
        length += 1;
        if unit == u16::from(b'\\') {
            slashes += 1;
            continue;
        }
        if unit == u16::from(b'"') {
            length += slashes + 1;
        }
        slashes = 0;
    }
    match text.is_empty() || text.contains([' ', '\t']) {
        true => length + slashes + 2,
        false => length,
    }
}

fn line_length(command: &Command) -> usize {
    let program = command.get_program().to_string_lossy();
    let args: usize = command.get_args().map(|arg| length_of(arg) + 1).sum();
    program.encode_utf16().count() + 2 + args
}

pub(super) fn too_long(command: &Command) -> Option<TooLong> {
    let is_batch = is_batch(Path::new(command.get_program()));
    let (length, longest) = match is_batch {
        true => (
            line_length(command) + BATCH_PREFIX + BATCH_QUOTES * command.get_args().count(),
            LONGEST_BATCH_LINE,
        ),
        false => (line_length(command), LONGEST_LINE),
    };
    (length > longest).then_some(TooLong { length, longest })
}

#[cfg(test)]
mod tests {
    use super::*;

    fn line_of(program: &str, args: &[&str]) -> usize {
        let mut command = Command::new(program);
        command.args(args);
        line_length(&command)
    }

    #[test]
    fn a_line_is_measured_as_windows_gets_it() {
        for (args, line) in [
            (vec![], r#""git.exe""#),
            (vec!["status"], r#""git.exe" status"#),
            (vec![""], r#""git.exe" """#),
            (vec!["two words"], r#""git.exe" "two words""#),
            (vec![r#"say "hi""#], r#""git.exe" "say \"hi\"""#),
            (vec![r"C:\ledger core\"], r#""git.exe" "C:\ledger core\\""#),
            (vec![r"C:\ledger-core\"], r#""git.exe" C:\ledger-core\"#),
            (vec![r#"a\"b"#], r#""git.exe" a\\\"b"#),
        ] {
            assert_eq!(line_of("git.exe", &args), line.len(), "{line}");
        }
    }

    #[test]
    fn a_letter_outside_the_first_plane_counts_twice_as_windows_counts_it() {
        assert_eq!(line_of("a", &["perché"]), 3 + 1 + 6);
        assert_eq!(line_of("a", &["🐕"]), 3 + 1 + 2);
    }

    #[test]
    fn a_line_that_fits_starts_and_one_letter_more_does_not() {
        let room = LONGEST_LINE - line_of("cursor-agent.exe", &["-p", ""]) + 2;
        let mut fits = Command::new("cursor-agent.exe");
        fits.args(["-p", &"x".repeat(room)]);
        assert_eq!(too_long(&fits), None);
        let mut over = Command::new("cursor-agent.exe");
        over.args(["-p", &"x".repeat(room + 1)]);
        assert_eq!(
            too_long(&over),
            Some(TooLong {
                length: LONGEST_LINE + 1,
                longest: LONGEST_LINE
            })
        );
    }

    #[test]
    fn a_batch_file_takes_much_less() {
        let text = "x".repeat(9_000);
        let mut program = Command::new("agy.exe");
        program.args(["-p", &text]);
        assert_eq!(too_long(&program), None);
        let mut batch = Command::new("agy.CMD");
        batch.args(["-p", &text]);
        assert!(too_long(&batch).is_some_and(|found| found.longest == LONGEST_BATCH_LINE));
    }

    #[test]
    fn the_reason_is_found_again_behind_the_error() {
        let found = TooLong {
            length: 41_200,
            longest: LONGEST_LINE,
        };
        let error = std::io::Error::new(std::io::ErrorKind::ArgumentListTooLong, found);
        assert_eq!(TooLong::behind(&error), Some(found));
        assert_eq!(
            error.to_string(),
            "the command is too long for Windows: 41200 characters, and 32766 fit"
        );
        assert_eq!(
            TooLong::behind(&std::io::Error::other("the disk is full")),
            None
        );
    }
}
