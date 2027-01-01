use super::{delete_left_trash_in, recorded_checkouts, trashed_name};
use std::path::PathBuf;

struct Scratch(PathBuf);

impl Scratch {
    fn new(name: &str) -> Self {
        let root = std::env::temp_dir().join(format!(
            "goodboy-left-trash-{name}-{}",
            crate::util::uuid_v4()
        ));
        std::fs::create_dir_all(&root).unwrap();
        Self(root)
    }

    fn folder(&self, relative: &str) -> PathBuf {
        let path = self.0.join(relative);
        std::fs::create_dir_all(path.join("node_modules")).unwrap();
        std::fs::write(path.join("node_modules").join("a.js"), "x").unwrap();
        path
    }
}

impl Drop for Scratch {
    fn drop(&mut self) {
        let _ = std::fs::remove_dir_all(&self.0);
    }
}

#[test]
fn only_a_name_the_app_wrote_is_trash() {
    assert_eq!(trashed_name(".trash-fix-retry-0a1b2c3d"), Some("fix-retry"));
    for other in [
        ".trash-fix-retry",
        ".trash-fix-retry-0a1b2c3",
        ".trash-fix-retry-0a1b2c3z",
        ".trash--0a1b2c3d",
        ".trash",
        "fix-retry-0a1b2c3d",
    ] {
        assert_eq!(trashed_name(other), None, "{other}");
    }
}

#[test]
fn what_an_earlier_removal_left_is_deleted_and_nothing_else() {
    let place = Scratch::new("sweep");
    let data = place.0.join("data");
    let temp = place.0.join("temp");
    let own = place.folder("data/wt/1a2b3c4d/.trash-fix-retry-0a1b2c3d");
    let live = place.folder("data/wt/1a2b3c4d/fix-totals");
    let check = place.folder("temp/.trash-goodboy-check-totals-0a1b2c3d");
    let copy = place.folder("data/history-copies/.trash-goodboy-history-fix-0a1b2c3d");
    let other = place.folder("data/history-copies/.trash-notes-0a1b2c3d");
    let foreign = place.folder("temp/.trash-notes-0a1b2c3d");
    let beside = place.folder("code/.trash-ledger-core-fix-0a1b2c3d");
    let stranger = place.folder("code/.trash-photos-0a1b2c3d");
    let recorded = [place.0.join("code").join("ledger-core-fix")];
    let roots = [data.join("wt")];

    assert_eq!(delete_left_trash_in(&data, &roots, &temp, &recorded), 4);

    assert_eq!(
        [own, check, copy, beside].map(|gone| gone.exists()),
        [false; 4]
    );
    assert_eq!(
        [live, other, foreign, stranger].map(|kept| kept.exists()),
        [true; 4]
    );
    assert_eq!(delete_left_trash_in(&data, &roots, &temp, &recorded), 0);
}

#[test]
fn a_checkout_that_was_removed_is_still_known_by_its_last_path() {
    let conn = crate::test_support::migrated_connection();
    conn.execute_batch(
        "PRAGMA foreign_keys = OFF;
         INSERT INTO session_worktrees
           (id, session_id, worktree_path, last_worktree_path, branch, created_at)
         VALUES ('w1', 's1', NULL, '/work/ledger-core-fix', 'fix', 1),
                ('w2', 's1', '/work/notify-relay-fix', NULL, 'fix', 1);",
    )
    .unwrap();

    assert_eq!(
        recorded_checkouts(&conn).unwrap(),
        [
            PathBuf::from("/work/ledger-core-fix"),
            PathBuf::from("/work/notify-relay-fix")
        ]
    );
}
