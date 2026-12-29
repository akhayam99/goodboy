use std::ffi::OsString;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicU64, Ordering};

use super::{database_opens, one_turn, Failure, AGENT};

static STAGED: AtomicU64 = AtomicU64::new(0);

struct Scratch(PathBuf);

impl Scratch {
    fn new() -> Self {
        let root = std::env::temp_dir().join(format!(
            "goodboy-launch-smoke-{}-{}",
            std::process::id(),
            STAGED.fetch_add(1, Ordering::Relaxed)
        ));
        std::fs::create_dir_all(root.join("lib")).expect("create the scratch dir");
        Self(root)
    }

    fn with_agent(script: Option<&str>) -> Self {
        let scratch = Self::new();
        let fixture = Path::new(env!("CARGO_MANIFEST_DIR")).join("tests/fixtures/smoke-agent");
        let shim = format!("{AGENT}.cmd");
        std::fs::copy(fixture.join(&shim), scratch.0.join(&shim)).expect("copy the shim");
        let target = scratch.0.join("lib").join("agent.cjs");
        match script {
            Some(body) => std::fs::write(&target, body).expect("write the script"),
            None => {
                std::fs::copy(fixture.join("lib").join("agent.cjs"), &target)
                    .expect("copy the script");
            }
        }
        scratch
    }

    fn search_path(&self) -> Option<OsString> {
        let node = PathBuf::from(crate::path_env::which("node")?);
        let dirs = vec![self.0.clone(), node.parent()?.to_path_buf()];
        std::env::join_paths(dirs).ok()
    }
}

impl Drop for Scratch {
    fn drop(&mut self) {
        let _ = std::fs::remove_dir_all(&self.0);
    }
}

fn turn_with(script: Option<&str>) -> Option<Result<(), Failure>> {
    let scratch = Scratch::with_agent(script);
    let Some(path) = scratch.search_path() else {
        eprintln!("node is not installed; skipping");
        return None;
    };
    Some(one_turn(&path, &scratch.0))
}

#[test]
fn the_fixture_agent_answers_one_pty_turn() {
    let Some(outcome) = turn_with(None) else {
        return;
    };
    assert_eq!(outcome, Ok(()));
}

#[test]
fn an_agent_that_exits_with_an_error_fails_the_turn() {
    let Some(outcome) = turn_with(Some(
        "process.stdin.on('data', () => { process.stdout.write('goodboy-smoke-turn-ok\\r\\n', () => process.exit(3)); });\n",
    )) else {
        return;
    };
    assert_eq!(outcome, Err(Failure::TurnExit));
}

#[test]
fn an_agent_that_never_answers_with_the_marker_fails_the_turn() {
    let Some(outcome) = turn_with(Some(
        "process.stdin.on('data', () => { process.stdout.write('harborline\\r\\n', () => process.exit(0)); });\n",
    )) else {
        return;
    };
    assert_eq!(outcome, Err(Failure::TurnOutput));
}

#[test]
fn a_missing_agent_fails_the_spawn() {
    let scratch = Scratch::new();
    let path = std::env::join_paths([scratch.0.clone()]).expect("join");
    assert_eq!(one_turn(&path, &scratch.0), Err(Failure::AgentSpawn));
}

#[test]
fn a_file_database_opens_in_wal_mode() {
    let scratch = Scratch::new();
    let conn = crate::db::open_connection(&scratch.0.join("smoke.db")).expect("open");
    assert_eq!(database_opens(&conn), Ok(()));
    drop(conn);
}

#[test]
fn a_database_without_wal_is_refused() {
    let conn = rusqlite::Connection::open_in_memory().expect("open");
    assert_eq!(database_opens(&conn), Err(Failure::DatabaseJournal));
}
