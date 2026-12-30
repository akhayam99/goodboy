use crate::util::native_path;
use std::path::{Path, PathBuf};

const LINK: &str = ".git";
const BACK_LINK: &str = "gitdir";

fn admin_dir_of(folder: &Path) -> Option<PathBuf> {
    let text = std::fs::read_to_string(folder.join(LINK)).ok()?;
    let named = text.trim().strip_prefix("gitdir:")?.trim();
    native_path::canonical(&folder.join(native_path::from_git(named)))
}

pub(super) fn is_linked_both_ways(folder: &Path) -> bool {
    let Some(admin) = admin_dir_of(folder) else {
        return false;
    };
    let Ok(text) = std::fs::read_to_string(admin.join(BACK_LINK)) else {
        return false;
    };
    let back = native_path::canonical(&admin.join(native_path::from_git(text.trim())));
    back.is_some() && back == native_path::canonical(&folder.join(LINK))
}
