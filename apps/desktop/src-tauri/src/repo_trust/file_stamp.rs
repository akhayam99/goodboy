use std::fs::Metadata;
use std::path::Path;
use std::time::SystemTime;

#[derive(Debug, Clone, PartialEq, Eq)]
pub(super) struct FileStamp {
    size: u64,
    modified: Option<SystemTime>,
    changed: (i64, i64, u64),
}

#[cfg(unix)]
fn changed_of(_path: &Path, metadata: &Metadata) -> (i64, i64, u64) {
    use std::os::unix::fs::MetadataExt;
    (metadata.ctime(), metadata.ctime_nsec(), metadata.ino())
}

#[cfg(windows)]
fn changed_of(path: &Path, _metadata: &Metadata) -> (i64, i64, u64) {
    crate::proc::file_change::last_change_of(path)
        .map_or((0, 0, 0), |change| (change.time, 0, change.file_id))
}

impl FileStamp {
    pub(super) fn size(&self) -> u64 {
        self.size
    }

    pub(super) fn of(path: &Path) -> Option<Self> {
        let metadata = std::fs::metadata(path).ok()?;
        if !metadata.is_file() {
            return None;
        }
        Some(Self {
            size: metadata.len(),
            modified: metadata.modified().ok(),
            changed: changed_of(path, &metadata),
        })
    }
}
