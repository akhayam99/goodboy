use super::git::git;
use std::path::Path;

const FILE: &str = "100644";
const SCRIPT: &str = "100755";
const LINK: &str = "120000";

pub(crate) struct DiskModes {
    has_script_mark: bool,
    has_links: bool,
}

impl DiskModes {
    pub(crate) fn of(root: &Path) -> Self {
        let told = git(
            root,
            &[
                "config",
                "--type=bool",
                "--get-regexp",
                r"^core\.(filemode|symlinks)$",
            ],
        )
        .unwrap_or_default();
        let is_kept = |key: &str| {
            told.lines()
                .filter_map(|line| line.split_once(' '))
                .filter(|(name, _)| *name == key)
                .last()
                .is_none_or(|(_, value)| value.trim() != "false")
        };
        Self {
            has_script_mark: is_kept("core.filemode"),
            has_links: is_kept("core.symlinks"),
        }
    }

    fn on_disk<'a>(&self, mode: &'a str) -> &'a str {
        match mode {
            SCRIPT if !self.has_script_mark => FILE,
            LINK if !self.has_links => FILE,
            _ => mode,
        }
    }

    pub(crate) fn are_same(&self, left: &str, right: &str) -> bool {
        self.on_disk(left) == self.on_disk(right)
    }
}
