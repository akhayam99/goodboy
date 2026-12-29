use std::collections::HashMap;
use std::path::PathBuf;
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};

use super::play;
use crate::aux_spawn::SpawnKind;
use crate::live_child::{
    kill_one, run_side_job, IdlePolicy, LiveChildRegistry, RunSideJobParams, SideJobOutput,
};

const PATIENT: IdlePolicy = IdlePolicy {
    cap: Duration::from_secs(120),
    poll: Duration::from_millis(200),
};
const READY_BUDGET: Duration = Duration::from_secs(20);
const RUN_ID: &str = "contract-run";

struct Scene {
    registry: LiveChildRegistry,
    ready: PathBuf,
}

impl Scene {
    fn new() -> Self {
        let name = format!("goodboy-play-{}", crate::util::uuid_v4());
        Self {
            registry: Arc::new(Mutex::new(HashMap::new())),
            ready: std::env::temp_dir().join(name),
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
            idle: PATIENT,
            max_stdout_bytes: 64 * 1024,
            env: &play::player_env(script, &self.ready),
        })
        .expect("the run starts")
    }

    fn wait_until_ready(&self) {
        let deadline = Instant::now() + READY_BUDGET;
        while !self.ready.exists() {
            assert!(Instant::now() < deadline, "the program never got ready");
            std::thread::sleep(Duration::from_millis(20));
        }
    }
}

impl Drop for Scene {
    fn drop(&mut self) {
        let _ = std::fs::remove_file(&self.ready);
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
fn a_stop_ends_the_run_and_what_it_started() {
    let scene = Scene::new();

    let output = std::thread::scope(|scope| {
        let run = scope.spawn(|| scene.run("child:90000 ready wait:90000"));
        scene.wait_until_ready();
        assert!(kill_one(&scene.registry, RUN_ID));
        run.join().expect("the run returns")
    });

    assert!(play::is_gone(play::child_pid_in(&output.stdout)));
    assert!(scene.registry.lock().expect("registry").is_empty());
}
