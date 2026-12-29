use std::ffi::{OsStr, OsString};
use std::path::{Path, PathBuf};
use std::process::Command;
use std::sync::OnceLock;

static PROGRAM: OnceLock<Option<PathBuf>> = OnceLock::new();

pub(crate) fn exe_path() -> Option<&'static Path> {
    PROGRAM
        .get_or_init(|| program_of(&std::env::current_exe().ok()?))
        .as_deref()
}

#[cfg(not(windows))]
fn program_of(app: &Path) -> Option<PathBuf> {
    Some(app.to_path_buf())
}

#[cfg(windows)]
fn program_of(app: &Path) -> Option<PathBuf> {
    const NAME: &str = "goodboy.exe";
    const FOLDER: &str = "bin";

    let beside = app.parent()?;
    let installed = beside.join(FOLDER).join(NAME);
    if installed.is_file() {
        return Some(installed);
    }
    let built = beside.join(NAME);
    (cfg!(debug_assertions) && built.is_file()).then_some(built)
}

#[cfg_attr(not(any(windows, test)), allow(dead_code))]
pub(super) fn path_led_by(folder: &Path, path: &OsStr) -> OsString {
    let others = std::env::split_paths(path).filter(|other| other != folder);
    std::env::join_paths(std::iter::once(folder.to_path_buf()).chain(others))
        .unwrap_or_else(|_| path.to_os_string())
}

#[cfg(windows)]
pub(crate) fn path_with_program(path: &OsStr) -> OsString {
    match exe_path().and_then(Path::parent) {
        Some(folder) => path_led_by(folder, path),
        None => path.to_os_string(),
    }
}

#[cfg(not(windows))]
pub(crate) fn path_with_program(path: &OsStr) -> OsString {
    path.to_os_string()
}

#[cfg(windows)]
pub(crate) fn lead_path_with_program(command: &mut Command) {
    let own = command
        .get_envs()
        .find(|(name, _)| name.eq_ignore_ascii_case("PATH"))
        .and_then(|(_, value)| value.map(OsStr::to_os_string));
    let path = own.or_else(|| std::env::var_os("PATH")).unwrap_or_default();
    command.env("PATH", path_with_program(&path));
}

#[cfg(not(windows))]
pub(crate) fn lead_path_with_program(_command: &mut Command) {}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_folder_of_the_program_leads_the_path_once() {
        let folder = std::env::temp_dir().join("Goodboy è qui").join("bin");
        let other = std::env::temp_dir().join("tools");
        let before = std::env::join_paths([&other, &folder]).expect("a path");

        let path = path_led_by(&folder, &before);

        let parts: Vec<PathBuf> = std::env::split_paths(&path).collect();
        assert_eq!(parts, [folder, other]);
    }

    #[cfg(not(windows))]
    #[test]
    fn on_macos_and_linux_no_path_changes() {
        let mut command = crate::proc::program::program("true");

        lead_path_with_program(&mut command);

        assert_eq!(command.get_envs().count(), 0);
        assert_eq!(path_with_program(OsStr::new("/usr/bin")), "/usr/bin");
    }

    #[cfg(windows)]
    #[test]
    fn on_windows_the_program_in_its_own_folder_answers_and_never_the_app() {
        let root = std::env::temp_dir().join(format!("goodboy-bin-{}", crate::util::uuid_v4()));
        let app = root.join("goodboy-desktop.exe");
        let program = root.join("bin").join("goodboy.exe");
        std::fs::create_dir_all(root.join("bin")).expect("a folder");
        std::fs::write(&app, b"").expect("an app");
        assert_eq!(program_of(&app), None);

        std::fs::write(&program, b"").expect("a program");

        assert_eq!(program_of(&app), Some(program));
        std::fs::remove_dir_all(root).expect("clean up");
    }
}
