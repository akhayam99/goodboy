use std::collections::BTreeSet;
use std::fs;

use super::*;
use crate::browser::act::files::{pick_all, FileWhy, PickParams, Roots};
use crate::test_support::migrated_connection;

const SESSION: &str = "s1";

struct Desk {
    base: PathBuf,
    conn: Connection,
}

impl Desk {
    fn new() -> Self {
        let base = std::env::temp_dir().join(format!("goodboy-own-{}", rand::random::<u64>()));
        for folder in ["home/work/ledger-core", "home/work/notify-relay"] {
            fs::create_dir_all(base.join(folder)).expect("folder");
        }
        let base = canonicalize(&base).expect("a real folder");
        let conn = migrated_connection();
        conn.execute_batch(
            "PRAGMA foreign_keys = OFF;
             INSERT INTO workspaces (id, name, slug, created_at, updated_at) VALUES
               ('w1', 'Acme', 'acme', 1, 1), ('w2', 'Northwind', 'northwind', 1, 1);
             INSERT INTO sessions (id, workspace_id, goal, state_kind, created_at, updated_at) VALUES
               ('s1', 'w1', 'Ledger', 'idle', 1, 1), ('s2', 'w2', 'Relay', 'idle', 1, 1);",
        )
        .expect("session");
        let desk = Self { base, conn };
        desk.project("ledger-core", "folder", "home/work/ledger-core");
        desk.project("notify-relay", "folder", "home/work/notify-relay");
        desk
    }

    fn project(&self, id: &str, kind: &str, place: &str) {
        self.conn
            .execute(
                "INSERT INTO projects (id, workspace_id, name, root_path, kind, created_at, updated_at)
                 VALUES (?1, 'w1', ?1, ?2, ?3, 1, 1)",
                [id, self.base.join(place).to_str().expect("text"), kind],
            )
            .expect("project");
    }

    fn write(&self, place: &str, body: &str) -> PathBuf {
        let path = self.base.join(place);
        fs::create_dir_all(path.parent().expect("a folder")).expect("folder");
        fs::write(&path, body).expect("file");
        path
    }

    fn own_in(&self, session_id: &str, place: &str) -> Option<OwnFolder> {
        own_folder_of(OwnFolderParams {
            conn: &self.conn,
            session_id,
            working_dir: &self.base.join(place),
            data_root: Some(&self.base.join("home/data")),
            home: Some(&self.base.join("home")),
        })
        .expect("reads")
    }

    fn own(&self, place: &str) -> Option<OwnFolder> {
        self.own_in(SESSION, place)
    }

    fn why(&self, path: &Path) -> Option<FileWhy> {
        let own = self.own("home/work/ledger-core").expect("a folder");
        self.why_in(own, path)
    }

    fn why_in(&self, own: OwnFolder, path: &Path) -> Option<FileWhy> {
        let roots = Roots {
            folders: vec![own.root],
            others: own.others,
            attached: BTreeSet::new(),
            ..Roots::default()
        };
        pick_all(PickParams {
            roots: &roots,
            paths: &[path.to_path_buf()],
        })
        .err()
        .map(|refusal| refusal.why)
    }
}

impl Drop for Desk {
    fn drop(&mut self) {
        let _ = fs::remove_dir_all(&self.base);
    }
}

#[test]
fn a_file_of_the_folder_the_turn_works_in_goes() {
    let desk = Desk::new();
    let report = desk.write("home/work/ledger-core/out/report.pdf", "report");

    assert_eq!(desk.why(&report), None);
}

#[test]
fn a_file_of_another_folder_project_or_above_the_folder_stays() {
    let desk = Desk::new();
    let other = desk.write("home/work/notify-relay/report.pdf", "report");
    let above = desk.write("home/work/report.pdf", "report");

    assert_eq!(desk.why(&other), Some(FileWhy::Outside));
    assert_eq!(desk.why(&above), Some(FileWhy::Outside));
}

#[test]
fn a_file_of_a_project_inside_the_folder_stays_in_any_letters() {
    let desk = Desk::new();
    let inner = desk.write("home/work/ledger-core/payments-api/report.pdf", "report");
    assert_eq!(desk.why(&inner), None);
    desk.project("payments-api", "repo", "home/work/ledger-core/payments-api");

    assert_eq!(desk.why(&inner), Some(FileWhy::Outside));
    let shouted = desk
        .base
        .join("home/work/ledger-core/PAYMENTS-API/report.pdf");
    assert!(desk.why(&shouted).is_some());
}

#[test]
fn a_hidden_file_and_a_secret_of_the_folder_stay() {
    let desk = Desk::new();
    let hidden = desk.write("home/work/ledger-core/.notes/report.txt", "report");
    let secret = desk.write("home/work/ledger-core/.env", "PORT=1");

    assert_eq!(desk.why(&hidden), Some(FileWhy::Hidden));
    assert_eq!(desk.why(&secret), Some(FileWhy::SecretName));
}

#[cfg(unix)]
#[test]
fn a_link_that_leaves_the_folder_stays() {
    let desk = Desk::new();
    let outside = desk.write("home/papers/report.pdf", "report");
    let file = desk.base.join("home/work/ledger-core/report.pdf");
    let folder = desk.base.join("home/work/ledger-core/papers");
    std::os::unix::fs::symlink(&outside, &file).expect("link");
    std::os::unix::fs::symlink(outside.parent().expect("folder"), &folder).expect("link");

    assert_eq!(desk.why(&file), Some(FileWhy::Alias));
    assert_eq!(desk.why(&folder.join("report.pdf")), Some(FileWhy::Alias));
}

#[test]
fn a_folder_project_that_was_removed_or_moved_is_closed() {
    let desk = Desk::new();
    let place = "home/work/ledger-core";
    assert!(desk.own(place).is_some());

    desk.conn
        .execute(
            "UPDATE projects SET root_path = ?1 WHERE id = 'ledger-core'",
            [desk.base.join("home/moved").to_str().expect("text")],
        )
        .expect("moved");
    assert_eq!(desk.own(place), None);

    let relay = "home/work/notify-relay";
    desk.conn
        .execute(
            "UPDATE projects SET disconnected_at = 2 WHERE id = 'notify-relay'",
            [],
        )
        .expect("removed");
    assert_eq!(desk.own(relay), None);
}

#[cfg(unix)]
#[test]
fn a_folder_swapped_for_a_link_is_closed() {
    let desk = Desk::new();
    let papers = desk.write("home/papers/report.pdf", "report");
    let place = desk.base.join("home/work/ledger-core");
    fs::remove_dir(&place).expect("gone");
    std::os::unix::fs::symlink(papers.parent().expect("folder"), &place).expect("link");

    assert_eq!(desk.own("home/papers"), None);
}

#[test]
fn only_the_workspace_of_the_session_opens_its_folder() {
    let desk = Desk::new();

    assert_eq!(desk.own_in("s2", "home/work/ledger-core"), None);
}

#[test]
fn a_repo_the_home_folder_what_is_above_it_and_our_data_never_open() {
    let desk = Desk::new();
    fs::create_dir_all(desk.base.join("home/data/notes")).expect("folder");
    fs::create_dir_all(desk.base.join("home/work/payments-api")).expect("folder");
    desk.project("payments-api", "repo", "home/work/payments-api");
    desk.project("home", "folder", "home");
    desk.project("above", "folder", "");
    desk.project("notes", "folder", "home/data/notes");

    for place in ["home/work/payments-api", "home", "", "home/data/notes"] {
        assert_eq!(desk.own(place), None, "{place}");
    }
}

#[test]
fn the_home_folder_and_all_above_it_are_too_wide() {
    let desk = Desk::new();
    let home = desk.base.join("home");

    for wide in [home.as_path(), desk.base.as_path(), Path::new("/")] {
        assert!(is_too_wide(wide, Some(&home)), "{}", wide.display());
    }
    assert!(!is_too_wide(
        &desk.base.join("home/work/ledger-core"),
        Some(&home)
    ));
    assert!(is_too_wide(&desk.base.join("home/work"), None));
}

#[cfg(unix)]
#[test]
fn a_folder_or_its_parent_swapped_for_a_link_after_the_check_opens_nothing() {
    for (moved, file) in [
        ("home/work/ledger-core", "home/papers/report.pdf"),
        ("home/work", "home/papers/ledger-core/report.pdf"),
    ] {
        let desk = Desk::new();
        desk.write(file, "someone else's report");
        let own = desk.own("home/work/ledger-core").expect("a folder");
        let place = desk.base.join(moved);
        fs::rename(&place, desk.base.join("home/before")).expect("moved");
        std::os::unix::fs::symlink(desk.base.join("home/papers"), &place).expect("link");

        let why = desk.why_in(own, &desk.base.join("home/work/ledger-core/report.pdf"));
        assert_eq!(why, Some(FileWhy::Outside), "{moved}");
    }
}
