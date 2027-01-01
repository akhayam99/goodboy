use super::config_files::repository_folders;
use super::provider_walk::{ProviderWalk, FOLDERS_OF_ADDED_AGENTS};
use super::{inspect, Inspection, TrustState};
use crate::providers::cli_args::Cli;
use std::path::Path;

struct Loader {
    binary: &'static str,
    label: &'static str,
    paths: &'static [&'static str],
}

const GIT_FOLDER: &str = ".git/";
const ADDED_AGENT: &str = "the agent you added";

const LOADERS: [Loader; 5] = [
    Loader {
        binary: "opencode",
        label: "OpenCode",
        paths: &[".opencode/"],
    },
    Loader {
        binary: "copilot",
        label: "Copilot",
        paths: &[".agents/", ".claude/", ".github/", ".mcp.json"],
    },
    Loader {
        binary: "agy",
        label: "Antigravity",
        paths: &[".agent/", ".agents/", ".gemini/"],
    },
    Loader {
        binary: "gemini",
        label: "Gemini",
        paths: &[".agent/", ".agents/", ".gemini/"],
    },
    Loader {
        binary: "grok",
        label: "Grok",
        paths: &[".grok/"],
    },
];

fn loader_of(binary: &str) -> Option<&'static Loader> {
    let name = Path::new(binary).file_stem()?.to_str()?;
    LOADERS.iter().find(|loader| loader.binary == name)
}

fn is_added_agent(binary: &str) -> bool {
    Cli::of_binary(binary).is_none_or(|cli| cli == Cli::Acp)
}

fn holds_any_agent_config(inspection: &Inspection, dir: &Path) -> bool {
    let has_counted = inspection
        .files
        .iter()
        .any(|name| !name.trim_start_matches("../").starts_with(GIT_FOLDER));
    has_counted
        || repository_folders(dir).iter().any(|(_, folder)| {
            let mut walk = ProviderWalk::new(folder);
            FOLDERS_OF_ADDED_AGENTS
                .iter()
                .any(|name| !walk.folder(folder, name).is_empty())
        })
}

fn holds_what_it_loads(inspection: &Inspection, loader: &Loader) -> bool {
    inspection.files.iter().any(|name| {
        let name = name.trim_start_matches("../");
        loader.paths.iter().any(|path| name.starts_with(path))
    })
}

pub fn unheld_config_problem(binary: &str, dir: &Path) -> Option<String> {
    let loader = loader_of(binary);
    let is_added = is_added_agent(binary);
    if loader.is_none() && !is_added {
        return None;
    }
    let inspection = inspect(dir);
    let label = loader.map_or(ADDED_AGENT, |loader| loader.label);
    let is_loaded = loader.is_some_and(|loader| holds_what_it_loads(&inspection, loader));
    if inspection.is_outside {
        let is_unheld = is_loaded || is_added && holds_any_agent_config(&inspection, dir);
        return is_unheld.then(|| format!("This branch holds code from outside this repository, and {label} would load its agent config, so nothing started. Pick another provider for this branch."));
    }
    let is_answered = matches!(inspection.state, TrustState::None | TrustState::Trusted);
    if is_answered || !is_loaded {
        return None;
    }
    let folder = dir
        .file_name()
        .map_or_else(|| dir.to_string_lossy(), |name| name.to_string_lossy());
    Some(format!("The agent config in {folder} is not trusted, and {label} would load it, so nothing started. Trust it in Workspace, Rules, or pick another provider."))
}
