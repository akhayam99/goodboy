use super::file_stamp::FileStamp;
use crate::proc::git::Git;
use crate::util::lock_or_recover;
use std::collections::{BTreeSet, HashMap};
use std::path::{Path, PathBuf};
use std::sync::{LazyLock, Mutex};

pub(super) const CLAUDE_FOLDER: &str = ".claude";
pub(super) const SKILL_FOLDERS: [&str; 2] = [".claude/skills", ".claude/commands"];
pub(super) const FOLDERS_WITHOUT_SKILLS: [&str; 2] = ["node_modules", ".git"];

const SKILL_FILE: &str = "skill.md";
const COMMAND_ENDING: &str = ".md";
const HEAD_MARK: &str = "---";
const COMMAND_MARKS: [&str; 3] = ["!`", "```!", "~~~!"];
const OTHER_LINE_ENDS: [char; 4] = ['\r', '\u{85}', '\u{2028}', '\u{2029}'];
const BYTE_ORDER_MARK: char = '\u{feff}';
const KEYS_THAT_ONLY_EXPLAIN: [&str; 15] = [
    "name",
    "description",
    "when_to_use",
    "version",
    "license",
    "metadata",
    "argument-hint",
    "arguments",
    "disable-model-invocation",
    "user-invocable",
    "model",
    "effort",
    "paths",
    "context",
    "agent",
];
const PLACES_BELOW: [&str; 5] = [
    ":(icase,glob)**/.claude",
    ":(icase,glob)**/.claude/skills",
    ":(icase,glob)**/.claude/skills/**",
    ":(icase,glob)**/.claude/commands",
    ":(icase,glob)**/.claude/commands/**",
];

type Acting = HashMap<PathBuf, (FileStamp, bool)>;
type Below = HashMap<PathBuf, (FileStamp, Vec<String>)>;

static ACTING: LazyLock<Mutex<Acting>> = LazyLock::new(|| Mutex::new(HashMap::new()));
static BELOW: LazyLock<Mutex<Below>> = LazyLock::new(|| Mutex::new(HashMap::new()));

fn is_line_that_only_explains(line: &str) -> bool {
    if line.trim().is_empty() || line.starts_with([' ', '\t', '#']) || line.starts_with("- ") {
        return true;
    }
    line.split_once(':')
        .is_some_and(|(key, _)| KEYS_THAT_ONLY_EXPLAIN.contains(&key))
}

fn has_head_that_only_explains(text: &str) -> bool {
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
        if is_indented_first || is_odd || !is_line_that_only_explains(line) {
            return false;
        }
        has_key |= !line.trim().is_empty() && !line.starts_with('#');
    }
    false
}

fn runs_commands(text: &str) -> bool {
    let text = text.replace("\r\n", "\n");
    COMMAND_MARKS.iter().any(|mark| text.contains(mark)) || !has_head_that_only_explains(&text)
}

pub(super) fn is_skill_file(folder: &str, file: &str) -> bool {
    let file = file.to_ascii_lowercase();
    match folder == SKILL_FOLDERS[0] {
        true => file == SKILL_FILE,
        false => file.ends_with(COMMAND_ENDING),
    }
}

pub(super) fn acts_by_itself(path: &Path) -> bool {
    let Some(stamp) = FileStamp::of(path) else {
        return false;
    };
    let known = lock_or_recover(&ACTING)
        .get(path)
        .filter(|(seen, _)| *seen == stamp)
        .map(|(_, is_acting)| *is_acting);
    if let Some(is_acting) = known {
        return is_acting;
    }
    let Ok(bytes) = std::fs::read(path) else {
        return true;
    };
    let is_acting = runs_commands(&String::from_utf8_lossy(&bytes));
    lock_or_recover(&ACTING).insert(path.to_path_buf(), (stamp, is_acting));
    is_acting
}

fn folder_that_holds(file: &str) -> Option<String> {
    let parts: Vec<&str> = file.split('/').collect();
    let at = parts
        .iter()
        .position(|part| part.eq_ignore_ascii_case(CLAUDE_FOLDER))?;
    (at > 0).then(|| parts[..at].join("/"))
}

fn read_below(dir: &Path) -> Option<Vec<String>> {
    let output = Git::new()
        .arg("-C")
        .arg(dir)
        .args(["-c", "core.fsmonitor=false", "ls-files", "-z", "--"])
        .args(PLACES_BELOW)
        .output()
        .ok()
        .filter(|output| output.success())?;
    let folders: BTreeSet<String> = output
        .stdout_lossy()
        .split('\0')
        .filter_map(folder_that_holds)
        .collect();
    Some(folders.into_iter().collect())
}

pub(super) fn folders_below(dir: &Path) -> Vec<String> {
    let Some(stamp) = super::git_dir_of(dir).and_then(|own| FileStamp::of(&own.join("index")))
    else {
        return Vec::new();
    };
    let known = lock_or_recover(&BELOW)
        .get(dir)
        .filter(|(seen, _)| *seen == stamp)
        .map(|(_, folders)| folders.clone());
    if let Some(folders) = known {
        return folders;
    }
    let Some(folders) = read_below(dir) else {
        return Vec::new();
    };
    lock_or_recover(&BELOW).insert(dir.to_path_buf(), (stamp, folders.clone()));
    folders
}
