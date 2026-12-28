use std::collections::VecDeque;
use std::path::PathBuf;
use std::sync::{Arc, Mutex};
use std::time::Duration;

use super::{
    Core, Mic, MicWatch, Msg, Ports, Remote, ReplyEvents, ReplyState, Said, VoiceFault, VoicePaths,
    Voices, ANSWER_TIMEOUT, HELPER_STOPPED, IDLE_EXIT, MIC_TAKEN, NO_HELPER, OUTPUT_IDLE,
    SPEAK_FAILED, VOICE_DAMAGED, WATCH,
};
use crate::speak::calls::{NoteKind, ReplyNote, CALL_CHECK, CALL_GONE};
use crate::speak::link::{Ears, Heard, Launcher, Line};
use crate::speak::output::{DeviceFault, Lost, Opened, Output, NO_DEVICE};
use crate::speak::player::{Format, Played, Player};
use crate::speak::silence::{Silence, Silent};
use crate::speak::wire::{DoneReason, FailureReason, Frame, Request, Response};

const MONO: Format = Format {
    channels: 1,
    rate: 24_000,
};
const DICTATE: &str = "Acme Dictate";
const PIECE: usize = 1_920;
const PULL: usize = 240;
const PULL_TIME: Duration = Duration::from_millis(10);

type Shared<T> = Arc<Mutex<T>>;

fn shared<T>(value: T) -> Shared<T> {
    Arc::new(Mutex::new(value))
}

#[derive(Default)]
struct World {
    requests: Vec<Request>,
    was_silent_at_stop: Vec<bool>,
    launches: usize,
    is_helper_missing: bool,
    is_helper_deaf: bool,
    events: Vec<(String, String, ReplyState, Option<String>)>,
    default_device: Option<String>,
    opened: Vec<String>,
    open_streams: usize,
    lost: Option<Lost>,
    damaged: Vec<String>,
    voice_fault: Option<&'static str>,
    is_mic_taken: bool,
    is_mic_unclear: bool,
    is_mic_held: bool,
    is_recording: bool,
    is_allowed_in_calls: bool,
    is_on_speakers: bool,
    is_listening: bool,
    notes: Vec<(String, ReplyNote)>,
    mic_checks: usize,
}

struct FakeLine {
    world: Shared<World>,
    player: Arc<Player>,
}

impl Line for FakeLine {
    fn send(&mut self, request: &Request) -> Result<(), String> {
        let mut world = self.world.lock().expect("world");
        if world.is_helper_deaf {
            return Err("broken pipe".to_string());
        }
        if let Request::Stop { id } = request {
            let is_silent = !self.player.push(*id, &[0.9]);
            world.was_silent_at_stop.push(is_silent);
        }
        world.requests.push(request.clone());
        Ok(())
    }
}

struct FakeLauncher {
    world: Shared<World>,
    player: Arc<Player>,
}

impl Launcher for FakeLauncher {
    fn is_present(&self) -> bool {
        !self.world.lock().expect("world").is_helper_missing
    }

    fn launch(&self, _ears: Ears) -> Result<Box<dyn Line>, String> {
        self.world.lock().expect("world").launches += 1;
        Ok(Box::new(FakeLine {
            world: Arc::clone(&self.world),
            player: Arc::clone(&self.player),
        }))
    }
}

struct FakeOpened {
    world: Shared<World>,
    device: String,
}

impl Opened for FakeOpened {
    fn device(&self) -> &str {
        &self.device
    }
}

impl Drop for FakeOpened {
    fn drop(&mut self) {
        self.world.lock().expect("world").open_streams -= 1;
    }
}

struct FakeOutput(Shared<World>);

impl Output for FakeOutput {
    fn default_device(&self) -> Option<String> {
        self.0.lock().expect("world").default_device.clone()
    }

    fn is_on_speakers(&self) -> bool {
        self.0.lock().expect("world").is_on_speakers
    }

    fn open(&self, _player: Arc<Player>, on_lost: Lost) -> Result<Box<dyn Opened>, DeviceFault> {
        let mut world = self.0.lock().expect("world");
        let Some(device) = world.default_device.clone() else {
            return Err(DeviceFault {
                reason: NO_DEVICE,
                message: "no sound output is connected".to_string(),
            });
        };
        world.opened.push(device.clone());
        world.open_streams += 1;
        world.lost = Some(on_lost);
        Ok(Box::new(FakeOpened {
            world: Arc::clone(&self.0),
            device,
        }))
    }
}

struct FakeVoices(Shared<World>);

impl Voices for FakeVoices {
    fn paths(&self, language: &str) -> Result<VoicePaths, VoiceFault> {
        if let Some(reason) = self.0.lock().expect("world").voice_fault {
            return Err(VoiceFault {
                reason,
                message: "the voice is not ready".to_string(),
            });
        }
        Ok(VoicePaths {
            model: PathBuf::from(format!("/models/{language}/model.safetensors")),
            tokenizer: PathBuf::from(format!("/models/{language}/tokenizer.json")),
            voice: PathBuf::from(format!("/models/{language}/giovanni.safetensors")),
        })
    }

    fn report_damaged(&self, language: &str) {
        self.0
            .lock()
            .expect("world")
            .damaged
            .push(language.to_string());
    }
}

struct FakeEvents(Shared<World>);

impl ReplyEvents for FakeEvents {
    fn state(
        &self,
        said: &Said,
        state: ReplyState,
        reason: Option<&str>,
        note: Option<&ReplyNote>,
    ) {
        let mut world = self.0.lock().expect("world");
        if let Some(note) = note {
            world.notes.push((said.reply_id.clone(), note.clone()));
        }
        world.events.push((
            said.window_label.clone(),
            said.reply_id.clone(),
            state,
            reason.map(str::to_string),
        ));
    }
}

struct FakeMic(Shared<World>);

impl MicWatch for FakeMic {
    fn read(&self) -> Mic {
        let mut world = self.0.lock().expect("world");
        world.mic_checks += 1;
        if world.is_mic_held {
            return Mic::Held;
        }
        if world.is_recording {
            return Mic::Recording;
        }
        if world.is_mic_unclear {
            return Mic::Unclear;
        }
        if world.is_mic_taken {
            return Mic::Taken {
                app: Some(DICTATE.to_string()),
            };
        }
        Mic::Free
    }

    fn is_allowed_in_calls(&self) -> bool {
        self.0.lock().expect("world").is_allowed_in_calls
    }

    fn is_listening(&self) -> bool {
        self.0.lock().expect("world").is_listening
    }
}

struct Rig {
    core: Core,
    remote: Remote,
    player: Arc<Player>,
    world: Shared<World>,
    silence: Arc<Silence>,
    inbox: Shared<VecDeque<Msg>>,
    now: Duration,
}

fn rig() -> Rig {
    let world = shared(World {
        default_device: Some("speakers".to_string()),
        ..World::default()
    });
    let inbox: Shared<VecDeque<Msg>> = shared(VecDeque::new());
    let posted = Arc::clone(&inbox);
    let post: super::Post = Arc::new(move |msg| {
        posted.lock().expect("inbox").push_back(msg);
        true
    });
    let notify = Arc::clone(&post);
    let player = Arc::new(Player::new(Box::new(move |played| {
        notify(Msg::Played(played));
    })));
    let silence = Arc::new(Silence::default());
    let core = Core::new(Ports {
        voices: Box::new(FakeVoices(Arc::clone(&world))),
        events: Box::new(FakeEvents(Arc::clone(&world))),
        launcher: Arc::new(FakeLauncher {
            world: Arc::clone(&world),
            player: Arc::clone(&player),
        }),
        output: Box::new(FakeOutput(Arc::clone(&world))),
        player: Arc::clone(&player),
        mic: Box::new(FakeMic(Arc::clone(&world))),
        silence: Arc::clone(&silence),
        post: Arc::clone(&post),
    });
    Rig {
        core,
        remote: Remote {
            player: Arc::clone(&player),
            post,
        },
        player,
        world,
        silence,
        inbox,
        now: Duration::ZERO,
    }
}

fn said(window_label: &str, reply_id: &str) -> Said {
    Said {
        window_label: window_label.to_string(),
        reply_id: reply_id.to_string(),
        language: "it".to_string(),
        text: "Ho fatto il rebase su main.".to_string(),
        is_ask: false,
    }
}

impl Rig {
    fn pump(&mut self) {
        loop {
            let next = self.inbox.lock().expect("inbox").pop_front();
            let Some(msg) = next else {
                return;
            };
            self.core.handle(msg, self.now);
        }
    }

    fn speak(&mut self, window_label: &str, reply_id: &str) {
        self.remote.speak(said(window_label, reply_id));
        self.pump();
    }

    fn hear(&mut self, generation: u64, response: Response, samples: Vec<f32>) {
        let heard = Heard::Frame(Frame { response, samples });
        self.core.handle(Msg::Heard { generation, heard }, self.now);
        self.pump();
    }

    fn close(&mut self, generation: u64) {
        let heard = Heard::Closed;
        self.core.handle(Msg::Heard { generation, heard }, self.now);
        self.pump();
    }

    fn audio(&mut self, generation: u64, id: u64, pieces: u32) {
        for sequence in 0..pieces {
            let response = Response::Audio {
                id,
                sequence,
                sample_count: PIECE as u32,
            };
            self.hear(generation, response, vec![0.5; PIECE]);
        }
    }

    fn done(&mut self, generation: u64, id: u64, reason: DoneReason) {
        let response = Response::Done {
            id,
            pieces: 1,
            duration_ms: 80,
            reason,
        };
        self.hear(generation, response, Vec::new());
    }

    fn pull(&mut self, delay: Duration) -> Vec<f32> {
        let mut out = vec![9.0; PULL];
        self.player.fill(&mut out, MONO, delay);
        self.now += PULL_TIME;
        self.pump();
        out
    }

    fn tick(&mut self) {
        self.core.handle(Msg::Tick, self.now);
        self.pump();
    }

    fn mic_checks(&self) -> usize {
        self.world.lock().expect("world").mic_checks
    }

    fn requests(&self) -> Vec<Request> {
        self.world.lock().expect("world").requests.clone()
    }

    fn states(&self) -> Vec<(String, ReplyState)> {
        let world = self.world.lock().expect("world");
        world
            .events
            .iter()
            .map(|(_, reply_id, state, _)| (reply_id.clone(), *state))
            .collect()
    }

    fn last_reason(&self) -> Option<String> {
        let world = self.world.lock().expect("world");
        world.events.last().and_then(|event| event.3.clone())
    }

    fn started(&mut self, window_label: &str, reply_id: &str) -> u64 {
        self.speak(window_label, reply_id);
        let load_id = match self.requests().last() {
            Some(Request::Load { id, .. }) => *id,
            other => panic!("expected a load, got {other:?}"),
        };
        self.hear(1, Response::Loaded { id: load_id }, Vec::new());
        match self.requests().last() {
            Some(Request::Say { id, .. }) => *id,
            other => panic!("expected a say, got {other:?}"),
        }
    }
}

fn state(reply_id: &str, state: ReplyState) -> (String, ReplyState) {
    (reply_id.to_string(), state)
}

#[test]
fn a_line_loads_speaks_and_finishes_when_its_last_sample_was_played() {
    let mut rig = rig();
    let line = rig.started("main", "r1");
    assert_eq!(rig.states(), vec![state("r1", ReplyState::Loading)]);
    rig.audio(1, line, 1);
    rig.done(1, line, DoneReason::Finished);
    assert_eq!(rig.states(), vec![state("r1", ReplyState::Loading)]);
    rig.pull(Duration::ZERO);
    assert_eq!(
        rig.states().last(),
        Some(&state("r1", ReplyState::Speaking))
    );
    for _ in 0..6 {
        rig.pull(Duration::ZERO);
    }
    assert_eq!(
        rig.states().last(),
        Some(&state("r1", ReplyState::Speaking))
    );
    rig.pull(Duration::from_millis(5));
    assert_eq!(
        rig.states().last(),
        Some(&state("r1", ReplyState::Speaking))
    );
    rig.now += Duration::from_millis(10);
    rig.tick();
    assert_eq!(
        rig.states().last(),
        Some(&state("r1", ReplyState::Speaking))
    );
    rig.now += Duration::from_millis(10);
    rig.tick();
    assert_eq!(
        rig.states(),
        vec![
            state("r1", ReplyState::Loading),
            state("r1", ReplyState::Speaking),
            state("r1", ReplyState::Finished)
        ]
    );
}

#[test]
fn the_helper_starts_on_the_first_line_and_loads_the_voice_once() {
    let mut rig = rig();
    assert_eq!(rig.world.lock().expect("world").launches, 0);
    assert_eq!(rig.core.wait(rig.now), None);
    let first = rig.started("main", "r1");
    rig.done(1, first, DoneReason::Finished);
    rig.speak("main", "r2");
    let requests = rig.requests();
    let loads = requests
        .iter()
        .filter(|request| matches!(request, Request::Load { .. }))
        .count();
    assert_eq!(loads, 1);
    assert!(matches!(
        requests.last(),
        Some(Request::Say { language, text, .. }) if language == "it" && text.starts_with("Ho fatto")
    ));
    assert_eq!(rig.world.lock().expect("world").launches, 1);
}

#[test]
fn the_load_names_the_three_files_of_the_voice() {
    let mut rig = rig();
    rig.speak("main", "r1");
    assert_eq!(
        rig.requests(),
        vec![Request::Load {
            id: 2,
            model_path: "/models/it/model.safetensors".to_string(),
            tokenizer_path: "/models/it/tokenizer.json".to_string(),
            voice_path: "/models/it/giovanni.safetensors".to_string(),
        }]
    );
}

#[test]
fn a_stop_silences_the_player_before_the_helper_is_told_and_within_100_ms() {
    let mut rig = rig();
    let line = rig.started("main", "r1");
    rig.audio(1, line, 25);
    for _ in 0..3 {
        assert_eq!(rig.pull(Duration::ZERO), vec![0.5; PULL]);
    }
    rig.now += Duration::from_millis(5);
    let stopped_at = rig.now;
    rig.remote.stop("main");
    rig.pump();
    assert_eq!(rig.requests().last(), Some(&Request::Stop { id: line }));
    assert_eq!(
        rig.world.lock().expect("world").was_silent_at_stop,
        vec![true]
    );
    rig.now += Duration::from_millis(5);
    let heard_at = rig.now;
    assert_eq!(rig.pull(Duration::ZERO), vec![0.0; PULL]);
    assert!(heard_at - stopped_at <= Duration::from_millis(100));
    assert_eq!(rig.states().last(), Some(&state("r1", ReplyState::Stopped)));
}

#[test]
fn the_player_is_already_silent_when_the_stop_is_still_in_the_queue() {
    let mut rig = rig();
    let line = rig.started("main", "r1");
    rig.audio(1, line, 25);
    rig.pull(Duration::ZERO);
    rig.remote.stop("main");
    assert_eq!(rig.pull_without_pump(), vec![0.0; PULL]);
}

impl Rig {
    fn pull_without_pump(&mut self) -> Vec<f32> {
        let mut out = vec![9.0; PULL];
        self.player.fill(&mut out, MONO, Duration::ZERO);
        out
    }

    fn play_out(&mut self) {
        for _ in 0..8 {
            self.pull(Duration::ZERO);
        }
        self.now += Duration::from_millis(20);
        self.tick();
    }
}

#[test]
fn pieces_of_a_stopped_line_still_in_the_pipe_are_dropped_by_their_id() {
    let mut rig = rig();
    let line = rig.started("main", "r1");
    rig.audio(1, line, 2);
    rig.remote.stop("main");
    rig.pump();
    rig.audio(1, line, 3);
    rig.done(1, line, DoneReason::Stopped);
    assert_eq!(rig.pull(Duration::ZERO), vec![0.0; PULL]);
    assert_eq!(rig.states().last(), Some(&state("r1", ReplyState::Stopped)));
}

#[test]
fn a_new_line_stops_the_old_one_and_late_pieces_of_the_old_are_dropped() {
    let mut rig = rig();
    let old = rig.started("main", "r1");
    rig.audio(1, old, 2);
    rig.speak("main", "r2");
    let requests = rig.requests();
    let new = match requests.last() {
        Some(Request::Say { id, .. }) => *id,
        other => panic!("expected a say, got {other:?}"),
    };
    assert_ne!(new, old);
    assert!(requests.contains(&Request::Stop { id: old }));
    rig.hear(
        1,
        Response::Audio {
            id: old,
            sequence: 2,
            sample_count: PIECE as u32,
        },
        vec![0.9; PIECE],
    );
    rig.done(1, old, DoneReason::Stopped);
    rig.hear(
        1,
        Response::Audio {
            id: new,
            sequence: 0,
            sample_count: PIECE as u32,
        },
        vec![0.25; PIECE],
    );
    assert_eq!(rig.pull(Duration::ZERO), vec![0.25; PULL]);
    assert_eq!(
        rig.states(),
        vec![
            state("r1", ReplyState::Loading),
            state("r1", ReplyState::Stopped),
            state("r2", ReplyState::Loading),
            state("r2", ReplyState::Speaking)
        ]
    );
}

#[test]
fn a_stop_from_another_window_changes_nothing() {
    let mut rig = rig();
    let line = rig.started("main", "r1");
    rig.audio(1, line, 2);
    rig.remote.stop("second");
    rig.pump();
    assert_eq!(rig.pull(Duration::ZERO), vec![0.5; PULL]);
    assert!(!rig.requests().contains(&Request::Stop { id: line }));
}

#[test]
fn a_hush_ends_the_reply_of_any_window_before_the_queue_is_read() {
    let mut rig = rig();
    let line = rig.started("second", "r1");
    rig.audio(1, line, 25);
    assert_eq!(rig.pull(Duration::ZERO), vec![0.5; PULL]);
    rig.remote.hush();
    assert_eq!(rig.pull_without_pump(), vec![0.0; PULL]);
    rig.pump();
    assert_eq!(rig.requests().last(), Some(&Request::Stop { id: line }));
    assert_eq!(rig.states().last(), Some(&state("r1", ReplyState::Stopped)));
}

#[test]
fn a_closed_window_stops_its_line() {
    let mut rig = rig();
    let line = rig.started("second", "r1");
    rig.audio(1, line, 2);
    rig.remote.stop("second");
    rig.pump();
    assert_eq!(rig.states().last(), Some(&state("r1", ReplyState::Stopped)));
    assert_eq!(rig.pull(Duration::ZERO), vec![0.0; PULL]);
}

#[test]
fn a_helper_that_dies_before_any_sound_is_started_again_once() {
    let mut rig = rig();
    let line = rig.started("main", "r1");
    rig.close(1);
    assert_eq!(rig.world.lock().expect("world").launches, 2);
    let load_id = match rig.requests().last() {
        Some(Request::Load { id, .. }) => *id,
        other => panic!("expected a second load, got {other:?}"),
    };
    rig.hear(2, Response::Loaded { id: load_id }, Vec::new());
    assert!(matches!(
        rig.requests().last(),
        Some(Request::Say { id, .. }) if *id == line
    ));
    assert_eq!(rig.states(), vec![state("r1", ReplyState::Loading)]);
    rig.close(2);
    assert_eq!(rig.world.lock().expect("world").launches, 2);
    assert_eq!(rig.states().last(), Some(&state("r1", ReplyState::Failed)));
    assert_eq!(rig.last_reason().as_deref(), Some(HELPER_STOPPED));
}

#[test]
fn a_helper_that_dies_mid_sound_fails_the_line_and_the_next_line_starts_it_again() {
    let mut rig = rig();
    let line = rig.started("main", "r1");
    rig.audio(1, line, 2);
    rig.pull(Duration::ZERO);
    rig.close(1);
    assert_eq!(rig.states().last(), Some(&state("r1", ReplyState::Failed)));
    assert_eq!(rig.last_reason().as_deref(), Some(HELPER_STOPPED));
    assert_eq!(rig.pull(Duration::ZERO), vec![0.0; PULL]);
    rig.speak("main", "r2");
    assert_eq!(rig.world.lock().expect("world").launches, 2);
    assert!(matches!(rig.requests().last(), Some(Request::Load { .. })));
}

#[test]
fn a_helper_that_dies_after_the_whole_line_was_made_lets_it_play_out() {
    let mut rig = rig();
    let line = rig.started("main", "r1");
    rig.audio(1, line, 1);
    rig.done(1, line, DoneReason::Finished);
    rig.close(1);
    rig.play_out();
    assert_eq!(
        rig.states().last(),
        Some(&state("r1", ReplyState::Finished))
    );
}

#[test]
fn a_late_frame_of_a_dead_helper_is_dropped_by_its_generation() {
    let mut rig = rig();
    let line = rig.started("main", "r1");
    rig.close(1);
    rig.audio(1, line, 1);
    assert_eq!(rig.pull(Duration::ZERO), vec![0.0; PULL]);
    rig.close(1);
    assert_eq!(rig.world.lock().expect("world").launches, 2);
}

#[test]
fn a_helper_that_never_answers_is_dropped_after_the_timeout_and_started_again() {
    let mut rig = rig();
    rig.speak("main", "r1");
    rig.now += ANSWER_TIMEOUT - Duration::from_millis(1);
    rig.tick();
    assert_eq!(rig.world.lock().expect("world").launches, 1);
    rig.now += Duration::from_millis(1);
    rig.tick();
    assert_eq!(rig.world.lock().expect("world").launches, 2);
    rig.now += ANSWER_TIMEOUT;
    rig.tick();
    assert_eq!(rig.last_reason().as_deref(), Some(HELPER_STOPPED));
}

#[test]
fn a_helper_that_stalls_mid_sound_fails_the_line_after_the_timeout() {
    let mut rig = rig();
    let line = rig.started("main", "r1");
    rig.audio(1, line, 1);
    rig.pull(Duration::ZERO);
    rig.now = ANSWER_TIMEOUT - Duration::from_millis(1);
    rig.tick();
    assert_eq!(
        rig.states().last(),
        Some(&state("r1", ReplyState::Speaking))
    );
    rig.now += Duration::from_millis(1);
    rig.tick();
    assert_eq!(rig.states().last(), Some(&state("r1", ReplyState::Failed)));
    assert_eq!(rig.last_reason().as_deref(), Some(HELPER_STOPPED));
    assert_eq!(rig.world.lock().expect("world").launches, 1);
}

#[test]
fn an_output_that_stalls_after_the_line_was_made_fails_it_and_keeps_the_helper() {
    let mut rig = rig();
    let line = rig.started("main", "r1");
    rig.audio(1, line, 1);
    rig.done(1, line, DoneReason::Finished);
    rig.pull(Duration::ZERO);
    rig.now = ANSWER_TIMEOUT;
    rig.tick();
    assert_eq!(rig.states().last(), Some(&state("r1", ReplyState::Failed)));
    assert_eq!(rig.last_reason().as_deref(), Some(SPEAK_FAILED));
    rig.speak("main", "r2");
    assert_eq!(rig.world.lock().expect("world").launches, 1);
}

#[test]
fn a_helper_whose_pipe_is_broken_fails_after_one_restart() {
    let mut rig = rig();
    rig.world.lock().expect("world").is_helper_deaf = true;
    rig.speak("main", "r1");
    assert_eq!(rig.world.lock().expect("world").launches, 2);
    assert_eq!(
        rig.states(),
        vec![
            state("r1", ReplyState::Loading),
            state("r1", ReplyState::Failed)
        ]
    );
}

#[test]
fn a_build_without_the_helper_fails_the_line_with_a_name() {
    let mut rig = rig();
    rig.world.lock().expect("world").is_helper_missing = true;
    rig.speak("main", "r1");
    assert_eq!(rig.last_reason().as_deref(), Some(NO_HELPER));
    assert_eq!(rig.world.lock().expect("world").launches, 0);
}

#[test]
fn a_voice_that_is_not_downloaded_never_starts_the_helper() {
    let mut rig = rig();
    rig.world.lock().expect("world").voice_fault = Some("voice_not_downloaded");
    rig.speak("main", "r1");
    assert_eq!(
        rig.states(),
        vec![
            state("r1", ReplyState::Loading),
            state("r1", ReplyState::Failed)
        ]
    );
    assert_eq!(rig.last_reason().as_deref(), Some("voice_not_downloaded"));
    assert_eq!(rig.world.lock().expect("world").launches, 0);
    assert!(rig.world.lock().expect("world").opened.is_empty());
}

#[test]
fn a_voice_the_helper_refuses_is_reported_damaged() {
    let mut rig = rig();
    rig.speak("main", "r1");
    let load_id = match rig.requests().last() {
        Some(Request::Load { id, .. }) => *id,
        other => panic!("expected a load, got {other:?}"),
    };
    let refusal = Response::Failed {
        id: load_id,
        reason: FailureReason::BadModel,
        message: "the weights are truncated".to_string(),
    };
    rig.hear(1, refusal, Vec::new());
    assert_eq!(rig.last_reason().as_deref(), Some(VOICE_DAMAGED));
    assert_eq!(rig.world.lock().expect("world").damaged, vec!["it"]);
}

#[test]
fn a_line_the_helper_cannot_speak_fails_and_the_helper_stays() {
    let mut rig = rig();
    let line = rig.started("main", "r1");
    let refusal = Response::Failed {
        id: line,
        reason: FailureReason::Speak,
        message: "the model tripped".to_string(),
    };
    rig.hear(1, refusal, Vec::new());
    assert_eq!(rig.last_reason().as_deref(), Some(SPEAK_FAILED));
    rig.speak("main", "r2");
    assert_eq!(rig.world.lock().expect("world").launches, 1);
}

#[test]
fn a_line_with_nothing_to_say_finishes_without_speaking() {
    let mut rig = rig();
    let line = rig.started("main", "r1");
    rig.done(1, line, DoneReason::Finished);
    assert_eq!(
        rig.states(),
        vec![
            state("r1", ReplyState::Loading),
            state("r1", ReplyState::Finished)
        ]
    );
}

#[test]
fn a_line_cut_short_still_plays_what_was_made_and_finishes() {
    let mut rig = rig();
    let line = rig.started("main", "r1");
    rig.audio(1, line, 1);
    rig.done(1, line, DoneReason::CutShort);
    rig.play_out();
    assert_eq!(
        rig.states().last(),
        Some(&state("r1", ReplyState::Finished))
    );
}

#[test]
fn the_output_closes_ten_seconds_after_the_line_and_the_helper_after_five_minutes() {
    let mut rig = rig();
    let line = rig.started("main", "r1");
    rig.done(1, line, DoneReason::Finished);
    assert_eq!(rig.core.wait(rig.now), Some(OUTPUT_IDLE));
    rig.now += OUTPUT_IDLE - Duration::from_secs(1);
    rig.tick();
    assert_eq!(rig.world.lock().expect("world").open_streams, 1);
    rig.now += Duration::from_secs(1);
    rig.tick();
    assert_eq!(rig.world.lock().expect("world").open_streams, 0);
    assert_eq!(rig.core.wait(rig.now), Some(IDLE_EXIT - OUTPUT_IDLE));
    rig.speak("main", "r2");
    assert_eq!(rig.world.lock().expect("world").launches, 1);
    assert_eq!(rig.world.lock().expect("world").open_streams, 1);
    rig.remote.stop("main");
    rig.pump();
    rig.now += IDLE_EXIT;
    rig.tick();
    assert_eq!(rig.core.wait(rig.now), None);
    rig.speak("main", "r3");
    assert_eq!(rig.world.lock().expect("world").launches, 2);
    assert!(matches!(rig.requests().last(), Some(Request::Load { .. })));
}

#[test]
fn a_line_in_progress_keeps_the_helper_past_five_minutes() {
    let mut rig = rig();
    let line = rig.started("main", "r1");
    let mut spoken_for = Duration::ZERO;
    while spoken_for < IDLE_EXIT * 2 {
        rig.audio(1, line, 1);
        rig.now += ANSWER_TIMEOUT / 2;
        rig.tick();
        spoken_for += ANSWER_TIMEOUT / 2;
    }
    assert_eq!(rig.world.lock().expect("world").open_streams, 1);
    assert_eq!(rig.world.lock().expect("world").launches, 1);
    assert_eq!(rig.core.wait(rig.now), Some(WATCH));
}

#[test]
fn a_lost_device_is_opened_again_on_the_new_default_and_the_line_goes_on() {
    let mut rig = rig();
    let line = rig.started("main", "r1");
    rig.audio(1, line, 2);
    rig.pull(Duration::ZERO);
    rig.world.lock().expect("world").default_device = Some("headphones".to_string());
    let lost = rig.world.lock().expect("world").lost.take().expect("lost");
    lost();
    rig.pump();
    assert_eq!(
        rig.world.lock().expect("world").opened,
        vec!["speakers", "headphones"]
    );
    assert_eq!(rig.world.lock().expect("world").open_streams, 1);
    assert_eq!(rig.pull(Duration::ZERO), vec![0.5; PULL]);
    assert_eq!(
        rig.states().last(),
        Some(&state("r1", ReplyState::Speaking))
    );
}

#[test]
fn a_lost_device_with_none_left_fails_the_line_with_a_name_and_tells_the_helper() {
    let mut rig = rig();
    let line = rig.started("main", "r1");
    rig.audio(1, line, 2);
    rig.world.lock().expect("world").default_device = None;
    let lost = rig.world.lock().expect("world").lost.take().expect("lost");
    lost();
    rig.pump();
    assert_eq!(rig.states().last(), Some(&state("r1", ReplyState::Failed)));
    assert_eq!(rig.last_reason().as_deref(), Some(NO_DEVICE));
    assert_eq!(rig.requests().last(), Some(&Request::Stop { id: line }));
    assert_eq!(rig.world.lock().expect("world").open_streams, 0);
}

#[test]
fn a_line_with_no_device_at_all_fails_before_the_helper_starts() {
    let mut rig = rig();
    rig.world.lock().expect("world").default_device = None;
    rig.speak("main", "r1");
    assert_eq!(rig.last_reason().as_deref(), Some(NO_DEVICE));
    assert_eq!(rig.world.lock().expect("world").launches, 0);
}

#[test]
fn a_change_of_the_default_device_is_followed_while_a_line_plays() {
    let mut rig = rig();
    let line = rig.started("main", "r1");
    rig.audio(1, line, 2);
    rig.world.lock().expect("world").default_device = Some("headphones".to_string());
    rig.now += WATCH;
    rig.tick();
    assert_eq!(
        rig.world.lock().expect("world").opened,
        vec!["speakers", "headphones"]
    );
    assert_eq!(rig.pull(Duration::ZERO), vec![0.5; PULL]);
}

#[test]
fn removing_a_voice_stops_its_line_and_drops_the_helper_that_holds_it() {
    let mut rig = rig();
    let line = rig.started("main", "r1");
    rig.audio(1, line, 2);
    rig.remote.forget("it");
    rig.pump();
    assert_eq!(rig.states().last(), Some(&state("r1", ReplyState::Stopped)));
    rig.speak("main", "r2");
    assert_eq!(rig.world.lock().expect("world").launches, 2);
    rig.remote.forget("en");
    rig.pump();
    assert_eq!(rig.states().last(), Some(&state("r2", ReplyState::Loading)));
}

#[test]
fn removing_a_voice_that_is_loading_starts_the_waiting_reply_of_another_language() {
    let mut rig = rig();
    rig.speak("main", "r1");
    rig.remote.speak(Said {
        language: "en".to_string(),
        ..said("main", "r2")
    });
    rig.pump();
    assert_eq!(rig.world.lock().expect("world").launches, 1);

    rig.remote.forget("it");
    rig.pump();

    assert_eq!(rig.world.lock().expect("world").launches, 2);
    let requests = rig.requests();
    assert!(
        matches!(requests.last(), Some(Request::Load { voice_path, .. }) if voice_path.contains("/en/"))
    );
}

#[test]
fn a_played_event_of_an_older_line_changes_nothing() {
    let mut rig = rig();
    let line = rig.started("main", "r1");
    rig.core
        .handle(Msg::Played(Played::Started { line: line + 7 }), rig.now);
    let drained = Played::Drained {
        line,
        delay: Duration::ZERO,
    };
    rig.core.handle(Msg::Played(drained), rig.now);
    assert_eq!(rig.states(), vec![state("r1", ReplyState::Loading)]);
}

#[test]
fn the_reply_state_goes_out_in_kebab_case() {
    let states = [
        ReplyState::Loading,
        ReplyState::Speaking,
        ReplyState::Finished,
        ReplyState::Stopped,
        ReplyState::Failed,
    ];
    let json = serde_json::to_value(states).expect("json");
    assert_eq!(
        json,
        serde_json::json!(["loading", "speaking", "finished", "stopped", "failed"])
    );
}

#[test]
fn a_reply_asked_for_while_the_mic_is_taken_makes_no_sound_at_all() {
    let mut rig = rig();
    rig.world.lock().expect("world").is_mic_taken = true;
    rig.speak("second", "r1");
    assert_eq!(rig.states().last(), Some(&state("r1", ReplyState::Stopped)));
    assert_eq!(rig.last_reason().as_deref(), Some(MIC_TAKEN));
    assert!(rig.requests().is_empty());
    let world = rig.world.lock().expect("world");
    assert!(world.opened.is_empty());
    assert_eq!(world.launches, 0);
}

#[test]
fn a_call_that_starts_while_the_voice_is_made_stops_it_before_its_first_sound() {
    let mut rig = rig();
    let line = rig.started("main", "r1");
    rig.world.lock().expect("world").is_mic_taken = true;
    rig.audio(1, line, 1);
    assert_eq!(rig.pull(Duration::ZERO), vec![0.0; PULL]);
    assert_eq!(rig.states().last(), Some(&state("r1", ReplyState::Stopped)));
    assert_eq!(rig.last_reason().as_deref(), Some(MIC_TAKEN));
}

#[test]
fn a_call_that_starts_mid_reply_ends_the_sound_even_when_no_tick_gets_through() {
    let mut rig = rig();
    let line = rig.started("main", "r1");
    rig.audio(1, line, 25);
    assert_eq!(rig.pull(Duration::ZERO), vec![0.5; PULL]);
    rig.world.lock().expect("world").is_mic_taken = true;
    rig.now += WATCH;
    rig.audio(1, line, 1);
    assert_eq!(rig.pull(Duration::ZERO), vec![0.0; PULL]);
    assert_eq!(rig.requests().last(), Some(&Request::Stop { id: line }));
    assert_eq!(rig.states().last(), Some(&state("r1", ReplyState::Stopped)));
    assert_eq!(rig.last_reason().as_deref(), Some(MIC_TAKEN));
}

#[test]
fn the_mic_is_asked_about_on_time_and_not_for_every_piece_of_sound() {
    let mut rig = rig();
    let line = rig.started("main", "r1");
    rig.audio(1, line, 25);
    let first = rig.mic_checks();
    rig.audio(1, line, 25);
    let second = rig.mic_checks();
    rig.now += WATCH;
    rig.tick();
    assert_eq!((second, rig.mic_checks()), (first, first + 1));
}

fn blamed_on_dictate() -> Option<Silent> {
    Some(Silent {
        app: Some(DICTATE.to_string()),
        is_recording: false,
    })
}

#[test]
fn an_answer_kept_silent_by_another_app_names_it_until_an_answer_plays() {
    let mut rig = rig();
    rig.world.lock().expect("world").is_mic_taken = true;
    rig.speak("main", "r1");
    assert_eq!(rig.silence.last(), blamed_on_dictate());
    rig.world.lock().expect("world").is_mic_taken = false;
    rig.now += CALL_GONE;
    let line = rig.started("main", "r2");
    assert_eq!(rig.silence.last(), blamed_on_dictate());
    rig.audio(1, line, 25);
    rig.pull(Duration::ZERO);
    rig.pump();
    assert_eq!(rig.silence.last(), None);
}

#[test]
fn an_answer_cut_before_its_first_sound_counts_as_silent() {
    let mut rig = rig();
    let line = rig.started("main", "r1");
    rig.world.lock().expect("world").is_mic_taken = true;
    rig.audio(1, line, 1);
    assert_eq!(rig.silence.last(), blamed_on_dictate());
}

#[test]
fn an_answer_cut_after_it_was_heard_did_not_stay_silent() {
    let mut rig = rig();
    let line = rig.started("main", "r1");
    rig.audio(1, line, 25);
    rig.pull(Duration::ZERO);
    rig.pump();
    rig.world.lock().expect("world").is_mic_taken = true;
    rig.now += WATCH;
    rig.tick();
    assert_eq!(rig.last_reason().as_deref(), Some(MIC_TAKEN));
    assert_eq!(rig.silence.last(), None);
}

#[test]
fn a_mic_nobody_can_read_keeps_the_answer_silent_and_blames_no_one() {
    let mut rig = rig();
    rig.world.lock().expect("world").is_mic_unclear = true;
    rig.speak("main", "r1");
    assert_eq!(rig.last_reason().as_deref(), Some(MIC_TAKEN));
    assert_eq!(rig.silence.last(), None);
}

mod calls;
