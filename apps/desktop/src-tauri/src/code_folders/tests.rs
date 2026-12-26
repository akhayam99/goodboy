use std::path::{Path, PathBuf};
use std::time::{Duration, SystemTime};

use super::{find_in, CodeFolderSearch, Limits, SearchCut};

struct Home {
    root: PathBuf,
}

impl Home {
    fn new(name: &str) -> Home {
        let stamp = SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .unwrap()
            .as_nanos();
        let root =
            std::env::temp_dir().join(format!("goodboy-{name}-{}-{stamp}", std::process::id()));
        std::fs::create_dir_all(&root).unwrap();
        Home { root }
    }

    fn folder(&self, path: &str) -> PathBuf {
        let folder = self.root.join(path);
        std::fs::create_dir_all(&folder).unwrap();
        folder
    }

    fn repository(&self, path: &str, days_ago: u64) -> PathBuf {
        let folder = self.folder(path);
        let git = folder.join(".git");
        std::fs::create_dir_all(&git).unwrap();
        let used_at = SystemTime::now() - Duration::from_secs(days_ago * 86_400);
        for name in ["HEAD", "index"] {
            let file = std::fs::File::create(git.join(name)).unwrap();
            file.set_modified(used_at).unwrap();
        }
        folder
    }

    fn search(&self) -> CodeFolderSearch {
        find_in(&self.root, roomy())
    }
}

impl Drop for Home {
    fn drop(&mut self) {
        let _ = std::fs::remove_dir_all(&self.root);
    }
}

fn roomy() -> Limits {
    Limits {
        folders: 200,
        time: Duration::from_secs(30),
    }
}

fn names(search: &CodeFolderSearch) -> Vec<String> {
    search
        .folders
        .iter()
        .map(|folder| {
            let name = Path::new(&folder.path)
                .file_name()
                .unwrap()
                .to_string_lossy();
            let inside: Vec<&str> = folder
                .repositories
                .iter()
                .map(|repository| repository.name.as_str())
                .collect();
            format!("{name}: {}", inside.join(", "))
        })
        .collect()
}

#[test]
fn groups_repositories_by_their_folder_with_the_last_used_first() {
    let home = Home::new("code-groups");
    home.repository("Code/cascadia/ingest", 21);
    home.repository("Code/harborline/ledger-core", 3);
    home.repository("Code/harborline/payments-api", 0);
    home.repository("work/acme-web", 1);
    home.folder("Code/harborline/notes");

    let search = home.search();

    assert_eq!(
        names(&search),
        vec![
            "harborline: payments-api, ledger-core",
            "acme-web: acme-web",
            "cascadia: ingest",
        ]
    );
    assert_eq!(search.looked_in.len(), 2);
    assert_eq!(search.cut, None);
    assert_eq!(
        search.folders[0].last_used_at,
        search.folders[0].repositories[0].last_used_at
    );
}

#[test]
fn never_looks_outside_the_folders_for_code() {
    let home = Home::new("code-outside");
    for place in [
        "Documents",
        "Desktop",
        "Downloads",
        "Library/Mobile Documents",
        "Movies",
        "Harborline",
    ] {
        home.repository(&format!("{place}/payments-api"), 0);
    }

    assert_eq!(home.search(), CodeFolderSearch::default());
}

#[test]
fn stops_two_levels_below_and_skips_hidden_folders_and_linked_worktrees() {
    let home = Home::new("code-depth");
    home.repository("Code/a/b/too-deep", 0);
    home.repository("Code/.hidden", 0);
    home.repository("Code/payments-api/vendor/inside", 0);
    home.repository("Code/payments-api", 0);
    let linked = home.folder("Code/payments-api-worktree");
    std::fs::write(linked.join(".git"), "gitdir: elsewhere").unwrap();

    assert_eq!(names(&home.search()), vec!["payments-api: payments-api"]);
}

#[test]
fn takes_a_code_folder_that_is_a_repository_itself() {
    let home = Home::new("code-itself");
    home.repository("Code", 0);
    home.repository("Code/nested", 0);

    assert_eq!(names(&home.search()), vec!["Code: Code"]);
}

#[cfg(unix)]
#[test]
fn never_follows_a_link_at_any_level() {
    use std::os::unix::fs::symlink;
    let home = Home::new("code-links");
    let away = Home::new("code-links-away");
    away.repository("secret-client", 0);
    away.repository("group/other-client", 0);
    let documents = home.repository("Documents/private", 0);
    home.folder("work/harborline");
    symlink(&away.root, home.root.join("Code")).unwrap();
    symlink(
        away.root.join("secret-client"),
        home.root.join("work/linked"),
    )
    .unwrap();
    symlink(documents, home.root.join("work/harborline/linked")).unwrap();
    let fake = home.folder("work/fake");
    symlink(away.root.join("secret-client/.git"), fake.join(".git")).unwrap();

    let search = home.search();

    assert_eq!(names(&search), Vec::<String>::new());
    assert_eq!(search.looked_in.len(), 1);
}

#[test]
fn names_each_place_once_as_it_is_written_on_the_disk() {
    let home = Home::new("code-case");
    home.repository("projects/payments-api", 0);

    let search = home.search();

    assert_eq!(
        search.looked_in,
        vec![home.root.join("projects").to_string_lossy()]
    );
    assert_eq!(names(&search), vec!["payments-api: payments-api"]);
}

#[test]
fn stops_at_the_limit_of_folders_and_says_so() {
    let home = Home::new("code-many");
    for index in 0..12 {
        home.repository(&format!("Code/service-{index:02}"), 0);
    }

    let search = find_in(
        &home.root,
        Limits {
            folders: 5,
            time: Duration::from_secs(30),
        },
    );

    assert_eq!(search.folders.len(), 5);
    assert_eq!(search.cut, Some(SearchCut::Folders));
}

#[test]
fn stops_at_the_time_limit_and_says_so() {
    let home = Home::new("code-slow");
    home.repository("Code/payments-api", 0);

    let search = find_in(
        &home.root,
        Limits {
            folders: 200,
            time: Duration::ZERO,
        },
    );

    assert_eq!(search.folders, Vec::new());
    assert_eq!(search.cut, Some(SearchCut::Time));
}

#[cfg(unix)]
#[test]
fn a_folder_it_may_not_read_is_skipped() {
    use std::os::unix::fs::PermissionsExt;
    let home = Home::new("code-closed");
    home.repository("Code/payments-api", 0);
    let closed = home.folder("Code/closed");
    std::fs::set_permissions(&closed, std::fs::Permissions::from_mode(0o000)).unwrap();

    let search = home.search();

    std::fs::set_permissions(&closed, std::fs::Permissions::from_mode(0o755)).unwrap();
    assert_eq!(names(&search), vec!["payments-api: payments-api"]);
}
