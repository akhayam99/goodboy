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

fn beside(path: &Path) -> PathBuf {
    path.with_file_name(format!(".gb-{}.tmp", crate::util::uuid_v4()))
}

#[cfg(unix)]
fn rename_over(from: &Path, target: &Path) -> Result<(), FileVersionsError> {
    Ok(crate::proc::rename::replace(from, target)?)
}

#[cfg(windows)]
fn rename_over(from: &Path, target: &Path) -> Result<(), FileVersionsError> {
    use std::os::windows::fs::FileTypeExt;
    let leads_to_a_folder = |path: &Path| {
        fs::symlink_metadata(path).is_ok_and(|found| found.file_type().is_symlink_dir())
    };
    let is_there = fs::symlink_metadata(target).is_ok();
    if !is_there || !(leads_to_a_folder(from) || leads_to_a_folder(target)) {
        return Ok(crate::proc::rename::replace(from, target)?);
    }
    let aside = beside(target);
    crate::proc::rename::replace(target, &aside)?;
    if let Err(error) = crate::proc::rename::replace(from, target) {
        crate::logging::note_failure(
            "the entry an undo set aside",
            crate::proc::rename::replace(&aside, target),
        );
        return Err(error.into());
    }
    remove_entry(&aside)
}

fn put_in_place_of(
    target: &Path,
    make: impl FnOnce(&Path) -> Result<(), FileVersionsError>,
) -> Result<(), FileVersionsError> {
    let made = beside(target);
    let done = make(&made).and_then(|()| rename_over(&made, target));
    if done.is_err() {
        crate::logging::note_failure("the copy of a failed undo", remove_entry(&made));
    }
    done
}

pub(super) fn put_file(source: &Path, target: &Path) -> Result<(), FileVersionsError> {
    put_in_place_of(target, |made| {
        copy_file_into(source, made, true).map(|_| ())
    })
}

pub(super) fn put_link(leads_to: &str, target: &Path) -> Result<(), FileVersionsError> {
    if let Some(parent) = target.parent() {
        fs::create_dir_all(parent)?;
    }
    put_in_place_of(target, |made| Ok(make_link(leads_to, made)?))
}
