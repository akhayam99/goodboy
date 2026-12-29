#![cfg_attr(not(windows), allow(dead_code))]

use std::path::PathBuf;

const PROGRAM_ROOTS: [&str; 3] = ["ProgramW6432", "ProgramFiles", "ProgramFiles(x86)"];

pub(crate) fn windows_home(lookup: &dyn Fn(&str) -> Option<String>) -> Option<PathBuf> {
    lookup("USERPROFILE")
        .filter(|value| !value.trim().is_empty())
        .map(PathBuf::from)
        .or_else(dirs::home_dir)
}

pub(crate) fn windows_install_dirs(
    lookup: &dyn Fn(&str) -> Option<String>,
    npm_prefix: Option<PathBuf>,
) -> Vec<PathBuf> {
    let var = |name: &str| {
        lookup(name)
            .filter(|value| !value.trim().is_empty())
            .map(PathBuf::from)
    };
    let mut dirs: Vec<PathBuf> = Vec::new();
    dirs.extend(npm_prefix);
    if let Some(app_data) = var("APPDATA") {
        dirs.push(app_data.join("npm"));
    }
    if let Some(home) = windows_home(lookup) {
        dirs.push(home.join(".local").join("bin"));
        dirs.push(home.join(".grok").join("bin"));
        dirs.push(home.join(".kimi-code").join("bin"));
        dirs.push(home.join("bin"));
    }
    let local_programs = var("LOCALAPPDATA").map(|local| local.join("Programs"));
    dirs.extend(local_programs.clone());
    let program_roots: Vec<PathBuf> = PROGRAM_ROOTS
        .iter()
        .filter_map(|name| var(name))
        .chain(local_programs)
        .collect();
    for root in &program_roots {
        dirs.push(root.join("Git").join("cmd"));
        dirs.push(root.join("Git").join("bin"));
        dirs.push(root.join("GitHub CLI"));
    }
    if let Some(local) = var("LOCALAPPDATA") {
        dirs.push(local.join("Volta").join("bin"));
        dirs.push(
            local
                .join("Programs")
                .join("OpenAI")
                .join("Codex")
                .join("bin"),
        );
        dirs.push(local.join("cursor-agent"));
        dirs.push(local.join("agy").join("bin"));
        dirs.push(local.join("GitHubCopilotCLI"));
        dirs.push(local.join("Kiro-Cli"));
        dirs.push(local.join("Microsoft").join("WinGet").join("Links"));
    }
    if let Some(program_files) = var("ProgramFiles") {
        dirs.push(program_files.join("Volta"));
    }
    let scoop = var("SCOOP").or_else(|| windows_home(lookup).map(|home| home.join("scoop")));
    if let Some(scoop) = scoop {
        dirs.push(scoop.join("shims"));
    }
    dirs
}

#[cfg(windows)]
pub(crate) fn npm_prefix(search_path: &std::ffi::OsStr) -> Option<PathBuf> {
    static PREFIX: std::sync::OnceLock<Option<PathBuf>> = std::sync::OnceLock::new();
    PREFIX.get_or_init(|| probe_npm_prefix(search_path)).clone()
}

#[cfg(windows)]
fn probe_npm_prefix(search_path: &std::ffi::OsStr) -> Option<PathBuf> {
    use std::ffi::OsString;
    use std::time::Instant;

    let mut env: Vec<(OsString, OsString)> = vec![("PATH".into(), search_path.to_os_string())];
    if let Some(pathext) = std::env::var_os("PATHEXT") {
        env.push(("PATHEXT".into(), pathext));
    }
    let launch = super::launch::plan("npm", &env)?;
    let mut command = crate::proc::program::program(&launch.program);
    command
        .args(&launch.args)
        .args(["config", "get", "prefix"])
        .env("PATH", search_path);
    let out = crate::proc::probe::run(command, Instant::now() + super::PROBE_TIMEOUT).ok()?;
    if out.timed_out || out.code != Some(0) {
        log::info!("[path] npm prefix probe gave no answer");
        return None;
    }
    let prefix = PathBuf::from(out.stdout.trim());
    prefix.is_dir().then_some(prefix)
}
