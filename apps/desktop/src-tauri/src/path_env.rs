use std::collections::HashSet;
use std::process::Command;
use std::sync::Mutex;
use std::time::{Duration, Instant};

use crate::proc::probe;
use crate::proc::program::program;

mod cursor_launcher;
mod install_dirs;
mod launch;
mod line_length;
mod npm_launcher;
mod program_search;
#[cfg(windows)]
mod told_by_windows;

#[cfg(test)]
mod launch_tests;

#[cfg(all(test, windows))]
mod windows_tests;

pub(crate) use line_length::TooLong;

struct Slot<T: 'static> {
    value: Option<&'static T>,
    failures: u8,
}

static RESOLVED_PATH: Mutex<Slot<String>> = Mutex::new(Slot {
    value: None,
    failures: 0,
});
static RESOLVED_ENV: Mutex<Slot<Vec<(String, String)>>> = Mutex::new(Slot {
    value: None,
    failures: 0,
});

const PROBE_TIMEOUT: Duration = Duration::from_secs(3);
const MAX_PROBE_FAILURES: u8 = 3;
#[cfg(windows)]
const BETWEEN_LOOKS: Duration = Duration::from_secs(3);

fn resolve<T: 'static>(slot: &Mutex<Slot<T>>, compute: impl FnOnce() -> (T, bool)) -> &'static T {
    let mut guard = slot.lock().unwrap_or_else(|poisoned| poisoned.into_inner());
    if let Some(value) = guard.value {
        return value;
    }
    let (value, is_complete) = compute();
    let leaked: &'static T = Box::leak(Box::new(value));
    if is_complete {
        guard.value = Some(leaked);
        return leaked;
    }
    guard.failures += 1;
    if guard.failures >= MAX_PROBE_FAILURES {
        guard.value = Some(leaked);
    }
    leaked
}

pub fn resolved_path() -> &'static str {
    resolve(&RESOLVED_PATH, compute_path).as_str()
}

#[cfg(not(windows))]
pub(crate) fn look_again() {}

#[cfg(windows)]
pub(crate) fn look_again() {
    let (fresh, _) = compute_path();
    let mut slot = RESOLVED_PATH
        .lock()
        .unwrap_or_else(|poisoned| poisoned.into_inner());
    if slot.value.is_some_and(|known| *known == fresh) {
        return;
    }
    slot.value = Some(Box::leak(Box::new(fresh)));
}

#[cfg(windows)]
fn is_time_to_look_again() -> bool {
    static LAST_LOOK: Mutex<Option<Instant>> = Mutex::new(None);
    let mut last = LAST_LOOK
        .lock()
        .unwrap_or_else(|poisoned| poisoned.into_inner());
    if last.is_some_and(|at| at.elapsed() < BETWEEN_LOOKS) {
        return false;
    }
    *last = Some(Instant::now());
    true
}

#[cfg(windows)]
fn on_the_path<T>(
    find: impl Fn(&[(std::ffi::OsString, std::ffi::OsString)]) -> Option<T>,
) -> Option<T> {
    let found = find(&child_env(resolved_path()));
    if found.is_some() || !is_time_to_look_again() {
        return found;
    }
    look_again();
    find(&child_env(resolved_path()))
}

pub fn command(binary: &str) -> Command {
    let mut cmd = program_command(binary);
    cmd.env("PATH", resolved_path());
    add_windows_rules(&mut cmd);
    crate::providers::one_shell::hold_one_shell(&mut cmd, binary);
    cmd
}

#[cfg(not(windows))]
fn program_command(binary: &str) -> Command {
    program(binary)
}

#[cfg(windows)]
fn program_command(binary: &str) -> Command {
    let Some(planned) = on_the_path(|env| launch::plan(binary, env)) else {
        return program(binary);
    };
    let mut cmd = program(&planned.program);
    cmd.args(planned.args);
    cmd
}

pub(crate) fn is_from_npm(program: &std::path::Path) -> bool {
    let behind = match launch::is_batch(program) {
        true => npm_launcher::script_behind(program),
        false => std::fs::canonicalize(program).ok(),
    };
    behind.is_some_and(|real| {
        real.components()
            .any(|part| part.as_os_str().eq_ignore_ascii_case("node_modules"))
    })
}

#[cfg(windows)]
pub(crate) fn system32() -> std::path::PathBuf {
    let root = std::env::var_os("SystemRoot").unwrap_or_else(|| r"C:\Windows".into());
    std::path::PathBuf::from(root).join("System32")
}

#[cfg(windows)]
fn child_env(path: &str) -> Vec<(std::ffi::OsString, std::ffi::OsString)> {
    let mut env = vec![("PATH".into(), path.into())];
    if let Some(pathext) = std::env::var_os("PATHEXT") {
        env.push(("PATHEXT".into(), pathext));
    }
    env
}

#[cfg(windows)]
const GIT_BASH_ENV: &str = "CLAUDE_CODE_GIT_BASH_PATH";

#[cfg(windows)]
fn has_own_git_bash() -> bool {
    std::env::var_os(GIT_BASH_ENV).is_some_and(|path| std::path::Path::new(&path).is_file())
}

#[cfg(windows)]
pub(crate) fn has_git_bash() -> bool {
    has_own_git_bash() || crate::windows_shell::git_bash().is_some()
}

#[cfg(not(windows))]
pub(crate) fn has_git_bash() -> bool {
    false
}

#[cfg(windows)]
fn git_bash_env() -> Option<(&'static str, std::path::PathBuf)> {
    if has_own_git_bash() {
        return None;
    }
    crate::windows_shell::git_bash().map(|bash| (GIT_BASH_ENV, bash))
}

#[cfg(windows)]
fn add_windows_rules(command: &mut Command) {
    if let Some((key, value)) = git_bash_env() {
        command.env(key, value);
    }
    command.env("NoDefaultCurrentDirectoryInExePath", "1");
    let long_paths = ("core.longpaths".to_string(), "true".to_string());
    crate::proc::git_env::append_git_config(command, &[long_paths]);
}

#[cfg(not(windows))]
fn add_windows_rules(_command: &mut Command) {}

#[cfg(windows)]
pub(crate) fn refuse_risky_batch_call(command: &Command) -> std::io::Result<()> {
    let program = std::path::Path::new(command.get_program());
    if !launch::is_batch(program) {
        return Ok(());
    }
    if cursor_launcher::is_cursor_launcher(program) {
        return Err(std::io::Error::new(
            std::io::ErrorKind::Unsupported,
            cursor_launcher::UNKNOWN_SHAPE,
        ));
    }
    let Some(arg) = launch::refused_batch_arg(command.get_args()) else {
        return Ok(());
    };
    Err(std::io::Error::new(
        std::io::ErrorKind::InvalidInput,
        format!("a batch file cannot take the argument {arg:?}; pass it over stdin"),
    ))
}

#[cfg(windows)]
pub(crate) fn refuse_too_long_a_line(command: &Command) -> std::io::Result<()> {
    let Some(found) = line_length::too_long(command) else {
        return Ok(());
    };
    Err(std::io::Error::new(
        std::io::ErrorKind::ArgumentListTooLong,
        found,
    ))
}

pub fn home_dir() -> Option<std::path::PathBuf> {
    if cfg!(windows) {
        return install_dirs::windows_home(&|name| std::env::var(name).ok());
    }
    std::env::var("HOME").ok().map(std::path::PathBuf::from)
}

#[cfg(not(windows))]
pub(crate) fn prepare_pty(_command: &mut portable_pty::CommandBuilder) -> Result<(), String> {
    Ok(())
}

#[cfg(windows)]
pub(crate) fn prepare_pty(command: &mut portable_pty::CommandBuilder) -> Result<(), String> {
    if let Some(cwd) = command.get_cwd() {
        if !std::path::Path::new(cwd).is_dir() {
            return Err(format!(
                "The folder {} does not exist",
                std::path::Path::new(cwd).display()
            ));
        }
    }
    let path = command
        .get_env("PATH")
        .map(|value| value.to_string_lossy().into_owned())
        .unwrap_or_else(|| resolved_path().to_string());
    command.env("PATH", &path);
    if let Some((key, value)) = git_bash_env() {
        if command.get_env(key).is_none() {
            command.env(key, value);
        }
    }
    let mut env = child_env(&path);
    if let Some(pathext) = command.get_env("PATHEXT") {
        env.push(("PATHEXT".into(), pathext.to_os_string()));
    }
    let program = command
        .get_argv()
        .first()
        .map(|value| value.to_string_lossy().into_owned())
        .unwrap_or_default();
    let planned = launch::plan(&program, &env)
        .ok_or_else(|| format!("{program} was not found on the PATH"))?;
    if launch::is_batch(&planned.program) {
        return Err(format!(
            "{} is a batch file and cannot run in a terminal",
            planned.program.display()
        ));
    }
    apply_launch(command, planned);
    Ok(())
}

#[cfg_attr(not(any(windows, test)), allow(dead_code))]
fn apply_launch(command: &mut portable_pty::CommandBuilder, planned: launch::Launch) {
    let argv = command.get_argv_mut();
    let rest: Vec<std::ffi::OsString> = argv.iter().skip(1).cloned().collect();
    argv.clear();
    argv.push(planned.program.into_os_string());
    argv.extend(planned.args);
    argv.extend(rest);
}

pub fn which(binary: &str) -> Option<String> {
    if cfg!(windows) {
        return which_windows(binary);
    }
    if binary.contains('/') {
        return Some(binary.to_string());
    }
    std::env::split_paths(resolved_path())
        .map(|dir| dir.join(binary))
        .find(|candidate| is_executable_file(candidate))
        .map(|found| found.to_string_lossy().into_owned())
}

#[cfg(windows)]
fn which_windows(binary: &str) -> Option<String> {
    on_the_path(|env| program_search::resolve(binary, env))
        .map(|found| found.to_string_lossy().into_owned())
}

#[cfg(not(windows))]
fn which_windows(_binary: &str) -> Option<String> {
    None
}

#[cfg(unix)]
fn is_executable_file(path: &std::path::Path) -> bool {
    use std::os::unix::fs::PermissionsExt;
    std::fs::metadata(path)
        .map(|meta| meta.is_file() && meta.permissions().mode() & 0o111 != 0)
        .unwrap_or(false)
}

#[cfg(not(unix))]
fn is_executable_file(path: &std::path::Path) -> bool {
    path.is_file()
}

pub fn resolved_env() -> &'static [(String, String)] {
    resolve(&RESOLVED_ENV, compute_env).as_slice()
}

pub fn command_with_login_env(binary: &str) -> Command {
    let mut cmd = program_command(binary);
    for (key, value) in resolved_env() {
        cmd.env(key, value);
    }
    cmd.env("PATH", resolved_path());
    add_windows_rules(&mut cmd);
    cmd
}

pub fn login_shell() -> String {
    if let Ok(shell) = std::env::var("SHELL") {
        let shell = shell.trim();
        if !shell.is_empty() && std::path::Path::new(shell).exists() {
            return shell.to_string();
        }
    }
    for candidate in shell_candidates() {
        if std::path::Path::new(candidate).exists() {
            return (*candidate).to_string();
        }
    }
    "/bin/sh".to_string()
}

#[cfg(not(windows))]
fn compute_path() -> (String, bool) {
    let inherited = std::env::var("PATH").unwrap_or_default();
    let (shell, npm_bin) = probe_login_shell();
    let is_complete = shell.is_some();
    let shell = shell.unwrap_or_default();
    let npm_bin = npm_bin.unwrap_or_default();
    let common = common_install_paths();
    let sources = [shell, inherited, npm_bin, common].map(std::ffi::OsString::from);
    (merge_path_sources(&sources), is_complete)
}

#[cfg(windows)]
fn compute_path() -> (String, bool) {
    let inherited = std::env::var_os("PATH").unwrap_or_default();
    let [computer, person] = told_by_windows::paths();
    let lookup = |name: &str| std::env::var(name).ok();
    let static_dirs = install_dirs::windows_install_dirs(&lookup, None);
    let search =
        std::env::join_paths(std::env::split_paths(&inherited).chain(static_dirs.iter().cloned()))
            .unwrap_or_else(|_| inherited.clone());
    let prefix = install_dirs::npm_prefix(&search);
    let extra: Vec<std::path::PathBuf> = install_dirs::windows_install_dirs(&lookup, prefix)
        .into_iter()
        .filter(|dir| dir.is_dir())
        .collect();
    let extra = std::env::join_paths(extra).unwrap_or_default();
    (
        merge_path_sources(&[inherited, computer, person, extra]),
        true,
    )
}

fn path_key(segment: &str) -> String {
    if cfg!(windows) {
        return segment.trim_end_matches(['\\', '/']).to_lowercase();
    }
    segment.to_string()
}

fn merge_path_sources(sources: &[std::ffi::OsString]) -> String {
    let mut parts: Vec<String> = Vec::new();
    let mut seen: HashSet<String> = HashSet::new();
    for source in sources {
        for segment in std::env::split_paths(source) {
            let segment = segment.to_string_lossy();
            let segment = segment.trim();
            if segment.is_empty() || std::env::join_paths([segment]).is_err() {
                continue;
            }
            if seen.insert(path_key(segment)) {
                parts.push(segment.to_string());
            }
        }
    }
    std::env::join_paths(&parts)
        .map(|joined| joined.to_string_lossy().into_owned())
        .unwrap_or_default()
}

#[cfg(target_os = "macos")]
fn shell_candidates() -> &'static [&'static str] {
    &["/bin/zsh", "/bin/bash", "/bin/sh"]
}

#[cfg(target_os = "linux")]
fn shell_candidates() -> &'static [&'static str] {
    &["/bin/bash", "/bin/zsh", "/bin/sh"]
}

#[cfg(target_os = "windows")]
fn shell_candidates() -> &'static [&'static str] {
    &[]
}

#[cfg(not(any(target_os = "macos", target_os = "linux", target_os = "windows")))]
fn shell_candidates() -> &'static [&'static str] {
    &[]
}

#[cfg_attr(windows, allow(dead_code))]
const SHELL_PROBE_SCRIPT: &str =
    "printf 'GBPATH:%s\\n' \"$PATH\"; printf 'GBNPM:%s\\n' \"$(npm prefix -g 2>/dev/null)\"";

fn login_flag(sh: &str) -> &'static str {
    if sh == "/bin/sh" {
        return "-lc";
    }
    "-ilc"
}

#[cfg_attr(windows, allow(dead_code))]
fn probe_login_shell() -> (Option<String>, Option<String>) {
    for sh in shell_candidates() {
        if !std::path::Path::new(sh).exists() {
            continue;
        }
        if let Some(out) = run_with_timeout(sh, &[login_flag(sh), SHELL_PROBE_SCRIPT]) {
            let (path, prefix) = parse_shell_probe(&out);
            if path.is_none() {
                continue;
            }
            let npm_bin = prefix
                .map(|p| format!("{p}/bin"))
                .filter(|bin| std::path::Path::new(bin).is_dir());
            return (path, npm_bin);
        }
    }
    (None, None)
}

#[cfg_attr(windows, allow(dead_code))]
fn parse_shell_probe(out: &str) -> (Option<String>, Option<String>) {
    let mut path = None;
    let mut prefix = None;
    for line in out.lines() {
        if let Some(rest) = line.strip_prefix("GBPATH:") {
            let value = rest.trim();
            if !value.is_empty() {
                path = Some(value.to_string());
            }
            continue;
        }
        if let Some(rest) = line.strip_prefix("GBNPM:") {
            let value = rest.trim();
            if !value.is_empty() {
                prefix = Some(value.to_string());
            }
        }
    }
    (path, prefix)
}

fn compute_env() -> (Vec<(String, String)>, bool) {
    if cfg!(windows) {
        return (Vec::new(), true);
    }
    let raw = probe_login_shell_env();
    let is_complete = raw.is_some();
    (parse_env(&raw.unwrap_or_default()), is_complete)
}

fn parse_env(raw: &str) -> Vec<(String, String)> {
    let mut out: Vec<(String, String)> = Vec::new();
    let mut seen: HashSet<String> = HashSet::new();
    for line in raw.lines() {
        let Some((key, value)) = line.split_once('=') else {
            continue;
        };
        let key = key.trim();
        if key.is_empty() || key.contains(char::is_whitespace) {
            continue;
        }
        if seen.insert(key.to_string()) {
            out.push((key.to_string(), value.to_string()));
        }
    }
    out
}

fn probe_login_shell_env() -> Option<String> {
    for sh in shell_candidates() {
        if !std::path::Path::new(sh).exists() {
            continue;
        }
        if let Some(out) = run_with_timeout(sh, &[login_flag(sh), "env"]) {
            let trimmed = out.trim();
            if !trimmed.is_empty() {
                return Some(trimmed.to_string());
            }
        }
    }
    None
}

fn run_with_timeout(bin: &str, args: &[&str]) -> Option<String> {
    let mut command = program(bin);
    command.args(args);
    let started = Instant::now();
    let result = probe::run_in_session(command, Instant::now() + PROBE_TIMEOUT);
    let millis = started.elapsed().as_millis();
    let Ok(out) = result else {
        log::info!("[path] login shell {bin} failed to start after {millis}ms");
        return None;
    };
    if out.timed_out {
        log::info!("[path] login shell {bin} timed out after {millis}ms");
        return None;
    }
    if out.code != Some(0) {
        log::info!(
            "[path] login shell {bin} exited {:?} after {millis}ms",
            out.code
        );
        return None;
    }
    log::info!("[path] login shell {bin} answered in {millis}ms");
    Some(out.stdout)
}

#[cfg_attr(windows, allow(dead_code))]
fn common_install_paths() -> String {
    common_install_paths_for(&std::env::var("HOME").unwrap_or_default())
}

#[cfg_attr(windows, allow(dead_code))]
fn node_version_key(name: &str) -> Vec<u64> {
    name.trim_start_matches('v')
        .split('.')
        .map(|part| part.parse::<u64>().unwrap_or(0))
        .collect()
}

#[cfg_attr(windows, allow(dead_code))]
fn nvm_bin_dirs(home: &str) -> Vec<String> {
    let root = std::path::Path::new(home).join(".nvm/versions/node");
    let Ok(entries) = std::fs::read_dir(&root) else {
        return Vec::new();
    };
    let mut versions: Vec<String> = entries
        .flatten()
        .filter(|entry| entry.path().join("bin").is_dir())
        .map(|entry| entry.file_name().to_string_lossy().into_owned())
        .collect();
    versions.sort_by_key(|name| std::cmp::Reverse(node_version_key(name)));
    versions
        .into_iter()
        .map(|name| root.join(name).join("bin").to_string_lossy().into_owned())
        .collect()
}

#[cfg_attr(windows, allow(dead_code))]
fn common_install_paths_for(home: &str) -> String {
    let mut parts: Vec<String> = vec![
        "/opt/homebrew/bin".into(),
        "/opt/homebrew/sbin".into(),
        "/usr/local/bin".into(),
        "/usr/local/sbin".into(),
        "/usr/bin".into(),
        "/bin".into(),
        "/usr/sbin".into(),
        "/sbin".into(),
    ];
    if !home.is_empty() {
        for sub in &[
            "/.bun/bin",
            "/.cargo/bin",
            "/.local/bin",
            "/.opencode/bin",
            "/.deno/bin",
            "/.volta/bin",
            "/.npm-global/bin",
            "/.asdf/shims",
            "/.local/share/mise/shims",
        ] {
            parts.push(format!("{}{}", home, sub));
        }
        parts.extend(nvm_bin_dirs(home));
    }
    parts.join(":")
}

#[cfg(test)]
mod tests {
    use super::*;

    #[cfg(unix)]
    #[test]
    fn which_finds_the_first_executable_on_the_resolved_path() {
        let found = which("sh").expect("sh is on every unix PATH");
        assert!(found.ends_with("/sh"), "got: {}", found);
        assert_eq!(
            which("/opt/custom/claude").as_deref(),
            Some("/opt/custom/claude")
        );
        assert_eq!(which("goodboy-no-such-binary"), None);
    }

    #[cfg(unix)]
    #[test]
    fn resolved_path_is_non_empty_and_contains_bin() {
        let p = resolved_path();
        assert!(!p.is_empty(), "resolved PATH must not be empty");
        assert!(
            p.split(':').any(|seg| seg == "/bin"),
            "resolved PATH should include /bin, got: {}",
            p
        );
    }

    #[test]
    fn command_inherits_resolved_path() {
        let cmd = command("true");
        let env = cmd
            .get_envs()
            .find(|(k, _)| *k == std::ffi::OsStr::new("PATH"));
        assert!(env.is_some(), "command must set PATH env var");
        let (_, val) = env.unwrap();
        assert!(val.is_some());
        assert_eq!(val.unwrap(), std::ffi::OsStr::new(resolved_path()));
    }

    #[test]
    fn compute_path_dedups_segments() {
        let (merged, _) = compute_path();
        let mut unique = HashSet::new();
        for s in std::env::split_paths(&merged) {
            assert!(
                unique.insert(path_key(&s.to_string_lossy())),
                "duplicate segment in resolved PATH: {}",
                s.display()
            );
        }
    }

    #[test]
    fn parse_env_keeps_first_value_and_skips_malformed() {
        let raw =
            "PATH=/usr/bin\nGITHUB_PACKAGES_TOKEN=abc=123\nNOEQUALS\n bad key=x\nPATH=/override\n";
        let env = parse_env(raw);
        assert_eq!(
            env.iter()
                .find(|(k, _)| k == "GITHUB_PACKAGES_TOKEN")
                .map(|(_, v)| v.as_str()),
            Some("abc=123")
        );
        assert!(env.iter().all(|(k, _)| k != "NOEQUALS"));
        assert!(env.iter().all(|(k, _)| !k.contains(' ')));
        assert_eq!(
            env.iter().filter(|(k, _)| k == "PATH").count(),
            1,
            "duplicate keys collapse to the first occurrence"
        );
    }

    #[test]
    fn parse_shell_probe_extracts_path_and_npm_prefix_ignoring_noise() {
        let raw = "welcome from .zshrc\nGBPATH:/opt/homebrew/bin:/usr/bin\nGBNPM:/Users/x/.nvm/versions/node/v20/bin/..\n";
        let (path, prefix) = parse_shell_probe(raw);
        assert_eq!(path.as_deref(), Some("/opt/homebrew/bin:/usr/bin"));
        assert_eq!(
            prefix.as_deref(),
            Some("/Users/x/.nvm/versions/node/v20/bin/..")
        );
    }

    #[test]
    fn parse_shell_probe_drops_empty_npm_prefix() {
        let raw = "GBPATH:/usr/bin\nGBNPM:\n";
        let (path, prefix) = parse_shell_probe(raw);
        assert_eq!(path.as_deref(), Some("/usr/bin"));
        assert_eq!(prefix, None);
    }

    #[test]
    fn command_with_login_env_sets_path() {
        let cmd = command_with_login_env("true");
        let env = cmd
            .get_envs()
            .find(|(k, _)| *k == std::ffi::OsStr::new("PATH"));
        assert!(env.is_some(), "command must set PATH env var");
        let (_, val) = env.unwrap();
        assert_eq!(val, Some(std::ffi::OsStr::new(resolved_path())));
    }

    #[cfg(unix)]
    fn temp_home(tag: &str) -> std::path::PathBuf {
        let home =
            std::env::temp_dir().join(format!("goodboy-path-env-{}-{}", std::process::id(), tag));
        let _ = std::fs::remove_dir_all(&home);
        std::fs::create_dir_all(&home).expect("create the temp home");
        home
    }

    #[cfg(unix)]
    fn install_binary(dir: &std::path::Path, name: &str) {
        use std::os::unix::fs::PermissionsExt;
        std::fs::create_dir_all(dir).expect("create the bin dir");
        let file = dir.join(name);
        std::fs::write(&file, "#!/bin/sh\n").expect("write the binary");
        std::fs::set_permissions(&file, std::fs::Permissions::from_mode(0o755))
            .expect("make it executable");
    }

    #[cfg(unix)]
    fn finds_in(paths: &str, binary: &str) -> Option<String> {
        std::env::split_paths(paths)
            .map(|dir| dir.join(binary))
            .find(|candidate| is_executable_file(candidate))
            .map(|found| found.to_string_lossy().into_owned())
    }

    #[cfg(unix)]
    #[test]
    fn the_static_list_finds_a_binary_installed_under_nvm() {
        let home = temp_home("nvm");
        install_binary(
            &home.join(".nvm/versions/node/v22.0.0/bin"),
            "goodboy-nvm-cli",
        );

        let paths = common_install_paths_for(&home.to_string_lossy());

        let found =
            finds_in(&paths, "goodboy-nvm-cli").expect("the binary must be on the static list");
        assert!(found.contains(".nvm/versions/node/v22.0.0/bin"));
        let _ = std::fs::remove_dir_all(&home);
    }

    #[cfg(unix)]
    #[test]
    fn the_newest_nvm_node_comes_first() {
        let home = temp_home("nvm-order");
        for version in ["v20.9.0", "v22.0.0", "v9.11.2", "v22.10.1"] {
            install_binary(
                &home.join(".nvm/versions/node").join(version).join("bin"),
                "goodboy-nvm-cli",
            );
        }

        let paths = common_install_paths_for(&home.to_string_lossy());

        let found =
            finds_in(&paths, "goodboy-nvm-cli").expect("the binary must be on the static list");
        assert!(found.contains("v22.10.1"), "got: {found}");
        let _ = std::fs::remove_dir_all(&home);
    }

    #[cfg(unix)]
    #[test]
    fn the_static_list_carries_the_asdf_and_mise_shims() {
        let home = temp_home("shims");
        install_binary(&home.join(".asdf/shims"), "goodboy-shim-a");
        install_binary(&home.join(".local/share/mise/shims"), "goodboy-shim-b");

        let paths = common_install_paths_for(&home.to_string_lossy());

        assert!(finds_in(&paths, "goodboy-shim-a").is_some());
        assert!(finds_in(&paths, "goodboy-shim-b").is_some());
        let _ = std::fs::remove_dir_all(&home);
    }

    #[cfg(unix)]
    fn colon_merge(sources: &[&str]) -> String {
        let mut parts: Vec<String> = Vec::new();
        let mut seen: HashSet<String> = HashSet::new();
        for source in sources {
            for segment in source.split(':') {
                let segment = segment.trim();
                if !segment.is_empty() && seen.insert(segment.to_string()) {
                    parts.push(segment.to_string());
                }
            }
        }
        parts.join(":")
    }

    #[cfg(unix)]
    #[test]
    fn the_unix_path_merge_matches_the_colon_split_it_replaced() {
        let cases: [[&str; 4]; 5] = [
            [
                "/opt/homebrew/bin:/usr/bin",
                "/usr/bin:/bin",
                "",
                "/usr/local/bin:/bin",
            ],
            ["::/a::/b:", " /c : /a ", "/d", ""],
            ["", "", "", ""],
            [
                "/Users/acme/My Tools/bin:/x",
                "/x:/y",
                "/Users/acme/.nvm/versions/node/v22.0.0/bin",
                "/x",
            ],
            ["/a/", "/a", "/A", "/a/"],
        ];
        for case in cases {
            let sources = case.map(std::ffi::OsString::from);
            assert_eq!(merge_path_sources(&sources), colon_merge(&case), "{case:?}");
        }
        let (merged, _) = compute_path();
        let inherited = std::env::var("PATH").unwrap_or_default();
        for segment in inherited
            .split(':')
            .map(str::trim)
            .filter(|s| !s.is_empty())
        {
            assert!(
                merged.split(':').any(|part| part == segment),
                "inherited {segment} kept"
            );
        }
    }

    #[test]
    fn a_planned_launch_replaces_only_the_program_of_a_pty_command() {
        let mut command = portable_pty::CommandBuilder::new("gemini");
        command.arg("--model");
        command.arg("pro");
        apply_launch(
            &mut command,
            launch::Launch {
                program: std::path::PathBuf::from("node"),
                args: vec!["cli.js".into()],
            },
        );
        let argv: Vec<String> = command
            .get_argv()
            .iter()
            .map(|arg| arg.to_string_lossy().into_owned())
            .collect();
        assert_eq!(argv, ["node", "cli.js", "--model", "pro"]);
    }

    #[cfg(unix)]
    #[test]
    fn a_unix_pty_spawn_keeps_its_bare_program_and_missing_cwd_behavior() {
        let mut command = portable_pty::CommandBuilder::new("sh");
        command.cwd("/goodboy/no/such/folder");
        assert!(prepare_pty(&mut command).is_ok());
        assert_eq!(command.get_argv()[0], std::ffi::OsString::from("sh"));
    }

    #[test]
    fn a_failed_probe_is_retried_and_then_cached_after_three_tries() {
        let slot: Mutex<Slot<u32>> = Mutex::new(Slot {
            value: None,
            failures: 0,
        });
        let mut calls = 0;

        for _ in 0..6 {
            resolve(&slot, || {
                calls += 1;
                (calls, false)
            });
        }

        assert_eq!(calls, 3);
    }

    #[test]
    fn a_successful_probe_is_cached_at_once() {
        let slot: Mutex<Slot<u32>> = Mutex::new(Slot {
            value: None,
            failures: 0,
        });
        let mut calls = 0;

        for _ in 0..4 {
            resolve(&slot, || {
                calls += 1;
                (calls, true)
            });
        }

        assert_eq!(calls, 1);
    }

    #[test]
    fn a_failed_probe_value_is_replaced_by_the_next_successful_one() {
        let slot: Mutex<Slot<u32>> = Mutex::new(Slot {
            value: None,
            failures: 0,
        });

        let first = *resolve(&slot, || (1, false));
        let second = *resolve(&slot, || (2, true));
        let third = *resolve(&slot, || (3, true));

        assert_eq!((first, second, third), (1, 2, 2));
    }
}
