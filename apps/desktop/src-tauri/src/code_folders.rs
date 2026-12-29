use std::collections::HashSet;
use std::fs::Metadata;
use std::path::{Path, PathBuf};
use std::time::{Duration, Instant, UNIX_EPOCH};

use serde::Serialize;

const PARENT_NAMES: [&str; 15] = [
    "Code",
    "Developer",
    "Projects",
    "Work",
    "Dev",
    "Src",
    "Repos",
    "Repositories",
    "GitHub",
    "GitLab",
    "Git",
    "Workspace",
    "Workspaces",
    "Coding",
    "Programming",
];

const MAX_FOLDERS: usize = 200;
const MAX_TIME: Duration = Duration::from_millis(1500);
const GIT_FOLDER: &str = ".git";
const DATED_GIT_FILES: [&str; 2] = ["HEAD", "index"];

#[derive(Debug, Clone, Copy, Serialize, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum SearchCut {
    Folders,
    Time,
}

#[derive(Debug, Clone, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct FoundRepository {
    pub name: String,
    pub path: String,
    pub last_used_at: Option<u64>,
}

#[derive(Debug, Clone, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct FoundCodeFolder {
    pub path: String,
    pub last_used_at: Option<u64>,
    pub repositories: Vec<FoundRepository>,
}

#[derive(Debug, Default, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct CodeFolderSearch {
    pub looked_in: Vec<String>,
    pub folders: Vec<FoundCodeFolder>,
    pub cut: Option<SearchCut>,
}

struct Limits {
    folders: usize,
    time: Duration,
}

struct Budget {
    left: usize,
    deadline: Instant,
    cut: Option<SearchCut>,
}

impl Budget {
    fn has_time(&mut self) -> bool {
        if self.cut.is_some() {
            return false;
        }
        if Instant::now() >= self.deadline {
            self.cut = Some(SearchCut::Time);
            return false;
        }
        true
    }

    fn take(&mut self) -> bool {
        if !self.has_time() {
            return false;
        }
        if self.left == 0 {
            self.cut = Some(SearchCut::Folders);
            return false;
        }
        self.left -= 1;
        true
    }
}

struct Folder {
    path: PathBuf,
    changed_at: Option<u64>,
}

#[tauri::command]
pub async fn find_code_folders() -> CodeFolderSearch {
    tauri::async_runtime::spawn_blocking(|| {
        dirs::home_dir()
            .map(|home| {
                find_in(
                    &home,
                    Limits {
                        folders: MAX_FOLDERS,
                        time: MAX_TIME,
                    },
                )
            })
            .unwrap_or_default()
    })
    .await
    .unwrap_or_default()
}

fn find_in(home: &Path, limits: Limits) -> CodeFolderSearch {
    let Ok(home_facts) = std::fs::symlink_metadata(home) else {
        return CodeFolderSearch::default();
    };
    let mut budget = Budget {
        left: limits.folders,
        deadline: Instant::now() + limits.time,
        cut: None,
    };
    let parents = existing_parents(home, &home_facts);
    let mut folders: Vec<FoundCodeFolder> = Vec::new();
    let mut nested: Vec<Folder> = Vec::new();

    for parent in &parents {
        if let Some(repository) = repository_at(&parent.path) {
            folders.push(folder_of(&parent.path, vec![repository]));
            continue;
        }
        for child in real_folders_in(&parent.path, &home_facts, &mut budget) {
            if !budget.take() {
                break;
            }
            match repository_at(&child.path) {
                Some(repository) => folders.push(folder_of(&child.path, vec![repository])),
                None => nested.push(child),
            }
        }
    }

    nested.sort_by_key(|folder| std::cmp::Reverse(folder.changed_at));
    for group in &nested {
        let mut repositories: Vec<FoundRepository> = Vec::new();
        for child in real_folders_in(&group.path, &home_facts, &mut budget) {
            if !budget.take() {
                break;
            }
            repositories.extend(repository_at(&child.path));
        }
        if !repositories.is_empty() {
            folders.push(folder_of(&group.path, repositories));
        }
    }

    folders.sort_by(|a, b| {
        b.last_used_at
            .cmp(&a.last_used_at)
            .then_with(|| a.path.cmp(&b.path))
    });
    CodeFolderSearch {
        looked_in: parents.iter().map(|parent| text_of(&parent.path)).collect(),
        folders,
        cut: budget.cut,
    }
}

fn existing_parents(home: &Path, home_facts: &Metadata) -> Vec<Folder> {
    let mut seen: HashSet<PathBuf> = HashSet::new();
    PARENT_NAMES
        .iter()
        .flat_map(|name| [(*name).to_string(), name.to_lowercase()])
        .filter_map(|name| {
            let path = home.join(name);
            let facts = std::fs::symlink_metadata(&path).ok()?;
            if !is_real_local_folder(&facts, home_facts) {
                return None;
            }
            let resolved = crate::util::native_path::canonicalize(&path).ok()?;
            let path = home.join(resolved.file_name()?);
            seen.insert(resolved).then(|| Folder {
                path,
                changed_at: millis_of(&facts),
            })
        })
        .collect()
}

fn real_folders_in(path: &Path, home_facts: &Metadata, budget: &mut Budget) -> Vec<Folder> {
    if !budget.has_time() {
        return Vec::new();
    }
    let Ok(entries) = std::fs::read_dir(path) else {
        return Vec::new();
    };
    let mut folders: Vec<Folder> = Vec::new();
    for entry in entries.flatten() {
        if !budget.has_time() {
            break;
        }
        if entry.file_name().to_string_lossy().starts_with('.') {
            continue;
        }
        let Ok(facts) = entry.metadata() else {
            continue;
        };
        if is_real_local_folder(&facts, home_facts) {
            folders.push(Folder {
                path: entry.path(),
                changed_at: millis_of(&facts),
            });
        }
    }
    folders.sort_by(|a, b| {
        b.changed_at
            .cmp(&a.changed_at)
            .then_with(|| a.path.cmp(&b.path))
    });
    folders
}

fn repository_at(path: &Path) -> Option<FoundRepository> {
    let git = path.join(GIT_FOLDER);
    let is_repository = std::fs::symlink_metadata(&git).is_ok_and(|facts| facts.is_dir());
    if !is_repository {
        return None;
    }
    Some(FoundRepository {
        name: path.file_name()?.to_string_lossy().into_owned(),
        path: text_of(path),
        last_used_at: DATED_GIT_FILES
            .iter()
            .filter_map(|name| std::fs::symlink_metadata(git.join(name)).ok())
            .filter_map(|facts| millis_of(&facts))
            .max(),
    })
}

fn folder_of(path: &Path, mut repositories: Vec<FoundRepository>) -> FoundCodeFolder {
    repositories.sort_by(|a, b| {
        b.last_used_at
            .cmp(&a.last_used_at)
            .then_with(|| a.name.cmp(&b.name))
    });
    FoundCodeFolder {
        path: text_of(path),
        last_used_at: repositories
            .first()
            .and_then(|repository| repository.last_used_at),
        repositories,
    }
}

fn text_of(path: &Path) -> String {
    path.to_string_lossy().into_owned()
}

fn millis_of(facts: &Metadata) -> Option<u64> {
    let since = facts.modified().ok()?.duration_since(UNIX_EPOCH).ok()?;
    u64::try_from(since.as_millis()).ok()
}

fn is_real_local_folder(facts: &Metadata, home_facts: &Metadata) -> bool {
    facts.is_dir() && is_on_the_same_disk(facts, home_facts) && !is_kept_in_the_cloud(facts)
}

#[cfg(unix)]
fn is_on_the_same_disk(facts: &Metadata, home_facts: &Metadata) -> bool {
    use std::os::unix::fs::MetadataExt;
    facts.dev() == home_facts.dev()
}

#[cfg(not(unix))]
fn is_on_the_same_disk(_facts: &Metadata, _home_facts: &Metadata) -> bool {
    true
}

#[cfg(target_os = "macos")]
fn is_kept_in_the_cloud(facts: &Metadata) -> bool {
    use std::os::macos::fs::MetadataExt;
    const SF_DATALESS: u32 = 0x4000_0000;
    facts.st_flags() & SF_DATALESS != 0
}

#[cfg(not(target_os = "macos"))]
fn is_kept_in_the_cloud(_facts: &Metadata) -> bool {
    false
}

#[cfg(test)]
mod tests;
