use std::path::{Path, PathBuf};

use crate::util::native_path::canonicalize;
use crate::util::scoped_path::FolderMark;

#[derive(Clone, Debug, PartialEq, Eq)]
pub(crate) struct Folder {
    pub(super) path: PathBuf,
    pub(crate) real: PathBuf,
    pub(super) mark: FolderMark,
}

impl Folder {
    pub(crate) fn held(path: &Path) -> Option<Self> {
        let mark = FolderMark::of(&std::fs::metadata(path).ok()?)?;
        let folder = Self {
            path: path.to_path_buf(),
            real: canonicalize(path).ok()?,
            mark,
        };
        folder.is_in_place().then_some(folder)
    }

    pub(super) fn is_in_place(&self) -> bool {
        std::fs::symlink_metadata(&self.real)
            .ok()
            .and_then(|meta| FolderMark::of(&meta))
            == Some(self.mark)
    }
}
