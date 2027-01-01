use super::git::git_as_written;
use crate::util::composed_name::{composed, is_composed_alike};
use crate::util::path_spelling::path_on_disk;
use std::cell::OnceCell;
use std::collections::HashSet;
use std::path::Path;

pub(super) struct NamesOnDisk<'a> {
    cwd: &'a Path,
    tracked: OnceCell<HashSet<String>>,
}

impl<'a> NamesOnDisk<'a> {
    pub(super) fn of(cwd: &'a Path) -> Self {
        Self {
            cwd,
            tracked: OnceCell::new(),
        }
    }

    pub(super) fn holds_file(&self, path: &str) -> bool {
        if !self.cwd.join(path).is_file() {
            return false;
        }
        path_on_disk(self.cwd, path).is_some_and(|held| {
            is_composed_alike(&held, path) || (self.is_tracked(path) && !self.is_tracked(&held))
        })
    }

    fn is_tracked(&self, path: &str) -> bool {
        self.tracked
            .get_or_init(|| {
                git_as_written(self.cwd, &["ls-files", "-z"])
                    .map(|raw| raw.split('\0').map(composed).collect())
                    .unwrap_or_default()
            })
            .contains(&composed(path))
    }
}
