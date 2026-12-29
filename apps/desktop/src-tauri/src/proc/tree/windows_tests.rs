use std::io::{BufRead, BufReader};
use std::process::{Command, Stdio};
use std::sync::Mutex;
use std::time::Duration;

use super::system::start_in;
use super::{adopt, start, AdoptParams, Road, StartParams};
use crate::proc::play::{self, ReadyFile};
use crate::proc::process_handle::{ProcessHandle, Reach};
use crate::util::test_time::at_most;

const ENDED_AT_ONCE: Duration = Duration::from_secs(10);
const LONG_ENOUGH_TO_BE_ENDED: Duration = Duration::from_secs(3);

fn player(script: &str, ready: &ReadyFile) -> Command {
    let mut command = Command::new(play::player_binary());
    command
        .args(play::player_args())
        .envs(play::player_env(script, ready.path()))
        .stdin(Stdio::null())
        .stdout(Stdio::piped())
        .stderr(Stdio::null());
    command
}

fn first_child_named_by(output: impl std::io::Read) -> u32 {
    let line = BufReader::new(output)
        .lines()
        .map_while(Result::ok)
        .find(|line| line.contains("child-pid="));
    play::child_pid_in(&line.expect("a line that names a child"))
}

#[test]
fn a_program_that_joins_no_job_never_runs_and_the_run_says_so() {
    let ready = ReadyFile::new();
    let kept = Mutex::new(None);

    let refused = start_in(&mut player("ready wait:90000", &ready), |process| {
        *kept.lock().expect("the program") = Some(ProcessHandle::of(process)?);
        Err(std::io::ErrorKind::PermissionDenied.into())
    })
    .map(|(child, _)| child.id())
    .expect_err("a start that fails");

    let program = kept.lock().expect("the program").take().expect("started");
    assert!(program.has_ended_within(at_most(ENDED_AT_ONCE)));
    assert!(!ready.path().exists());
    assert!(refused.to_string().contains("the program couldn't start"));
}

#[test]
fn a_program_that_ran_before_its_job_brings_its_children_in() {
    let ready = ReadyFile::new();
    let mut leader = player("child:90000 ready exit:0", &ready)
        .spawn()
        .expect("start");
    let process = ProcessHandle::of(&leader).expect("a handle");
    let child = first_child_named_by(leader.stdout.take().expect("output"));
    process.wait_for_end().expect("the leader ends");

    let tree = adopt(AdoptParams {
        leader: leader.id(),
        process: &process,
        road: Road::Run,
    })
    .expect("a job");
    tree.end(None);

    assert!(play::is_gone(child));
    let _ = leader.wait();
}

#[test]
fn an_end_comes_back_when_nothing_of_the_tree_lives_and_its_folder_is_free() {
    let ready = ReadyFile::new();
    let folder = std::env::temp_dir().join(format!("goodboy-ended-{}", crate::util::uuid_v4()));
    std::fs::create_dir_all(&folder).expect("a folder");
    let mut run = start(StartParams {
        command: player("child:90000 ready wait:90000", &ready).current_dir(&folder),
        road: Road::Tool,
    })
    .expect("start");
    let child = first_child_named_by(run.stdout.take().expect("output"));
    let leader = ready.wait();

    run.tree().end_now();

    assert!(!play::is_alive(leader));
    assert!(!play::is_alive(child));
    std::fs::remove_dir(&folder).expect("nobody holds the folder");
    let _ = run.wait();
}

#[test]
fn when_the_app_dies_its_runs_die_and_what_it_opened_lives() {
    let ready = ReadyFile::new();
    let mut app = player("run:90000 loose:ready,wait=90000 wait:90000", &ready)
        .spawn()
        .expect("start the app");
    let run = first_child_named_by(app.stdout.take().expect("output"));
    let opened = ProcessHandle::open(ready.wait(), Reach::Control).expect("what it opened");
    assert!(play::is_alive(run));

    app.kill().expect("the app dies hard");
    let _ = app.wait();

    assert!(play::is_gone(run));
    assert!(!opened.has_ended_within(LONG_ENOUGH_TO_BE_ENDED));
    opened.end().expect("end what it opened");
}
