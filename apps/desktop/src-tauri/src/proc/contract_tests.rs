use std::collections::HashMap;
use std::sync::{Arc, Mutex};
use std::time::Duration;

use super::play::{self, ReadyFile};
use crate::aux_spawn::SpawnKind;
use crate::live_child::{
    kill_one, run_side_job, IdlePolicy, LiveChildRegistry, RunSideJobParams, SideJobOutput,
};

const PATIENT: IdlePolicy = IdlePolicy {
    cap: Duration::from_secs(120),
    poll: Duration::from_millis(200),
};
const HASTY: IdlePolicy = IdlePolicy {
    cap: Duration::from_secs(4),
    poll: Duration::from_millis(200),
};
const RUN_ID: &str = "contract-run";

struct Scene {
    registry: LiveChildRegistry,
    ready: ReadyFile,
    idle: IdlePolicy,
}

impl Scene {
    fn new() -> Self {
        Self::watched_by(PATIENT)
    }

    fn watched_by(idle: IdlePolicy) -> Self {
        Self {
            registry: Arc::new(Mutex::new(HashMap::new())),
            ready: ReadyFile::new(),
            idle,
        }
    }

    fn run(&self, script: &str) -> SideJobOutput {
        run_side_job(RunSideJobParams {
            registry: &self.registry,
            kind: SpawnKind::Summary,
            binary: &play::player_binary(),
            cli_args: &play::player_args(),
            working_dir: None,
            prompt: None,
            run_id: Some(RUN_ID),
            idle: self.idle,
            max_stdout_bytes: 64 * 1024,
            env: &play::player_env(script, self.ready.path()),
        })
        .expect("the run starts")
    }
}

#[test]
fn a_run_is_heard_to_its_end_and_keeps_its_exit_code() {
    let scene = Scene::new();

    let output = scene.run("say:early wait:1000 say:late exit:3");

    assert!(output.stdout.contains("early"), "{output:?}");
    assert!(output.stdout.contains("late"), "{output:?}");
    assert_eq!(output.exit_code, Some(3));
    assert!(!output.is_timed_out);
}

#[test]
fn a_run_that_ends_takes_along_what_it_started() {
    let scene = Scene::new();

    let output = scene.run("child:90000 say:done exit:0");

    assert!(output.stdout.contains("done"), "{output:?}");
    assert_eq!(output.exit_code, Some(0));
    assert!(play::is_gone(play::child_pid_in(&output.stdout)));
}

#[test]
fn a_child_started_as_the_first_act_ends_with_its_run() {
    let scene = Scene::new();

    let output = scene.run("child:90000 exit:0");

    assert!(play::is_gone(play::child_pid_in(&output.stdout)));
}

#[test]
fn a_stop_ends_the_run_and_what_it_started() {
    let scene = Scene::new();

    let output = std::thread::scope(|scope| {
        let run = scope.spawn(|| scene.run("child:90000 ready wait:90000"));
        let leader = scene.ready.wait();
        assert!(kill_one(&scene.registry, RUN_ID));
        assert!(play::is_gone(leader));
        run.join().expect("the run returns")
    });

    assert!(play::is_gone(play::child_pid_in(&output.stdout)));
    assert!(scene.registry.lock().expect("registry").is_empty());
}

#[test]
fn a_quiet_run_that_works_is_left_alone() {
    let scene = Scene::watched_by(HASTY);

    let output = scene.run("burn:9000 say:done exit:0");

    assert!(!output.is_timed_out, "{output:?}");
    assert!(output.stdout.contains("done"), "{output:?}");
}

#[test]
fn a_quiet_run_that_does_nothing_is_ended_with_what_it_started() {
    let scene = Scene::watched_by(HASTY);

    let output = scene.run("child:90000 wait:90000");

    assert!(output.is_timed_out, "{output:?}");
    assert!(play::is_gone(play::child_pid_in(&output.stdout)));
}
