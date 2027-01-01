use std::collections::HashSet;
use std::ffi::OsString;
use std::fs;
use std::io;
use std::path::{Path, PathBuf};
use std::sync::{Mutex, MutexGuard, OnceLock, PoisonError};
use std::time::{Duration, SystemTime, UNIX_EPOCH};

use super::folder_store::{
    copy_file_into, folder_lock, has_staging, open_folder, remove_if_present, walk_folder, Store,
};
use super::FileVersionsError;

const LEFT_AFTER: Duration = Duration::from_secs(10 * 60);
#[cfg(any(windows, test))]
const LONGEST_NAME_TO_CARRY: usize = 180;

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
        Self::named(target, format!(".gb-{}.tmp", crate::util::uuid_v4()))
    }

    #[cfg(any(windows, test))]
    pub(super) fn aside_of(target: &Path) -> Self {
        let id = crate::util::uuid_v4();
        let start = format!(".gb-{id}.{}.was", crate::util::now_millis_u64());
        let known = target
            .file_name()
            .and_then(|name| name.to_str())
            .filter(|name| name.len() <= LONGEST_NAME_TO_CARRY);
        let name = match known {
            Some(name) => format!("{start}.{name}"),
            None => start,
        };
        Self::named(target, name)
    }

    fn named(target: &Path, name: String) -> Self {
        let name = OsString::from(name);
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

#[derive(Debug, PartialEq, Eq)]
enum LeftName<'a> {
    Copy,
    SetAside { at_ms: u64, name: Option<&'a str> },
}

fn is_our_id(id: &str) -> bool {
    id.bytes().enumerate().all(|(at, byte)| match at {
        8 | 13 | 18 | 23 => byte == b'-',
        14 => byte == b'4',
        19 => matches!(byte, b'8' | b'9' | b'a' | b'b'),
        _ => matches!(byte, b'0'..=b'9' | b'a'..=b'f'),
    })
}

fn left_name_of(name: &str) -> Option<LeftName<'_>> {
    let rest = name.strip_prefix(".gb-")?;
    let (id, end) = (rest.get(..36)?, rest.get(36..)?);
    if !is_our_id(id) {
        return None;
    }
    if end == ".tmp" {
        return Some(LeftName::Copy);
    }
    let (at, name) = end.strip_prefix('.')?.split_once(".was")?;
    if !at.bytes().all(|byte| byte.is_ascii_digit()) {
        return None;
    }
    let at_ms = at.parse().ok()?;
    let name = match name {
        "" => None,
        name => Some(name.strip_prefix('.')?),
    };
    Some(LeftName::SetAside { at_ms, name })
}

pub(super) fn is_temp_name(name: &str) -> bool {
    left_name_of(name).is_some()
}

pub(crate) fn is_left_by_undo(path: &str) -> bool {
    let is_set_aside = |part: &str| matches!(left_name_of(part), Some(LeftName::SetAside { .. }));
    path.rsplit('/').next().is_some_and(is_temp_name) || path.split('/').any(is_set_aside)
}

#[cfg(unix)]
fn changed_at(found: &fs::Metadata) -> Option<SystemTime> {
    use std::os::unix::fs::MetadataExt;
    let seconds = u64::try_from(found.ctime()).ok()?;
    UNIX_EPOCH.checked_add(Duration::from_secs(seconds))
}

#[cfg(not(unix))]
fn changed_at(found: &fs::Metadata) -> Option<SystemTime> {
    Some(found.created().ok()?.max(found.modified().ok()?))
}

fn is_long_ago(then: SystemTime, now: SystemTime) -> bool {
    now.duration_since(then)
        .is_ok_and(|since| since > LEFT_AFTER)
}

fn settle_left(left: &Path, now: SystemTime) -> Result<(), FileVersionsError> {
    let name = left.file_name().and_then(|name| name.to_str());
    match name.and_then(left_name_of) {
        Some(LeftName::Copy) => {
            let changed = changed_at(&fs::symlink_metadata(left)?);
            if changed.is_some_and(|then| is_long_ago(then, now)) {
                remove_entry(left)?;
            }
        }
        Some(LeftName::SetAside {
            at_ms,
            name: Some(name),
        }) => {
            let then = UNIX_EPOCH.checked_add(Duration::from_millis(at_ms));
            let target = left.with_file_name(name);
            let is_free = fs::symlink_metadata(&target)
                .is_err_and(|error| error.kind() == io::ErrorKind::NotFound);
            if is_free && then.is_some_and(|then| is_long_ago(then, now)) {
                crate::proc::rename::move_exclusive(left, &target)?;
            }
        }
        Some(LeftName::SetAside { name: None, .. }) | None => {}
    }
    Ok(())
}

pub(super) fn settle_left_temps(
    store: &Store,
    folder_path: &str,
    now: SystemTime,
) -> Result<(), FileVersionsError> {
    let folder = open_folder(store, folder_path)?;
    let lock = folder_lock(&folder.key);
    let _guard = lock.lock().unwrap_or_else(PoisonError::into_inner);
    if has_staging(&folder) {
        return Ok(());
    }
    for left in walk_folder(&folder.root, u64::MAX)?.temps {
        let is_in_use = left
            .file_name()
            .is_some_and(|name| temps_in_use().contains(name));
        if !is_in_use {
            crate::logging::note_failure("an entry left by an undo", settle_left(&left, now));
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
    swap_by_setting_aside(from, target)
}

#[cfg(any(windows, test))]
pub(super) fn swap_by_setting_aside(from: &Path, target: &Path) -> Result<(), FileVersionsError> {
    let aside = Temp::aside_of(target);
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
