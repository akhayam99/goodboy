use std::path::Path;
use std::sync::OnceLock;

use serde::Deserialize;

const KNOWN_DOCUMENTS: &str = include_str!("known_documents.json");
const STREAM_MARK: char = ':';

const EXECUTABLE_EXTENSIONS: &[&str] = &[
    "app",
    "action",
    "appimage",
    "applescript",
    "bash",
    "bat",
    "bin",
    "cmd",
    "com",
    "command",
    "cpl",
    "csh",
    "desktop",
    "dmg",
    "exe",
    "fileloc",
    "fish",
    "hta",
    "inetloc",
    "jar",
    "ksh",
    "lnk",
    "msi",
    "pif",
    "pkg",
    "ps1",
    "psm1",
    "reg",
    "run",
    "scpt",
    "scptd",
    "scr",
    "sh",
    "terminal",
    "tool",
    "url",
    "vbe",
    "vbs",
    "webloc",
    "workflow",
    "wsf",
    "wsh",
    "zsh",
];

#[derive(Debug, thiserror::Error)]
#[error("executable files are not opened; reveal the file instead")]
pub(crate) struct ExecutableRefused;

#[derive(Deserialize)]
struct KnownDocuments {
    endings: Vec<String>,
}

fn known_endings() -> &'static [String] {
    static ENDINGS: OnceLock<Vec<String>> = OnceLock::new();
    ENDINGS.get_or_init(|| {
        serde_json::from_str::<KnownDocuments>(KNOWN_DOCUMENTS)
            .map(|known| known.endings)
            .expect("known_documents.json is valid")
    })
}

fn ending_of(path: &Path) -> Option<String> {
    path.extension()
        .and_then(|extension| extension.to_str())
        .map(str::to_ascii_lowercase)
}

fn has_executable_extension(path: &Path) -> bool {
    ending_of(path).is_some_and(|ending| EXECUTABLE_EXTENSIONS.contains(&ending.as_str()))
}

fn is_known_document(path: &Path) -> bool {
    let has_stream = path
        .file_name()
        .is_some_and(|name| name.to_string_lossy().contains(STREAM_MARK));
    !has_stream && ending_of(path).is_some_and(|ending| known_endings().contains(&ending))
}

fn can_be_opened_on_windows(path: &Path) -> bool {
    path.is_dir() || is_known_document(path)
}

#[cfg(unix)]
fn has_execute_bit(path: &Path) -> bool {
    use std::os::unix::fs::PermissionsExt;

    std::fs::metadata(path)
        .map(|metadata| metadata.is_file() && metadata.permissions().mode() & 0o111 != 0)
        .unwrap_or(false)
}

#[cfg(not(unix))]
fn has_execute_bit(_path: &Path) -> bool {
    false
}

pub(crate) fn refuse_executable(path: &Path) -> Result<(), ExecutableRefused> {
    refuse_on(path, cfg!(windows))
}

fn refuse_on(path: &Path, is_windows: bool) -> Result<(), ExecutableRefused> {
    let is_unknown_on_windows = is_windows && !can_be_opened_on_windows(path);
    if is_unknown_on_windows || has_executable_extension(path) || has_execute_bit(path) {
        return Err(ExecutableRefused);
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    fn scratch(name: &str) -> std::path::PathBuf {
        let dir = std::env::temp_dir().join(format!(
            "goodboy-open-guard-{name}-{}-{}",
            std::process::id(),
            std::time::SystemTime::now()
                .duration_since(std::time::UNIX_EPOCH)
                .unwrap()
                .as_nanos()
        ));
        std::fs::create_dir_all(&dir).unwrap();
        dir
    }

    #[test]
    fn every_listed_extension_is_refused_in_any_case() {
        for extension in EXECUTABLE_EXTENSIONS {
            let lower = Path::new("/tmp/Report").with_extension(extension);
            let upper = Path::new("/tmp/Report").with_extension(extension.to_ascii_uppercase());
            assert!(refuse_executable(&lower).is_err(), "{extension}");
            assert!(refuse_executable(&upper).is_err(), "{extension}");
        }
    }

    #[test]
    fn a_link_file_is_refused_on_every_system() {
        assert!(refuse_executable(Path::new("/tmp/Report.url")).is_err());
    }

    #[test]
    fn windows_opens_known_documents_and_folders_and_nothing_else() {
        let dir = scratch("windows");
        for name in ["Report.pdf", "NOTES.MD", "chart.png", "budget.xlsx"] {
            assert!(refuse_on(&dir.join(name), true).is_ok(), "{name}");
        }
        assert!(refuse_on(&dir, true).is_ok());
        for name in [
            "rounding.js",
            "rounding.jse",
            "console.msc",
            "help.chm",
            "setup.application",
            "setup.msix",
            "budget.xlsm",
            "refund.py",
            "site.url",
            "disk.iso",
            "notes",
            "notes.txt:rounding.js",
            "rounding.js:notes.txt",
            "rounding.js.",
            "rounding.js ",
        ] {
            assert!(refuse_on(&dir.join(name), true).is_err(), "{name}");
        }
        std::fs::remove_dir_all(dir).unwrap();
    }

    #[test]
    fn a_mac_and_linux_still_open_what_has_no_program_ending() {
        for name in ["rounding.js", "refund.py", "notes", "archive.zip"] {
            assert!(refuse_on(Path::new(name), false).is_ok(), "{name}");
        }
    }

    #[test]
    fn no_known_document_is_a_program() {
        for ending in known_endings() {
            assert!(
                !EXECUTABLE_EXTENSIONS.contains(&ending.as_str()),
                "{ending}"
            );
        }
    }

    #[test]
    fn plain_documents_are_allowed() {
        for name in ["/tmp/Report.md", "/tmp/chart.png", "/tmp/index.html"] {
            assert!(refuse_executable(Path::new(name)).is_ok(), "{name}");
        }
    }

    #[test]
    fn a_folder_named_like_an_app_bundle_is_refused() {
        let dir = scratch("bundle");
        let bundle = dir.join("Northwind.app");
        std::fs::create_dir_all(&bundle).unwrap();
        assert!(refuse_executable(&bundle).is_err());
        std::fs::remove_dir_all(dir).unwrap();
    }

    #[cfg(unix)]
    #[test]
    fn a_file_with_the_execute_bit_is_refused_whatever_its_name() {
        use std::os::unix::fs::PermissionsExt;

        let dir = scratch("exec-bit");
        let file = dir.join("Report.txt");
        std::fs::write(&file, "echo acme").unwrap();
        assert!(refuse_executable(&file).is_ok());
        std::fs::set_permissions(&file, std::fs::Permissions::from_mode(0o755)).unwrap();
        assert!(refuse_executable(&file).is_err());
        std::fs::remove_dir_all(dir).unwrap();
    }
}
