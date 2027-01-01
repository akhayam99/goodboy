use super::file_stamp::FileStamp;
use crate::proc::git::Git;
use crate::util::lock_or_recover;
use std::collections::{BTreeSet, HashMap, VecDeque};
use std::path::{Path, PathBuf};
use std::sync::{LazyLock, Mutex};

const CLAUDE_FOLDER: &str = ".claude";
const PLACES_BELOW: [&str; 7] = [
    ":(icase,glob)**/.claude",
    ":(icase,glob)**/.claude/skills",
    ":(icase,glob)**/.claude/skills/**",
    ":(icase,glob)**/.claude/commands",
    ":(icase,glob)**/.claude/commands/**",
    ":(icase,glob)**/.claude/agents",
    ":(icase,glob)**/.claude/agents/**",
];
const FOLDERS_NOT_ENTERED: [&str; 1] = ["node_modules"];
const MAX_FOLDERS: usize = 1_000;
const MAX_DEPTH: usize = 5;

type Below = HashMap<PathBuf, (FileStamp, Vec<String>)>;

static BELOW: LazyLock<Mutex<Below>> = LazyLock::new(|| Mutex::new(HashMap::new()));

fn folder_that_holds(file: &str) -> Option<String> {
    let parts: Vec<&str> = file.split('/').collect();
    let at = parts
        .iter()
        .position(|part| part.eq_ignore_ascii_case(CLAUDE_FOLDER))?;
    (at > 0).then(|| parts[..at].join("/"))
}

fn read_index(dir: &Path) -> Option<Vec<String>> {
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

fn walk(dir: &Path) -> Vec<String> {
    let mut found = BTreeSet::new();
    let mut left = MAX_FOLDERS;
    let mut waiting = VecDeque::from([(String::new(), dir.to_path_buf(), 0)]);
    while let Some((name, folder, depth)) = waiting.pop_front() {
        if left == 0 {
            break;
        }
        left -= 1;
        for entry in std::fs::read_dir(&folder).into_iter().flatten().flatten() {
            let own = entry.file_name().to_string_lossy().into_owned();
            if own.eq_ignore_ascii_case(CLAUDE_FOLDER) {
                found.insert(name.clone());
                continue;
            }
            let is_folder = entry.file_type().is_ok_and(|kind| kind.is_dir());
            let is_left_out = own.starts_with('.') || FOLDERS_NOT_ENTERED.contains(&own.as_str());
            if !is_folder || is_left_out || depth == MAX_DEPTH {
                continue;
            }
            let below = match name.is_empty() {
                true => own,
                false => format!("{name}/{own}"),
            };
            waiting.push_back((below, entry.path(), depth + 1));
        }
    }
    found.remove("");
    found.into_iter().collect()
}

pub(super) fn folders_below(dir: &Path) -> Vec<String> {
    let Some(git_dir) = super::git_dir_of(dir) else {
        return walk(dir);
    };
    let Some(stamp) = FileStamp::of(&git_dir.join("index")) else {
        return Vec::new();
    };
    let known = lock_or_recover(&BELOW)
        .get(dir)
        .filter(|(seen, _)| *seen == stamp)
        .map(|(_, folders)| folders.clone());
    if let Some(folders) = known {
        return folders;
    }
    let Some(folders) = read_index(dir) else {
        return Vec::new();
    };
    lock_or_recover(&BELOW).insert(dir.to_path_buf(), (stamp, folders.clone()));
    folders
}
