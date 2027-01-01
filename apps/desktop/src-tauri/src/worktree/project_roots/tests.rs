use super::ProjectRoots;
use crate::worktree::folder::remove_worktree_folder_allowing;
use crate::worktree::git::{git, git_english};
use crate::worktree::places::{hold, Places};
use crate::worktree::remove::remove_worktree_checked_with;
use crate::worktree::root::worktrees_parent;
use crate::worktree::types::{WorktreeRemovalMode, WorktreeRemovalReason, WorktreeRemovalResult};
use std::path::{Path, PathBuf};

const HERE: &str = "workspace-harborline";
const ELSEWHERE: &str = "workspace-northwind";

struct Fixture {
    base: PathBuf,
    repo: PathBuf,
}

impl Drop for Fixture {
    fn drop(&mut self) {
        let _ = std::fs::remove_dir_all(&self.base);
    }
}

fn git_ok(cwd: &Path, args: &[&str]) {
    git(cwd, args).unwrap_or_else(|error| panic!("git {} failed: {error}", args.join(" ")));
}

impl Fixture {
    fn new(name: &str) -> Self {
        let base = std::env::temp_dir().join(format!(
            "goodboy-project-roots-{name}-{}",
            crate::util::uuid_v4()
        ));
        std::fs::create_dir_all(base.join("code").join("ledger-core")).unwrap();
        let base = crate::util::native_path::canonicalize(base).unwrap();
        let repo = base.join("code").join("ledger-core");
        git_ok(&repo, &["init", "-b", "main"]);
        git_ok(&repo, &["config", "user.email", "test@example.com"]);
        git_ok(&repo, &["config", "user.name", "test"]);
        std::fs::create_dir(repo.join("docs")).unwrap();
        std::fs::write(repo.join("docs").join("plan.md"), "plan\n").unwrap();
        git_ok(&repo, &["add", "."]);
        git_ok(&repo, &["commit", "-m", "base"]);
        Self { base, repo }
    }

    fn worktree(&self, name: &str) -> PathBuf {
        self.worktree_in(&worktrees_parent(&self.repo), name)
    }

    fn worktree_in(&self, parent: &Path, name: &str) -> PathBuf {
        let target = parent.join(name);
        let branch = format!("goodboy/{name}");
        let path = target.to_string_lossy();
        git_ok(&self.repo, &["worktree", "add", "-b", &branch, &path]);
        target
    }
}

type Row<'a> = (&'a Path, &'a str, Option<i64>);

fn roots_of(rows: &[Row<'_>]) -> ProjectRoots {
    let conn = rusqlite::Connection::open_in_memory().unwrap();
    conn.execute_batch(
        "CREATE TABLE projects (root_path TEXT, workspace_id TEXT, disconnected_at INTEGER)",
    )
    .unwrap();
    for (root, workspace, disconnected_at) in rows {
        conn.execute(
            "INSERT INTO projects VALUES (?1, ?2, ?3)",
            rusqlite::params![root.to_string_lossy(), workspace, disconnected_at],
        )
        .unwrap();
    }
    ProjectRoots::read(&conn).unwrap()
}

fn as_the_session_removes(
    roots: &ProjectRoots,
    repo: &Path,
    worktree: &Path,
    mode: WorktreeRemovalMode,
) -> WorktreeRemovalResult {
    roots
        .unless_used(repo, worktree, &mut |cwd, args| git(cwd, args), || {
            remove_worktree_checked_with(
                repo,
                worktree,
                mode,
                &mut |cwd, args| git_english(cwd, args),
                &mut |_| false,
            )
        })
        .unwrap()
}

fn as_storage_removes(
    roots: &ProjectRoots,
    repo: &Path,
    worktree: &Path,
    mode: WorktreeRemovalMode,
) -> WorktreeRemovalResult {
    roots
        .clone()
        .still_in_the_app()
        .unless_used(repo, worktree, &mut |cwd, args| git(cwd, args), || {
            remove_worktree_folder_allowing(
                repo,
                worktree,
                mode,
                true,
                &mut |cwd, args| git(cwd, args),
                &mut |_| false,
            )
        })
        .unwrap()
}

fn is_kept_for_a_project(result: &WorktreeRemovalResult) -> bool {
    matches!(result, WorktreeRemovalResult::Kept { reasons, .. }
        if *reasons == [WorktreeRemovalReason::UsedByProject])
}

#[test]
fn a_worktree_a_project_uses_is_never_removed() {
    let fixture = Fixture::new("used");
    let trees = fixture.base.join("trees");
    let worktree = fixture.worktree_in(&trees, "study-plan");
    let inside = worktree.join("docs");

    for root in [&worktree, &inside, &trees] {
        for workspace in [HERE, ELSEWHERE] {
            let roots = roots_of(&[
                (&fixture.repo, HERE, None),
                (root, HERE, Some(1)),
                (root, workspace, None),
            ]);
            for mode in [WorktreeRemovalMode::Safe, WorktreeRemovalMode::Confirmed] {
                let results = [
                    as_the_session_removes(&roots, &fixture.repo, &worktree, mode),
                    as_storage_removes(&roots, &fixture.repo, &worktree, mode),
                ];

                assert!(results.iter().all(is_kept_for_a_project), "{root:?}");
                assert!(inside.join("plan.md").exists());
            }
        }
    }
}

#[test]
fn a_project_removed_from_the_app_holds_its_worktree_until_storage_is_asked() {
    for (mode, is_changed) in [
        (WorktreeRemovalMode::Safe, false),
        (WorktreeRemovalMode::Confirmed, true),
    ] {
        for place in ["", "docs"] {
            let fixture = Fixture::new("removed");
            let worktree = fixture.worktree("study-plan");
            let project = worktree.join(place);
            let roots = roots_of(&[(&fixture.repo, HERE, None), (&project, ELSEWHERE, Some(1))]);
            if is_changed {
                std::fs::write(worktree.join("docs").join("plan.md"), "changed\n").unwrap();
            }

            let alone = as_the_session_removes(&roots, &fixture.repo, &worktree, mode);
            assert!(is_kept_for_a_project(&alone), "{alone:?}");
            assert!(worktree.exists());

            let asked = as_storage_removes(&roots, &fixture.repo, &worktree, mode);
            assert!(
                matches!(asked, WorktreeRemovalResult::Removed { .. }),
                "{asked:?}"
            );
            assert!(!worktree.exists());
        }
    }
}

#[test]
fn storage_still_keeps_the_changes_of_a_project_removed_from_the_app() {
    let fixture = Fixture::new("removed-changes");
    let worktree = fixture.worktree("study-plan");
    let plan = worktree.join("docs").join("plan.md");
    std::fs::write(&plan, "changed\n").unwrap();
    let roots = roots_of(&[(&fixture.repo, HERE, None), (&worktree, HERE, Some(1))]);

    let result = as_storage_removes(&roots, &fixture.repo, &worktree, WorktreeRemovalMode::Safe);

    assert!(matches!(result, WorktreeRemovalResult::Kept { reasons, .. }
        if reasons.contains(&WorktreeRemovalReason::UnstagedChanges)));
    assert_eq!(std::fs::read_to_string(plan).unwrap(), "changed\n");
}

fn place_in(documents: &Path) -> PathBuf {
    let place = documents.join("worktrees");
    std::fs::create_dir_all(&place).unwrap();
    std::fs::write(place.join(".goodboy-worktrees"), b"").unwrap();
    place
}

#[test]
fn a_folder_project_around_the_place_for_worktrees_does_not_hold_them() {
    let fixture = Fixture::new("place");
    let documents = fixture.base.join("Documents");
    let place = place_in(&documents);
    for places in [
        Places {
            chosen: Some(place.clone()),
            ..Places::default()
        },
        Places {
            used: vec![place.clone()],
            ..Places::default()
        },
    ] {
        hold(places);
        let parent = place.join(crate::worktree::root::repo_key(&fixture.repo));
        for (around, disconnected_at) in [
            (&documents, None),
            (&documents, Some(1)),
            (&place, None),
            (&parent, None),
        ] {
            let roots = roots_of(&[
                (&fixture.repo, HERE, None),
                (around, ELSEWHERE, disconnected_at),
            ]);
            let first = fixture.worktree_in(&parent, "study-plan");
            let second = fixture.worktree_in(&parent, "study-plan-2");

            let results = [
                as_the_session_removes(&roots, &fixture.repo, &first, WorktreeRemovalMode::Safe),
                as_storage_removes(&roots, &fixture.repo, &second, WorktreeRemovalMode::Safe),
            ];

            assert!(
                results
                    .iter()
                    .all(|result| matches!(result, WorktreeRemovalResult::Removed { .. })),
                "{around:?} {results:?}"
            );
            assert!(!first.exists() && !second.exists() && documents.exists());
            for branch in ["goodboy/study-plan", "goodboy/study-plan-2"] {
                git_ok(&fixture.repo, &["branch", "-D", branch]);
            }
        }
    }
}

#[test]
fn a_project_at_a_worktree_in_the_place_or_inside_it_still_holds_it() {
    let fixture = Fixture::new("place-used");
    let documents = fixture.base.join("Documents");
    let place = place_in(&documents);
    hold(Places {
        chosen: Some(place),
        ..Places::default()
    });
    let worktree = fixture.worktree("study-plan");

    for project in [worktree.clone(), worktree.join("docs")] {
        let roots = roots_of(&[
            (&fixture.repo, HERE, None),
            (&documents, HERE, None),
            (&project, ELSEWHERE, None),
        ]);
        for mode in [WorktreeRemovalMode::Safe, WorktreeRemovalMode::Confirmed] {
            let results = [
                as_the_session_removes(&roots, &fixture.repo, &worktree, mode),
                as_storage_removes(&roots, &fixture.repo, &worktree, mode),
            ];

            assert!(results.iter().all(is_kept_for_a_project), "{results:?}");
            assert!(worktree.join("docs").join("plan.md").exists());
        }
    }
}

#[test]
fn an_ordinary_worktree_goes_as_before() {
    let fixture = Fixture::new("ordinary");
    let other = fixture.worktree("other-plan");
    let beside = fixture.base.join("code").join("notify-relay");
    std::fs::create_dir(&beside).unwrap();
    let roots = roots_of(&[
        (&fixture.repo, HERE, None),
        (&other, HERE, None),
        (&beside, ELSEWHERE, Some(1)),
    ]);

    let first = fixture.worktree("study-plan");
    let second = fixture.worktree("study-plan-2");

    assert!(matches!(
        as_the_session_removes(&roots, &fixture.repo, &first, WorktreeRemovalMode::Safe),
        WorktreeRemovalResult::Removed { .. }
    ));
    assert!(matches!(
        as_storage_removes(&roots, &fixture.repo, &second, WorktreeRemovalMode::Safe),
        WorktreeRemovalResult::Removed { .. }
    ));
    assert!(!first.exists() && !second.exists());
    assert!(other.exists());
}

#[test]
fn a_project_around_the_repository_itself_does_not_hold_its_worktrees() {
    let fixture = Fixture::new("around");
    let code = fixture.base.join("code");

    for disconnected_at in [None, Some(1)] {
        let roots = roots_of(&[
            (&fixture.repo, HERE, None),
            (&code, ELSEWHERE, disconnected_at),
        ]);
        let first = fixture.worktree("study-plan");
        let second = fixture.worktree("study-plan-2");

        let results = [
            as_the_session_removes(&roots, &fixture.repo, &first, WorktreeRemovalMode::Safe),
            as_storage_removes(&roots, &fixture.repo, &second, WorktreeRemovalMode::Safe),
        ];

        assert!(
            results
                .iter()
                .all(|result| matches!(result, WorktreeRemovalResult::Removed { .. })),
            "{results:?}"
        );
        for branch in ["goodboy/study-plan", "goodboy/study-plan-2"] {
            git_ok(&fixture.repo, &["branch", "-D", branch]);
        }
    }
}

#[test]
fn a_worktree_made_from_another_checkout_of_its_repository_is_ordinary() {
    let fixture = Fixture::new("checkout");
    let checkout = fixture.worktree("study-plan");
    let nested = checkout
        .join(".goodboy")
        .join("worktrees")
        .join("gb-nested");
    git_ok(
        &checkout,
        &["worktree", "add", "-b", "nested", &nested.to_string_lossy()],
    );
    let roots = roots_of(&[(&fixture.repo, HERE, None), (&checkout, HERE, None)]);

    let result = as_the_session_removes(&roots, &checkout, &nested, WorktreeRemovalMode::Safe);

    assert!(matches!(result, WorktreeRemovalResult::Removed { .. }));
}

#[test]
fn a_folder_that_is_gone_and_the_main_checkout_answer_as_before() {
    let fixture = Fixture::new("gone");
    let gone = fixture.worktree("study-plan");
    std::fs::remove_dir_all(&gone).unwrap();
    let roots = roots_of(&[(&fixture.repo, HERE, None), (&gone, HERE, Some(1))]);

    let missing = as_the_session_removes(&roots, &fixture.repo, &gone, WorktreeRemovalMode::Safe);
    let main = as_the_session_removes(
        &roots,
        &fixture.repo,
        &fixture.repo,
        WorktreeRemovalMode::Safe,
    );

    assert!(matches!(missing, WorktreeRemovalResult::Missing { .. }));
    assert!(matches!(main, WorktreeRemovalResult::Kept { reasons, .. }
        if reasons == [WorktreeRemovalReason::MainCheckout]));
}

#[test]
fn every_command_that_removes_a_worktree_asks_the_projects_first() {
    let offenders = crate::util::source_scan::production_hits(
        &[
            "remove_worktree_checked_with(",
            "remove_worktree_folder_allowing(",
            "discard_own_worktree(",
        ],
        &[
            "worktree/remove.rs",
            "worktree/folder.rs",
            "bootstrap/mod.rs",
        ],
    );
    assert!(offenders.is_empty(), "{offenders:?}");

    for (text, command) in [
        (include_str!("../remove.rs"), "fn worktree_remove_checked("),
        (include_str!("../folder.rs"), "fn worktree_folder_remove("),
        (
            include_str!("../../bootstrap/mod.rs"),
            "fn bootstrap_rollback(",
        ),
    ] {
        let body = text.split(command).nth(1).unwrap();
        let body = body.split("\n}\n").next().unwrap();
        assert!(body.contains("ProjectRoots::of_app("), "{command}");
    }

    let storage_only = crate::util::source_scan::production_hits(
        &["still_in_the_app("],
        &[
            "storage.rs",
            "worktree/folder.rs",
            "worktree/project_roots.rs",
            "worktree/remove.rs",
        ],
    );
    assert!(storage_only.is_empty(), "{storage_only:?}");
}
