use super::config_files::ConfigFiles;
use super::inert::Area;
use super::{loads_config, outside_code, repository_folders};
use std::path::Path;

const CLAUDE_FOLDERS_OF_SKILLS: [&str; 2] = [".claude/skills", ".claude/commands"];
const CLAUDE_FOLDER_OF_AGENTS: &str = ".claude/agents";
const AGENT_TEXTS: [&str; 7] = [
    "AGENTS.md",
    "CLAUDE.md",
    "CLAUDE.local.md",
    ".agents",
    ".claude",
    ".codex",
    ".opencode",
];

#[derive(Debug, Clone, Copy, PartialEq, Eq, Default)]
pub(crate) struct HeldElsewhere {
    pub has_skills: bool,
    pub has_agents: bool,
}

pub(crate) fn withholds_project_config(dir: &str) -> bool {
    !dir.is_empty() && (!loads_config(dir) || outside_code::holds_outside_code(Path::new(dir)))
}

pub(super) fn held_of(dir: &Path, files: &ConfigFiles, is_outside: bool) -> HeldElsewhere {
    let has = |names: &[&str]| is_outside && names.iter().any(|name| dir.join(name).exists());
    HeldElsewhere {
        has_skills: has(&CLAUDE_FOLDERS_OF_SKILLS)
            || files.holds_any_in(&[Area::Skills, Area::Commands]),
        has_agents: has(&[CLAUDE_FOLDER_OF_AGENTS]) || files.holds_any_in(&[Area::Agents]),
    }
}

pub(crate) fn held_elsewhere(dir: &str) -> HeldElsewhere {
    if !withholds_project_config(dir) {
        return HeldElsewhere::default();
    }
    let dir = Path::new(dir);
    held_of(
        dir,
        &ConfigFiles::find(dir),
        outside_code::holds_outside_code(dir),
    )
}

pub(crate) fn codex_trust_args(dir: &str) -> Vec<String> {
    if !withholds_project_config(dir) {
        return Vec::new();
    }
    let mut folders: Vec<String> = Vec::new();
    for (_, folder) in repository_folders(Path::new(dir)) {
        let real = crate::util::native_path::canonicalize(&folder).unwrap_or(folder.clone());
        for path in [folder, real] {
            let key = crate::util::toml_string::toml_string(&path.to_string_lossy());
            let entry = format!("{key}={{trust_level=\"untrusted\"}}");
            if !folders.contains(&entry) {
                folders.push(entry);
            }
        }
    }
    vec![
        "-c".to_string(),
        format!("projects={{{}}}", folders.join(",")),
    ]
}

pub(super) fn holds_agent_text(dir: &Path) -> bool {
    repository_folders(dir)
        .iter()
        .any(|(_, folder)| AGENT_TEXTS.iter().any(|name| folder.join(name).exists()))
}
