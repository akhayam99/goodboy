use std::cmp::Ordering;
use std::collections::BTreeMap;
use std::fs;
use std::io::ErrorKind;
use std::path::Path;

use serde::{Deserialize, Serialize};

use super::folder_store::{copy_into_mirror, CopyMethod, FolderPaths, WalkFile};
use super::FileVersionsError;
use crate::util::path_spelling::path_on_disk;

pub(super) const UNREADABLE: &str = "unreadable";
pub(super) const CLOUD_ONLY: &str = "cloud_only";
pub(super) const FOLDER_LIMIT: &str = "folder_limit";

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub(super) struct LeftOut {
    reasons: BTreeMap<String, String>,
    limit_from: Option<String>,
}

pub(super) struct LeftOutReason<'a> {
    pub(super) relative_path: &'a str,
    pub(super) reason: &'a str,
}

impl LeftOut {
    pub(super) fn note(&mut self, relative_path: &str, reason: &str) {
        self.reasons
            .insert(relative_path.to_string(), reason.to_string());
    }

    pub(super) fn note_limit(&mut self, relative_path: &str) {
        self.limit_from
            .get_or_insert_with(|| relative_path.to_string());
    }

    pub(super) fn reason_of(&self, relative_path: &str) -> Option<LeftOutReason<'_>> {
        let mut path = relative_path;
        loop {
            if let Some((found, reason)) = self.reasons.get_key_value(path) {
                return Some(LeftOutReason {
                    relative_path: found,
                    reason,
                });
            }
            let Some((parent, _)) = path.rsplit_once('/') else {
                break;
            };
            path = parent;
        }
        let cut = self.limit_from.as_deref()?;
        (walk_order(relative_path, cut) != Ordering::Less).then_some(LeftOutReason {
            relative_path: cut,
            reason: FOLDER_LIMIT,
        })
    }
}

fn walk_order(left: &str, right: &str) -> Ordering {
    let left: Vec<&str> = left.split('/').collect();
    let right: Vec<&str> = right.split('/').collect();
    for depth in 0..left.len().min(right.len()) {
        let is_folder = (depth + 1 < left.len(), depth + 1 < right.len());
        let order = is_folder
            .0
            .cmp(&is_folder.1)
            .then(left[depth].cmp(right[depth]));
        if order != Ordering::Equal {
            return order;
        }
    }
    left.len().cmp(&right.len())
}

pub(super) fn is_still_there(root: &Path, relative_path: &str) -> bool {
    match fs::symlink_metadata(root.join(relative_path)) {
        Ok(found) => {
            found.file_type().is_file()
                && path_on_disk(root, relative_path).as_deref() == Some(relative_path)
        }
        Err(error) => !matches!(error.kind(), ErrorKind::NotFound | ErrorKind::NotADirectory),
    }
}

pub(super) fn is_in_skipped_folder(relative_path: &str) -> bool {
    relative_path
        .rsplit_once('/')
        .is_some_and(|(folders, _)| folders.split('/').any(is_skipped_folder))
}

pub(super) fn is_skipped_folder(name: &str) -> bool {
    crate::reproducible_dirs::is_skipped_in_walk(name)
        || crate::reproducible_dirs::is_tool_cache(name)
}

#[cfg(target_os = "macos")]
pub(super) fn is_cloud_only(metadata: &fs::Metadata) -> bool {
    use std::os::macos::fs::MetadataExt;
    const SF_DATALESS: u32 = 0x4000_0000;
    metadata.st_flags() & SF_DATALESS != 0
}

#[cfg(windows)]
pub(super) fn is_cloud_only(metadata: &fs::Metadata) -> bool {
    use std::os::windows::fs::MetadataExt;
    metadata.is_file() && is_recalled_on_read(metadata.file_attributes())
}

#[cfg(any(windows, test))]
fn is_recalled_on_read(attributes: u32) -> bool {
    const FILE_ATTRIBUTE_RECALL_ON_OPEN: u32 = 0x0004_0000;
    const FILE_ATTRIBUTE_RECALL_ON_DATA_ACCESS: u32 = 0x0040_0000;
    attributes & (FILE_ATTRIBUTE_RECALL_ON_OPEN | FILE_ATTRIBUTE_RECALL_ON_DATA_ACCESS) != 0
}

#[cfg(not(any(target_os = "macos", windows)))]
pub(super) fn is_cloud_only(_metadata: &fs::Metadata) -> bool {
    false
}

pub(super) enum Read {
    Hash(String),
    Gone,
    Unreadable,
}

pub(super) fn read_hash(path: &Path) -> Read {
    match super::hash_file(path) {
        Ok(hash) => Read::Hash(hash),
        Err(FileVersionsError::Io(error)) if error.kind() == ErrorKind::NotFound => Read::Gone,
        Err(_) => Read::Unreadable,
    }
}

pub(super) enum Saved {
    Copied(CopyMethod),
    Gone,
    Unreadable,
}

pub(super) fn save_in_mirror(
    folder: &FolderPaths,
    file: &WalkFile,
) -> Result<Saved, FileVersionsError> {
    if let Ok(method) = copy_into_mirror(folder, &file.path, &file.relative_path) {
        return Ok(Saved::Copied(method));
    }
    match read_hash(&file.path) {
        Read::Gone => Ok(Saved::Gone),
        Read::Unreadable => Ok(Saved::Unreadable),
        Read::Hash(_) => {
            copy_into_mirror(folder, &file.path, &file.relative_path).map(Saved::Copied)
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_walk_reads_the_files_of_a_folder_before_its_subfolders() {
        let mut walked = vec!["b/one.md", "z.md", "a/deep/two.md", "a/one.md", "b.md"];
        walked.sort_by(|left, right| walk_order(left, right));

        assert_eq!(
            walked,
            vec!["b.md", "z.md", "a/one.md", "a/deep/two.md", "b/one.md"]
        );
    }

    #[test]
    fn a_file_onedrive_keeps_online_is_known_by_its_attributes() {
        let online = 0x0050_1620;
        let on_open = 0x0004_0020;
        let on_this_device = 0x0000_0420;
        let always_kept_here = 0x0008_0420;
        let plain = 0x0000_0020;

        assert!(is_recalled_on_read(online));
        assert!(is_recalled_on_read(on_open));
        for attributes in [on_this_device, always_kept_here, plain] {
            assert!(!is_recalled_on_read(attributes), "{attributes:#x}");
        }
    }

    #[cfg(windows)]
    #[test]
    fn a_file_on_this_disk_is_not_taken_for_one_that_is_online() {
        use windows_sys::Win32::Storage::FileSystem::{
            FILE_ATTRIBUTE_RECALL_ON_DATA_ACCESS, FILE_ATTRIBUTE_RECALL_ON_OPEN,
        };
        let file = std::env::temp_dir().join(format!("goodboy-cloud-{}", crate::util::uuid_v4()));
        fs::write(&file, "ledger").unwrap();

        assert!(!is_cloud_only(&fs::symlink_metadata(&file).unwrap()));
        assert!(is_recalled_on_read(FILE_ATTRIBUTE_RECALL_ON_DATA_ACCESS));
        assert!(is_recalled_on_read(FILE_ATTRIBUTE_RECALL_ON_OPEN));
        fs::remove_file(file).unwrap();
    }

    #[test]
    fn a_file_is_left_out_by_name_by_folder_and_past_the_limit() {
        let mut left_out = LeftOut::default();
        left_out.note("locked", UNREADABLE);
        left_out.note("plan.pages", CLOUD_ONLY);
        left_out.note_limit("m/one.md");
        left_out.note_limit("z/two.md");
        let reason = |path: &str| {
            left_out
                .reason_of(path)
                .map(|found| (found.relative_path.to_string(), found.reason.to_string()))
        };
        let named = |path: &str, words: &str| Some((path.to_string(), words.to_string()));

        assert_eq!(reason("locked/deep/a.md"), named("locked", UNREADABLE));
        assert_eq!(reason("plan.pages"), named("plan.pages", CLOUD_ONLY));
        assert_eq!(reason("m/one.md"), named("m/one.md", FOLDER_LIMIT));
        assert_eq!(reason("n/new.md"), named("m/one.md", FOLDER_LIMIT));
        assert_eq!(reason("new.md"), None);
        assert_eq!(reason("a/new.md"), None);
    }
}
