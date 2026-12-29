#![cfg_attr(not(windows), allow(dead_code))]

use std::ffi::{OsStr, OsString};
use std::path::{Component, Path, PathBuf};

pub(crate) const DEFAULT_PATHEXT: &str = ".COM;.EXE;.BAT;.CMD";
const MAX_SHIM_BYTES: u64 = 64 * 1024;
const SCRIPT_EXTENSIONS: [&str; 3] = ["js", "mjs", "cjs"];
const CODEX_LAUNCHER: [&str; 4] = ["@openai", "codex", "bin", "codex.js"];

#[derive(Debug, Clone, PartialEq, Eq)]
pub(crate) struct Launch {
    pub program: PathBuf,
    pub args: Vec<OsString>,
}

impl Launch {
    fn direct(program: PathBuf) -> Self {
        Self {
            program,
            args: Vec::new(),
        }
    }
}

pub(crate) fn env_value(env: &[(OsString, OsString)], key: &str) -> Option<OsString> {
    env.iter()
        .rev()
        .find(|(name, _)| {
            name.to_str()
                .is_some_and(|name| name.eq_ignore_ascii_case(key))
        })
        .map(|(_, value)| value.clone())
}

pub(crate) fn extensions_of(pathext: Option<&OsStr>) -> Vec<String> {
    let raw = pathext
        .map(|value| value.to_string_lossy().into_owned())
        .filter(|value| !value.trim().is_empty())
        .unwrap_or_else(|| DEFAULT_PATHEXT.to_string());
    let mut out: Vec<String> = Vec::new();
    for part in raw.split(';') {
        let part = part.trim().to_ascii_lowercase();
        if !part.starts_with('.') || part.len() < 2 || out.contains(&part) {
            continue;
        }
        out.push(part);
    }
    out
}

fn has_extension_in(name: &str, extensions: &[String]) -> bool {
    let lower = name.to_ascii_lowercase();
    extensions.iter().any(|ext| lower.ends_with(ext.as_str()))
}

fn candidate_in(
    dir: &Path,
    name: &str,
    extensions: &[String],
    is_native: &dyn Fn(&Path) -> bool,
) -> Option<PathBuf> {
    if has_extension_in(name, extensions) {
        let exact = dir.join(name);
        return exact.is_file().then_some(exact);
    }
    for ext in extensions {
        let with_ext = dir.join(format!("{name}{ext}"));
        if with_ext.is_file() {
            return Some(with_ext);
        }
    }
    let bare = dir.join(name);
    if bare.is_file() && is_native(&bare) {
        return Some(bare);
    }
    None
}

pub(crate) fn is_path_like(name: &str) -> bool {
    name.contains('/') || name.contains('\\') || Path::new(name).is_absolute()
}

pub(crate) fn resolve_in(
    name: &str,
    dirs: &[PathBuf],
    extensions: &[String],
    is_native: &dyn Fn(&Path) -> bool,
) -> Option<PathBuf> {
    let name = name.trim();
    if name.is_empty() {
        return None;
    }
    if is_path_like(name) {
        let path = Path::new(name);
        let file = path.file_name()?.to_str()?;
        let dir = path.parent().unwrap_or_else(|| Path::new(""));
        return candidate_in(dir, file, extensions, is_native);
    }
    dirs.iter()
        .filter(|dir| !dir.as_os_str().is_empty())
        .find_map(|dir| candidate_in(dir, name, extensions, is_native))
}

pub(crate) fn has_extension(path: &Path, wanted: &[&str]) -> bool {
    path.extension()
        .and_then(|ext| ext.to_str())
        .is_some_and(|ext| wanted.iter().any(|want| ext.eq_ignore_ascii_case(want)))
}

pub(crate) const GIT_LONG_PATHS: [&str; 2] = ["-c", "core.longpaths=true"];

pub(crate) fn git_call_args(program: &Path) -> &'static [&'static str] {
    let is_git = program
        .file_stem()
        .and_then(|stem| stem.to_str())
        .is_some_and(|stem| stem.eq_ignore_ascii_case("git"));
    if !is_git {
        return &[];
    }
    &GIT_LONG_PATHS
}

pub(crate) fn is_batch(path: &Path) -> bool {
    has_extension(path, &["cmd", "bat"])
}

pub(crate) fn refused_batch_arg<'a>(args: impl IntoIterator<Item = &'a OsStr>) -> Option<String> {
    args.into_iter()
        .map(|arg| arg.to_string_lossy().into_owned())
        .find(|arg| arg.contains(['\r', '\n', '%']))
}

fn shim_dir_token(token: &str) -> Option<&str> {
    let lower = token.to_ascii_lowercase();
    for prefix in ["%dp0%", "%~dp0"] {
        if lower.starts_with(prefix) {
            return Some(&token[prefix.len()..]);
        }
    }
    None
}

fn path_under(dir: &Path, relative: &str) -> Option<PathBuf> {
    if relative.contains('%') {
        return None;
    }
    let mut out = dir.to_path_buf();
    for part in relative.split(['\\', '/']) {
        if part.is_empty() || part == "." {
            continue;
        }
        if part == ".." || part.contains(':') {
            return None;
        }
        out.push(part);
    }
    Some(out)
}

fn quoted_tokens(line: &str) -> Vec<&str> {
    line.split('"')
        .enumerate()
        .filter(|(index, _)| index % 2 == 1)
        .map(|(_, token)| token)
        .collect()
}

pub(crate) fn shim_target(shim: &Path) -> Option<PathBuf> {
    let meta = std::fs::metadata(shim).ok()?;
    if !meta.is_file() || meta.len() > MAX_SHIM_BYTES {
        return None;
    }
    let text = std::fs::read_to_string(shim).ok()?;
    let dir = shim.parent()?;
    let line = text.lines().rev().find(|line| line.contains("%*"))?;
    quoted_tokens(line)
        .into_iter()
        .filter_map(shim_dir_token)
        .filter_map(|relative| path_under(dir, relative))
        .find(|path| has_extension(path, &SCRIPT_EXTENSIONS) && path.is_file())
}

fn ends_with_parts(path: &Path, parts: &[&str]) -> bool {
    let names: Vec<String> = path
        .components()
        .filter_map(|component| match component {
            Component::Normal(name) => Some(name.to_string_lossy().into_owned()),
            _ => None,
        })
        .collect();
    if names.len() < parts.len() {
        return false;
    }
    names[names.len() - parts.len()..]
        .iter()
        .zip(parts)
        .all(|(name, part)| name.eq_ignore_ascii_case(part))
}

fn codex_target() -> (&'static str, &'static str) {
    if cfg!(target_arch = "aarch64") {
        return ("aarch64-pc-windows-msvc", "codex-win32-arm64");
    }
    ("x86_64-pc-windows-msvc", "codex-win32-x64")
}

pub(crate) fn codex_native(launcher: &Path) -> Option<PathBuf> {
    if !ends_with_parts(launcher, &CODEX_LAUNCHER) {
        return None;
    }
    let package = launcher.parent()?.parent()?;
    let modules = package.parent()?.parent()?;
    let (triple, platform_package) = codex_target();
    let roots = [
        package
            .join("node_modules")
            .join("@openai")
            .join(platform_package),
        modules.join("@openai").join(platform_package),
        package.to_path_buf(),
    ];
    roots
        .iter()
        .flat_map(|root| {
            let arch = root.join("vendor").join(triple);
            [
                arch.join("codex").join("codex.exe"),
                arch.join("bin").join("codex.exe"),
            ]
        })
        .find(|candidate| candidate.is_file())
}

pub(crate) fn plan_resolved(resolved: PathBuf, find_node: &dyn Fn() -> Option<PathBuf>) -> Launch {
    if !is_batch(&resolved) {
        return Launch::direct(resolved);
    }
    let Some(script) = shim_target(&resolved) else {
        return Launch::direct(resolved);
    };
    if let Some(native) = codex_native(&script) {
        return Launch::direct(native);
    }
    let local_node = resolved
        .parent()
        .map(|dir| dir.join("node.exe"))
        .filter(|node| node.is_file());
    let Some(node) = local_node.or_else(find_node) else {
        return Launch::direct(resolved);
    };
    Launch {
        program: node,
        args: vec![script.into_os_string()],
    }
}

#[cfg(windows)]
pub(crate) fn is_native_binary(path: &Path) -> bool {
    crate::proc::native_binary::is_native_binary(path)
}

#[cfg(not(windows))]
pub(crate) fn is_native_binary(_path: &Path) -> bool {
    false
}

pub(crate) fn resolve(name: &str, env: &[(OsString, OsString)]) -> Option<PathBuf> {
    let dirs: Vec<PathBuf> = env_value(env, "PATH")
        .map(|path| std::env::split_paths(&path).collect())
        .unwrap_or_default();
    let extensions = extensions_of(env_value(env, "PATHEXT").as_deref());
    resolve_in(name, &dirs, &extensions, &is_native_binary)
}

pub(crate) fn plan(name: &str, env: &[(OsString, OsString)]) -> Option<Launch> {
    let resolved = resolve(name, env)?;
    Some(plan_resolved(resolved, &|| resolve("node", env)))
}
