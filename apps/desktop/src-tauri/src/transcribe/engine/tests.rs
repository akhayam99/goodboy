use std::collections::VecDeque;
use std::io::Cursor;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicUsize, Ordering};
use std::sync::{Arc, Mutex};
use std::time::Duration;

use sha2::{Digest, Sha256};

use super::{is_language_code, TurnsFault, WhisperEngine};
use crate::local_model::manager::{
    DiskProbe, FailureKind, ModelEvents, ModelManager, ModelParams, ModelSnapshot, ModelState,
    Pause,
};
use crate::meeting_recorder::capture::{
    Capture, CaptureBackend, CaptureFault, CaptureSink, Channel,
};
use crate::meeting_recorder::download::{DownloadError, Fetched, ModelSource};
use crate::meeting_recorder::engine::{AudioWindow, EngineError, TranscriptionEngine};
use crate::meeting_recorder::events::EventSink;
use crate::meeting_recorder::state::{EngineStatus, RecorderSnapshot, RecorderState};
use crate::meeting_recorder::transcript::memory::MemoryTranscript;
use crate::meeting_recorder::Recorder;
use crate::transcribe::link::{
    CommandReply, CommandRequest, HelperLauncher, HelperLink, LinkError, Reply,
};
use crate::transcribe::manifest::Manifest;
use crate::transcribe::model::{plan_of, WORDING};
use crate::transcribe::offer::Offer;
use crate::transcribe::wire::{FailureReason, WireHeard, WireTurn, WireUtterance};

mod command;

const FILE_NAME: &str = "ggml-harborline-turbo.bin";

fn bytes() -> Vec<u8> {
    (0..50_000).map(|index| (index % 241) as u8).collect()
}

struct Whole(Vec<u8>);

impl ModelSource for Whole {
    fn fetch(&self, _url: &str, from: u64) -> Result<Fetched, DownloadError> {
        let mut cursor = Cursor::new(self.0.clone());
        cursor.set_position(from);
        Ok(Fetched {
            offset: from,
            body: Box::new(cursor),
        })
    }
}

struct Quiet;

impl ModelEvents for Quiet {
    fn publish(&self, _snapshot: &ModelSnapshot) {}
}

impl DiskProbe for Quiet {
    fn free_bytes(&self, _dir: &Path) -> Option<u64> {
        None
    }
}

impl Pause for Quiet {
    fn wait(&self, _delay: Duration) {}
}

struct Scratch(PathBuf);

impl Drop for Scratch {
    fn drop(&mut self) {
        let _ = std::fs::remove_dir_all(&self.0);
    }
}

fn ready_model() -> (ModelManager, Scratch) {
    let (manager, scratch) = idle_model();
    manager.begin();
    wait_ready(&manager);
    (manager, scratch)
}

fn wait_ready(manager: &ModelManager) {
    for _ in 0..4_000 {
        if manager.is_ready() {
            return;
        }
        std::thread::sleep(Duration::from_millis(5));
    }
    panic!("the model did not become ready");
}

fn idle_model() -> (ModelManager, Scratch) {
    let dir = std::env::temp_dir().join(format!("goodboy-engine-{:016x}", rand::random::<u64>()));
    std::fs::create_dir_all(&dir).expect("dir");
    let data = bytes();
    let manifest = Manifest {
        model: "large-v3-turbo".to_string(),
        file_name: FILE_NAME.to_string(),
        url: "https://github.com/acme/ledger-core/releases/download/models-v1/m.bin".to_string(),
        sha256: format!("{:x}", Sha256::digest(&data)),
        size_bytes: data.len() as u64,
        license_file_name: "LICENSE.txt".to_string(),
        license_url: "https://github.com/acme/ledger-core/releases/download/models-v1/l.txt"
            .to_string(),
        is_published: true,
    };
    let manager = ModelManager::new(ModelParams {
        dir: dir.clone(),
        plan: plan_of(Ok(manifest), Offer::Yes),
        wording: WORDING,
        source: Arc::new(Whole(data)),
        events: Arc::new(Quiet),
        disk: Arc::new(Quiet),
        pause: Arc::new(Quiet),
    });
    (manager, Scratch(dir))
}

fn heard(text: &str) -> Reply {
    Reply {
        language: Some("it".to_string()),
        utterances: vec![WireUtterance {
            start_ms: 10,
            end_ms: 900,
            text: text.to_string(),
        }],
    }
}

struct Script {
    load: Result<(), LinkError>,
    answers: VecDeque<Result<Reply, LinkError>>,
}

fn script(answers: Vec<Result<Reply, LinkError>>) -> Script {
    Script {
        load: Ok(()),
        answers: answers.into(),
    }
}

struct Seen {
    speaker_loaded: Mutex<Vec<PathBuf>>,
    room_asked: Mutex<Vec<bool>>,
    speaker_load: Mutex<Result<(), LinkError>>,
    turns: Mutex<Result<WireHeard, LinkError>>,
    loaded: Mutex<Vec<PathBuf>>,
    windows: Mutex<Vec<(usize, String)>>,
    launches: AtomicUsize,
    commands: Mutex<VecDeque<Result<CommandReply, LinkError>>>,
    command_log: Mutex<Vec<CommandRequest>>,
    order: Mutex<Vec<String>>,
    hold: Mutex<Option<std::sync::mpsc::Receiver<()>>>,
}

struct FakeLink {
    script: Script,
    seen: Arc<Seen>,
}

impl HelperLink for FakeLink {
    fn load(&mut self, model_path: &Path) -> Result<(), LinkError> {
        self.seen
            .loaded
            .lock()
            .expect("lock")
            .push(model_path.to_path_buf());
        self.script.load.clone()
    }

    fn transcribe(&mut self, window: &AudioWindow, language: &str) -> Result<Reply, LinkError> {
        self.seen
            .windows
            .lock()
            .expect("lock")
            .push((window.samples.len(), language.to_string()));
        self.seen
            .order
            .lock()
            .expect("lock")
            .push(format!("meeting:{}", window.samples.len()));
        if window.samples.len() == command::HELD_WINDOW {
            if let Some(release) = self.seen.hold.lock().expect("lock").as_ref() {
                let _ = release.recv();
            }
        }
        self.script
            .answers
            .pop_front()
            .unwrap_or_else(|| Err(LinkError::Gone("no more answers".to_string())))
    }

    fn command(&mut self, request: &CommandRequest) -> Result<CommandReply, LinkError> {
        self.seen
            .order
            .lock()
            .expect("lock")
            .push("command".to_string());
        self.seen
            .command_log
            .lock()
            .expect("lock")
            .push(request.clone());
        self.seen
            .commands
            .lock()
            .expect("lock")
            .pop_front()
            .unwrap_or_else(|| Err(LinkError::Gone("no more commands".to_string())))
    }

    fn load_speaker(&mut self, model_path: &Path, can_hear_room: bool) -> Result<(), LinkError> {
        self.seen
            .room_asked
            .lock()
            .expect("lock")
            .push(can_hear_room);
        self.seen
            .speaker_loaded
            .lock()
            .expect("lock")
            .push(model_path.to_path_buf());
        self.seen.speaker_load.lock().expect("lock").clone()
    }

    fn turns(&mut self) -> Result<WireHeard, LinkError> {
        self.seen.turns.lock().expect("lock").clone()
    }
}

struct FakeLauncher {
    is_present: bool,
    scripts: Mutex<VecDeque<Script>>,
    seen: Arc<Seen>,
}

impl HelperLauncher for FakeLauncher {
    fn is_present(&self) -> bool {
        self.is_present
    }

    fn launch(&self) -> Result<Box<dyn HelperLink>, LinkError> {
        self.seen.launches.fetch_add(1, Ordering::SeqCst);
        let Some(script) = self.scripts.lock().expect("lock").pop_front() else {
            return Err(LinkError::Gone(
                "the speech engine did not start".to_string(),
            ));
        };
        Ok(Box::new(FakeLink {
            script,
            seen: Arc::clone(&self.seen),
        }))
    }
}

struct Rig {
    engine: WhisperEngine,
    model: ModelManager,
    seen: Arc<Seen>,
    _scratch: Scratch,
}

fn rig_with(is_present: bool, scripts: Vec<Script>) -> Rig {
    build_rig(is_present, scripts, None)
}

fn build_rig(is_present: bool, scripts: Vec<Script>, speaker: Option<ModelManager>) -> Rig {
    build_rig_with(is_present, scripts, speaker, None)
}

fn build_rig_with(
    is_present: bool,
    scripts: Vec<Script>,
    speaker: Option<ModelManager>,
    room: Option<bool>,
) -> Rig {
    let (model, scratch) = ready_model();
    let seen = Arc::new(Seen {
        speaker_loaded: Mutex::new(Vec::new()),
        room_asked: Mutex::new(Vec::new()),
        speaker_load: Mutex::new(Ok(())),
        turns: Mutex::new(Ok(WireHeard::default())),
        loaded: Mutex::new(Vec::new()),
        windows: Mutex::new(Vec::new()),
        launches: AtomicUsize::new(0),
        commands: Mutex::new(VecDeque::new()),
        command_log: Mutex::new(Vec::new()),
        order: Mutex::new(Vec::new()),
        hold: Mutex::new(None),
    });
    let launcher = Arc::new(FakeLauncher {
        is_present,
        scripts: Mutex::new(scripts.into()),
        seen: Arc::clone(&seen),
    });
    let engine = WhisperEngine::new(model.clone(), launcher);
    let engine = match room {
        Some(can_hear_room) => engine.with_room(can_hear_room),
        None => engine,
    };
    Rig {
        engine: match speaker {
            Some(speaker) => engine.with_speaker(speaker),
            None => engine,
        },
        model,
        seen,
        _scratch: scratch,
    }
}

fn rig(scripts: Vec<Script>) -> Rig {
    rig_with(true, scripts)
}

fn window() -> AudioWindow {
    AudioWindow {
        channel: Channel::Mic,
        start_ms: 30_000,
        samples: vec![0.1; 800],
    }
}

fn texts(
    result: Result<Vec<crate::meeting_recorder::engine::Utterance>, EngineError>,
) -> Vec<String> {
    result
        .expect("utterances")
        .into_iter()
        .map(|utterance| utterance.text)
        .collect()
}

#[test]
fn a_ready_model_and_a_present_helper_make_the_engine_ready() {
    assert!(rig(vec![]).engine.is_ready());
}

#[test]
fn a_missing_helper_keeps_the_engine_not_ready_and_refuses_a_window() {
    let rig = rig_with(false, vec![script(vec![Ok(heard("never"))])]);
    assert!(!rig.engine.is_ready());
    assert_eq!(rig.engine.transcribe(&window()), Err(EngineError::NotReady));
    assert_eq!(rig.seen.launches.load(Ordering::SeqCst), 0);
}

#[test]
fn a_model_that_is_not_ready_keeps_the_engine_not_ready() {
    let rig = rig(vec![script(vec![Ok(heard("never"))])]);
    rig.model.report_corrupt();
    assert!(!rig.engine.is_ready());
    assert_eq!(rig.engine.transcribe(&window()), Err(EngineError::NotReady));
}

#[test]
fn the_first_window_starts_and_loads_the_helper_and_the_next_ones_reuse_it() {
    let rig = rig(vec![script(vec![
        Ok(heard("ciao")),
        Ok(heard("a tutti")),
        Ok(heard("da Harborline")),
    ])]);
    assert_eq!(texts(rig.engine.transcribe(&window())), ["ciao"]);
    assert_eq!(texts(rig.engine.transcribe(&window())), ["a tutti"]);
    assert_eq!(texts(rig.engine.transcribe(&window())), ["da Harborline"]);
    assert_eq!(rig.seen.launches.load(Ordering::SeqCst), 1);
    let loaded = rig.seen.loaded.lock().expect("lock").clone();
    assert_eq!(loaded.len(), 1);
    assert!(loaded[0].ends_with(FILE_NAME));
}

#[test]
fn a_warm_start_loads_the_helper_once_so_the_first_window_pays_nothing() {
    let rig = rig(vec![script(vec![Ok(heard("ciao"))])]);
    rig.engine.warm();
    rig.engine.warm();
    assert_eq!(rig.seen.launches.load(Ordering::SeqCst), 1);
    assert_eq!(rig.seen.loaded.lock().expect("lock").len(), 1);
    assert_eq!(texts(rig.engine.transcribe(&window())), ["ciao"]);
    assert_eq!(rig.seen.launches.load(Ordering::SeqCst), 1);
}

#[test]
fn a_warm_start_does_nothing_while_the_engine_is_not_ready() {
    let rig = rig_with(false, vec![script(vec![])]);
    rig.engine.warm();
    assert_eq!(rig.seen.launches.load(Ordering::SeqCst), 0);
}

#[test]
fn a_helper_killed_mid_utterance_restarts_and_replays_the_same_window() {
    let rig = rig(vec![
        script(vec![Err(LinkError::Gone("killed".to_string()))]),
        script(vec![Ok(heard("replayed"))]),
    ]);
    assert_eq!(texts(rig.engine.transcribe(&window())), ["replayed"]);
    assert_eq!(rig.seen.launches.load(Ordering::SeqCst), 2);
    assert_eq!(rig.seen.loaded.lock().expect("lock").len(), 2);
    let windows = rig.seen.windows.lock().expect("lock").clone();
    assert_eq!(windows.len(), 2);
    assert_eq!(windows[0], windows[1]);
}

#[test]
fn a_crash_between_two_windows_is_healed_on_the_next_one() {
    let rig = rig(vec![
        script(vec![Ok(heard("one"))]),
        script(vec![Ok(heard("two"))]),
    ]);
    assert_eq!(texts(rig.engine.transcribe(&window())), ["one"]);
    assert_eq!(texts(rig.engine.transcribe(&window())), ["two"]);
    assert_eq!(rig.seen.launches.load(Ordering::SeqCst), 2);
}

#[test]
fn two_deaths_in_a_row_fail_the_window_and_the_next_window_tries_again() {
    let rig = rig(vec![
        script(vec![Err(LinkError::Gone("killed".to_string()))]),
        script(vec![Err(LinkError::Gone("killed again".to_string()))]),
        script(vec![Ok(heard("back"))]),
    ]);
    let failed = rig.engine.transcribe(&window());
    match failed {
        Err(EngineError::Failed(message)) => {
            assert!(message.starts_with("Speech engine stopped"), "{message}");
        }
        other => panic!("unexpected {other:?}"),
    }
    assert_eq!(texts(rig.engine.transcribe(&window())), ["back"]);
    assert_eq!(rig.seen.launches.load(Ordering::SeqCst), 3);
}

#[test]
fn a_helper_that_will_not_start_fails_the_window_with_a_plain_line() {
    let rig = rig(vec![]);
    match rig.engine.transcribe(&window()) {
        Err(EngineError::Failed(message)) => {
            assert!(message.contains("did not start"), "{message}");
        }
        other => panic!("unexpected {other:?}"),
    }
}

#[test]
fn a_truncated_model_stops_the_engine_and_asks_for_a_new_download() {
    let rig = rig(vec![Script {
        load: Err(LinkError::Refused {
            reason: FailureReason::BadModel,
            message: "truncated".to_string(),
        }),
        answers: VecDeque::new(),
    }]);
    match rig.engine.transcribe(&window()) {
        Err(EngineError::Failed(message)) => assert!(message.contains("damaged"), "{message}"),
        other => panic!("unexpected {other:?}"),
    }
    let snapshot = rig.model.snapshot();
    assert_eq!(snapshot.state, ModelState::Failed);
    assert_eq!(snapshot.failure, Some(FailureKind::Corrupt));
    assert!(!rig.engine.is_ready());
}

#[test]
fn a_model_that_is_damaged_on_disk_never_reaches_the_helper() {
    let rig = rig(vec![script(vec![Ok(heard("never"))])]);
    let path = rig._scratch.0.join(FILE_NAME);
    let mut tampered = bytes();
    tampered[3] ^= 0x01;
    std::fs::write(path, tampered).expect("tamper");
    match rig.engine.transcribe(&window()) {
        Err(EngineError::Failed(message)) => assert!(message.contains("damaged"), "{message}"),
        other => panic!("unexpected {other:?}"),
    }
    assert_eq!(rig.seen.launches.load(Ordering::SeqCst), 0);
}

#[test]
fn a_decode_refusal_keeps_the_helper_running() {
    let rig = rig(vec![script(vec![
        Err(LinkError::Refused {
            reason: FailureReason::Decode,
            message: "the model could not decode".to_string(),
        }),
        Ok(heard("fine")),
    ])]);
    assert!(rig.engine.transcribe(&window()).is_err());
    assert_eq!(texts(rig.engine.transcribe(&window())), ["fine"]);
    assert_eq!(rig.seen.launches.load(Ordering::SeqCst), 1);
}

#[test]
fn the_language_goes_to_the_helper_and_can_be_changed() {
    let rig = rig(vec![script(vec![Ok(heard("a")), Ok(heard("b"))])]);
    rig.engine.transcribe(&window()).expect("first");
    rig.engine.set_language("it");
    assert_eq!(rig.engine.language(), "it");
    rig.engine.transcribe(&window()).expect("second");
    let languages: Vec<String> = rig
        .seen
        .windows
        .lock()
        .expect("lock")
        .iter()
        .map(|(_, language)| language.clone())
        .collect();
    assert_eq!(languages, ["auto", "it"]);
}

#[test]
fn a_shutdown_drops_the_helper_and_the_next_window_starts_a_new_one() {
    let rig = rig(vec![
        script(vec![Ok(heard("one"))]),
        script(vec![Ok(heard("two"))]),
    ]);
    rig.engine.transcribe(&window()).expect("one");
    rig.engine.shutdown();
    assert_eq!(texts(rig.engine.transcribe(&window())), ["two"]);
    assert_eq!(rig.seen.launches.load(Ordering::SeqCst), 2);
}

struct SilentEvents;

impl EventSink for SilentEvents {
    fn before_capture(&self) {}

    fn publish(&self, _snapshot: &RecorderSnapshot) {}
}

struct NoCapture;

impl Capture for NoCapture {
    fn stop(self: Box<Self>) {}
}

struct AlwaysOn;

impl CaptureBackend for AlwaysOn {
    fn is_available(&self) -> bool {
        true
    }

    fn start(
        &self,
        _channel: Channel,
        _sink: CaptureSink,
    ) -> Result<Box<dyn Capture>, CaptureFault> {
        Ok(Box::new(NoCapture))
    }
}

fn recorder_over(engine: Arc<dyn TranscriptionEngine>) -> Recorder {
    Recorder::new(
        Arc::new(AlwaysOn),
        engine,
        Arc::new(MemoryTranscript::default()),
        Arc::new(SilentEvents),
    )
}

#[test]
fn the_recorder_starts_once_the_engine_is_ready() {
    let rig = rig(vec![]);
    let recorder = recorder_over(Arc::new(rig.engine));
    let snapshot = recorder
        .start("harborline-standup-2026-11-30", true)
        .expect("a ready engine lets the recorder start");
    assert_eq!(snapshot.state, RecorderState::Recording);
    assert_eq!(snapshot.engine, EngineStatus::Ready);
    recorder
        .stop("harborline-standup-2026-11-30")
        .expect("stops");
}

#[test]
fn the_recorder_answers_engine_not_ready_while_the_model_is_missing() {
    let rig = rig_with(false, vec![]);
    let recorder = recorder_over(Arc::new(rig.engine));
    let error = recorder
        .start("harborline-standup-2026-11-30", true)
        .expect_err("no helper, no recording");
    assert_eq!(error.kind(), "engine_not_ready");
}

#[test]
fn the_recorder_answers_engine_not_ready_after_the_model_was_found_damaged() {
    let rig = rig(vec![]);
    rig.model.report_corrupt();
    let recorder = recorder_over(Arc::new(rig.engine));
    let error = recorder
        .start("harborline-standup-2026-11-30", true)
        .expect_err("a damaged model stops the start");
    assert_eq!(error.kind(), "engine_not_ready");
}

#[test]
fn a_language_is_auto_or_two_lowercase_letters() {
    assert!(is_language_code("auto"));
    assert!(is_language_code("it"));
    assert!(is_language_code("en"));
    assert!(!is_language_code(""));
    assert!(!is_language_code("IT"));
    assert!(!is_language_code("ita"));
    assert!(!is_language_code("i1"));
    assert!(!is_language_code("../"));
}

fn turn(start_ms: u64, end_ms: u64, speaker: u8) -> WireTurn {
    WireTurn {
        start_ms,
        end_ms,
        speaker,
    }
}

fn speaker_rig(scripts: Vec<Script>) -> (Rig, Scratch) {
    let (speaker, scratch) = ready_model();
    (build_rig(true, scripts, Some(speaker)), scratch)
}

#[test]
fn a_ready_speaker_model_is_loaded_into_the_helper_once() {
    let (rig, _scratch) = speaker_rig(vec![script(vec![Ok(heard("a")), Ok(heard("b"))])]);
    rig.engine.transcribe(&window()).expect("first");
    rig.engine.transcribe(&window()).expect("second");
    let loaded = rig.seen.speaker_loaded.lock().expect("lock").clone();
    assert_eq!(loaded.len(), 1);
    assert!(loaded[0].ends_with(FILE_NAME));
}

#[test]
fn the_room_gate_is_closed_until_a_real_voice_run_flips_it() {
    assert!(!std::hint::black_box(super::ROOM_MEASURED));
}

#[test]
fn the_helper_is_told_not_to_hear_the_room_while_the_gate_is_closed() {
    let (rig, _scratch) = speaker_rig(vec![script(vec![Ok(heard("a"))])]);
    rig.engine.transcribe(&window()).expect("window");
    assert_eq!(*rig.seen.room_asked.lock().expect("lock"), [false]);
}

#[test]
fn the_helper_is_told_to_hear_the_room_once_the_gate_is_open() {
    let (speaker, _scratch) = ready_model();
    let rig = build_rig_with(
        true,
        vec![script(vec![Ok(heard("a"))])],
        Some(speaker),
        Some(true),
    );
    rig.engine.transcribe(&window()).expect("window");
    assert_eq!(*rig.seen.room_asked.lock().expect("lock"), [true]);
}

#[test]
fn a_speaker_model_that_finishes_downloading_mid_call_is_loaded_on_the_next_window() {
    let (speaker, _speaker_scratch) = idle_model();
    let rig = build_rig(
        true,
        vec![script(vec![Ok(heard("a")), Ok(heard("b"))])],
        Some(speaker.clone()),
    );
    rig.engine.transcribe(&window()).expect("first");
    assert!(rig.seen.speaker_loaded.lock().expect("lock").is_empty());
    speaker.begin();
    wait_ready(&speaker);
    rig.engine.transcribe(&window()).expect("second");
    assert_eq!(rig.seen.speaker_loaded.lock().expect("lock").len(), 1);
}

#[test]
fn an_engine_without_a_speaker_model_never_asks_the_helper_for_voices() {
    let rig = rig(vec![script(vec![Ok(heard("a"))])]);
    rig.engine.transcribe(&window()).expect("window");
    assert!(rig.seen.speaker_loaded.lock().expect("lock").is_empty());
    assert_eq!(rig.engine.speaker_turns(), Err(TurnsFault::Unavailable));
}

#[test]
fn a_speaker_model_the_helper_refuses_keeps_transcribing_and_is_not_retried() {
    let (rig, _scratch) = speaker_rig(vec![script(vec![Ok(heard("a")), Ok(heard("b"))])]);
    *rig.seen.speaker_load.lock().expect("lock") = Err(LinkError::Refused {
        reason: FailureReason::BadModel,
        message: "not an onnx file".to_string(),
    });
    assert_eq!(texts(rig.engine.transcribe(&window())), ["a"]);
    assert_eq!(texts(rig.engine.transcribe(&window())), ["b"]);
    assert_eq!(rig.seen.speaker_loaded.lock().expect("lock").len(), 1);
    assert_eq!(rig.engine.speaker_turns(), Err(TurnsFault::Unavailable));
}

#[test]
fn turns_come_back_from_the_helper_after_the_call() {
    let (rig, _scratch) = speaker_rig(vec![script(vec![Ok(heard("a"))])]);
    *rig.seen.turns.lock().expect("lock") = Ok(WireHeard {
        turns: vec![turn(0, 30_000, 0), turn(30_000, 60_000, 1)],
        room: vec![turn(70_000, 80_000, 0)],
    });
    rig.engine.transcribe(&window()).expect("window");
    let heard = rig.engine.speaker_turns().expect("turns");
    let turns = heard.turns;
    assert_eq!(heard.room, vec![turn(70_000, 80_000, 0)]);
    assert_eq!(turns.len(), 2);
    assert_eq!(turns[1].speaker, 1);
}

#[test]
fn turns_before_any_window_are_unavailable() {
    let (rig, _scratch) = speaker_rig(vec![]);
    assert_eq!(rig.engine.speaker_turns(), Err(TurnsFault::Unavailable));
}

#[test]
fn a_helper_that_died_before_the_turns_reports_a_failure_and_is_restarted_later() {
    let (rig, _scratch) = speaker_rig(vec![
        script(vec![Ok(heard("a"))]),
        script(vec![Ok(heard("b"))]),
    ]);
    rig.engine.transcribe(&window()).expect("window");
    *rig.seen.turns.lock().expect("lock") = Err(LinkError::Gone("killed".to_string()));
    assert!(matches!(
        rig.engine.speaker_turns(),
        Err(TurnsFault::Failed(_))
    ));
    assert_eq!(rig.engine.speaker_turns(), Err(TurnsFault::Unavailable));
    assert_eq!(texts(rig.engine.transcribe(&window())), ["b"]);
    assert_eq!(rig.seen.launches.load(Ordering::SeqCst), 2);
}

#[test]
fn the_language_the_helper_reports_is_handed_over_once() {
    let rig = rig(vec![script(vec![Ok(heard("ciao"))])]);
    assert_eq!(rig.engine.take_language(), None);
    rig.engine.transcribe(&window()).expect("utterances");
    assert_eq!(rig.engine.take_language().as_deref(), Some("it"));
    assert_eq!(rig.engine.take_language(), None);
}
