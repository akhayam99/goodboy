use std::io::Write;
use std::os::unix::fs::{DirBuilderExt, OpenOptionsExt};
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, AtomicU64, Ordering};
use std::sync::Arc;
use std::time::Duration;

const POLL: Duration = Duration::from_millis(10);

static NEXT: AtomicU64 = AtomicU64::new(0);

pub(super) struct Door {
    folder: PathBuf,
    is_closed: Arc<AtomicBool>,
}

fn private_folder() -> std::io::Result<PathBuf> {
    let folder = std::env::temp_dir().join(format!(
        "goodboy-git-auth-{}-{}",
        std::process::id(),
        NEXT.fetch_add(1, Ordering::Relaxed)
    ));
    std::fs::DirBuilder::new().mode(0o700).create(&folder)?;
    Ok(folder)
}

fn serve(path: &Path, line: String, is_closed: Arc<AtomicBool>) -> std::io::Result<()> {
    crate::proc::named_pipe::create_private(path)?;
    let path = path.to_path_buf();
    std::thread::Builder::new()
        .name("git-token-door".to_string())
        .spawn(move || {
            while !is_closed.load(Ordering::Relaxed) {
                let reader = std::fs::OpenOptions::new()
                    .write(true)
                    .custom_flags(libc::O_NONBLOCK)
                    .open(&path);
                if let Ok(mut reader) = reader {
                    let _ = reader.write_all(line.as_bytes());
                }
                std::thread::sleep(POLL);
            }
        })?;
    Ok(())
}

impl Door {
    pub(super) fn open(line: String) -> std::io::Result<Self> {
        let door = Self {
            folder: private_folder()?,
            is_closed: Arc::new(AtomicBool::new(false)),
        };
        serve(&door.path(), line, Arc::clone(&door.is_closed))?;
        Ok(door)
    }

    fn path(&self) -> PathBuf {
        self.folder.join("token")
    }

    pub(super) fn address(&self) -> String {
        self.path().to_string_lossy().into_owned()
    }
}

impl Drop for Door {
    fn drop(&mut self) {
        self.is_closed.store(true, Ordering::Relaxed);
        let _ = std::fs::remove_dir_all(&self.folder);
    }
}
