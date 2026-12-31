use std::fs::{self, DirBuilder, File};
use std::io::Write;
use std::path::{Path, PathBuf};
use std::time::{Duration, SystemTime};

use super::files::Picked;
use crate::util::uuid_v4;

const FOLDER: &str = "goodboy-handed-files";
const KEPT_FOR: Duration = Duration::from_secs(24 * 60 * 60);

fn private_folder(path: &Path) -> std::io::Result<()> {
    let mut builder = DirBuilder::new();
    builder.recursive(true);
    #[cfg(unix)]
    {
        use std::os::unix::fs::DirBuilderExt;
        builder.mode(0o700);
    }
    builder.create(path)
}

fn is_old(path: &Path, now: SystemTime) -> bool {
    fs::symlink_metadata(path)
        .and_then(|meta| meta.modified())
        .ok()
        .and_then(|at| now.duration_since(at).ok())
        .is_some_and(|age| age > KEPT_FOR)
}

fn sweep(root: &Path, now: SystemTime) {
    let Ok(entries) = fs::read_dir(root) else {
        return;
    };
    for entry in entries.flatten() {
        if is_old(&entry.path(), now) {
            let _ = fs::remove_dir_all(entry.path());
        }
    }
}

fn copy_into(root: &Path, picked: &[Picked]) -> std::io::Result<Vec<PathBuf>> {
    let folder = root.join(uuid_v4());
    let mut paths = Vec::with_capacity(picked.len());
    for (at, one) in picked.iter().enumerate() {
        let place = folder.join(at.to_string());
        private_folder(&place)?;
        let path = place.join(&one.stamp.name);
        let mut file = File::create_new(&path)?;
        file.write_all(&one.bytes)?;
        let modified = u64::try_from(one.stamp.modified_ms).unwrap_or_default();
        file.set_modified(SystemTime::UNIX_EPOCH + Duration::from_millis(modified))?;
        paths.push(path);
    }
    Ok(paths)
}

pub(super) fn copies_of(picked: &[Picked]) -> Option<Vec<PathBuf>> {
    let root = std::env::temp_dir().join(FOLDER);
    private_folder(&root).ok()?;
    sweep(&root, SystemTime::now());
    copy_into(&root, picked).ok()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn drops_only_the_copies_of_another_day() {
        let root = std::env::temp_dir().join(format!("goodboy-sweep-{}", uuid_v4()));
        private_folder(&root.join("one")).expect("folder");

        sweep(&root, SystemTime::now());
        assert!(root.join("one").exists());

        sweep(
            &root,
            SystemTime::now() + KEPT_FOR + Duration::from_secs(60),
        );
        assert!(!root.join("one").exists());
        let _ = fs::remove_dir_all(root);
    }
}
