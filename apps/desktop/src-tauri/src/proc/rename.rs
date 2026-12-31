use std::path::Path;

#[cfg(target_os = "macos")]
pub(crate) fn move_exclusive(from: &Path, to: &Path) -> std::io::Result<()> {
    use std::ffi::CString;
    use std::os::unix::ffi::OsStrExt;
    let from = CString::new(from.as_os_str().as_bytes())?;
    let to = CString::new(to.as_os_str().as_bytes())?;
    let status = unsafe { libc::renamex_np(from.as_ptr(), to.as_ptr(), libc::RENAME_EXCL) };
    if status == 0 {
        return Ok(());
    }
    Err(std::io::Error::last_os_error())
}

#[cfg(target_os = "linux")]
pub(crate) fn move_exclusive(from: &Path, to: &Path) -> std::io::Result<()> {
    use std::ffi::CString;
    use std::os::unix::ffi::OsStrExt;
    let from = CString::new(from.as_os_str().as_bytes())?;
    let to = CString::new(to.as_os_str().as_bytes())?;
    let status = unsafe {
        libc::syscall(
            libc::SYS_renameat2,
            libc::AT_FDCWD,
            from.as_ptr(),
            libc::AT_FDCWD,
            to.as_ptr(),
            libc::RENAME_NOREPLACE,
        )
    };
    if status == 0 {
        return Ok(());
    }
    Err(std::io::Error::last_os_error())
}

#[cfg(not(any(target_os = "macos", target_os = "linux")))]
pub(crate) fn move_exclusive(from: &Path, to: &Path) -> std::io::Result<()> {
    if std::fs::symlink_metadata(to).is_ok() {
        return Err(std::io::ErrorKind::AlreadyExists.into());
    }
    std::fs::rename(from, to)
}

#[cfg(not(windows))]
pub(crate) fn replace(from: &Path, to: &Path) -> std::io::Result<()> {
    std::fs::rename(from, to)
}

#[cfg(windows)]
pub(crate) fn replace(from: &Path, to: &Path) -> std::io::Result<()> {
    use std::time::Duration;
    use windows_sys::Win32::Foundation::{ERROR_ACCESS_DENIED, ERROR_SHARING_VIOLATION};

    const PAUSES_MS: [u64; 6] = [10, 20, 50, 100, 200, 400];

    let is_held = |error: &std::io::Error| {
        [ERROR_ACCESS_DENIED, ERROR_SHARING_VIOLATION]
            .map(|code| i32::try_from(code).ok())
            .contains(&error.raw_os_error())
    };
    for pause in PAUSES_MS {
        match std::fs::rename(from, to) {
            Err(error) if is_held(&error) && !to.is_dir() => {
                std::thread::sleep(Duration::from_millis(pause));
            }
            done => return done,
        }
    }
    std::fs::rename(from, to)
}

#[cfg(test)]
#[test]
fn a_file_is_put_in_place_of_another_only_through_here() {
    let offenders = crate::util::source_scan::production_hits(
        &["fs::rename("],
        &[
            "proc/rename.rs",
            "worktree/remove.rs",
            "history/reservation.rs",
            "query_bridge/mod.rs",
            "browser/passkey_store.rs",
        ],
    );

    assert!(offenders.is_empty(), "{offenders:?}");
}

#[cfg(all(test, windows))]
mod tests {
    use std::os::windows::fs::OpenOptionsExt;
    use std::path::PathBuf;
    use std::time::Duration;

    use super::*;

    const ONLY_READERS_BESIDE: u32 = 1;

    fn scratch() -> PathBuf {
        let folder =
            std::env::temp_dir().join(format!("goodboy-replace-{}", crate::util::uuid_v4()));
        std::fs::create_dir_all(&folder).expect("a folder");
        std::fs::write(folder.join("notes.json"), "old").expect("the old file");
        std::fs::write(folder.join("notes.part"), "new").expect("the new file");
        folder
    }

    fn read_by_another(path: &Path, how_long: Duration) -> std::thread::JoinHandle<()> {
        let held = std::fs::OpenOptions::new()
            .read(true)
            .share_mode(ONLY_READERS_BESIDE)
            .open(path)
            .expect("another program reads it");
        std::thread::spawn(move || {
            std::thread::sleep(how_long);
            drop(held);
        })
    }

    #[test]
    fn a_file_another_program_reads_for_a_moment_is_still_replaced() {
        let folder = scratch();
        let file = folder.join("notes.json");
        let reader = read_by_another(&file, Duration::from_millis(150));

        replace(&folder.join("notes.part"), &file).expect("replaced after the reader");

        reader.join().expect("the reader");
        assert_eq!(std::fs::read_to_string(&file).expect("read"), "new");
        let _ = std::fs::remove_dir_all(&folder);
    }

    #[test]
    fn a_file_another_program_never_lets_go_keeps_what_it_had() {
        let folder = scratch();
        let file = folder.join("notes.json");
        let reader = read_by_another(&file, Duration::from_secs(3));

        assert!(replace(&folder.join("notes.part"), &file).is_err());

        reader.join().expect("the reader");
        assert_eq!(std::fs::read_to_string(&file).expect("read"), "old");
        let _ = std::fs::remove_dir_all(&folder);
    }
}
