use super::create::worktree_create_blocking;
use super::folder::remove_worktree_folder_allowing;
use super::git::git;
use super::inspect::parse_porcelain;
use super::orphans::collect_orphans;
use super::restore::restore_worktree_folder_with;
use super::root::worktrees_parent;
use super::types::{
    CreateArgs, WorktreeRemovalMode, WorktreeRemovalReason, WorktreeRemovalResult,
    WorktreeRestoreResult,
};
use crate::util::native_path;
use std::os::windows::fs::OpenOptionsExt;
use std::path::{Path, PathBuf};

struct Place {
    root: PathBuf,
    short: Vec<PathBuf>,
}

impl Drop for Place {
    fn drop(&mut self) {
        for folder in &self.short {
            let _ = std::fs::remove_dir_all(folder);
        }
        let _ = std::fs::remove_dir_all(&self.root);
    }
}

impl Place {
    fn new(tag: &str) -> Self {
        let root = std::env::temp_dir().join(format!("gbkeep-{tag}-{:08x}", rand::random::<u32>()));
        std::fs::create_dir_all(&root).expect("place");
        Self {
            root: native_path::canonical(&root).expect("place resolves"),
            short: Vec::new(),
        }
    }

    fn repo(&mut self, name: &str) -> PathBuf {
        let repo = self.root.join(name);
        std::fs::create_dir_all(&repo).expect("repo dir");
        git(&repo, &["init", "-q", "-b", "main"]).expect("git init");
        git(&repo, &["config", "user.name", "Acme"]).expect("name");
        git(&repo, &["config", "user.email", "acme@example.com"]).expect("email");
        git(&repo, &["config", "commit.gpgsign", "false"]).expect("no signature");
        std::fs::write(repo.join("README.md"), format!("{name}\n")).expect("readme");
        git(&repo, &["add", "-A"]).expect("git add");
        git(&repo, &["commit", "-q", "-m", "first"]).expect("git commit");
        self.short.push(worktrees_parent(&repo));
        repo
    }

    fn moved(&mut self, repo: &Path, name: &str) -> PathBuf {
        let to = self.root.join(name);
        std::fs::rename(repo, &to).expect("the repository moves");
        self.short.push(worktrees_parent(&to));
        to
    }
}

fn text(path: &Path) -> String {
    path.to_string_lossy().into_owned()
}

fn worktree(repo: &Path, name: &str) -> PathBuf {
    let created = worktree_create_blocking(CreateArgs {
        repo_path: text(repo),
        branch_name: format!("feature/{name}"),
        parent_dir: Some(format!("{}/.goodboy/worktrees", text(repo))),
        existing_branch: None,
        fallback_ref: None,
        base_branch: None,
        dir_name: Some(name.to_string()),
    })
    .expect("create");
    native_path::canonical(Path::new(&created.worktree_path)).expect("created")
}

fn remove(repo: &Path, path: &Path, mode: WorktreeRemovalMode) -> WorktreeRemovalResult {
    remove_worktree_folder_allowing(
        repo,
        path,
        mode,
        true,
        &mut |cwd, args| git(cwd, args),
        &mut |_| false,
    )
    .expect("an answer")
}

fn listed(repo: &Path) -> Vec<String> {
    let raw = git(repo, &["worktree", "list", "--porcelain"]).expect("worktree list");
    parse_porcelain(&raw)
        .into_iter()
        .filter(|entry| !entry.is_main)
        .map(|entry| entry.path)
        .collect()
}

fn has(list: &[String], path: &Path) -> bool {
    list.iter()
        .any(|entry| native_path::same(Path::new(entry), path))
}

fn held(path: &Path) -> std::fs::File {
    std::fs::OpenOptions::new()
        .read(true)
        .share_mode(0)
        .open(path)
        .expect("hold the file")
}

#[test]
fn a_new_repository_at_the_old_place_never_deletes_a_worktree_of_the_one_that_moved() {
    let mut place = Place::new("hand");
    let repo = place.repo("ledger-core");
    let path = worktree(&repo, "gb-totals");
    std::fs::write(path.join("draft.md"), "never committed\n").unwrap();
    place.moved(&repo, "kept");
    let second = place.repo("ledger-core");

    let result = remove(&second, &path, WorktreeRemovalMode::Confirmed);

    assert!(
        matches!(&result, WorktreeRemovalResult::Kept { reasons, .. }
            if *reasons == [WorktreeRemovalReason::DifferentRepository]),
        "{result:?}"
    );
    assert!(path.join("draft.md").exists());
}

#[test]
fn a_worktree_of_a_project_that_moved_is_listed_removed_and_brought_back() {
    let mut place = Place::new("moved");
    let repo = place.repo("ledger-core");
    let path = worktree(&repo, "gb-totals");
    let now_at = place.moved(&repo, "kept");
    git(&now_at, &["worktree", "repair"]).expect("repair");

    let left = collect_orphans(&now_at, &listed(&now_at), &[]);
    assert_eq!(
        left.iter().map(|one| one.name.as_str()).collect::<Vec<_>>(),
        ["gb-totals"]
    );

    let removed = remove(&now_at, &path, WorktreeRemovalMode::Safe);
    assert!(
        matches!(removed, WorktreeRemovalResult::Removed { .. }),
        "{removed:?}"
    );
    assert!(!path.exists());

    let back =
        restore_worktree_folder_with(&now_at, &path, "feature/gb-totals", &mut |cwd, args| {
            git(cwd, args)
        })
        .expect("an answer");
    assert!(
        matches!(back, WorktreeRestoreResult::Restored { .. }),
        "{back:?}"
    );
    assert!(path.join("README.md").exists());
}

#[test]
fn removing_one_worktree_leaves_the_record_of_one_whose_folder_is_away() {
    let mut place = Place::new("away");
    let repo = place.repo("ledger-core");
    let gone = worktree(&repo, "gb-gone");
    let away = worktree(&repo, "gb-away");
    let aside = place.root.join("aside");
    std::fs::rename(&away, &aside).unwrap();

    let removed = remove(&repo, &gone, WorktreeRemovalMode::Confirmed);
    assert!(
        matches!(removed, WorktreeRemovalResult::Removed { .. }),
        "{removed:?}"
    );

    std::fs::rename(&aside, &away).unwrap();
    let list = listed(&repo);
    assert!(has(&list, &away), "{list:?}");
    assert!(!has(&list, &gone), "{list:?}");
    git(&away, &["status", "--porcelain"]).expect("git still knows it");
}

#[test]
fn an_untracked_folder_with_a_file_in_use_stays_whole() {
    let mut place = Place::new("whole");
    let repo = place.repo("ledger-core");
    let folder = worktrees_parent(&repo).join("gb-left");
    std::fs::create_dir_all(folder.join("a")).unwrap();
    std::fs::create_dir_all(folder.join("z")).unwrap();
    std::fs::write(folder.join("a").join("notes.md"), "a\n").unwrap();
    std::fs::write(folder.join("z").join("held.md"), "z\n").unwrap();
    let file = held(&folder.join("z").join("held.md"));

    let answer = remove_worktree_folder_allowing(
        &repo,
        &folder,
        WorktreeRemovalMode::Confirmed,
        true,
        &mut |cwd, args| git(cwd, args),
        &mut |_| false,
    );

    assert!(answer.is_err(), "{answer:?}");
    assert!(folder.join("a").join("notes.md").exists());
    drop(file);
    let removed = remove(&repo, &folder, WorktreeRemovalMode::Confirmed);
    assert!(
        matches!(removed, WorktreeRemovalResult::Removed { .. }),
        "{removed:?}"
    );
    assert!(!folder.exists());
}

#[test]
fn a_folder_on_its_way_out_is_never_a_left_one() {
    let mut place = Place::new("trash");
    let repo = place.repo("ledger-core");
    let parent = worktrees_parent(&repo);
    std::fs::create_dir_all(parent.join(".trash-gb-totals-0a1b2c3d")).unwrap();
    std::fs::create_dir_all(parent.join("gb-left")).unwrap();

    let left = collect_orphans(&repo, &[], &[]);

    assert_eq!(
        left.iter().map(|one| one.name.as_str()).collect::<Vec<_>>(),
        ["gb-left"]
    );
}

#[test]
fn a_worktree_whose_folder_was_deleted_by_hand_is_made_again() {
    let mut place = Place::new("again");
    let repo = place.repo("ledger-core");
    let path = worktree(&repo, "gb-totals");
    let away = worktree(&repo, "gb-away");
    std::fs::remove_dir_all(&path).unwrap();
    std::fs::rename(&away, place.root.join("aside")).unwrap();

    let again = worktree_create_blocking(CreateArgs {
        repo_path: text(&repo),
        branch_name: "feature/gb-totals".to_string(),
        parent_dir: None,
        existing_branch: Some("feature/gb-totals".to_string()),
        fallback_ref: None,
        base_branch: None,
        dir_name: Some("gb-totals".to_string()),
    })
    .expect("made again");

    assert!(!again.reused);
    assert!(path.join("README.md").exists());
    assert!(has(&listed(&repo), &away));
}
