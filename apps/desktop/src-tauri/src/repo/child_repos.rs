use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicUsize, Ordering};

use crate::util::native_path::{canonicalize, refusal_of};

use super::{is_repo_root, local_default_branch, on_disk, ChildRepo};

const MAX_ASKS_AT_ONCE: usize = 4;

struct Child {
    name: String,
    path: PathBuf,
}

impl Child {
    fn repo(&self, answer: RepoAnswer) -> ChildRepo {
        ChildRepo {
            name: self.name.clone(),
            path: self.path.to_string_lossy().into_owned(),
            default_branch: answer.default_branch,
        }
    }
}

struct RepoAnswer {
    default_branch: Option<String>,
}

fn children_of(parent: &Path) -> Vec<Child> {
    let Ok(entries) = std::fs::read_dir(parent) else {
        return Vec::new();
    };
    entries
        .flatten()
        .filter_map(|entry| {
            let name = entry.file_name().to_string_lossy().into_owned();
            if name.starts_with('.') {
                return None;
            }
            let path = canonicalize(entry.path()).ok()?;
            (path.is_dir() && path.join(".git").exists()).then_some(Child { name, path })
        })
        .collect()
}

fn read_on_disk(path: &Path) -> Option<RepoAnswer> {
    if refusal_of(path).is_some() {
        return None;
    }
    on_disk::read(path).map(|found| RepoAnswer {
        default_branch: found.default_branch,
    })
}

fn ask_git(path: &Path) -> Option<RepoAnswer> {
    is_repo_root(path).then(|| RepoAnswer {
        default_branch: local_default_branch(path),
    })
}

fn answers_of<Ask>(children: &[Child], ask: &Ask) -> Vec<ChildRepo>
where
    Ask: Fn(&Path) -> Option<RepoAnswer> + Sync,
{
    let next = AtomicUsize::new(0);
    let work = || {
        std::iter::from_fn(|| children.get(next.fetch_add(1, Ordering::Relaxed)))
            .filter_map(|child| ask(&child.path).map(|answer| child.repo(answer)))
            .collect::<Vec<ChildRepo>>()
    };
    std::thread::scope(|scope| {
        let workers: Vec<_> = (0..children.len().min(MAX_ASKS_AT_ONCE))
            .map(|_| scope.spawn(work))
            .collect();
        workers
            .into_iter()
            .flat_map(|worker| worker.join().unwrap_or_default())
            .collect()
    })
}

fn scan<Ask>(parent: &Path, ask: &Ask) -> Vec<ChildRepo>
where
    Ask: Fn(&Path) -> Option<RepoAnswer> + Sync,
{
    if refusal_of(parent).is_some() {
        return Vec::new();
    }
    let mut repos = Vec::new();
    let mut unread = Vec::new();
    for child in children_of(parent) {
        match read_on_disk(&child.path) {
            Some(answer) => repos.push(child.repo(answer)),
            None => unread.push(child),
        }
    }
    repos.extend(answers_of(&unread, ask));
    repos.sort();
    repos
}

pub(super) fn scan_child_repos_blocking(path: String) -> Vec<ChildRepo> {
    scan(Path::new(path.trim()), &ask_git)
}

#[cfg(test)]
mod tests;
