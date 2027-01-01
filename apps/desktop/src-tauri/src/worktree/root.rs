use super::places::{is_by_rename, known_places, Places};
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

pub(super) fn short_root() -> Option<PathBuf> {
    windows_data_dir().map(|data| short_root_under(&data))
}

pub(crate) fn shared_roots() -> Vec<PathBuf> {
    short_root()
        .into_iter()
        .chain(known_places().every())
        .collect()
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(crate) enum Holding {
    Own,
    OtherKey,
}

pub(crate) struct WorktreeHome {
    pub(crate) repo_path: PathBuf,
    pub(crate) parent: PathBuf,
    pub(crate) is_by_rename: bool,
    default_parent: PathBuf,
    owner: PathBuf,
    shared_roots: Vec<PathBuf>,
}

pub(super) fn is_repo_key(name: &str) -> bool {
    name.len() == REPO_KEY_LEN && name.chars().all(|c| c.is_ascii_hexdigit())
}

impl WorktreeHome {
    pub(crate) fn of(repo_path: &Path) -> Self {
        let home = match windows_data_dir() {
            Some(data) => Self::short_under(&data, repo_path),
            None => Self {
                repo_path: repo_path.to_path_buf(),
                parent: in_repo_parent(repo_path),
                is_by_rename: is_by_rename(),
                default_parent: in_repo_parent(repo_path),
                owner: repo_path.to_path_buf(),
                shared_roots: Vec::new(),
            },
        };
        home.with_places(&known_places())
    }

    fn with_places(mut self, places: &Places) -> Self {
        if let Some(chosen) = &places.chosen {
            self.parent = chosen.join(repo_key(&self.repo_path));
        }
        self.shared_roots.extend(places.every());
        self
    }

    pub(crate) fn short_under(data_dir: &Path, repo_path: &Path) -> Self {
        let root = short_root_under(data_dir);
        Self {
            repo_path: repo_path.to_path_buf(),
            parent: short_parent_under(data_dir, repo_path),
            is_by_rename: true,
            default_parent: short_parent_under(data_dir, repo_path),
            owner: root.clone(),
            shared_roots: vec![root],
        }
    }

    pub(crate) fn parents(&self) -> Vec<PathBuf> {
        let key = repo_key(&self.repo_path);
        let mut found = vec![self.default_parent.clone()];
        for parent in self.shared_roots.iter().map(|root| root.join(&key)) {
            if !found.contains(&parent) {
                found.push(parent);
            }
        }
        found
    }

    fn own_parents(&self) -> Vec<PathBuf> {
        let key = repo_key(&self.repo_path);
        let shared = self.shared_roots.iter().map(|root| (root, root.join(&key)));
        std::iter::once((&self.owner, self.default_parent.clone()))
            .chain(shared)
            .filter_map(|(owner, parent)| {
                let owner = native_path::canonical(owner)?;
                native_path::canonical(&parent).filter(|found| found.starts_with(owner))
            })
            .collect()
    }

    #[cfg(all(test, unix))]
    pub(crate) fn own_parent(&self) -> Option<PathBuf> {
        let parent = native_path::canonical(&self.parent)?;
        self.own_parents().contains(&parent).then_some(parent)
    }

    pub(crate) fn is_there(&self) -> bool {
        !self.own_parents().is_empty() || self.shared_roots.iter().any(|root| root.is_dir())
    }

    pub(crate) fn holding_of(&self, parent: &Path) -> Option<Holding> {
        if self.own_parents().iter().any(|own| own == parent) {
            return Some(Holding::Own);
        }
        let is_key = parent
            .file_name()
            .is_some_and(|name| is_repo_key(&name.to_string_lossy()));
        let is_below = self
            .shared_roots
            .iter()
            .filter_map(|root| native_path::canonical(root))
            .any(|root| parent.parent() == Some(root.as_path()));
        (is_key && is_below).then_some(Holding::OtherKey)
    }

    pub(crate) fn is_beside(&self, parent: &Path) -> bool {
        native_path::canonical(parent)
            .is_some_and(|found| self.holding_of(&found) == Some(Holding::OtherKey))
    }

    pub(crate) fn parent_wanted_by(&self, target: &Path) -> PathBuf {
        let wanted = target.parent().filter(|parent| {
            let is_key = parent
                .file_name()
                .is_some_and(|name| is_repo_key(&name.to_string_lossy()));
            let is_below = self.shared_roots.iter().any(|root| {
                parent
                    .parent()
                    .is_some_and(|above| native_path::same(above, root))
            });
            is_key && is_below
        });
        wanted.unwrap_or(&self.default_parent).to_path_buf()
    }
}

pub(crate) fn worktrees_parent(repo_path: &Path) -> PathBuf {
    WorktreeHome::of(repo_path).parent
}

pub(crate) fn requested_parent(repo_path: &Path, requested: Option<PathBuf>) -> PathBuf {
    let is_elsewhere = cfg!(windows) || known_places().chosen.is_some();
    let is_moved_here =
        |dir: &PathBuf| is_elsewhere && native_path::same(dir, &in_repo_parent(repo_path));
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
        assert_eq!(
            WorktreeHome::of(repo).owner,
            PathBuf::from("/repos/ledger-core")
        );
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
        assert!(native_path::is_inside(
            &parent,
            &WorktreeHome::of(&repo).owner
        ));
        assert!(!native_path::is_inside(&parent, &repo));
        let typed = PathBuf::from(format!("{}/.goodboy/worktrees", repo.display()));
        assert_eq!(requested_parent(&repo, Some(typed)), parent);
        assert_eq!(
            repo_key(Path::new(r"C:\Repos\Ledger-Core")),
            repo_key(Path::new("c:/repos/ledger-core"))
        );
    }
}
