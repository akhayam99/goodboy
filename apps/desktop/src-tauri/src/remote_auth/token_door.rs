use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, AtomicU64, Ordering};
use std::sync::Arc;

static NEXT: AtomicU64 = AtomicU64::new(0);

pub(super) struct TokenDoor {
    folder: PathBuf,
    is_closed: Arc<AtomicBool>,
}

fn private_folder() -> std::io::Result<PathBuf> {
    let folder = std::env::temp_dir().join(format!(
        "goodboy-git-auth-{}-{}",
        std::process::id(),
        NEXT.fetch_add(1, Ordering::Relaxed)
    ));
    folder_builder().create(&folder)?;
    Ok(folder)
}

#[cfg(unix)]
fn folder_builder() -> std::fs::DirBuilder {
    let mut builder = std::fs::DirBuilder::new();
    std::os::unix::fs::DirBuilderExt::mode(&mut builder, 0o700);
    builder
}

#[cfg(not(unix))]
fn folder_builder() -> std::fs::DirBuilder {
    std::fs::DirBuilder::new()
}

#[cfg(unix)]
fn serve(path: &Path, token: &str, is_closed: Arc<AtomicBool>) -> std::io::Result<()> {
    use std::io::Write;
    use std::os::unix::fs::OpenOptionsExt;

    const POLL: std::time::Duration = std::time::Duration::from_millis(10);

    crate::proc::named_pipe::create_private(path)?;
    let path = path.to_path_buf();
    let line = format!("{token}\n");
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

#[cfg(not(unix))]
fn serve(path: &Path, token: &str, _is_closed: Arc<AtomicBool>) -> std::io::Result<()> {
    std::fs::write(path, format!("{token}\n"))
}

impl TokenDoor {
    pub(super) fn open(token: &str) -> std::io::Result<Self> {
        let door = Self {
            folder: private_folder()?,
            is_closed: Arc::new(AtomicBool::new(false)),
        };
        serve(&door.path(), token, Arc::clone(&door.is_closed))?;
        Ok(door)
    }

    #[cfg(all(test, unix))]
    pub(super) fn folder(&self) -> &Path {
        &self.folder
    }

    fn path(&self) -> PathBuf {
        self.folder.join("token")
    }

    pub(super) fn helper(&self, helper: &str) -> String {
        let path = self
            .path()
            .to_string_lossy()
            .replace('\\', "/")
            .replace('\'', r"'\''");
        format!("!f() {{ IFS= read -r token < '{path}'; GH_TOKEN=\"$token\" GITHUB_TOKEN= {helper} \"$@\"; }}; f")
    }
}

impl Drop for TokenDoor {
    fn drop(&mut self) {
        self.is_closed.store(true, Ordering::Relaxed);
        let _ = std::fs::remove_dir_all(&self.folder);
    }
}
