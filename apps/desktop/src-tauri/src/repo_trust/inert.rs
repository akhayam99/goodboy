use super::head::{only_explains, TextKind};
use std::path::Path;

pub(super) const FILES_THAT_RUN_NOTHING: [&str; 3] = [".DS_Store", ".gitignore", ".gitkeep"];

const SKILL_FILE: &str = "skill.md";
const NOTES: [&str; 3] = ["md", "mdc", "mdx"];
const PLAIN_ENDINGS: [&str; 18] = [
    "txt", "log", "csv", "tsv", "png", "jpg", "jpeg", "gif", "svg", "webp", "avif", "ico", "pdf",
    "mp3", "wav", "mp4", "mov", "webm",
];
const ENDINGS_BESIDE_A_SKILL: [&str; 32] = [
    "md", "mdc", "mdx", "rst", "html", "css", "xml", "xsd", "sql", "py", "pyc", "sh", "bash",
    "zsh", "ps1", "js", "mjs", "cjs", "ts", "tsx", "jsx", "rb", "go", "rs", "swift", "ttf", "otf",
    "woff", "woff2", "docx", "xlsx", "pptx",
];
const NAMES_BESIDE_A_SKILL: [&str; 3] = ["license", "notice", "readme"];
const DATA_FOLDERS: [&str; 9] = [
    "assets",
    "docs",
    "evals",
    "examples",
    "reference",
    "references",
    "resources",
    "scripts",
    "templates",
];
const PLACES_NOTHING_LOADS: [&str; 4] = [
    ".claude/worktrees",
    ".claude/scheduled_tasks.lock",
    ".cursor/worktrees",
    ".opencode/node_modules",
];
const FILES_NO_PROVIDER_RUNS: [&str; 5] = [
    ".claude/launch.json",
    ".gemini/config.yaml",
    ".opencode/bun.lock",
    ".opencode/bun.lockb",
    ".opencode/package-lock.json",
];
const OPENCODE_PACKAGE: &str = ".opencode/package.json";
const OPENCODE_OWN_DEPENDENCY: &str = "@opencode-ai/plugin";

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(super) enum Area {
    Skills,
    Commands,
    Agents,
    Other,
}

pub(super) fn area_of(place: &str) -> Area {
    let second = place.split('/').nth(1).unwrap_or_default();
    match second.to_ascii_lowercase().as_str() {
        "skill" | "skills" => Area::Skills,
        "command" | "commands" => Area::Commands,
        "agent" | "agents" => Area::Agents,
        _ => Area::Other,
    }
}

fn is_one_of(list: &[&str], place: &str) -> bool {
    list.iter().any(|one| one.eq_ignore_ascii_case(place))
}

pub(super) fn is_never_loaded(place: &str) -> bool {
    is_one_of(&PLACES_NOTHING_LOADS, place)
}

pub(super) fn is_data_folder(name: &str) -> bool {
    is_one_of(&DATA_FOLDERS, name)
}

pub(super) fn is_skill_file(name: &str) -> bool {
    name.eq_ignore_ascii_case(SKILL_FILE)
}

fn ending_of(name: &str) -> String {
    name.rsplit_once('.')
        .map(|(_, ending)| ending.to_ascii_lowercase())
        .unwrap_or_default()
}

fn is_own_package_of_opencode(path: &Path) -> bool {
    let Some(package) = std::fs::read(path)
        .ok()
        .and_then(|bytes| serde_json::from_slice::<serde_json::Value>(&bytes).ok())
    else {
        return false;
    };
    let Some(parts) = package.as_object() else {
        return false;
    };
    parts.iter().all(|(key, value)| {
        let is_own = |entry: (&String, &serde_json::Value)| {
            entry.0 == OPENCODE_OWN_DEPENDENCY && entry.1.as_str().is_some_and(is_plain_version)
        };
        key == "dependencies"
            && value
                .as_object()
                .is_some_and(|list| list.iter().all(is_own))
    })
}

fn is_plain_version(version: &str) -> bool {
    version
        .chars()
        .all(|letter| letter.is_ascii_alphanumeric() || matches!(letter, '.' | '-' | '+'))
}

fn text_kind_of(place: &str) -> TextKind {
    match area_of(place) {
        Area::Skills | Area::Commands => TextKind::Called,
        Area::Agents if place.starts_with(".opencode/") => TextKind::OpencodeAgent,
        Area::Agents => TextKind::Agent,
        Area::Other => TextKind::Note,
    }
}

pub(super) fn is_inert(place: &str, path: &Path) -> bool {
    let name = place.rsplit('/').next().unwrap_or(place);
    if name.starts_with('.') {
        return false;
    }
    if is_one_of(&FILES_NO_PROVIDER_RUNS, place) {
        return true;
    }
    if place.eq_ignore_ascii_case(OPENCODE_PACKAGE) {
        return is_own_package_of_opencode(path);
    }
    let ending = ending_of(name);
    if is_one_of(&PLAIN_ENDINGS, &ending) {
        return true;
    }
    if area_of(place) == Area::Skills && !is_skill_file(name) {
        return is_one_of(&ENDINGS_BESIDE_A_SKILL, &ending)
            || is_one_of(&NAMES_BESIDE_A_SKILL, name);
    }
    is_one_of(&NOTES, &ending) && only_explains(path, text_kind_of(place))
}
