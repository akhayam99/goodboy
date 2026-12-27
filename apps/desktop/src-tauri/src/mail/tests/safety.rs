use std::path::{Path, PathBuf};

use crate::util::source_scan::rust_files;

const NEVER: [&str; 5] = ["STORE", "COPY", "MOVE", "EXPUNGE", "DELETE"];
const DRAFT_ONLY: &str = "APPEND";
const DRAFT_FILE: &str = "draft.rs";

fn production_sources() -> Vec<(PathBuf, String)> {
    let root = Path::new(env!("CARGO_MANIFEST_DIR"))
        .join("src")
        .join("mail");
    let mut files = Vec::new();
    rust_files(&root, &mut files);
    files
        .into_iter()
        .filter(|path| {
            let relative = path.strip_prefix(&root).unwrap_or(path);
            !relative.ends_with("tests.rs") && !relative.starts_with("tests")
        })
        .map(|path| {
            let text = std::fs::read_to_string(&path).unwrap();
            let product = text.split("#[cfg(test)]\nmod ").next().unwrap_or_default();
            (path, product.to_string())
        })
        .collect()
}

fn words(text: &str) -> impl Iterator<Item = &str> {
    text.split(|character: char| !character.is_ascii_alphanumeric() && character != '_')
}

fn quoted(line: &str) -> String {
    line.split('"')
        .skip(1)
        .step_by(2)
        .collect::<Vec<_>>()
        .join(" ")
}

fn speaks_to_the_server(text: &str) -> bool {
    ["Part::", "Session", "fetch("]
        .iter()
        .any(|sign| text.contains(sign))
}

fn breaches(file: &str, line: &str, is_speaking: bool) -> Vec<String> {
    let literal = match is_speaking {
        true => quoted(line).to_ascii_uppercase(),
        false => String::new(),
    };
    let found: Vec<&str> = words(line).chain(words(&literal)).collect();
    let mut breaches: Vec<String> = NEVER
        .iter()
        .filter(|word| found.contains(word))
        .map(|word| word.to_string())
        .collect();
    if file != DRAFT_FILE && found.contains(&DRAFT_ONLY) {
        breaches.push(DRAFT_ONLY.to_string());
    }
    if found.contains(&"SELECT") {
        breaches.push("SELECT".to_string());
    }
    breaches
}

#[test]
fn the_scan_finds_each_command_that_would_change_a_mailbox() {
    for line in [
        "Part::Text(\"UID STORE 1 +FLAGS\")",
        "Part::Text(\"uid copy 1 x\")",
        "Part::Text(\"UID MOVE 1 x\")",
        "Part::Text(\"EXPUNGE\")",
        "Part::Text(\"delete box\")",
        "Part::Text(\"select inbox\")",
        "Part::Text(\"APPEND \")",
    ] {
        assert!(speaks_to_the_server(line));
        assert!(!breaches("list.rs", line, true).is_empty(), "{line}");
    }
    assert!(breaches(DRAFT_FILE, "Part::Text(\"APPEND \")", true).is_empty());
    assert!(breaches("dial.rs", "let roots = RootCertStore { roots };", false).is_empty());
    assert!(!breaches("dial.rs", "send(b\"STORE\")", false).is_empty());
}

#[test]
fn no_mail_code_can_change_or_select_a_mailbox() {
    let sources = production_sources();
    assert!(sources.len() > 15);
    let mut offenders = Vec::new();
    for (path, text) in &sources {
        let file = path.file_name().unwrap().to_string_lossy();
        let is_speaking = speaks_to_the_server(text);
        for (number, line) in text.lines().enumerate() {
            for word in breaches(&file, line, is_speaking) {
                offenders.push(format!("{}:{} {word}", path.display(), number + 1));
            }
        }
    }
    assert!(offenders.is_empty(), "{offenders:?}");
}

#[test]
fn the_command_line_of_the_agents_never_names_the_mail_helper() {
    let source = Path::new(env!("CARGO_MANIFEST_DIR")).join("src");
    for folder in ["query_bridge", "bridge"] {
        let mut files = Vec::new();
        rust_files(&source.join(folder), &mut files);
        assert!(!files.is_empty(), "{folder}");
        for path in files {
            let text = std::fs::read_to_string(&path).unwrap();
            for name in ["goodboy_mail", "mail::", "MacMail", "NativeMail"] {
                assert!(!text.contains(name), "{} {name}", path.display());
            }
        }
    }
}
