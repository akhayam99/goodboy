use std::fs;
use std::io::Read;
use std::path::{Path, PathBuf};

use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};

use crate::util::write_atomic_private;

pub(super) const LOGO_LIFETIME_MS: i64 = 30 * 24 * 60 * 60 * 1000;
pub(super) const MAX_LOGO_ENTRY_BYTES: usize = 128 * 1024;
const LOGO_DIR: &str = "mail-logos";

#[derive(Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct Entry {
    key: String,
    value: Option<String>,
    fetched_at: i64,
}

#[derive(Clone, Copy)]
pub(super) struct Budget {
    pub entries: usize,
    pub bytes: u64,
}

pub(super) const LOGO_BUDGET: Budget = Budget {
    entries: 500,
    bytes: 16 * 1024 * 1024,
};

pub(super) fn logo_dir(data_dir: &Path) -> PathBuf {
    data_dir.join("cache").join(LOGO_DIR)
}

fn entry_path(dir: &Path, key: &str) -> PathBuf {
    let name: String = Sha256::digest(key.as_bytes())
        .iter()
        .map(|byte| format!("{byte:02x}"))
        .collect();
    dir.join(name)
}

pub(super) fn forget_logos(dir: &Path) -> std::io::Result<()> {
    match fs::remove_dir_all(dir) {
        Err(error) if error.kind() != std::io::ErrorKind::NotFound => Err(error),
        _ => Ok(()),
    }
}

pub(super) struct ReadParams<'a> {
    pub dir: &'a Path,
    pub key: &'a str,
    pub now_ms: i64,
    pub lifetime_ms: i64,
    pub max_bytes: usize,
}

pub(super) fn read(params: ReadParams) -> Option<Option<String>> {
    let ReadParams {
        dir,
        key,
        now_ms,
        lifetime_ms,
        max_bytes,
    } = params;
    let mut bytes = Vec::new();
    fs::File::open(entry_path(dir, key))
        .ok()?
        .take(max_bytes as u64 + 1)
        .read_to_end(&mut bytes)
        .ok()?;
    let entry: Entry = serde_json::from_slice(&bytes).ok()?;
    let age = now_ms.saturating_sub(entry.fetched_at);
    if entry.key != key || !(0..lifetime_ms).contains(&age) {
        return None;
    }
    Some(entry.value)
}

pub(super) struct WriteParams<'a> {
    pub dir: &'a Path,
    pub key: &'a str,
    pub value: Option<&'a str>,
    pub now_ms: i64,
    pub budget: Budget,
}

pub(super) fn write(params: WriteParams) -> std::io::Result<()> {
    let WriteParams {
        dir,
        key,
        value,
        now_ms,
        budget,
    } = params;
    create_private_dir(dir)?;
    let entry = Entry {
        key: key.to_string(),
        value: value.map(str::to_string),
        fetched_at: now_ms,
    };
    let bytes = serde_json::to_vec(&entry)?;
    write_atomic_private(&entry_path(dir, key), &bytes)?;
    evict(dir, budget);
    Ok(())
}

fn create_private_dir(dir: &Path) -> std::io::Result<()> {
    let mut builder = fs::DirBuilder::new();
    builder.recursive(true);
    #[cfg(unix)]
    {
        use std::os::unix::fs::DirBuilderExt;
        builder.mode(0o700);
    }
    builder.create(dir)
}

fn evict(dir: &Path, budget: Budget) {
    let Ok(listing) = fs::read_dir(dir) else {
        return;
    };
    let mut files: Vec<_> = listing
        .flatten()
        .filter_map(|file| {
            let metadata = file.metadata().ok()?;
            let modified = metadata.modified().ok()?;
            metadata
                .is_file()
                .then(|| (modified, file.path(), metadata.len()))
        })
        .collect();
    files.sort();
    let mut count = files.len();
    let mut total: u64 = files.iter().map(|(_, _, size)| size).sum();
    for (_, path, size) in files {
        if count <= budget.entries && total <= budget.bytes {
            return;
        }
        if fs::remove_file(path).is_ok() {
            count -= 1;
            total = total.saturating_sub(size);
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::mail_sender::tests::Scratch;

    fn put(dir: &Path, key: &str, value: Option<&str>, budget: Budget) {
        write(WriteParams {
            dir,
            key,
            value,
            now_ms: 1_000,
            budget,
        })
        .unwrap();
    }

    fn get(dir: &Path, key: &str, now_ms: i64) -> Option<Option<String>> {
        read(ReadParams {
            dir,
            key,
            now_ms,
            lifetime_ms: LOGO_LIFETIME_MS,
            max_bytes: MAX_LOGO_ENTRY_BYTES,
        })
    }

    #[test]
    fn a_logo_and_a_none_are_kept_for_thirty_days() {
        let scratch = Scratch::new();
        let dir = logo_dir(scratch.path());
        put(&dir, "acme.example", Some("data:x"), LOGO_BUDGET);
        put(&dir, "northwind.example", None, LOGO_BUDGET);
        assert_eq!(
            get(&dir, "acme.example", 2_000),
            Some(Some("data:x".to_string()))
        );
        assert_eq!(get(&dir, "northwind.example", 2_000), Some(None));
        assert_eq!(get(&dir, "cascadia.example", 2_000), None);
        assert_eq!(get(&dir, "acme.example", 1_000 + LOGO_LIFETIME_MS), None);
        assert_eq!(get(&dir, "acme.example", 0), None);
    }

    #[test]
    fn a_damaged_entry_is_read_as_missing() {
        let scratch = Scratch::new();
        let dir = scratch.path();
        fs::write(entry_path(dir, "acme.example"), b"{").unwrap();
        assert_eq!(get(dir, "acme.example", 1_000), None);
    }

    #[test]
    fn the_count_and_the_size_are_capped() {
        let scratch = Scratch::new();
        let dir = scratch.path();
        let two = Budget {
            entries: 2,
            bytes: 1024 * 1024,
        };
        for key in ["a.example", "b.example", "c.example"] {
            put(dir, key, None, two);
        }
        assert_eq!(fs::read_dir(dir).unwrap().count(), 2);
        put(
            dir,
            "d.example",
            None,
            Budget {
                entries: 9,
                bytes: 1,
            },
        );
        assert_eq!(fs::read_dir(dir).unwrap().count(), 0);
    }

    #[test]
    fn forgetting_removes_the_folder_and_a_missing_one_is_fine() {
        let scratch = Scratch::new();
        let dir = logo_dir(scratch.path());
        put(&dir, "acme.example", None, LOGO_BUDGET);
        forget_logos(&dir).unwrap();
        assert!(!dir.exists());
        forget_logos(&dir).unwrap();
    }

    #[cfg(unix)]
    #[test]
    fn the_folder_and_the_entry_are_for_the_owner_only() {
        use std::os::unix::fs::PermissionsExt;
        let scratch = Scratch::new();
        let dir = logo_dir(scratch.path());
        put(&dir, "acme.example", None, LOGO_BUDGET);
        let mode = |path: &Path| fs::metadata(path).unwrap().permissions().mode() & 0o777;
        assert_eq!(mode(&dir), 0o700);
        assert_eq!(mode(&entry_path(&dir, "acme.example")), 0o600);
    }
}
