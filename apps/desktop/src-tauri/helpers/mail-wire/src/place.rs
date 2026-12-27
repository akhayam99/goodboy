use std::ffi::CString;
use std::fs;
use std::io;
use std::os::unix::ffi::OsStrExt;
use std::path::{Path, PathBuf};

use crate::caller::{is_signed_as, seal_of};

const APP: &str = "Goodboy Mail.app";
const QUARANTINE: &std::ffi::CStr = c"com.apple.quarantine";
const SWAP: u32 = 2;

#[derive(Debug, PartialEq, Eq)]
pub enum PlaceError {
    NotShipped,
    NotWritten(io::ErrorKind),
    NotTheSame,
}

fn written(error: &io::Error) -> PlaceError {
    PlaceError::NotWritten(error.kind())
}

fn c_path(path: &Path) -> io::Result<CString> {
    CString::new(path.as_os_str().as_bytes())
        .map_err(|_| io::Error::from(io::ErrorKind::InvalidInput))
}

fn without_quarantine(path: &Path) -> io::Result<()> {
    let path = c_path(path)?;
    unsafe { libc::removexattr(path.as_ptr(), QUARANTINE.as_ptr(), libc::XATTR_NOFOLLOW) };
    Ok(())
}

fn copy_tree(from: &Path, to: &Path) -> io::Result<()> {
    let kind = fs::symlink_metadata(from)?.file_type();
    if kind.is_symlink() {
        return Err(io::Error::from(io::ErrorKind::InvalidData));
    }
    if kind.is_file() {
        fs::copy(from, to)?;
        return without_quarantine(to);
    }
    fs::create_dir(to)?;
    without_quarantine(to)?;
    for entry in fs::read_dir(from)? {
        let entry = entry?;
        copy_tree(&entry.path(), &to.join(entry.file_name()))?;
    }
    Ok(())
}

fn put(from: &Path, to: &Path) -> io::Result<()> {
    if fs::symlink_metadata(to).is_err() {
        return fs::rename(from, to);
    }
    let (first, second) = (c_path(from)?, c_path(to)?);
    let done = unsafe { libc::renamex_np(first.as_ptr(), second.as_ptr(), SWAP) };
    match done {
        0 => Ok(()),
        _ => Err(io::Error::last_os_error()),
    }
}

fn is_same(copy: &Path, shipped: &Path, rule: &str) -> bool {
    let is_directory = fs::symlink_metadata(copy).is_ok_and(|found| found.is_dir());
    is_directory && is_signed_as(copy, rule) && seal_of(copy) == seal_of(shipped)
}

pub fn copy_in(folder: &Path) -> PathBuf {
    folder.join(APP)
}

pub fn shipped_in(program: &Path) -> Option<PathBuf> {
    Some(program.parent()?.parent()?.join("Helpers").join(APP))
}

pub fn ready(shipped: &Path, folder: &Path, rule: &str) -> Result<PathBuf, PlaceError> {
    if !is_signed_as(shipped, rule) {
        return Err(PlaceError::NotShipped);
    }
    let copy = copy_in(folder);
    if is_same(&copy, shipped, rule) {
        return Ok(copy);
    }
    fs::create_dir_all(folder).map_err(|error| written(&error))?;
    let fresh = folder.join(format!(".{APP}.{}", std::process::id()));
    let _ = fs::remove_dir_all(&fresh);
    let placed = copy_tree(shipped, &fresh).and_then(|()| put(&fresh, &copy));
    if fs::symlink_metadata(&fresh).is_ok_and(|found| found.is_dir()) {
        let _ = fs::remove_dir_all(&fresh);
    }
    placed.map_err(|error| written(&error))?;
    match is_same(&copy, shipped, rule) {
        true => Ok(copy),
        false => Err(PlaceError::NotTheSame),
    }
}
