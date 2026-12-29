use crate::util::native_path;
use sha2::{Digest, Sha256};
use std::path::{Path, PathBuf};

pub(super) const WORKTREE_PARENT: [&str; 2] = [".goodboy", "worktrees"];
const SHORT_ROOT: &str = "wt";
const REPO_KEY_LEN: usize = 8;

pub(crate) fn in_repo_parent(repo_path: &Path) -> PathBuf {
    repo_path.join(WORKTREE_PARENT[0]).join(WORKTREE_PARENT[1])
}

pub(crate) fn repo_key(repo_path: &Path) -> String {
    let resolved = native_path::canonical(repo_path).unwrap_or_else(|| repo_path.to_path_buf());
    let digest = Sha256::digest(native_path::compare_key(&resolved).as_bytes());
    digest
        .iter()
        .map(|byte| format!("{byte:02x}"))
        .collect::<String>()
        .chars()
        .take(REPO_KEY_LEN)
        .collect()
}

pub(crate) fn short_root_under(data_dir: &Path) -> PathBuf {
    data_dir.join(SHORT_ROOT)
}

pub(crate) fn short_parent_under(data_dir: &Path, repo_path: &Path) -> PathBuf {
    short_root_under(data_dir).join(repo_key(repo_path))
}

fn windows_data_dir() -> Option<PathBuf> {
    if !cfg!(windows) {
        return None;
    }
    crate::app_paths::data_dir().ok()
}

pub(crate) fn worktrees_parent(repo_path: &Path) -> PathBuf {
    match windows_data_dir() {
        Some(data) => short_parent_under(&data, repo_path),
        None => in_repo_parent(repo_path),
    }
}

pub(crate) fn worktrees_owner(repo_path: &Path) -> PathBuf {
    match windows_data_dir() {
        Some(data) => short_root_under(&data),
        None => repo_path.to_path_buf(),
    }
}

pub(crate) fn requested_parent(repo_path: &Path, requested: Option<PathBuf>) -> PathBuf {
    let is_moved_here =
        |dir: &PathBuf| cfg!(windows) && native_path::same(dir, &in_repo_parent(repo_path));
    match requested {
        Some(dir) if !is_moved_here(&dir) => dir,
        _ => worktrees_parent(repo_path),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[cfg(unix)]
    #[test]
    fn unix_worktrees_stay_inside_the_repo() {
        let repo = Path::new("/repos/ledger-core");
        assert_eq!(
            worktrees_parent(repo),
            PathBuf::from("/repos/ledger-core/.goodboy/worktrees")
        );
        assert_eq!(worktrees_owner(repo), PathBuf::from("/repos/ledger-core"));
        assert_eq!(
            requested_parent(repo, None),
            PathBuf::from("/repos/ledger-core/.goodboy/worktrees")
        );
        assert_eq!(
            requested_parent(
                repo,
                Some(PathBuf::from("/repos/ledger-core/.goodboy/worktrees"))
            ),
            PathBuf::from("/repos/ledger-core/.goodboy/worktrees")
        );
        assert_eq!(
            requested_parent(repo, Some(PathBuf::from("/elsewhere/notify-relay"))),
            PathBuf::from("/elsewhere/notify-relay")
        );
    }

    #[test]
    fn the_short_parent_is_a_stable_eight_character_key_per_repo() {
        let data = Path::new("/data/.goodboy");
        let first = short_parent_under(data, Path::new("/repos/ledger-core"));
        let again = short_parent_under(data, Path::new("/repos/ledger-core"));
        let other = short_parent_under(data, Path::new("/repos/notify-relay"));
        assert_eq!(first, again);
        assert_ne!(first, other);
        assert_eq!(first.parent(), Some(Path::new("/data/.goodboy/wt")));
        let key = first.file_name().unwrap().to_string_lossy().into_owned();
        assert_eq!(key.len(), 8);
        assert!(key.chars().all(|c| c.is_ascii_hexdigit()));
    }

    #[cfg(windows)]
    #[test]
    fn windows_worktrees_live_under_a_short_root_in_the_app_data_dir() {
        let repo = std::env::temp_dir().join("Harborline Deep Repo Name");
        let data = crate::app_paths::data_dir().expect("data dir");
        let parent = worktrees_parent(&repo);
        assert_eq!(parent, short_parent_under(&data, &repo));
        assert!(native_path::is_inside(&parent, &worktrees_owner(&repo)));
        assert!(!native_path::is_inside(&parent, &repo));
        let typed = PathBuf::from(format!("{}/.goodboy/worktrees", repo.display()));
        assert_eq!(requested_parent(&repo, Some(typed)), parent);
        assert_eq!(
            repo_key(Path::new(r"C:\Repos\Ledger-Core")),
            repo_key(Path::new("c:/repos/ledger-core"))
        );
    }
}
