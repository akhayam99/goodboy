use std::collections::HashSet;
use std::ffi::OsString;
use std::fs;
use std::io;
use std::path::{Path, PathBuf};
use std::sync::{Mutex, MutexGuard, OnceLock, PoisonError};

use super::folder_store::{
    copy_file_into, folder_lock, open_folder, remove_if_present, walk_folder, Store,
};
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

fn temps_in_use() -> MutexGuard<'static, HashSet<OsString>> {
    static IN_USE: OnceLock<Mutex<HashSet<OsString>>> = OnceLock::new();
    IN_USE
        .get_or_init(Default::default)
        .lock()
        .unwrap_or_else(PoisonError::into_inner)
}

pub(super) struct Temp {
    name: OsString,
    path: PathBuf,
}

impl Temp {
    pub(super) fn beside(target: &Path) -> Self {
        let name = OsString::from(format!(".gb-{}.tmp", crate::util::uuid_v4()));
        temps_in_use().insert(name.clone());
        Self {
            path: target.with_file_name(&name),
            name,
        }
    }

    pub(super) fn path(&self) -> &Path {
        &self.path
    }
}

impl Drop for Temp {
    fn drop(&mut self) {
        temps_in_use().remove(&self.name);
    }
}

pub(crate) fn is_temp_name(name: &str) -> bool {
    let id = name
        .strip_prefix(".gb-")
        .and_then(|rest| rest.strip_suffix(".tmp"));
    id.is_some_and(|id| {
        id.len() == 36
            && id.bytes().enumerate().all(|(at, byte)| match at {
                8 | 13 | 18 | 23 => byte == b'-',
                14 => byte == b'4',
                19 => matches!(byte, b'8' | b'9' | b'a' | b'b'),
                _ => matches!(byte, b'0'..=b'9' | b'a'..=b'f'),
            })
    })
}

pub(super) fn remove_left_temps(store: &Store, folder_path: &str) -> Result<(), FileVersionsError> {
    let folder = open_folder(store, folder_path)?;
    let lock = folder_lock(&folder.key);
    let _guard = lock.lock().unwrap_or_else(PoisonError::into_inner);
    for temp in walk_folder(&folder.root, u64::MAX)?.temps {
        let is_in_use = temp
            .file_name()
            .is_some_and(|name| temps_in_use().contains(name));
        if !is_in_use {
            crate::logging::note_failure("a file left by an undo", remove_entry(&temp));
        }
    }
    Ok(())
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
    let aside = Temp::beside(target);
    crate::proc::rename::replace(target, aside.path())?;
    if let Err(error) = crate::proc::rename::replace(from, target) {
        crate::logging::note_failure(
            "the entry an undo set aside",
            crate::proc::rename::replace(aside.path(), target),
        );
        return Err(error.into());
    }
    remove_entry(aside.path())
}

fn put_in_place_of(
    target: &Path,
    make: impl FnOnce(&Path) -> Result<(), FileVersionsError>,
) -> Result<(), FileVersionsError> {
    let made = Temp::beside(target);
    let done = make(made.path()).and_then(|()| rename_over(made.path(), target));
    if done.is_err() {
        crate::logging::note_failure("the copy of a failed undo", remove_entry(made.path()));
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
