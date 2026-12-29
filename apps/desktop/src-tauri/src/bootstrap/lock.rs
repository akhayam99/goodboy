use std::fs::OpenOptions;
use std::io::Write;
use std::path::{Path, PathBuf};

use super::BootstrapError;

const LOCK_FILE: &str = "goodboy-bootstrap.lock";

#[cfg(not(unix))]
const STALE_AFTER: std::time::Duration = std::time::Duration::from_secs(15 * 60);

pub(crate) struct MoveLock {
    path: PathBuf,
}

#[cfg(unix)]
fn is_alive(pid: i32) -> bool {
    match u32::try_from(pid) {
        Ok(pid) if pid > 0 => crate::proc::signal::is_reachable(pid),
        _ => false,
    }
}

#[cfg(windows)]
fn is_alive(pid: i32) -> bool {
    match u32::try_from(pid) {
        Ok(pid) if pid > 0 => crate::proc::process_handle::is_pid_alive(pid),
        _ => false,
    }
}

#[cfg(unix)]
fn aged_out(_path: &Path) -> bool {
    false
}

#[cfg(not(unix))]
fn aged_out(path: &Path) -> bool {
    std::fs::metadata(path)
        .and_then(|meta| meta.modified())
        .ok()
        .and_then(|modified| modified.elapsed().ok())
        .is_some_and(|age| age > STALE_AFTER)
}

fn holder_is_gone(path: &Path) -> bool {
    aged_out(path)
        || std::fs::read_to_string(path)
            .ok()
            .and_then(|raw| raw.trim().parse::<i32>().ok())
            .is_some_and(|pid| !is_alive(pid))
}

fn create(path: &Path) -> std::io::Result<()> {
    let mut file = OpenOptions::new().write(true).create_new(true).open(path)?;
    file.write_all(std::process::id().to_string().as_bytes())
}

impl MoveLock {
    pub(crate) fn acquire(git_dir: &Path) -> Result<Self, BootstrapError> {
        let path = git_dir.join(LOCK_FILE);
        match create(&path) {
            Ok(()) => Ok(Self { path }),
            Err(error) if error.kind() == std::io::ErrorKind::AlreadyExists => {
                if !holder_is_gone(&path) {
                    return Err(BootstrapError::Locked);
                }
                std::fs::remove_file(&path)?;
                create(&path).map_err(|_| BootstrapError::Locked)?;
                Ok(Self { path })
            }
            Err(error) => Err(BootstrapError::Io(error)),
        }
    }
}

impl Drop for MoveLock {
    fn drop(&mut self) {
        let _ = std::fs::remove_file(&self.path);
    }
}

#[cfg(all(test, windows))]
mod windows_tests {
    use super::*;

    fn exited_pid() -> u32 {
        let mut child = std::process::Command::new("cmd.exe")
            .args(["/d", "/c", "exit 0"])
            .spawn()
            .expect("spawn cmd");
        let pid = child.id();
        child.wait().expect("wait cmd");
        drop(child);
        pid
    }

    fn scratch(name: &str) -> PathBuf {
        let dir = std::env::temp_dir().join(format!(
            "goodboy-lock-{name}-{}-{}",
            std::process::id(),
            crate::util::now_millis_u64()
        ));
        std::fs::create_dir_all(&dir).expect("scratch dir");
        dir
    }

    #[test]
    fn a_running_process_is_alive_and_an_exited_one_is_not() {
        assert!(is_alive(std::process::id() as i32));
        assert!(!is_alive(exited_pid() as i32));
        assert!(!is_alive(0));
        assert!(!is_alive(-4));
    }

    #[test]
    fn a_lock_left_by_an_exited_process_is_taken_over() {
        let dir = scratch("dead");
        std::fs::write(dir.join(LOCK_FILE), exited_pid().to_string()).expect("stale lock");

        let lock = MoveLock::acquire(&dir).expect("the stale lock is taken over");

        let owner = std::fs::read_to_string(dir.join(LOCK_FILE)).expect("lock file");
        assert_eq!(owner, std::process::id().to_string());
        drop(lock);
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn a_lock_held_by_a_running_process_is_refused() {
        let dir = scratch("live");
        std::fs::write(dir.join(LOCK_FILE), std::process::id().to_string()).expect("live lock");

        let refused = MoveLock::acquire(&dir);

        assert!(matches!(refused, Err(BootstrapError::Locked)));
        let _ = std::fs::remove_dir_all(&dir);
    }
}
