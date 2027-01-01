use std::fs::{self, DirBuilder, File};
use std::io::Write;
use std::path::{Path, PathBuf};
use std::time::{Duration, SystemTime};

use super::files::Picked;
use crate::util::{system_now, uuid_v4};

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
    if !fs::symlink_metadata(root).is_ok_and(|meta| meta.is_dir()) {
        return;
    }
    let Ok(entries) = fs::read_dir(root) else {
        return;
    };
    for entry in entries.flatten() {
        if is_old(&entry.path(), now) {
            let _ = fs::remove_dir_all(entry.path());
        }
    }
}

pub(super) struct Copies {
    folder: PathBuf,
    pub(super) paths: Vec<PathBuf>,
}

impl Copies {
    pub(super) fn remove(&self) {
        let _ = fs::remove_dir_all(&self.folder);
    }
}

fn copy_into(folder: &Path, picked: &[Picked]) -> std::io::Result<Vec<PathBuf>> {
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

fn root() -> PathBuf {
    std::env::temp_dir().join(FOLDER)
}

pub(crate) fn sweep_old_copies() {
    sweep(&root(), system_now());
}

fn copies_under(root: &Path, picked: &[Picked]) -> Option<Copies> {
    let mut copies = Copies {
        folder: root.join(uuid_v4()),
        paths: Vec::new(),
    };
    match copy_into(&copies.folder, picked) {
        Ok(paths) => copies.paths = paths,
        Err(_) => {
            copies.remove();
            return None;
        }
    }
    Some(copies)
}

pub(super) fn copies_of(picked: &[Picked]) -> Option<Copies> {
    let root = root();
    private_folder(&root).ok()?;
    sweep(&root, system_now());
    copies_under(&root, picked)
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

    #[cfg(unix)]
    #[test]
    fn a_folder_that_leads_elsewhere_is_never_swept() {
        let base = std::env::temp_dir().join(format!("goodboy-sweep-{}", uuid_v4()));
        private_folder(&base.join("real").join("one")).expect("folder");
        std::os::unix::fs::symlink(base.join("real"), base.join("link")).expect("a link");

        sweep(
            &base.join("link"),
            SystemTime::now() + KEPT_FOR + Duration::from_secs(60),
        );

        assert!(base.join("real").join("one").exists());
        let _ = fs::remove_dir_all(base);
    }
}
