use super::file_stamp::FileStamp;
use crate::util::lock_or_recover;
use std::collections::HashMap;
use std::path::{Path, PathBuf};
use std::sync::{LazyLock, Mutex};

const HEAD_MARK: &str = "---";
const COMMAND_MARKS: [&str; 3] = ["!`", "```!", "~~~!"];
const OTHER_LINE_ENDS: [char; 4] = ['\r', '\u{85}', '\u{2028}', '\u{2029}'];
const BYTE_ORDER_MARK: char = '\u{feff}';
const MAX_READ: u64 = 512 * 1024;

const KEYS_OF_EVERY_TEXT: [&str; 22] = [
    "name",
    "description",
    "when_to_use",
    "version",
    "license",
    "compatibility",
    "metadata",
    "argument-hint",
    "arguments",
    "disable-model-invocation",
    "user-invocable",
    "disallowed-tools",
    "model",
    "effort",
    "paths",
    "globs",
    "alwaysApply",
    "context",
    "agent",
    "subtask",
    "background",
    "color",
];

const KEYS_OF_A_NOTE: [&str; 14] = [
    "title",
    "date",
    "tags",
    "status",
    "author",
    "created",
    "updated",
    "type",
    "category",
    "overview",
    "todos",
    "isProject",
    "applyTo",
    "keep-coding-instructions",
];

const KEYS_OF_AN_AGENT: [&str; 14] = [
    "tools",
    "disallowedTools",
    "maxTurns",
    "autoCompactWindow",
    "skills",
    "omitClaudeMd",
    "include-custom-instructions",
    "infer",
    "models",
    "modelPolicy",
    "reasoningEffort",
    "target",
    "readonly",
    "is_background",
];

const KEYS_OF_AN_OPENCODE_AGENT: [&str; 5] = ["mode", "temperature", "top_p", "steps", "hidden"];

#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash)]
pub(super) enum TextKind {
    Called,
    Note,
    Agent,
    OpencodeAgent,
}

impl TextKind {
    fn own_keys(self) -> &'static [&'static str] {
        match self {
            Self::Called => &[],
            Self::Note => &KEYS_OF_A_NOTE,
            Self::Agent => &KEYS_OF_AN_AGENT,
            Self::OpencodeAgent => &KEYS_OF_AN_OPENCODE_AGENT,
        }
    }

    fn explains(self, key: &str) -> bool {
        KEYS_OF_EVERY_TEXT.contains(&key) || self.own_keys().contains(&key)
    }
}

type Judged = HashMap<(PathBuf, TextKind), (FileStamp, bool)>;

static JUDGED: LazyLock<Mutex<Judged>> = LazyLock::new(|| Mutex::new(HashMap::new()));

fn is_line_that_only_explains(line: &str, kind: TextKind) -> bool {
    if line.trim().is_empty() || line.starts_with([' ', '\t', '#']) || line.starts_with("- ") {
        return true;
    }
    line.split_once(':')
        .is_some_and(|(key, _)| kind.explains(key))
}

fn has_head_that_only_explains(text: &str, kind: TextKind) -> bool {
    let mut lines = text.split('\n');
    if lines.next() != Some(HEAD_MARK) {
        let is_gap = |letter: char| letter.is_whitespace() || letter == BYTE_ORDER_MARK;
        return !text.trim_start_matches(is_gap).starts_with(HEAD_MARK);
    }
    let mut has_key = false;
    for line in lines {
        if line == HEAD_MARK {
            return true;
        }
        let is_indented_first = !has_key && line.starts_with([' ', '\t']);
        let is_odd = line.starts_with(HEAD_MARK) || line.contains(OTHER_LINE_ENDS);
        if is_indented_first || is_odd || !is_line_that_only_explains(line, kind) {
            return false;
        }
        has_key |= !line.trim().is_empty() && !line.starts_with('#');
    }
    false
}

fn is_plain(text: &str, kind: TextKind) -> bool {
    let text = text.replace("\r\n", "\n");
    !COMMAND_MARKS.iter().any(|mark| text.contains(mark))
        && has_head_that_only_explains(&text, kind)
}

pub(super) fn only_explains(path: &Path, kind: TextKind) -> bool {
    let Some(stamp) = FileStamp::of(path).filter(|stamp| stamp.size() <= MAX_READ) else {
        return false;
    };
    let key = (path.to_path_buf(), kind);
    let known = lock_or_recover(&JUDGED)
        .get(&key)
        .filter(|(seen, _)| *seen == stamp)
        .map(|(_, is_plain)| *is_plain);
    if let Some(is_plain) = known {
        return is_plain;
    }
    let Ok(bytes) = std::fs::read(path) else {
        return false;
    };
    let is_plain =
        String::from_utf8(bytes).is_ok_and(|text| !text.contains('\0') && is_plain(&text, kind));
    lock_or_recover(&JUDGED).insert(key, (stamp, is_plain));
    is_plain
}
