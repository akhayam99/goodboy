#![cfg_attr(not(windows), allow(dead_code))]

use std::ffi::{OsStr, OsString};
use std::path::{Path, PathBuf};

const USUAL_EXTENSIONS: &str = ".COM;.EXE;.BAT;.CMD";

pub(crate) fn env_value(env: &[(OsString, OsString)], wanted: &str) -> Option<OsString> {
    let (_, value) = env
        .iter()
        .rfind(|(name, _)| name.eq_ignore_ascii_case(wanted))?;
    Some(value.clone())
}

pub(crate) fn extensions_of(pathext: Option<&OsStr>) -> Vec<String> {
    let told = pathext.map(OsStr::to_string_lossy).unwrap_or_default();
    let list = match told.trim() {
        "" => USUAL_EXTENSIONS,
        list => list,
    };
    let mut extensions = Vec::new();
    for extension in list.split(';').map(|one| one.trim().to_ascii_lowercase()) {
        let is_extension = extension.len() > 1 && extension.starts_with('.');
        if is_extension && !extensions.contains(&extension) {
            extensions.push(extension);
        }
    }
    extensions
}

struct Wanted<'a> {
    name: &'a str,
    extensions: &'a [String],
    is_native: &'a dyn Fn(&Path) -> bool,
}

impl Wanted<'_> {
    fn has_its_extension(&self) -> bool {
        let name = self.name.to_ascii_lowercase();
        self.extensions
            .iter()
            .any(|extension| name.ends_with(extension.as_str()))
    }

    fn bare_in(&self, folder: &Path) -> Option<PathBuf> {
        Some(folder.join(self.name)).filter(|path| path.is_file())
    }

    fn found_in(&self, folder: &Path) -> Option<PathBuf> {
        if self.has_its_extension() {
            return self.bare_in(folder);
        }
        self.extensions
            .iter()
            .map(|extension| folder.join(format!("{}{extension}", self.name)))
            .find(|path| path.is_file())
            .or_else(|| self.bare_in(folder).filter(|path| (self.is_native)(path)))
    }
}

fn names_a_folder(name: &str) -> bool {
    name.contains(['/', '\\']) || Path::new(name).is_absolute()
}

pub(crate) fn resolve_in(
    name: &str,
    folders: &[PathBuf],
    extensions: &[String],
    is_native: &dyn Fn(&Path) -> bool,
) -> Option<PathBuf> {
    let name = name.trim();
    if name.is_empty() {
        return None;
    }
    let wanted = |name| Wanted {
        name,
        extensions,
        is_native,
    };
    if names_a_folder(name) {
        let path = Path::new(name);
        return wanted(path.file_name()?.to_str()?).found_in(path.parent()?);
    }
    let wanted = wanted(name);
    folders
        .iter()
        .filter(|folder| !folder.as_os_str().is_empty())
        .find_map(|folder| wanted.found_in(folder))
}

#[cfg(windows)]
use crate::proc::native_binary::is_native_binary;

#[cfg(not(windows))]
fn is_native_binary(_path: &Path) -> bool {
    false
}

pub(crate) fn resolve(name: &str, env: &[(OsString, OsString)]) -> Option<PathBuf> {
    let path = env_value(env, "PATH").unwrap_or_default();
    let folders: Vec<PathBuf> = std::env::split_paths(&path).collect();
    let extensions = extensions_of(env_value(env, "PATHEXT").as_deref());
    resolve_in(name, &folders, &extensions, &is_native_binary)
}
