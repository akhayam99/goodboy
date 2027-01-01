use super::git::{git_as_written, git_fed};
use crate::util::path_groups::path_groups;
use std::collections::{HashMap, HashSet};
use std::path::Path;

pub(super) type LineCounts = (u32, u32);

const HELD: [&str; 5] = ["--literal-pathspecs", "ls-tree", "--full-tree", "-t", "-z"];
const COUNTED: [&str; 5] = [
    "--literal-pathspecs",
    "diff",
    "--numstat",
    "--no-renames",
    "-z",
];
const TRACKED: [&str; 3] = ["--literal-pathspecs", "ls-files", "-z"];

fn fed_line(path: &str) -> String {
    if !path.starts_with('"') && !path.contains(['\n', '\r']) {
        return format!("{path}\n");
    }
    let escaped = path
        .replace('\\', "\\\\")
        .replace('"', "\\\"")
        .replace('\n', "\\n")
        .replace('\r', "\\r");
    format!("\"{escaped}\"\n")
}

pub(super) fn hashes_of<'a>(cwd: &Path, paths: &[&'a str]) -> HashMap<&'a str, String> {
    let mut found = HashMap::new();
    let mut rest = paths;
    while !rest.is_empty() {
        let input: String = rest.iter().map(|path| fed_line(path)).collect();
        let Ok(output) = git_fed(cwd, &["hash-object", "--stdin-paths"], input) else {
            return found;
        };
        let raw = output.stdout_lossy();
        let hashes: Vec<String> = raw.lines().map(|hash| hash.trim().to_string()).collect();
        let refused = hashes.len();
        found.extend(rest.iter().copied().zip(hashes));
        if output.success() {
            return found;
        }
        rest = rest.get(refused + 1..).unwrap_or_default();
    }
    found
}

pub(super) fn held_by(cwd: &Path, commit: &str, paths: &[&str]) -> HashSet<String> {
    let mut found = HashSet::new();
    for group in path_groups(paths) {
        let args = [&HELD[..], &[commit, "--"], &group].concat();
        let raw = git_as_written(cwd, &args).unwrap_or_default();
        found.extend(
            raw.split('\0')
                .filter_map(|entry| entry.split_once('\t'))
                .filter(|(facts, _)| facts.split(' ').nth(1) != Some("commit"))
                .map(|(_, path)| path.to_string()),
        );
    }
    found
}

pub(super) fn tracked_among(cwd: &Path, paths: &[&str]) -> HashSet<String> {
    let mut found = HashSet::new();
    for group in path_groups(paths) {
        let args = [&TRACKED[..], &["--"], &group].concat();
        let raw = git_as_written(cwd, &args).unwrap_or_default();
        found.extend(raw.split('\0').map(str::to_string));
    }
    found
}

pub(super) fn counts_since(
    cwd: &Path,
    commit: &str,
    paths: &[&str],
) -> HashMap<String, Option<LineCounts>> {
    let mut found = HashMap::new();
    for group in path_groups(paths) {
        count_group(cwd, commit, &group, &mut found);
    }
    found
}

fn count_group(
    cwd: &Path,
    commit: &str,
    paths: &[&str],
    found: &mut HashMap<String, Option<LineCounts>>,
) {
    let args = [&COUNTED[..], &[commit, "--"], paths].concat();
    if let Ok(raw) = git_as_written(cwd, &args) {
        for row in raw.split('\0') {
            let mut parts = row.splitn(3, '\t');
            let (Some(added), Some(removed), Some(path)) =
                (parts.next(), parts.next(), parts.next())
            else {
                continue;
            };
            let counts = added.parse().ok().zip(removed.parse().ok());
            found.entry(path.to_string()).or_insert(counts);
        }
        return;
    }
    if paths.len() > 1 {
        let (left, right) = paths.split_at(paths.len() / 2);
        count_group(cwd, commit, left, found);
        count_group(cwd, commit, right, found);
    }
}

#[cfg(test)]
mod tests;
