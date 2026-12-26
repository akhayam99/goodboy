use super::{write_alone, PersonWrite};
use crate::worktree::error::WorktreeError;
use crate::worktree_writer::{
    acquire_lease, acquire_write_set, lease_status, release_lease, WriterLeases,
};
use std::cell::Cell;

fn folder(name: &str) -> String {
    let root = std::env::temp_dir().join(format!(
        "goodboy-person-write-{name}-{}-{}",
        std::process::id(),
        crate::util::now_nanos()
    ));
    std::fs::create_dir_all(&root).unwrap();
    root.to_string_lossy().into_owned()
}

#[test]
fn an_agent_at_work_in_the_folder_stops_the_write_and_is_named_and_leaves_no_one_in_line() {
    let registry = WriterLeases::new().0;
    let path = folder("agent");
    let agent = acquire_lease(&registry, &path, "agent-1", None);
    let was_run = Cell::new(false);
    let run = || {
        was_run.set(true);
        Ok::<(), WorktreeError>(())
    };

    assert_eq!(
        write_alone(&registry, &path, "person-commit", || None, run).unwrap(),
        PersonWrite::Busy {
            holder: Some("agent-1".into())
        }
    );
    assert!(!was_run.get(), "the folder was written under the agent");
    assert!(lease_status(&registry, &path).waiting.is_empty());

    release_lease(&registry, &path, "agent-1", agent.token.as_deref());
    assert_eq!(
        write_alone(&registry, &path, "person-commit", || None, || Ok(1)).unwrap(),
        PersonWrite::Done { outcome: 1 }
    );
}

#[test]
fn a_second_window_and_an_agent_both_wait_out_a_write_that_runs() {
    let registry = WriterLeases::new().0;
    let path = folder("window");
    let written = write_alone(
        &registry,
        &path,
        "person-commit",
        || None,
        || {
            let second = write_alone(&registry, &path, "person-commit", || None, || Ok(2)).unwrap();
            assert!(matches!(second, PersonWrite::Busy { .. }));
            assert!(!acquire_lease(&registry, &path, "agent-1", None).is_granted);
            Ok(1)
        },
    )
    .unwrap();

    assert_eq!(written, PersonWrite::Done { outcome: 1 });
    assert!(acquire_lease(&registry, &path, "agent-1", None).is_granted);
}

#[test]
fn a_write_that_fails_gives_the_folder_back() {
    let registry = WriterLeases::new().0;
    let path = folder("failed");
    let failed = write_alone(
        &registry,
        &path,
        "person-commit",
        || None,
        || {
            Err::<(), _>(WorktreeError::Git {
                message: "no".into(),
            })
        },
    );

    assert!(failed.is_err());
    assert!(acquire_lease(&registry, &path, "agent-1", None).is_granted);
}

#[test]
fn an_ordinary_agent_that_took_no_lease_stops_the_write_too_and_the_folder_is_given_back() {
    let registry = WriterLeases::new().0;
    let path = folder("ordinary");
    let was_run = Cell::new(false);
    let written = write_alone(
        &registry,
        &path,
        "person-restore",
        || Some("agent-7".to_string()),
        || {
            was_run.set(true);
            Ok::<(), WorktreeError>(())
        },
    )
    .unwrap();

    assert_eq!(
        written,
        PersonWrite::Busy {
            holder: Some("agent-7".into())
        }
    );
    assert!(!was_run.get(), "the folder was written under the agent");
    assert!(lease_status(&registry, &path).holder.is_none());
}

#[test]
fn who_asks_once_and_is_refused_never_stands_in_line() {
    let registry = WriterLeases::new().0;
    let path = folder("dead-waiter");
    let first = write_alone(
        &registry,
        &path,
        "person-commit",
        || None,
        || {
            assert!(!acquire_lease(&registry, &path, "accept:candidate-1", None).is_granted);
            Ok(1)
        },
    )
    .unwrap();
    assert_eq!(first, PersonWrite::Done { outcome: 1 });

    assert_eq!(
        write_alone(&registry, &path, "person-commit", || None, || Ok(2)).unwrap(),
        PersonWrite::Done { outcome: 2 }
    );
}

#[test]
fn who_asks_once_and_is_refused_never_stops_the_agents_of_a_lead() {
    let registry = WriterLeases::new().0;
    let path = folder("dead-waiter-lead");
    write_alone(
        &registry,
        &path,
        "person-commit",
        || None,
        || {
            acquire_lease(&registry, &path, "accept:candidate-1", None);
            Ok(1)
        },
    )
    .unwrap();

    let lead_child = acquire_write_set(&registry, std::slice::from_ref(&path), "agent-1");
    assert!(lead_child.is_granted, "{lead_child:?}");
}
