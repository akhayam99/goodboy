#![cfg_attr(not(windows), allow(dead_code))]

use std::path::{Path, PathBuf};
use std::time::SystemTime;

const LAUNCHER: &str = "cursor-agent.cmd";
const VERSIONS: &str = "versions";
const NODE: &str = "node.exe";
const SCRIPT: &str = "index.js";

pub(crate) const UNKNOWN_SHAPE: &str =
    "This version of Cursor doesn't start from here. Update Cursor, then try again.";

pub(crate) struct Behind {
    pub node: PathBuf,
    pub script: PathBuf,
}

pub(crate) fn is_cursor_launcher(path: &Path) -> bool {
    path.file_name()
        .is_some_and(|name| name.eq_ignore_ascii_case(LAUNCHER))
}

fn day_of(name: &str) -> Option<[u32; 3]> {
    let (day, build) = name.split_once('-').unwrap_or((name, ""));
    if build.contains('.') {
        return None;
    }
    let numbers: Vec<u32> = day
        .split('.')
        .map(|number| number.parse().ok())
        .collect::<Option<_>>()?;
    numbers.try_into().ok()
}

fn version_in(folder: &Path) -> Option<(([u32; 3], SystemTime), Behind)> {
    let day = day_of(folder.file_name()?.to_str()?)?;
    let behind = Behind {
        node: folder.join(NODE),
        script: folder.join(SCRIPT),
    };
    if !behind.node.is_file() || !behind.script.is_file() {
        return None;
    }
    let made = std::fs::metadata(folder).and_then(|facts| facts.modified());
    Some(((day, made.unwrap_or(SystemTime::UNIX_EPOCH)), behind))
}

pub(crate) fn newest_behind(launcher: &Path) -> Option<Behind> {
    std::fs::read_dir(launcher.parent()?.join(VERSIONS))
        .ok()?
        .flatten()
        .filter_map(|entry| version_in(&entry.path()))
        .max_by_key(|(order, _)| *order)
        .map(|(_, behind)| behind)
}

#[cfg(test)]
mod tests {
    use super::*;

    struct Installed(PathBuf);

    impl Installed {
        fn new() -> Self {
            let root =
                std::env::temp_dir().join(format!("goodboy cursor è {}", crate::util::uuid_v4()));
            std::fs::create_dir_all(&root).expect("a folder");
            Self(root)
        }

        fn has(&self, version: &str, files: &[&str]) {
            let folder = self.0.join(VERSIONS).join(version);
            std::fs::create_dir_all(&folder).expect("a version");
            for file in files {
                std::fs::write(folder.join(file), "").expect("a file");
            }
        }

        fn launcher(&self) -> PathBuf {
            self.0.join(LAUNCHER)
        }
    }

    impl Drop for Installed {
        fn drop(&mut self) {
            let _ = std::fs::remove_dir_all(&self.0);
        }
    }

    #[test]
    fn the_newest_whole_version_is_started_by_its_own_node() {
        let installed = Installed::new();
        installed.has("2026.9.30-0a1b2c3", &[NODE, SCRIPT]);
        installed.has("2026.11.05-1b2c3d4", &[NODE, SCRIPT]);
        installed.has("2026.12.23-2c3d4e5", &[SCRIPT]);
        installed.has("cache", &[NODE, SCRIPT]);

        let behind = newest_behind(&installed.launcher()).expect("a version");

        let newest = installed.0.join(VERSIONS).join("2026.11.05-1b2c3d4");
        assert_eq!(behind.node, newest.join(NODE));
        assert_eq!(behind.script, newest.join(SCRIPT));
    }

    #[test]
    fn a_copy_that_an_update_has_not_put_in_place_is_never_started() {
        let installed = Installed::new();
        let version = "2026.11.05-1b2c3d4";
        for name in [
            version.to_string(),
            format!("{version}.previous"),
            format!("{version}.new"),
        ] {
            installed.has(&name, &[NODE, SCRIPT]);
        }

        let behind = newest_behind(&installed.launcher()).expect("a version");

        let in_place = installed.0.join(VERSIONS).join(version);
        assert_eq!(behind.node, in_place.join(NODE));
    }

    #[test]
    fn a_folder_with_another_shape_gives_no_answer() {
        let installed = Installed::new();
        assert!(newest_behind(&installed.launcher()).is_none());

        installed.has("latest", &[NODE, SCRIPT]);
        assert!(newest_behind(&installed.launcher()).is_none());
    }

    #[test]
    fn only_the_launcher_of_cursor_is_read_this_way() {
        assert!(is_cursor_launcher(Path::new("Cursor-Agent.CMD")));
        assert!(!is_cursor_launcher(Path::new("cursor-agent.exe")));
        assert!(!is_cursor_launcher(Path::new("agent.cmd")));
    }
}
