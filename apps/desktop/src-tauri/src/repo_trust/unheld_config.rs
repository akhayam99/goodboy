use super::{inspect, TrustState};
use std::path::Path;

struct Loader {
    binary: &'static str,
    label: &'static str,
    paths: &'static [&'static str],
}

const LOADERS: [Loader; 4] = [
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
];

fn loader_of(binary: &str) -> Option<&'static Loader> {
    let name = Path::new(binary).file_stem()?.to_str()?;
    LOADERS.iter().find(|loader| loader.binary == name)
}

pub fn unheld_config_problem(binary: &str, dir: &Path) -> Option<String> {
    let loader = loader_of(binary)?;
    let inspection = inspect(dir);
    if matches!(inspection.state, TrustState::None | TrustState::Trusted) {
        return None;
    }
    let is_loaded = inspection.files.iter().any(|name| {
        let name = name.trim_start_matches("../");
        loader.paths.iter().any(|path| name.starts_with(path))
    });
    if !is_loaded {
        return None;
    }
    let label = loader.label;
    if inspection.state == TrustState::Fork {
        return Some(format!("This branch holds code from outside this repository, and {label} would load its agent config, so nothing started. Pick another provider for this branch."));
    }
    Some(format!("This repository's agent config is not trusted, and {label} would load it, so nothing started. Trust it in Workspace, Rules, or pick another provider."))
}
