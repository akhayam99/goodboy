#![cfg_attr(not(windows), allow(dead_code))]

use std::path::{Path, PathBuf};

const LONGEST_LAUNCHER: u64 = 64 * 1024;
const EVERY_ARGUMENT: &str = "%*";
const ITS_OWN_FOLDER: [&str; 2] = ["%dp0%", "%~dp0"];
const SCRIPT_EXTENSIONS: [&str; 3] = ["js", "mjs", "cjs"];
const CODEX_SCRIPT: [&str; 4] = ["@openai", "codex", "bin", "codex.js"];

fn text_of(launcher: &Path) -> Option<String> {
    let facts = std::fs::metadata(launcher).ok()?;
    if !facts.is_file() || facts.len() > LONGEST_LAUNCHER {
        return None;
    }
    std::fs::read_to_string(launcher).ok()
}

fn after_its_folder(quoted: &str) -> Option<&str> {
    ITS_OWN_FOLDER.iter().find_map(|folder| {
        let (head, rest) = quoted.split_at_checked(folder.len())?;
        head.eq_ignore_ascii_case(folder).then_some(rest)
    })
}

fn steps_down(relative: &str) -> Option<PathBuf> {
    let steps: Vec<&str> = relative
        .split(['\\', '/'])
        .filter(|step| !matches!(*step, "" | "."))
        .collect();
    let is_plain = steps
        .iter()
        .all(|step| *step != ".." && !step.contains(['%', ':']));
    is_plain.then(|| steps.iter().collect())
}

fn is_script(path: &Path) -> bool {
    let extension = path.extension().unwrap_or_default();
    path.is_file()
        && SCRIPT_EXTENSIONS
            .iter()
            .any(|known| extension.eq_ignore_ascii_case(known))
}

pub(crate) fn script_behind(launcher: &Path) -> Option<PathBuf> {
    let folder = launcher.parent()?;
    let text = text_of(launcher)?;
    let call = text.lines().rfind(|line| line.contains(EVERY_ARGUMENT))?;
    call.split('"')
        .skip(1)
        .step_by(2)
        .filter_map(after_its_folder)
        .filter_map(steps_down)
        .map(|steps| folder.join(steps))
        .find(|path| is_script(path))
}

fn codex_build() -> (&'static str, &'static str) {
    if cfg!(target_arch = "aarch64") {
        return ("codex-win32-arm64", "aarch64-pc-windows-msvc");
    }
    ("codex-win32-x64", "x86_64-pc-windows-msvc")
}

pub(crate) fn codex_program_behind(script: &Path) -> Option<PathBuf> {
    if !script.ends_with(CODEX_SCRIPT.iter().collect::<PathBuf>()) {
        return None;
    }
    let package = script.ancestors().nth(2)?;
    let scope = package.parent()?;
    let (build, system) = codex_build();
    [
        package.join("node_modules").join("@openai").join(build),
        scope.join(build),
        package.to_path_buf(),
    ]
    .into_iter()
    .map(|home| home.join("vendor").join(system))
    .flat_map(|home| [home.join("codex"), home.join("bin")])
    .map(|folder| folder.join("codex.exe"))
    .find(|program| program.is_file())
}
