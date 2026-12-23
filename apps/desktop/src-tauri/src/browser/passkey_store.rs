use std::fs;
use std::io::{ErrorKind, Write};
use std::path::{Path, PathBuf};
use std::sync::Mutex;

use serde::{Deserialize, Serialize};

use crate::util::lock_or_recover;

pub(crate) const STORE_FILE: &str = "passkeys.json";
const LOCK_FILE: &str = "passkeys.lock";
const STORE_VERSION: u32 = 1;

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct StoredPasskey {
    pub(crate) credential_id: String,
    pub(crate) rp_id: String,
    pub(crate) user_handle: String,
    pub(crate) user_name: String,
    pub(crate) created_ms: i64,
    pub(crate) key: String,
}

#[derive(Serialize, Deserialize)]
struct StoreFile {
    version: u32,
    passkeys: Vec<StoredPasskey>,
}

#[derive(Debug, PartialEq, Eq)]
pub(crate) enum StoreError {
    Unreadable,
    Newer,
    Unwritable,
}

impl StoreError {
    pub(crate) fn code(&self) -> &'static str {
        match self {
            StoreError::Unreadable => "unreadable",
            StoreError::Newer => "newer",
            StoreError::Unwritable => "unwritable",
        }
    }
}

enum Read {
    Missing,
    Broken,
    Listed(Vec<StoredPasskey>),
}

pub(crate) struct PasskeyStore {
    path: PathBuf,
    writing: Mutex<()>,
}

impl PasskeyStore {
    pub(crate) fn at(path: PathBuf) -> Self {
        Self {
            path,
            writing: Mutex::new(()),
        }
    }

    fn read(&self) -> Result<Read, StoreError> {
        let bytes = match fs::read(&self.path) {
            Ok(bytes) => bytes,
            Err(error) if error.kind() == ErrorKind::NotFound => return Ok(Read::Missing),
            Err(_) => return Err(StoreError::Unreadable),
        };
        let Ok(file) = serde_json::from_slice::<StoreFile>(&bytes) else {
            return Ok(Read::Broken);
        };
        if file.version != STORE_VERSION {
            return Err(StoreError::Newer);
        }
        Ok(Read::Listed(file.passkeys))
    }

    pub(crate) fn list(&self) -> Result<Vec<StoredPasskey>, StoreError> {
        match self.read()? {
            Read::Listed(passkeys) => Ok(passkeys),
            Read::Missing | Read::Broken => Ok(Vec::new()),
        }
    }

    pub(crate) fn of_site(&self, rp_id: &str) -> Result<Vec<StoredPasskey>, StoreError> {
        let mut passkeys = self.list()?;
        passkeys.retain(|passkey| passkey.rp_id == rp_id);
        Ok(passkeys)
    }

    fn aside_path(&self) -> PathBuf {
        let name = format!("passkeys.broken-{}.json", crate::util::now_ms());
        self.path.with_file_name(name)
    }

    fn alone(&self) -> std::io::Result<fs::File> {
        let parent = self
            .path
            .parent()
            .ok_or_else(|| std::io::Error::other("the passkey file has no folder"))?;
        fs::create_dir_all(parent)?;
        let mut options = fs::OpenOptions::new();
        options.write(true).create(true).truncate(false);
        #[cfg(unix)]
        {
            use std::os::unix::fs::OpenOptionsExt;
            options.mode(0o600);
        }
        let file = options.open(parent.join(LOCK_FILE))?;
        file.lock()?;
        Ok(file)
    }

    fn change(
        &self,
        apply: impl FnOnce(&mut Vec<StoredPasskey>),
    ) -> Result<Vec<StoredPasskey>, StoreError> {
        let _writing = lock_or_recover(&self.writing);
        let _alone = self.alone().map_err(|_| StoreError::Unwritable)?;
        let mut passkeys = match self.read()? {
            Read::Listed(passkeys) => passkeys,
            Read::Missing => Vec::new(),
            Read::Broken => {
                fs::rename(&self.path, self.aside_path()).map_err(|_| StoreError::Unwritable)?;
                log::warn!("[browser] passkey_store_set_aside");
                Vec::new()
            }
        };
        apply(&mut passkeys);
        let file = StoreFile {
            version: STORE_VERSION,
            passkeys,
        };
        let bytes = serde_json::to_vec_pretty(&file).map_err(|_| StoreError::Unwritable)?;
        write_private(&self.path, &bytes).map_err(|_| StoreError::Unwritable)?;
        Ok(file.passkeys)
    }

    pub(crate) fn add(&self, added: StoredPasskey) -> Result<(), StoreError> {
        self.change(|passkeys| {
            passkeys.retain(|passkey| {
                passkey.rp_id != added.rp_id || passkey.user_handle != added.user_handle
            });
            passkeys.push(added);
        })
        .map(|_| ())
    }

    pub(crate) fn remove(&self, credential_id: &str) -> Result<Vec<StoredPasskey>, StoreError> {
        self.change(|passkeys| passkeys.retain(|passkey| passkey.credential_id != credential_id))
    }
}

fn private_file(path: &Path) -> std::io::Result<fs::File> {
    let mut options = fs::OpenOptions::new();
    options.write(true).create_new(true);
    #[cfg(unix)]
    {
        use std::os::unix::fs::OpenOptionsExt;
        options.mode(0o600);
    }
    options.open(path)
}

fn write_private(path: &Path, bytes: &[u8]) -> std::io::Result<()> {
    let parent = path
        .parent()
        .ok_or_else(|| std::io::Error::other("the passkey file has no folder"))?;
    fs::create_dir_all(parent)?;
    let temp = parent.join(format!(".passkeys-{}.tmp", crate::util::uuid_v4()));
    let written = private_file(&temp).and_then(|mut file| {
        file.write_all(bytes)?;
        file.sync_all()
    });
    let moved = written.and_then(|()| fs::rename(&temp, path));
    if moved.is_err() {
        let _ = fs::remove_file(&temp);
    }
    moved
}

#[cfg(test)]
pub(crate) mod test_support {
    use super::*;

    pub(crate) fn scratch_store() -> PasskeyStore {
        let folder =
            std::env::temp_dir().join(format!("goodboy-passkeys-test-{}", crate::util::uuid_v4()));
        PasskeyStore::at(folder.join(STORE_FILE))
    }

    pub(crate) fn passkey(credential_id: &str, rp_id: &str, user_handle: &str) -> StoredPasskey {
        StoredPasskey {
            credential_id: credential_id.to_string(),
            rp_id: rp_id.to_string(),
            user_handle: user_handle.to_string(),
            user_name: format!("{user_handle}@{rp_id}"),
            created_ms: 1_800_000_000_000,
            key: "a2V5".to_string(),
        }
    }
}

#[cfg(test)]
mod tests {
    use super::test_support::{passkey, scratch_store};
    use super::*;

    fn ids(passkeys: &[StoredPasskey]) -> Vec<&str> {
        passkeys
            .iter()
            .map(|passkey| passkey.credential_id.as_str())
            .collect()
    }

    fn files_beside(store: &PasskeyStore) -> Vec<String> {
        let mut names: Vec<String> = fs::read_dir(store.path.parent().unwrap())
            .unwrap()
            .map(|entry| entry.unwrap().file_name().to_string_lossy().into_owned())
            .collect();
        names.sort();
        names
    }

    #[test]
    fn a_store_never_written_lists_nothing_and_makes_no_file() {
        let store = scratch_store();
        assert_eq!(store.list(), Ok(Vec::new()));
        assert!(!store.path.exists());
    }

    #[test]
    fn keeps_what_it_added_across_a_fresh_read() {
        let store = scratch_store();
        store
            .add(passkey("one", "harborline.test", "dana"))
            .unwrap();
        store.add(passkey("two", "northwind.test", "dana")).unwrap();
        let again = PasskeyStore::at(store.path.clone());
        assert_eq!(ids(&again.list().unwrap()), ["one", "two"]);
        assert_eq!(ids(&again.of_site("northwind.test").unwrap()), ["two"]);
        assert_eq!(files_beside(&store), [STORE_FILE, LOCK_FILE]);
    }

    #[cfg(unix)]
    #[test]
    fn the_file_is_readable_by_its_owner_only() {
        use std::os::unix::fs::PermissionsExt;
        let store = scratch_store();
        store
            .add(passkey("one", "harborline.test", "dana"))
            .unwrap();
        store
            .add(passkey("two", "harborline.test", "mara"))
            .unwrap();
        let mode = fs::metadata(&store.path).unwrap().permissions().mode();
        assert_eq!(mode & 0o777, 0o600);
    }

    #[test]
    fn a_new_key_for_the_same_account_and_site_replaces_the_old_one() {
        let store = scratch_store();
        store
            .add(passkey("old", "harborline.test", "dana"))
            .unwrap();
        store
            .add(passkey("other-site", "northwind.test", "dana"))
            .unwrap();
        store
            .add(passkey("other-user", "harborline.test", "mara"))
            .unwrap();
        store
            .add(passkey("new", "harborline.test", "dana"))
            .unwrap();
        assert_eq!(
            ids(&store.list().unwrap()),
            ["other-site", "other-user", "new"]
        );
    }

    #[cfg(unix)]
    #[test]
    fn the_old_key_stays_when_the_new_one_cannot_be_stored() {
        use std::os::unix::fs::PermissionsExt;
        let store = scratch_store();
        store
            .add(passkey("old", "harborline.test", "dana"))
            .unwrap();
        let before = fs::read(&store.path).unwrap();
        let folder = store.path.parent().unwrap();
        fs::set_permissions(folder, fs::Permissions::from_mode(0o500)).unwrap();
        let refused = store.add(passkey("new", "harborline.test", "dana"));
        fs::set_permissions(folder, fs::Permissions::from_mode(0o700)).unwrap();
        assert_eq!(refused, Err(StoreError::Unwritable));
        assert_eq!(fs::read(&store.path).unwrap(), before);
        assert_eq!(ids(&store.list().unwrap()), ["old"]);
        assert_eq!(files_beside(&store), [STORE_FILE, LOCK_FILE]);
    }

    #[test]
    fn removes_one_key_and_answers_the_rest() {
        let store = scratch_store();
        store
            .add(passkey("one", "harborline.test", "dana"))
            .unwrap();
        store.add(passkey("two", "northwind.test", "dana")).unwrap();
        assert_eq!(ids(&store.remove("one").unwrap()), ["two"]);
        assert_eq!(ids(&store.remove("gone").unwrap()), ["two"]);
        assert_eq!(ids(&store.list().unwrap()), ["two"]);
    }

    #[test]
    fn a_broken_file_reads_as_empty_and_is_set_aside_by_the_next_write() {
        let store = scratch_store();
        fs::create_dir_all(store.path.parent().unwrap()).unwrap();
        fs::write(&store.path, b"{ not json").unwrap();
        assert_eq!(store.list(), Ok(Vec::new()));
        assert_eq!(fs::read(&store.path).unwrap(), b"{ not json");
        store
            .add(passkey("one", "harborline.test", "dana"))
            .unwrap();
        assert_eq!(ids(&store.list().unwrap()), ["one"]);
        let names = files_beside(&store);
        assert_eq!(names.len(), 3);
        let aside = names
            .iter()
            .find(|name| name.starts_with("passkeys.broken-"))
            .expect("the broken file is kept");
        let kept = fs::read(store.path.with_file_name(aside)).unwrap();
        assert_eq!(kept, b"{ not json");
    }

    #[test]
    fn a_file_from_a_newer_app_is_never_read_or_written() {
        let store = scratch_store();
        fs::create_dir_all(store.path.parent().unwrap()).unwrap();
        let newer = br#"{"version":2,"passkeys":[]}"#;
        fs::write(&store.path, newer).unwrap();
        assert_eq!(store.list(), Err(StoreError::Newer));
        assert_eq!(
            store.add(passkey("one", "harborline.test", "dana")),
            Err(StoreError::Newer)
        );
        assert_eq!(store.remove("one"), Err(StoreError::Newer));
        assert_eq!(fs::read(&store.path).unwrap(), newer);
    }

    #[test]
    fn two_apps_writing_the_same_file_at_once_lose_no_key() {
        let path = scratch_store().path;
        let writers: Vec<_> = (0..12)
            .map(|index| {
                let path = path.clone();
                std::thread::spawn(move || {
                    PasskeyStore::at(path)
                        .add(passkey(
                            &format!("id-{index}"),
                            "harborline.test",
                            &format!("user-{index}"),
                        ))
                        .unwrap();
                })
            })
            .collect();
        for writer in writers {
            writer.join().unwrap();
        }
        assert_eq!(PasskeyStore::at(path).list().unwrap().len(), 12);
    }

    #[test]
    fn two_writers_at_once_lose_no_key() {
        let store = std::sync::Arc::new(scratch_store());
        let writers: Vec<_> = (0..8)
            .map(|index| {
                let store = std::sync::Arc::clone(&store);
                std::thread::spawn(move || {
                    store
                        .add(passkey(
                            &format!("id-{index}"),
                            "harborline.test",
                            &format!("user-{index}"),
                        ))
                        .unwrap();
                })
            })
            .collect();
        for writer in writers {
            writer.join().unwrap();
        }
        assert_eq!(store.list().unwrap().len(), 8);
    }
}
