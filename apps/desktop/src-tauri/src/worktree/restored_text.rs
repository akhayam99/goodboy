use super::candidates::TempIndex;
use super::error::WorktreeError;
use super::git::git;
use crate::proc::git::Git;
use std::path::Path;

const KEPT_TEXTS: &str = "refs/goodboy/restored";
const KEEP_NANOS: u128 = 30 * 24 * 60 * 60 * 1_000_000_000;
const KEEPER_NAME: &str = "Goodboy";
const KEEPER_EMAIL: &str = "goodboy@localhost";
const SUBJECT: &str = "goodboy: a file before you restored it";

fn stamp_of(reference: &str) -> Option<u128> {
    reference
        .strip_prefix(KEPT_TEXTS)?
        .strip_prefix('/')?
        .parse()
        .ok()
}

fn drop_old_texts(root: &Path, now: u128) {
    let Ok(listed) = git(root, &["for-each-ref", "--format=%(refname)", KEPT_TEXTS]) else {
        return;
    };
    for reference in listed.lines() {
        let is_old =
            stamp_of(reference).is_some_and(|stamp| stamp.saturating_add(KEEP_NANOS) < now);
        if is_old {
            crate::logging::note_failure(
                "old restored text",
                git(root, &["update-ref", "-d", reference]),
            );
        }
    }
}

pub(super) fn keep_text(
    root: &Path,
    rel: &str,
    mode: &str,
    oid: &str,
) -> Result<(), WorktreeError> {
    let now = crate::util::now_nanos();
    drop_old_texts(root, now);
    let index = TempIndex::new(root, "restored-text")?;
    let entry = format!("{mode},{oid},{rel}");
    index.run(root, &["update-index", "--add", "--cacheinfo", &entry])?;
    let tree = index.run(root, &["write-tree"])?;
    let commit = Git::new()
        .cwd(root)
        .args(["commit-tree", tree.trim()])
        .env("GIT_AUTHOR_NAME", KEEPER_NAME)
        .env("GIT_AUTHOR_EMAIL", KEEPER_EMAIL)
        .env("GIT_COMMITTER_NAME", KEEPER_NAME)
        .env("GIT_COMMITTER_EMAIL", KEEPER_EMAIL)
        .input(SUBJECT.as_bytes().to_vec())
        .stdout()?;
    let reference = format!("{KEPT_TEXTS}/{now}");
    git(root, &["update-ref", &reference, commit.trim()]).map(|_| ())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_kept_text_goes_after_thirty_days_and_nothing_else_does() {
        let root = std::env::temp_dir().join(format!("goodboy-kept-{}", crate::util::uuid_v4()));
        std::fs::create_dir_all(&root).unwrap();
        git(&root, &["init", "-b", "main"]).unwrap();
        std::fs::write(root.join("ledger.md"), "draft\n").unwrap();
        let oid = git(&root, &["hash-object", "-w", "ledger.md"]).unwrap();
        let listed = || {
            git(
                &root,
                &["for-each-ref", "--format=%(refname)", "refs/goodboy"],
            )
            .unwrap()
        };
        keep_text(&root, "ledger.md", "100644", oid.trim()).unwrap();
        let first = listed().trim().to_string();
        git(&root, &["update-ref", "refs/goodboy/restored/1", &first]).unwrap();
        git(&root, &["update-ref", "refs/goodboy/restored/mine", &first]).unwrap();

        keep_text(&root, "ledger.md", "100644", oid.trim()).unwrap();

        let names = listed();
        assert!(names.contains(&first));
        assert!(names.contains("refs/goodboy/restored/mine"));
        assert!(!names.lines().any(|name| name.ends_with("restored/1")));
        assert_eq!(names.lines().count(), 3);
        assert_eq!(
            git(&root, &["show", &format!("{first}:ledger.md")]).unwrap(),
            "draft\n"
        );
        std::fs::remove_dir_all(root).unwrap();
    }
}
