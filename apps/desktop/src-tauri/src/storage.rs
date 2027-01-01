use std::collections::HashMap;
use std::path::{Path, PathBuf};

use serde::{Deserialize, Serialize};

pub mod cleanup;
pub mod other_tools;

use crate::worktree::{
    canonical_path, folder_verdict, git, ignored_files_at_risk_with, in_progress_operation,
    is_of_another, local_only_commit_count, parse_porcelain, parse_working_tree, FolderVerdict,
    GitWorkingTree, ProjectRoots, RunGit, WorktreeError, WorktreeHome, WorktreeRemovalReason,
};

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct FolderFactsRequest {
    pub repo_root: String,
    pub path: String,
}

#[derive(Debug, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct WorktreeFolderFacts {
    pub path: String,
    pub exists: bool,
    pub is_registered: bool,
    pub branch: Option<String>,
    pub last_commit_at: Option<i64>,
    pub local_only_commits: Option<u32>,
    pub changed_files: u32,
    pub changed_sample: Option<String>,
    pub ignored_files: u32,
    pub ignored_sample: Option<String>,
    pub reasons: Vec<WorktreeRemovalReason>,
    pub verdict: FolderVerdict,
}

impl WorktreeFolderFacts {
    fn used_by_project(mut self) -> Self {
        self.reasons.push(WorktreeRemovalReason::UsedByProject);
        self.verdict = folder_verdict(&self.reasons, self.changed_files, self.is_registered);
        self
    }

    fn used_by_removed_project(mut self) -> Self {
        self.reasons
            .push(WorktreeRemovalReason::UsedByRemovedProject);
        self
    }
}

#[derive(Debug, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct DiskFree {
    pub free_bytes: Option<u64>,
    pub total_bytes: Option<u64>,
}

fn empty_facts(
    path: &str,
    exists: bool,
    reasons: Vec<WorktreeRemovalReason>,
) -> WorktreeFolderFacts {
    WorktreeFolderFacts {
        path: path.to_string(),
        exists,
        is_registered: false,
        branch: None,
        last_commit_at: None,
        local_only_commits: None,
        changed_files: 0,
        changed_sample: None,
        ignored_files: 0,
        ignored_sample: None,
        verdict: folder_verdict(&reasons, 0, false),
        reasons,
    }
}

pub(crate) fn registered_worktrees(
    repo_root: &Path,
    run_git: RunGit,
) -> Vec<(PathBuf, Option<String>)> {
    run_git(repo_root, &["worktree", "list", "--porcelain"])
        .map(|stdout| {
            parse_porcelain(&stdout)
                .into_iter()
                .filter(|entry| !entry.is_main)
                .filter_map(|entry| {
                    let branch = entry
                        .branch
                        .map(|name| name.trim_start_matches("refs/heads/").to_string());
                    canonical_path(Path::new(&entry.path)).map(|path| (path, branch))
                })
                .collect()
        })
        .unwrap_or_default()
}

fn status_facts(
    folder: &Path,
    run_git: RunGit,
) -> (u32, Option<String>, Vec<WorktreeRemovalReason>) {
    let Ok(raw) = run_git(folder, &["status", "--porcelain=v1"]) else {
        return (0, None, vec![WorktreeRemovalReason::StatusUnavailable]);
    };
    let sample = raw
        .lines()
        .find(|line| line.len() > 3)
        .map(|line| line[3..].trim().to_string());
    let mut reasons = Vec::new();
    let mut changed_files = 0;
    if let GitWorkingTree::Known {
        staged,
        unstaged,
        untracked,
        unmerged,
        changed,
    } = parse_working_tree(&raw)
    {
        changed_files = changed;
        if staged > 0 {
            reasons.push(WorktreeRemovalReason::StagedChanges);
        }
        if unstaged > 0 {
            reasons.push(WorktreeRemovalReason::UnstagedChanges);
        }
        if untracked > 0 {
            reasons.push(WorktreeRemovalReason::UntrackedFiles);
        }
        if unmerged > 0 {
            reasons.push(WorktreeRemovalReason::UnmergedConflicts);
        }
    }
    if in_progress_operation(folder).is_some() {
        reasons.push(WorktreeRemovalReason::OperationInProgress);
    }
    (changed_files, sample, reasons)
}

fn last_commit_at(folder: &Path, run_git: RunGit) -> Option<i64> {
    run_git(folder, &["log", "-1", "--format=%ct"])
        .ok()
        .and_then(|raw| raw.trim().parse::<i64>().ok())
        .map(|seconds| seconds.saturating_mul(1000))
}

pub(crate) fn folder_facts_with(
    repo_root: &Path,
    path: &str,
    registered: &[(PathBuf, Option<String>)],
    run_git: RunGit,
    is_lease_live: &mut dyn FnMut(&Path) -> bool,
    local_only: &mut dyn FnMut(&Path) -> Option<u32>,
) -> WorktreeFolderFacts {
    folder_facts_in(
        &WorktreeHome::of(repo_root),
        path,
        registered,
        run_git,
        is_lease_live,
        local_only,
    )
}

fn folder_facts_in(
    home: &WorktreeHome,
    path: &str,
    registered: &[(PathBuf, Option<String>)],
    run_git: RunGit,
    is_lease_live: &mut dyn FnMut(&Path) -> bool,
    local_only: &mut dyn FnMut(&Path) -> Option<u32>,
) -> WorktreeFolderFacts {
    let target = Path::new(path);
    if crate::worktree::is_away(target) {
        return empty_facts(path, true, vec![WorktreeRemovalReason::PlaceAway]);
    }
    if !home.is_there() {
        return empty_facts(
            path,
            target.exists(),
            vec![WorktreeRemovalReason::OutsideWorktreeFolder],
        );
    }
    let is_symlink = std::fs::symlink_metadata(target)
        .map(|meta| meta.file_type().is_symlink())
        .unwrap_or(false);
    let Some(folder) = canonical_path(target).filter(|_| !is_symlink) else {
        let reasons = match target.exists() || is_symlink {
            true => vec![WorktreeRemovalReason::OutsideWorktreeFolder],
            false => Vec::new(),
        };
        return empty_facts(path, target.exists(), reasons);
    };
    let is_held = folder
        .parent()
        .is_some_and(|parent| home.holding_of(parent).is_some());
    if !is_held || !folder.is_dir() {
        return empty_facts(
            path,
            true,
            vec![WorktreeRemovalReason::OutsideWorktreeFolder],
        );
    }
    let mut reasons = Vec::new();
    if is_lease_live(&folder) {
        reasons.push(WorktreeRemovalReason::WriterLeaseHeld);
    }
    let Some((_, branch)) = registered.iter().find(|(entry, _)| entry == &folder) else {
        reasons.push(match is_of_another(home, &folder) {
            true => WorktreeRemovalReason::DifferentRepository,
            false => WorktreeRemovalReason::NotRegistered,
        });
        return WorktreeFolderFacts {
            verdict: folder_verdict(&reasons, 0, false),
            reasons,
            ..empty_facts(path, true, Vec::new())
        };
    };
    let (changed_files, changed_sample, status_reasons) = status_facts(&folder, run_git);
    reasons.extend(status_reasons);
    let ignored = ignored_files_at_risk_with(&folder, run_git);
    match &ignored {
        Some(found) if found.count == 0 => {}
        Some(_) => reasons.push(WorktreeRemovalReason::IgnoredFiles),
        None if reasons.contains(&WorktreeRemovalReason::StatusUnavailable) => {}
        None => reasons.push(WorktreeRemovalReason::StatusUnavailable),
    }
    WorktreeFolderFacts {
        path: path.to_string(),
        exists: true,
        is_registered: true,
        branch: branch.clone(),
        last_commit_at: last_commit_at(&folder, run_git),
        local_only_commits: local_only(&folder),
        changed_files,
        changed_sample,
        ignored_files: ignored.as_ref().map_or(0, |found| found.count),
        ignored_sample: ignored.and_then(|found| found.samples.into_iter().next()),
        verdict: folder_verdict(&reasons, changed_files, true),
        reasons,
    }
}

fn folder_facts_blocking(
    requests: Vec<FolderFactsRequest>,
    projects: ProjectRoots,
    is_lease_live: &mut dyn FnMut(&Path) -> bool,
) -> Vec<WorktreeFolderFacts> {
    let here = projects.clone().still_in_the_app();
    let mut run_git = |cwd: &Path, args: &[&str]| git(cwd, args);
    let mut local_only = |folder: &Path| local_only_commit_count(folder);
    let mut registered: HashMap<String, Vec<(PathBuf, Option<String>)>> = HashMap::new();
    requests
        .iter()
        .map(|request| {
            let repo_root = Path::new(&request.repo_root);
            let entries = registered
                .entry(request.repo_root.clone())
                .or_insert_with(|| registered_worktrees(repo_root, &mut run_git));
            let facts = folder_facts_with(
                repo_root,
                &request.path,
                entries,
                &mut run_git,
                is_lease_live,
                &mut local_only,
            );
            let folder = Path::new(&request.path);
            if here.use_worktree(repo_root, folder, &mut run_git) {
                return facts.used_by_project();
            }
            match projects.use_worktree(repo_root, folder, &mut run_git) {
                true => facts.used_by_removed_project(),
                false => facts,
            }
        })
        .collect()
}

#[tauri::command]
pub async fn worktree_folder_facts(
    app: tauri::AppHandle,
    leases: tauri::State<'_, crate::worktree_writer::WriterLeases>,
    requests: Vec<FolderFactsRequest>,
) -> Result<Vec<WorktreeFolderFacts>, WorktreeError> {
    let registry = leases.0.clone();
    tauri::async_runtime::spawn_blocking(move || {
        let projects = ProjectRoots::of_app(&app)?;
        Ok(folder_facts_blocking(requests, projects, &mut |target| {
            crate::turn::is_folder_held(&app, &registry, target)
        }))
    })
    .await
    .map_err(|e| WorktreeError::Io(std::io::Error::other(e.to_string())))?
}

#[cfg(unix)]
pub(crate) fn disk_free_blocking(path: &Path) -> DiskFree {
    use std::ffi::CString;
    use std::os::unix::ffi::OsStrExt;

    let unknown = DiskFree {
        free_bytes: None,
        total_bytes: None,
    };
    let Ok(c_path) = CString::new(path.as_os_str().as_bytes()) else {
        return unknown;
    };
    let mut stats: libc::statvfs = unsafe { std::mem::zeroed() };
    let status = unsafe { libc::statvfs(c_path.as_ptr(), &mut stats) };
    if status != 0 {
        return unknown;
    }
    let fragment = stats.f_frsize as u64;
    DiskFree {
        free_bytes: Some((stats.f_bavail as u64).saturating_mul(fragment)),
        total_bytes: Some((stats.f_blocks as u64).saturating_mul(fragment)),
    }
}

#[cfg(windows)]
pub(crate) fn disk_free_blocking(path: &Path) -> DiskFree {
    let space = crate::platform::disk_space::of(path);
    DiskFree {
        free_bytes: space.as_ref().map(|space| space.free_bytes),
        total_bytes: space.as_ref().map(|space| space.total_bytes),
    }
}

#[tauri::command]
pub async fn disk_free(path: String) -> Result<DiskFree, WorktreeError> {
    tauri::async_runtime::spawn_blocking(move || disk_free_blocking(Path::new(&path)))
        .await
        .map_err(|e| WorktreeError::Io(std::io::Error::other(e.to_string())))
}

#[derive(Debug, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct AppDataUsage {
    pub folder: String,
    pub database_bytes: u64,
    pub snapshot_bytes: u64,
    pub snapshot_count: u32,
    pub saved_versions_bytes: u64,
}

fn file_bytes(path: &Path) -> u64 {
    std::fs::metadata(path)
        .map(|meta| crate::worktree::allocated_bytes(&meta))
        .unwrap_or(0)
}

pub(crate) fn app_data_usage_blocking(db_path: &Path) -> AppDataUsage {
    let folder = db_path
        .parent()
        .map(|parent| parent.to_string_lossy().into_owned())
        .unwrap_or_default();
    let database_bytes = ["", "-wal", "-shm"]
        .iter()
        .map(|suffix| {
            let mut name = db_path.as_os_str().to_os_string();
            name.push(suffix);
            file_bytes(Path::new(&name))
        })
        .sum();
    let snapshots =
        crate::db::db_list_migration_snapshots_blocking(db_path.to_path_buf()).unwrap_or_default();
    AppDataUsage {
        folder,
        database_bytes,
        snapshot_bytes: snapshots
            .iter()
            .map(|snapshot| file_bytes(Path::new(snapshot)))
            .sum(),
        snapshot_count: u32::try_from(snapshots.len()).unwrap_or(u32::MAX),
        saved_versions_bytes: db_path
            .parent()
            .map(crate::file_versions::saved_versions_bytes_blocking)
            .unwrap_or(0),
    }
}

#[tauri::command]
pub async fn app_data_usage(
    state: tauri::State<'_, crate::db::Db>,
) -> Result<AppDataUsage, WorktreeError> {
    let db_path = state.1.clone();
    tauri::async_runtime::spawn_blocking(move || app_data_usage_blocking(&db_path))
        .await
        .map_err(|e| WorktreeError::Io(std::io::Error::other(e.to_string())))
}

fn reveal_blocking(path: &Path) -> Result<(), WorktreeError> {
    let is_out_of_reach = crate::util::native_path::names_another_computer(path);
    if !path.is_absolute() || is_out_of_reach || !path.exists() {
        return Err(WorktreeError::RepoNotFound(
            path.to_string_lossy().into_owned(),
        ));
    }
    crate::proc::open::reveal(path).map_err(WorktreeError::Io)
}

#[tauri::command]
pub async fn reveal_in_file_manager(path: String) -> Result<(), WorktreeError> {
    tauri::async_runtime::spawn_blocking(move || reveal_blocking(Path::new(&path)))
        .await
        .map_err(|e| WorktreeError::Io(std::io::Error::other(e.to_string())))?
}

#[cfg(test)]
mod wire_shape;

#[cfg(test)]
mod tests {
    #[cfg(unix)]
    use super::disk_free_blocking;
    use super::{
        app_data_usage_blocking, folder_facts_in, folder_facts_with, registered_worktrees,
        reveal_blocking,
    };
    use crate::worktree::{
        git, worktrees_parent, FolderVerdict, WorktreeHome, WorktreeRemovalReason,
    };
    use std::path::{Path, PathBuf};

    #[test]
    fn a_folder_of_another_repository_is_told_from_one_git_forgot() {
        let data = crate::util::native_path::canonicalize(temp_root("short-facts")).unwrap();
        let old_place = init_repo("short-facts-repo");
        let old_home = WorktreeHome::short_under(&data, &old_place);
        std::fs::create_dir_all(old_home.parent.join("gb-left")).unwrap();
        let folder = old_home.parent.join("gb-totals");
        git_ok(
            &old_place,
            &["worktree", "add", "-b", "totals", folder.to_str().unwrap()],
        );
        let new_place = old_place.with_extension("kept");
        std::fs::rename(&old_place, &new_place).unwrap();
        git_ok(&new_place, &["worktree", "repair"]);
        let facts = |home: &WorktreeHome, name: &str, repo: Option<&Path>| {
            let registered = repo.map_or_else(Vec::new, |repo| {
                registered_worktrees(repo, &mut |cwd, args| git(cwd, args))
            });
            folder_facts_in(
                home,
                &old_home.parent.join(name).to_string_lossy(),
                &registered,
                &mut |cwd, args| git(cwd, args),
                &mut |_| false,
                &mut |_| Some(0),
            )
        };

        let foreign = facts(&old_home, "gb-totals", None);
        assert_eq!(
            foreign.reasons,
            vec![WorktreeRemovalReason::DifferentRepository]
        );
        assert_eq!(foreign.verdict, FolderVerdict::NotTracked);
        assert_eq!(
            facts(&old_home, "gb-left", None).reasons,
            vec![WorktreeRemovalReason::NotRegistered]
        );
        let new_home = WorktreeHome::short_under(&data, &new_place);
        let own = facts(&new_home, "gb-totals", Some(&new_place));
        assert!(own.is_registered);
        assert_eq!(own.verdict, FolderVerdict::Safe);
    }

    #[test]
    fn reveal_refuses_an_option_shaped_or_relative_path() {
        assert!(reveal_blocking(Path::new("-a Calculator")).is_err());
        assert!(reveal_blocking(Path::new("relative/folder")).is_err());
    }

    #[cfg(windows)]
    #[test]
    fn reveal_never_asks_another_computer() {
        let start = std::time::Instant::now();
        assert!(reveal_blocking(Path::new(r"\\harborline.invalid\share\a")).is_err());
        assert!(start.elapsed() < std::time::Duration::from_millis(100));
    }

    fn temp_root(name: &str) -> PathBuf {
        let root = std::env::temp_dir().join(format!(
            "goodboy-storage-{name}-{}-{}",
            std::process::id(),
            std::time::SystemTime::now()
                .duration_since(std::time::UNIX_EPOCH)
                .unwrap()
                .as_nanos()
        ));
        std::fs::create_dir_all(&root).unwrap();
        root
    }

    fn git_ok(cwd: &Path, args: &[&str]) -> String {
        git(cwd, args)
            .unwrap_or_else(|error| panic!("git {} failed: {error}", args.join(" ")))
            .trim()
            .to_string()
    }

    fn init_repo(name: &str) -> PathBuf {
        let root = temp_root(name);
        git_ok(&root, &["init", "-b", "main"]);
        git_ok(&root, &["config", "user.email", "test@example.com"]);
        git_ok(&root, &["config", "user.name", "test"]);
        std::fs::write(root.join("tracked.txt"), "base\n").unwrap();
        git_ok(&root, &["add", "tracked.txt"]);
        git_ok(&root, &["commit", "-m", "base"]);
        crate::util::native_path::canonicalize(root).unwrap()
    }

    fn add_goodboy_worktree(root: &Path, name: &str) -> PathBuf {
        let target = worktrees_parent(root).join(name);
        git_ok(
            root,
            &[
                "worktree",
                "add",
                "-b",
                &format!("goodboy/{name}"),
                target.to_str().unwrap(),
            ],
        );
        crate::util::native_path::canonicalize(target).unwrap()
    }

    fn facts(root: &Path, path: &Path, leased: bool) -> super::WorktreeFolderFacts {
        let mut run_git = |cwd: &Path, args: &[&str]| git(cwd, args);
        let registered = registered_worktrees(root, &mut run_git);
        folder_facts_with(
            root,
            path.to_str().unwrap(),
            &registered,
            &mut run_git,
            &mut |_| leased,
            &mut |_| Some(2),
        )
    }

    #[test]
    fn a_clean_registered_folder_reports_its_branch_and_last_commit() {
        let root = init_repo("facts-clean");
        let folder = add_goodboy_worktree(&root, "rounding-drift");

        let found = facts(&root, &folder, false);

        assert!(found.is_registered);
        assert_eq!(found.branch.as_deref(), Some("goodboy/rounding-drift"));
        assert!(found.last_commit_at.unwrap() > 0);
        assert_eq!(found.local_only_commits, Some(2));
        assert!(found.reasons.is_empty());
        assert_eq!(found.verdict, FolderVerdict::Safe);
    }

    #[test]
    fn a_folder_a_project_uses_says_so_and_is_never_safe() {
        let root = init_repo("facts-project");
        let used = add_goodboy_worktree(&root, "study-plan");
        let free = add_goodboy_worktree(&root, "rounding-drift");
        let former = add_goodboy_worktree(&root, "ledger-close");
        std::fs::write(used.join("tracked.txt"), "changed\n").unwrap();
        let conn = rusqlite::Connection::open_in_memory().unwrap();
        conn.execute_batch("CREATE TABLE projects (root_path TEXT, disconnected_at INTEGER)")
            .unwrap();
        for (project, disconnected_at) in [(&root, None), (&used, None), (&former, Some(1))] {
            conn.execute(
                "INSERT INTO projects VALUES (?1, ?2)",
                rusqlite::params![project.to_string_lossy(), disconnected_at],
            )
            .unwrap();
        }
        let requests = [&used, &free, &former]
            .map(|path| super::FolderFactsRequest {
                repo_root: root.to_string_lossy().into_owned(),
                path: path.to_string_lossy().into_owned(),
            })
            .into();

        let found = super::folder_facts_blocking(
            requests,
            crate::worktree::ProjectRoots::read(&conn).unwrap(),
            &mut |_| false,
        );

        assert!(found[0]
            .reasons
            .contains(&WorktreeRemovalReason::UsedByProject));
        assert_eq!(found[0].verdict, FolderVerdict::Unavailable);
        assert!(found[1].reasons.is_empty());
        assert_eq!(found[1].verdict, FolderVerdict::Safe);
        assert_eq!(
            found[2].reasons,
            vec![WorktreeRemovalReason::UsedByRemovedProject]
        );
        assert_eq!(found[2].verdict, FolderVerdict::Safe);
    }

    #[test]
    fn a_dirty_folder_counts_its_changes_and_names_one() {
        let root = init_repo("facts-dirty");
        let folder = add_goodboy_worktree(&root, "ledger-close");
        std::fs::write(folder.join("tracked.txt"), "changed\n").unwrap();
        std::fs::write(folder.join("new.txt"), "new\n").unwrap();

        let found = facts(&root, &folder, false);

        assert_eq!(found.changed_files, 2);
        assert_eq!(found.verdict, FolderVerdict::Dirty);
        assert!(found.changed_sample.is_some());
        assert!(found
            .reasons
            .contains(&WorktreeRemovalReason::UnstagedChanges));
        assert!(found
            .reasons
            .contains(&WorktreeRemovalReason::UntrackedFiles));
    }

    #[test]
    fn a_folder_with_an_ignored_file_of_its_own_is_not_safe_and_names_it() {
        let root = init_repo("facts-ignored");
        let folder = add_goodboy_worktree(&root, "fx-sandbox");
        std::fs::write(root.join(".git").join("info").join("exclude"), ".env*\n").unwrap();
        std::fs::write(folder.join(".env.local"), "TOKEN=1\n").unwrap();

        let found = facts(&root, &folder, false);

        assert_eq!(found.changed_files, 0);
        assert_eq!(found.ignored_files, 1);
        assert_eq!(found.ignored_sample.as_deref(), Some(".env.local"));
        assert_eq!(found.reasons, vec![WorktreeRemovalReason::IgnoredFiles]);
        assert_eq!(found.verdict, FolderVerdict::Dirty);
    }

    #[test]
    fn a_folder_whose_ignored_files_cannot_be_read_is_not_safe() {
        let root = init_repo("facts-ignored-unread");
        let folder = add_goodboy_worktree(&root, "rate-limits");
        let mut run_git = |cwd: &Path, args: &[&str]| {
            if args.contains(&"--ignored") {
                return Err(crate::worktree::WorktreeError::Git {
                    message: "index file corrupt".to_string(),
                });
            }
            git(cwd, args)
        };
        let registered = registered_worktrees(&root, &mut run_git);

        let found = folder_facts_with(
            &root,
            folder.to_str().unwrap(),
            &registered,
            &mut run_git,
            &mut |_| false,
            &mut |_| Some(0),
        );

        assert_eq!(
            found.reasons,
            vec![WorktreeRemovalReason::StatusUnavailable]
        );
        assert_ne!(found.verdict, FolderVerdict::Safe);
    }

    #[test]
    fn a_folder_git_forgot_is_not_registered_and_a_lease_is_reported() {
        let root = init_repo("facts-unregistered");
        let folder = worktrees_parent(&root).join("fx-rates");
        std::fs::create_dir_all(folder.join("src")).unwrap();

        let found = facts(&root, &folder, true);

        assert!(!found.is_registered);
        assert_eq!(
            found.reasons,
            vec![
                WorktreeRemovalReason::WriterLeaseHeld,
                WorktreeRemovalReason::NotRegistered
            ]
        );
        assert_eq!(found.verdict, FolderVerdict::Writing);
    }

    #[test]
    fn a_folder_outside_goodboy_worktrees_is_refused() {
        let root = init_repo("facts-contained");
        let sibling = root.join(".claude").join("worktrees").join("x");
        std::fs::create_dir_all(&sibling).unwrap();

        let found = facts(&root, &sibling, false);

        assert_eq!(
            found.reasons,
            vec![WorktreeRemovalReason::OutsideWorktreeFolder]
        );
        assert!(!found.is_registered);
        assert_eq!(found.verdict, FolderVerdict::Unavailable);
    }

    #[test]
    fn a_missing_folder_has_no_reasons() {
        let root = init_repo("facts-missing");
        std::fs::create_dir_all(worktrees_parent(&root)).unwrap();
        let gone = worktrees_parent(&root).join("gone");

        let found = facts(&root, &gone, false);

        assert!(!found.exists);
        assert!(found.reasons.is_empty());
    }

    #[test]
    fn app_data_usage_counts_the_database_and_its_safety_copies() {
        let root = temp_root("app-data");
        let db = root.join("goodboy.db");
        std::fs::write(&db, vec![1u8; 5000]).unwrap();
        std::fs::write(root.join("goodboy.db-wal"), vec![1u8; 100]).unwrap();
        std::fs::write(root.join("goodboy.db.pre-m182-1.bak"), vec![1u8; 3000]).unwrap();
        std::fs::write(root.join("other.bak"), vec![1u8; 3000]).unwrap();

        let usage = app_data_usage_blocking(&db);

        assert_eq!(usage.folder, root.to_string_lossy());
        assert!(usage.database_bytes >= 5100);
        assert!(usage.snapshot_bytes >= 3000);
        assert_eq!(usage.snapshot_count, 1);
        assert_eq!(usage.saved_versions_bytes, 0);
    }

    #[test]
    fn app_data_usage_counts_the_meeting_rows_in_the_database_file() {
        let root = temp_root("app-data-meetings");
        let db = root.join("goodboy.db");
        let conn = rusqlite::Connection::open(&db).unwrap();
        crate::test_support::apply_migrated_schema(&conn);
        conn.execute_batch(
            "INSERT INTO meetings
               (id, event_uid, occurrence_date, title_snapshot, start_at, end_at, created_at, updated_at)
             VALUES ('mtg-1', 'standup@northwind.example', 1, 'Standup', 1, 2, 1, 1);
             INSERT INTO meeting_captures (id, meeting_id, state, started_at, created_at, updated_at)
             VALUES ('cap-1', 'mtg-1', 'stopped', 1, 1, 1);",
        )
        .unwrap();
        let before = app_data_usage_blocking(&db).database_bytes;

        let line = "ledger-core is green and payments-api ships on Friday. ".repeat(40);
        for seq in 0..400 {
            conn.execute(
                "INSERT INTO meeting_segments
                   (id, capture_id, seq, channel, start_ms, end_ms, text, created_at, updated_at)
                 VALUES (?1, 'cap-1', ?2, 'call', 0, 900, ?3, 1, 1)",
                rusqlite::params![format!("seg-{seq}"), seq, line],
            )
            .unwrap();
        }
        let after = app_data_usage_blocking(&db).database_bytes;

        assert!(after >= before + 400 * 2000, "{before} then {after}");
    }

    #[test]
    fn app_data_usage_counts_saved_versions_of_sessions_and_folders() {
        let root = temp_root("saved-versions");
        let db = root.join("goodboy.db");
        std::fs::write(&db, vec![1u8; 10]).unwrap();
        let session = root.join("file-versions").join("session-1");
        std::fs::create_dir_all(&session).unwrap();
        std::fs::write(session.join("copy-launch-memo.md"), vec![1u8; 4096]).unwrap();
        let mirror = root.join("folder-versions").join("key").join("mirror");
        std::fs::create_dir_all(&mirror).unwrap();
        std::fs::write(mirror.join("faq.md"), vec![1u8; 4096]).unwrap();

        let usage = app_data_usage_blocking(&db);

        assert!(usage.saved_versions_bytes >= 8192);
    }

    #[cfg(unix)]
    #[test]
    fn disk_free_reads_the_volume() {
        let root = temp_root("disk-free");

        let found = disk_free_blocking(&root);

        assert!(found.total_bytes.unwrap() > 0);
        assert!(found.free_bytes.unwrap() <= found.total_bytes.unwrap());
    }
}
