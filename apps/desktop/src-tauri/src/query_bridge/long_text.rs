use std::io;

use super::protocol::ParsedArgv;

const NAMES: [&str; 3] = ["body", "description", "text"];
const FROM_STDIN: &str = "-";
const END_CHARS: usize = 40;
const UTF16_LITTLE: &[u8] = &[0xff, 0xfe];
const UTF16_BIG: &[u8] = &[0xfe, 0xff];
const UTF8_MARK: char = '\u{feff}';

pub(super) const HELP: &str = "a long text goes in a UTF-8 file: --body-file <path>, or --body-file - to read it from stdin (the same for --description-file and --text-file). The answer says how many characters came in and how the text ends: check both.";

pub(super) fn bytes_of(source: &str) -> io::Result<Vec<u8>> {
    if source != FROM_STDIN {
        return std::fs::read(source);
    }
    let mut bytes = Vec::new();
    io::Read::read_to_end(&mut io::stdin().lock(), &mut bytes)?;
    Ok(bytes)
}

fn utf16_of(bytes: &[u8], unit: fn([u8; 2]) -> u16) -> Option<String> {
    let (pairs, rest) = bytes.as_chunks::<2>();
    let units: Vec<u16> = pairs.iter().map(|pair| unit(*pair)).collect();
    rest.is_empty()
        .then(|| String::from_utf16(&units).ok())
        .flatten()
}

fn text_of(bytes: Vec<u8>) -> Option<String> {
    let text = match bytes.get(..2) {
        Some(UTF16_LITTLE) => utf16_of(&bytes, u16::from_le_bytes),
        Some(UTF16_BIG) => utf16_of(&bytes, u16::from_be_bytes),
        _ => String::from_utf8(bytes).ok(),
    }?;
    let text = text.strip_prefix(UTF8_MARK).unwrap_or(&text);
    Some(
        text.replace("\r\n", "\n")
            .trim_end_matches('\n')
            .to_string(),
    )
}

fn text_named(token: &str) -> Option<(&'static str, Option<&str>)> {
    let flag = token.strip_prefix("--")?;
    let (flag, source) = match flag.split_once('=') {
        Some((flag, source)) => (flag, Some(source)),
        None => (flag, None),
    };
    let name = flag.strip_suffix("-file")?;
    NAMES
        .into_iter()
        .find(|known| *known == name)
        .map(|name| (name, source))
}

pub(super) fn with_files_read(
    argv: &[String],
    read: impl Fn(&str) -> io::Result<Vec<u8>>,
) -> Result<Vec<String>, String> {
    let mut out = Vec::with_capacity(argv.len());
    let mut tokens = argv.iter();
    while let Some(token) = tokens.next() {
        let Some((name, source)) = text_named(token) else {
            out.push(token.clone());
            continue;
        };
        let source = source
            .or_else(|| tokens.next().map(String::as_str))
            .ok_or_else(|| format!("--{name}-file needs a path, or - for stdin"))?;
        let bytes = read(source).map_err(|error| format!("reading {source} failed: {error}"))?;
        let text = text_of(bytes).ok_or_else(|| format!("{source} is not UTF-8 text"))?;
        out.push(format!("--{name}={text}"));
    }
    Ok(out)
}

fn end_of(text: &str) -> String {
    let words = text.split_whitespace().collect::<Vec<&str>>().join(" ");
    let skipped = words.chars().count().saturating_sub(END_CHARS);
    words.chars().skip(skipped).collect()
}

pub(super) fn receipt_of(parsed: &ParsedArgv) -> Option<String> {
    let lines: Vec<String> = NAMES
        .iter()
        .filter_map(|name| Some((name, parsed.args.get(*name)?.as_str()?)))
        .map(|(name, text)| {
            let count = text.chars().count();
            format!("{name}: {count} characters, ends with \"{}\"", end_of(text))
        })
        .collect();
    (!lines.is_empty()).then(|| format!("received {}", lines.join(", ")))
}

#[cfg(test)]
mod tests {
    use super::super::protocol::{parse_argv, ArgvOutcome};
    use super::*;

    fn owned(tokens: &[&str]) -> Vec<String> {
        tokens.iter().map(|token| token.to_string()).collect()
    }

    fn body_read_as(bytes: &'static [u8]) -> Result<String, String> {
        let argv = with_files_read(&owned(&["--body-file", "note.md"]), |_| Ok(bytes.to_vec()))?;
        Ok(argv[0].clone())
    }

    fn parsed(argv: &[String]) -> ParsedArgv {
        match parse_argv(argv).expect("parsed") {
            ArgvOutcome::Parsed(parsed) => parsed,
            ArgvOutcome::Help => panic!("a call, not a question for help"),
        }
    }

    #[test]
    fn a_text_named_by_its_file_arrives_whole_whatever_it_starts_with() {
        let argv = owned(&["linear", "comment-create", "--id=ENG-1", "--body-file=-"]);

        let read = with_files_read(&argv, |source| {
            assert_eq!(source, "-");
            Ok("--json is a flag\nperché no\n".as_bytes().to_vec())
        })
        .expect("read");

        assert_eq!(parsed(&read).args["body"], "--json is a flag\nperché no");
    }

    #[test]
    fn the_files_the_shells_of_windows_write_are_read_too() {
        let little = b"\xff\xfe\xe8\x00\r\x00\n\x00\xec\x00\r\x00\n\x00";
        let big = b"\xfe\xff\x00\xe8";

        assert_eq!(body_read_as(little).as_deref(), Ok("--body=è\nì"));
        assert_eq!(body_read_as(big).as_deref(), Ok("--body=è"));
        assert_eq!(
            body_read_as(b"\xef\xbb\xbfgi\xc3\xa0").as_deref(),
            Ok("--body=già")
        );
        assert_eq!(
            body_read_as(b"gi\xe0").expect_err("the old code page"),
            "note.md is not UTF-8 text"
        );
    }

    #[test]
    fn a_file_that_is_missing_or_not_named_is_said() {
        let missing = with_files_read(&owned(&["--text-file", "gone.md"]), |_| {
            Err(io::ErrorKind::NotFound.into())
        });
        let unnamed = with_files_read(&owned(&["--text-file"]), |_| Ok(Vec::new()));

        assert!(missing.expect_err("missing").contains("gone.md"));
        assert!(unnamed.expect_err("unnamed").contains("--text-file needs"));
    }

    #[test]
    fn every_other_argument_is_left_as_it_was() {
        let argv = owned(&["github", "pr", "--file=x", "--id", "4", "--body-file-name"]);

        assert_eq!(with_files_read(&argv, |_| Ok(Vec::new())), Ok(argv));
    }

    #[test]
    fn the_receipt_counts_characters_and_shows_the_end() {
        let body = format!("{} così è finita.", "à ".repeat(300));
        let argv = owned(&["linear", "comment-create", "--id=ENG-1", "--body", &body]);

        let receipt = receipt_of(&parsed(&argv)).expect("a receipt");

        let count = body.chars().count();
        assert!(receipt.starts_with(&format!("received body: {count} characters, ")));
        assert!(receipt.ends_with("così è finita.\""), "{receipt}");
        assert_eq!(
            receipt_of(&parsed(&owned(&["linear", "issue", "E-1"]))),
            None
        );
    }
}
