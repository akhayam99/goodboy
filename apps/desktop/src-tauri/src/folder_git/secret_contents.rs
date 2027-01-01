use std::collections::BTreeMap;
use std::path::Path;
use std::sync::OnceLock;

use regex::Regex;
use serde::Serialize;

use super::FolderGitError;
use crate::proc::git::Git;
use crate::util::redact::{holds_known_token, redact_text};

const PRIVATE_KEY: &str =
    r"-----BEGIN [A-Z0-9 ]*PRIVATE KEY(?: BLOCK)?-----|PuTTY-User-Key-File-[0-9]";
const MAX_BYTES: u64 = 64 * 1024 * 1024;
const MAX_HINT_LINES: usize = 5_000;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum HeldKey {
    PrivateKey,
    Token,
}

impl HeldKey {
    pub(super) fn label(self) -> &'static str {
        match self {
            HeldKey::PrivateKey => "a private key",
            HeldKey::Token => "an access token",
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(tag = "kind", rename_all = "snake_case")]
pub enum SecretHint {
    Line { line: usize },
    Unreadable,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(super) struct SecretContents {
    pub held: Option<HeldKey>,
    pub hint: Option<SecretHint>,
}

const UNREADABLE: SecretContents = SecretContents {
    held: None,
    hint: Some(SecretHint::Unreadable),
};

fn private_key() -> &'static Regex {
    static KEY: OnceLock<Regex> = OnceLock::new();
    KEY.get_or_init(|| Regex::new(PRIVATE_KEY).expect("private key pattern compiles"))
}

fn held_in(text: &str) -> Option<HeldKey> {
    if private_key().is_match(text) {
        return Some(HeldKey::PrivateKey);
    }
    holds_known_token(text).then_some(HeldKey::Token)
}

fn hint_of(text: &str) -> Option<SecretHint> {
    text.lines()
        .take(MAX_HINT_LINES)
        .position(|line| redact_text(line) != line)
        .map(|index| SecretHint::Line { line: index + 1 })
}

pub(super) fn contents_of(bytes: &[u8]) -> SecretContents {
    let text = String::from_utf8_lossy(bytes).replace('\0', "");
    let is_text = std::str::from_utf8(bytes).is_ok() && text.len() == bytes.len();
    SecretContents {
        held: held_in(&text),
        hint: match is_text {
            true => hint_of(&text),
            false => Some(SecretHint::Unreadable),
        },
    }
}

pub(super) fn bytes_on_disk(path: &Path) -> Option<Vec<u8>> {
    let meta = std::fs::symlink_metadata(path).ok()?;
    if meta.is_symlink() {
        let target = std::fs::read_link(path).ok()?;
        return Some(target.to_string_lossy().into_owned().into_bytes());
    }
    if !meta.is_file() || meta.len() > MAX_BYTES {
        return None;
    }
    std::fs::read(path).ok()
}

pub(super) fn contents_on_disk(path: &Path) -> SecretContents {
    bytes_on_disk(path).map_or(UNREADABLE, |bytes| contents_of(&bytes))
}

fn cat_file(root: &Path, mode: &str, blobs: &[&str]) -> Result<Vec<u8>, FolderGitError> {
    #[cfg(test)]
    crate::worktree::git_argv_log::record(&["cat-file", mode]);

    let output = Git::new()
        .cwd(root)
        .env("GIT_OPTIONAL_LOCKS", "0")
        .env("GIT_NO_REPLACE_OBJECTS", "1")
        .args(["cat-file", mode])
        .input(format!("{}\n", blobs.join("\n")))
        .output()
        .map_err(|error| FolderGitError::Git {
            message: error.to_string(),
        })?;
    if !output.success() {
        return Err(FolderGitError::Git {
            message: output.stderr_redacted().trim().to_string(),
        });
    }
    Ok(output.stdout)
}

fn size_of(row: &str) -> Option<u64> {
    let mut parts = row.split(' ').skip(1);
    match (parts.next(), parts.next()) {
        (Some("blob"), Some(size)) => size.parse().ok(),
        _ => None,
    }
}

struct Readable<'a> {
    blob: &'a str,
    size: u64,
}

fn in_groups<'a>(readable: Vec<Readable<'a>>) -> Vec<Vec<&'a str>> {
    let mut groups: Vec<Vec<&'a str>> = Vec::new();
    let mut room = 0;
    for Readable { blob, size } in readable {
        if groups.is_empty() || size > room {
            groups.push(Vec::new());
            room = MAX_BYTES;
        }
        room = room.saturating_sub(size);
        if let Some(group) = groups.last_mut() {
            group.push(blob);
        }
    }
    groups
}

fn next_contents<'a>(raw: &mut &'a [u8]) -> Option<&'a [u8]> {
    let line_end = raw.iter().position(|byte| *byte == b'\n')?;
    let (row, rest) = raw.split_at(line_end + 1);
    *raw = rest;
    let size = usize::try_from(size_of(String::from_utf8_lossy(row).trim_end())?).ok()?;
    let contents = rest.get(..size)?;
    *raw = rest.get(size + 1..).unwrap_or_default();
    Some(contents)
}

pub(super) fn read_blobs(
    root: &Path,
    blobs: &[&str],
) -> Result<BTreeMap<String, SecretContents>, FolderGitError> {
    if blobs.is_empty() {
        return Ok(BTreeMap::new());
    }
    let sizes = cat_file(root, "--batch-check", blobs)?;
    let sizes = String::from_utf8_lossy(&sizes).into_owned();
    let mut found = BTreeMap::new();
    let mut readable = Vec::new();
    for (blob, row) in blobs.iter().zip(sizes.lines()) {
        if found.insert((*blob).to_string(), UNREADABLE).is_some() {
            continue;
        }
        if let Some(size) = size_of(row).filter(|size| *size <= MAX_BYTES) {
            readable.push(Readable { blob, size });
        }
    }
    for group in in_groups(readable) {
        let raw = cat_file(root, "--batch", &group)?;
        let mut rest = raw.as_slice();
        for blob in group {
            if let Some(contents) = next_contents(&mut rest) {
                found.insert(blob.to_string(), contents_of(contents));
            }
        }
    }
    Ok(found)
}
