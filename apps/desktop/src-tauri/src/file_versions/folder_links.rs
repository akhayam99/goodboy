use std::fs;
use std::io;
use std::path::{Path, PathBuf};

use super::folder_store::{copy_file_into, remove_if_present};
use super::FileVersionsError;

pub(super) fn is_link(path: &Path) -> bool {
    fs::symlink_metadata(path).is_ok_and(|found| found.file_type().is_symlink())
}

pub(super) fn target_of(link: &Path) -> Result<String, FileVersionsError> {
    let target = fs::read_link(link)?;
    target
        .to_str()
        .map(str::to_string)
        .ok_or_else(|| io::Error::from(io::ErrorKind::InvalidData).into())
}

pub(super) fn remove_entry(path: &Path) -> Result<(), FileVersionsError> {
    if !is_link(path) {
        return remove_if_present(path);
    }
    fs::remove_file(path).or_else(|_| fs::remove_dir(path))?;
    Ok(())
}

#[cfg(unix)]
fn make_link(target: &str, link: &Path) -> io::Result<()> {
    std::os::unix::fs::symlink(target, link)
}

#[cfg(windows)]
fn make_link(target: &str, link: &Path) -> io::Result<()> {
    let target = Path::new(target);
    let leads_to = link.parent().unwrap_or(link).join(target);
    if leads_to.is_dir() {
        return crate::util::dir_link::link_dir(&leads_to, target, link);
    }
    std::os::windows::fs::symlink_file(target, link)
}

fn set_aside(path: &Path) -> Result<Option<PathBuf>, FileVersionsError> {
    if fs::symlink_metadata(path).is_err() {
        return Ok(None);
    }
    let aside = path.with_file_name(format!(".gb-{}.tmp", crate::util::uuid_v4()));
    crate::proc::rename::replace(path, &aside)?;
    Ok(Some(aside))
}

fn put_in_place_of(
    target: &Path,
    put: impl FnOnce() -> Result<(), FileVersionsError>,
) -> Result<(), FileVersionsError> {
    let aside = set_aside(target)?;
    let done = put();
    let Some(aside) = aside else {
        return done;
    };
    if done.is_err() {
        crate::logging::note_failure(
            "the entry an undo set aside",
            crate::proc::rename::replace(&aside, target),
        );
        return done;
    }
    remove_entry(&aside)
}

pub(super) fn put_file(source: &Path, target: &Path) -> Result<(), FileVersionsError> {
    let copy = || copy_file_into(source, target, true).map(|_| ());
    if !is_link(target) {
        return copy();
    }
    put_in_place_of(target, copy)
}

pub(super) fn put_link(leads_to: &str, target: &Path) -> Result<(), FileVersionsError> {
    if let Some(parent) = target.parent() {
        fs::create_dir_all(parent)?;
    }
    put_in_place_of(target, || Ok(make_link(leads_to, target)?))
}
