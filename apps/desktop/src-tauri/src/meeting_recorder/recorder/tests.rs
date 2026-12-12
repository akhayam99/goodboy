use std::collections::HashMap;
use std::sync::atomic::{AtomicBool, AtomicI64, Ordering};
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};

use super::Recorder;
use crate::meeting_recorder::capture::{
    Capture, CaptureBackend, CaptureEvent, CaptureFault, CaptureSink, Channel,
};
use crate::meeting_recorder::engine::fake::{Behavior, FakeEngine};
use crate::meeting_recorder::engine::AudioWindow;
use crate::meeting_recorder::error::RecorderError;
use crate::meeting_recorder::events::collect::Collected;
use crate::meeting_recorder::state::{
    ChannelStatus, EngineStatus, FailureKind, PauseCause, RecorderState, SettingsPane,
    KEEP_GOING_MS, LEAVE_GRACE_MS,
};
use crate::meeting_recorder::store::tests::{Fixture, HARBORLINE};
use crate::meeting_recorder::transcript::memory::MemoryTranscript;
use crate::meeting_recorder::transcript::{CaptureState, TranscriptStore};
use rusqlite::types::Value;

const KEY: &str = "harborline-standup-2026-11-30";
const OTHER_KEY: &str = "northwind-review-2026-12-01";
const WINDOW: usize = 1_000;
const T0: i64 = 1_800_000_000_000;
const HOUR_MS: i64 = 3_600_000;

type StopHook = Arc<dyn Fn() + Send + Sync>;

struct FakeCapture {
    is_live: Arc<AtomicBool>,
    on_stop: Arc<Mutex<Option<StopHook>>>,
}

impl Capture for FakeCapture {
    fn stop(self: Box<Self>) {
        let hook = self.on_stop.lock().expect("lock").clone();
        if let Some(hook) = hook {
            hook();
        }
        self.is_live.store(false, Ordering::SeqCst);
    }
}

struct FakeBackend {
    is_available: bool,
    faults: Mutex<HashMap<Channel, CaptureFault>>,
    sinks: Mutex<HashMap<Channel, CaptureSink>>,
    live: Mutex<HashMap<Channel, Arc<AtomicBool>>>,
    on_stop: Arc<Mutex<Option<StopHook>>>,
}

impl FakeBackend {
    fn new(is_available: bool) -> Self {
        FakeBackend {
            is_available,
            faults: Mutex::new(HashMap::new()),
            sinks: Mutex::new(HashMap::new()),
            live: Mutex::new(HashMap::new()),
            on_stop: Arc::new(Mutex::new(None)),
        }
    }

    fn when_a_capture_stops(&self, hook: StopHook) {
        *self.on_stop.lock().expect("lock") = Some(hook);
    }

    fn refuse(&self, channel: Channel, fault: CaptureFault) {
        self.faults.lock().expect("lock").insert(channel, fault);
    }

    fn allow(&self, channel: Channel) {
        self.faults.lock().expect("lock").remove(&channel);
    }

    fn sink(&self, channel: Channel) -> CaptureSink {
        Arc::clone(
            self.sinks
                .lock()
                .expect("lock")
                .get(&channel)
                .expect("channel was started"),
        )
    }

    fn speak(&self, channel: Channel, samples: usize) {
        (self.sink(channel))(CaptureEvent::Samples(channel, vec![0.3; samples]));
    }

    fn stay_silent(&self, channel: Channel, samples: usize) {
        (self.sink(channel))(CaptureEvent::Samples(channel, vec![0.0; samples]));
    }

    fn break_channel(&self, channel: Channel, fault: CaptureFault) {
        (self.sink(channel))(CaptureEvent::Fault(channel, fault));
    }

    fn is_live(&self, channel: Channel) -> bool {
        self.live
            .lock()
            .expect("lock")
            .get(&channel)
            .is_some_and(|flag| flag.load(Ordering::SeqCst))
    }
}

impl CaptureBackend for FakeBackend {
    fn is_available(&self) -> bool {
        self.is_available
    }

    fn start(&self, channel: Channel, sink: CaptureSink) -> Result<Box<dyn Capture>, CaptureFault> {
        if let Some(fault) = self.faults.lock().expect("lock").get(&channel) {
            return Err(fault.clone());
        }
        let flag = Arc::new(AtomicBool::new(true));
        self.sinks.lock().expect("lock").insert(channel, sink);
        self.live
            .lock()
            .expect("lock")
            .insert(channel, Arc::clone(&flag));
        Ok(Box::new(FakeCapture {
            is_live: flag,
            on_stop: Arc::clone(&self.on_stop),
        }))
    }
}

struct Harness {
    recorder: Recorder,
    backend: Arc<FakeBackend>,
    engine: Arc<FakeEngine>,
    store: Arc<MemoryTranscript>,
    events: Arc<Collected>,
    clock: Arc<AtomicI64>,
}

impl Harness {
    fn advance(&self, ms: i64) {
        self.clock.fetch_add(ms, Ordering::SeqCst);
    }
}

fn harness_with(backend: FakeBackend, engine: FakeEngine) -> Harness {
    let backend = Arc::new(backend);
    let engine = Arc::new(engine);
    let store = Arc::new(MemoryTranscript::default());
    let events = Arc::new(Collected::default());
    let clock = Arc::new(AtomicI64::new(T0));
    let ticking = Arc::clone(&clock);
    let recorder = Recorder::with_clock(
        backend.clone(),
        engine.clone(),
        store.clone(),
        events.clone(),
        WINDOW,
        Arc::new(move || ticking.load(Ordering::SeqCst)),
    );
    Harness {
        recorder,
        backend,
        engine,
        store,
        events,
        clock,
    }
}

fn harness() -> Harness {
    harness_with(FakeBackend::new(true), FakeEngine::new(Behavior::Echo))
}

fn recording() -> Harness {
    let harness = harness();
    harness.recorder.start(KEY, true).expect("starts");
    harness
}

fn wait_until(condition: impl Fn() -> bool) {
    let deadline = Instant::now() + Duration::from_secs(5);
    while !condition() {
        assert!(Instant::now() < deadline, "condition not reached in time");
        std::thread::sleep(Duration::from_millis(5));
    }
}

#[test]
fn asking_to_start_without_consent_only_enters_consenting() {
    let harness = harness();
    let snapshot = harness.recorder.start(KEY, false).expect("asks");
    assert_eq!(snapshot.state, RecorderState::Consenting);
    assert_eq!(snapshot.meeting_key.as_deref(), Some(KEY));
    assert!(!harness.backend.is_live(Channel::Mic));
    assert_eq!(harness.backend.sinks.lock().expect("lock").len(), 0);
}

#[test]
fn asking_twice_for_the_same_meeting_stays_in_consenting() {
    let harness = harness();
    harness.recorder.start(KEY, false).expect("asks");
    let snapshot = harness.recorder.start(KEY, false).expect("asks again");
    assert_eq!(snapshot.state, RecorderState::Consenting);
}

#[test]
fn another_meeting_cannot_take_over_a_consent_step() {
    let harness = harness();
    harness.recorder.start(KEY, false).expect("asks");
    assert!(matches!(
        harness.recorder.start(OTHER_KEY, true),
        Err(RecorderError::Refused(_))
    ));
    assert_eq!(harness.recorder.state().state, RecorderState::Consenting);
}

#[test]
fn consent_then_start_records_both_channels_and_publishes_each_step() {
    let harness = harness();
    harness.recorder.start(KEY, false).expect("asks");
    let snapshot = harness.recorder.start(KEY, true).expect("starts");
    assert_eq!(snapshot.state, RecorderState::Recording);
    assert_eq!(snapshot.mic, ChannelStatus::Capturing);
    assert_eq!(snapshot.system, ChannelStatus::Capturing);
    assert!(snapshot.notice.is_none());
    assert!(harness.backend.is_live(Channel::Mic));
    assert!(harness.backend.is_live(Channel::System));
    let states: Vec<RecorderState> = harness
        .events
        .all()
        .iter()
        .map(|snapshot| snapshot.state)
        .collect();
    assert_eq!(
        states,
        [RecorderState::Consenting, RecorderState::Recording]
    );
}

#[test]
fn a_blank_meeting_key_is_refused() {
    let harness = harness();
    assert!(matches!(
        harness.recorder.start("  ", true),
        Err(RecorderError::Refused(_))
    ));
}

#[test]
fn starting_while_recording_is_refused_and_the_recording_goes_on() {
    let harness = recording();
    assert!(matches!(
        harness.recorder.start(OTHER_KEY, true),
        Err(RecorderError::Refused(_))
    ));
    assert_eq!(harness.recorder.state().state, RecorderState::Recording);
    assert!(harness.backend.is_live(Channel::Mic));
}

#[test]
fn a_capture_move_is_refused_while_either_meeting_records() {
    let harness = recording();
    let request = |from: &str, to: &str| crate::meeting_recorder::capture_move::MoveRequest {
        from_meeting_id: from.to_string(),
        to_meeting_id: to.to_string(),
    };
    assert_eq!(
        harness.recorder.move_captures(&request(OTHER_KEY, KEY)),
        Err(RecorderError::Refused("capture_live".to_string()))
    );
    assert_eq!(
        harness.recorder.move_captures(&request(KEY, OTHER_KEY)),
        Err(RecorderError::Refused("capture_live".to_string()))
    );
    assert_eq!(harness.recorder.state().state, RecorderState::Recording);
}

#[test]
fn spoken_windows_become_segments_per_channel_with_their_own_times() {
    let harness = recording();
    harness.backend.speak(Channel::Mic, WINDOW * 2);
    harness.backend.speak(Channel::System, WINDOW);
    wait_until(|| harness.store.count(KEY) == Ok(3));
    let segments = harness.recorder.segments(KEY).expect("reads");
    let mic: Vec<u64> = segments
        .iter()
        .filter(|segment| segment.channel == Channel::Mic)
        .map(|segment| segment.start_ms)
        .collect();
    assert_eq!(mic, [0, 62]);
    assert_eq!(
        segments
            .iter()
            .filter(|segment| segment.channel == Channel::System)
            .count(),
        1
    );
    wait_until(|| harness.recorder.state().segment_count == 3);
}

#[test]
fn a_mic_window_that_says_what_the_call_window_says_is_written_once() {
    let line = "let us book the Harborline review for Monday";
    let orders = [
        [Channel::System, Channel::Mic],
        [Channel::Mic, Channel::System],
    ];
    for order in orders {
        let harness = recording();
        harness.engine.say(Channel::Mic, line);
        harness.engine.say(Channel::System, line);
        harness.backend.speak(order[0], WINDOW);
        wait_until(|| harness.store.count(KEY) == Ok(1));
        harness.backend.speak(order[1], WINDOW);
        harness.recorder.stop(KEY).expect("stops");
        let segments = harness.recorder.segments(KEY).expect("reads");
        assert_eq!(segments.len(), 1, "order {order:?}");
        assert_eq!(segments[0].channel, Channel::System);
    }
}

#[test]
fn a_short_reply_on_the_mic_is_kept_next_to_the_same_word_on_the_call() {
    let harness = recording();
    harness.engine.say(Channel::Mic, "okay");
    harness.engine.say(Channel::System, "okay");
    harness.backend.speak(Channel::System, WINDOW);
    harness.backend.speak(Channel::Mic, WINDOW);
    harness.recorder.stop(KEY).expect("stops");
    assert_eq!(harness.recorder.segments(KEY).expect("reads").len(), 2);
}

#[test]
fn silent_windows_never_reach_the_engine() {
    let harness = recording();
    harness.backend.stay_silent(Channel::Mic, WINDOW * 3);
    harness.backend.speak(Channel::System, WINDOW);
    wait_until(|| harness.store.count(KEY) == Ok(1));
    assert_eq!(harness.engine.calls(), 1);
}

#[test]
fn an_engine_error_leaves_capture_running_and_the_next_window_recovers() {
    let harness = recording();
    harness.engine.behave(Behavior::Fail);
    harness.backend.speak(Channel::Mic, WINDOW);
    wait_until(|| harness.recorder.state().engine == EngineStatus::Failed);
    let snapshot = harness.recorder.state();
    assert_eq!(snapshot.state, RecorderState::Recording);
    assert!(harness.backend.is_live(Channel::Mic));
    harness.engine.behave(Behavior::Echo);
    harness.backend.speak(Channel::Mic, WINDOW);
    wait_until(|| harness.recorder.state().engine == EngineStatus::Ready);
    assert_eq!(harness.store.count(KEY), Ok(1));
}

#[test]
fn an_engine_panic_is_contained_and_the_recorder_keeps_recording() {
    let harness = recording();
    harness.engine.behave(Behavior::Panic);
    harness.backend.speak(Channel::Mic, WINDOW);
    wait_until(|| harness.recorder.state().engine == EngineStatus::Failed);
    assert_eq!(harness.recorder.state().state, RecorderState::Recording);
    harness.engine.behave(Behavior::Echo);
    harness.backend.speak(Channel::System, WINDOW);
    wait_until(|| harness.store.count(KEY) == Ok(1));
}

#[test]
fn pause_releases_the_audio_and_resume_takes_it_back() {
    let harness = recording();
    let paused = harness.recorder.pause(KEY).expect("pauses");
    assert_eq!(paused.state, RecorderState::Paused);
    assert_eq!(paused.mic, ChannelStatus::Off);
    assert!(!harness.backend.is_live(Channel::Mic));
    assert!(!harness.backend.is_live(Channel::System));
    let resumed = harness.recorder.resume(KEY).expect("resumes");
    assert_eq!(resumed.state, RecorderState::Recording);
    assert!(harness.backend.is_live(Channel::Mic));
    harness.backend.speak(Channel::Mic, WINDOW);
    wait_until(|| harness.store.count(KEY) == Ok(1));
}

#[test]
fn resume_after_the_permission_was_taken_away_fails_with_the_pane_to_open() {
    let harness = recording();
    harness.recorder.pause(KEY).expect("pauses");
    harness.backend.refuse(Channel::Mic, CaptureFault::Denied);
    harness
        .backend
        .refuse(Channel::System, CaptureFault::Denied);
    let snapshot = harness.recorder.resume(KEY).expect("answers");
    assert_eq!(snapshot.state, RecorderState::Failed);
    let failure = snapshot.failure.expect("has a failure");
    assert_eq!(failure.kind, FailureKind::PermissionDenied);
    assert_eq!(failure.pane, Some(SettingsPane::Microphone));
}

#[test]
fn stop_flushes_the_tail_releases_the_audio_and_returns_to_idle() {
    let harness = recording();
    harness.backend.speak(Channel::Mic, WINDOW + 600);
    let snapshot = harness.recorder.stop(KEY).expect("stops");
    assert_eq!(snapshot.state, RecorderState::Idle);
    assert_eq!(snapshot.meeting_key, None);
    assert!(!harness.backend.is_live(Channel::Mic));
    assert!(!harness.backend.is_live(Channel::System));
    assert_eq!(harness.store.count(KEY), Ok(2));
    let states: Vec<RecorderState> = harness
        .events
        .all()
        .iter()
        .map(|snapshot| snapshot.state)
        .collect();
    assert!(states.contains(&RecorderState::Stopping));
    assert_eq!(states.last(), Some(&RecorderState::Idle));
}

#[test]
fn stopping_a_live_call_tells_the_engine_once_after_the_tail_is_stored() {
    let harness = recording();
    harness.backend.speak(Channel::System, WINDOW + 600);
    harness.recorder.stop(KEY).expect("stops");
    assert_eq!(harness.engine.ended(), harness.store.capture_ids(KEY));
    assert_eq!(harness.store.states(KEY), [CaptureState::Stopped]);
    assert_eq!(harness.store.count(KEY), Ok(2));
    harness.recorder.stop(KEY).expect("answers");
    assert_eq!(harness.engine.ended().len(), 1);
}

#[test]
fn cancelling_the_consent_step_does_not_tell_the_engine() {
    let harness = harness();
    harness.recorder.start(KEY, false).expect("asks");
    harness.recorder.stop(KEY).expect("cancels");
    assert!(harness.engine.ended().is_empty());
}

#[test]
fn stopping_an_idle_recorder_is_not_an_error() {
    let harness = harness();
    let snapshot = harness.recorder.stop(KEY).expect("answers");
    assert_eq!(snapshot.state, RecorderState::Idle);
}

#[test]
fn a_second_stop_after_the_first_is_not_an_error() {
    let harness = recording();
    harness.recorder.stop(KEY).expect("stops");
    assert_eq!(
        harness.recorder.stop(KEY).expect("answers").state,
        RecorderState::Idle
    );
}

#[test]
fn stop_from_the_consent_step_cancels_it() {
    let harness = harness();
    harness.recorder.start(KEY, false).expect("asks");
    let snapshot = harness.recorder.stop(KEY).expect("cancels");
    assert_eq!(snapshot.state, RecorderState::Idle);
}

#[test]
fn pause_resume_and_stop_name_their_meeting_and_refuse_another() {
    let harness = recording();
    assert!(matches!(
        harness.recorder.pause(OTHER_KEY),
        Err(RecorderError::Refused(_))
    ));
    assert!(matches!(
        harness.recorder.stop(OTHER_KEY),
        Err(RecorderError::Refused(_))
    ));
    harness.recorder.pause(KEY).expect("pauses");
    assert!(matches!(
        harness.recorder.resume(OTHER_KEY),
        Err(RecorderError::Refused(_))
    ));
    assert_eq!(harness.recorder.state().state, RecorderState::Paused);
}

#[test]
fn resume_while_recording_is_refused() {
    let harness = recording();
    assert!(matches!(
        harness.recorder.resume(KEY),
        Err(RecorderError::Refused(_))
    ));
}

#[test]
fn a_denied_microphone_keeps_the_call_recording_with_a_notice() {
    let harness = harness();
    harness.backend.refuse(Channel::Mic, CaptureFault::Denied);
    let snapshot = harness.recorder.start(KEY, true).expect("starts");
    assert_eq!(snapshot.state, RecorderState::Recording);
    assert_eq!(snapshot.mic, ChannelStatus::Denied);
    assert_eq!(snapshot.system, ChannelStatus::Capturing);
    let notice = snapshot.notice.expect("has a notice");
    assert_eq!(notice.pane, Some(SettingsPane::Microphone));
}

#[test]
fn both_channels_denied_fails_with_a_plain_line_and_the_pane() {
    let harness = harness();
    harness.backend.refuse(Channel::Mic, CaptureFault::Denied);
    harness
        .backend
        .refuse(Channel::System, CaptureFault::Denied);
    let snapshot = harness.recorder.start(KEY, true).expect("answers");
    assert_eq!(snapshot.state, RecorderState::Failed);
    assert_eq!(snapshot.meeting_key.as_deref(), Some(KEY));
    let failure = snapshot.failure.expect("has a failure");
    assert_eq!(failure.kind, FailureKind::PermissionDenied);
    assert!(failure.message.contains("System Settings"));
    assert_eq!(failure.pane, Some(SettingsPane::Microphone));
}

#[test]
fn after_the_user_grants_access_a_failed_recorder_starts_again() {
    let harness = harness();
    harness.backend.refuse(Channel::Mic, CaptureFault::Denied);
    harness
        .backend
        .refuse(Channel::System, CaptureFault::Denied);
    harness.recorder.start(KEY, true).expect("answers");
    harness.backend.allow(Channel::Mic);
    harness.backend.allow(Channel::System);
    let snapshot = harness.recorder.start(KEY, true).expect("retries");
    assert_eq!(snapshot.state, RecorderState::Recording);
    assert_eq!(snapshot.failure, None);
}

#[test]
fn acknowledging_a_failure_goes_back_to_idle() {
    let harness = harness();
    harness.backend.refuse(Channel::Mic, CaptureFault::Denied);
    harness
        .backend
        .refuse(Channel::System, CaptureFault::Denied);
    harness.recorder.start(KEY, true).expect("answers");
    let snapshot = harness.recorder.stop(KEY).expect("acknowledges");
    assert_eq!(snapshot.state, RecorderState::Idle);
    assert_eq!(snapshot.failure, None);
}

#[test]
fn a_system_without_capture_reports_not_available_here_through_the_state() {
    let harness = harness_with(FakeBackend::new(false), FakeEngine::new(Behavior::Echo));
    let snapshot = harness.recorder.start(KEY, false).expect("answers");
    assert_eq!(snapshot.state, RecorderState::Failed);
    assert!(!snapshot.is_capture_available);
    assert_eq!(
        snapshot.failure.expect("has a failure").kind,
        FailureKind::NotAvailableHere
    );
}

#[test]
fn the_state_tells_a_webview_that_capture_is_available() {
    let harness = harness();
    assert!(harness.recorder.state().is_capture_available);
}

#[test]
fn a_missing_engine_refuses_the_start_and_changes_nothing() {
    let harness = harness_with(FakeBackend::new(true), FakeEngine::not_ready());
    assert_eq!(
        harness.recorder.start(KEY, true).err(),
        Some(RecorderError::EngineNotReady)
    );
    let snapshot = harness.recorder.state();
    assert_eq!(snapshot.state, RecorderState::Idle);
    assert_eq!(snapshot.engine, EngineStatus::NotInstalled);
    assert_eq!(harness.backend.sinks.lock().expect("lock").len(), 0);
}

#[test]
fn a_reload_reads_back_the_live_state_from_rust() {
    let harness = recording();
    harness.backend.speak(Channel::Mic, WINDOW);
    wait_until(|| harness.store.count(KEY) == Ok(1));
    let published = harness.events.all().last().cloned().expect("published");
    let reloaded = harness.recorder.clone().state();
    assert_eq!(reloaded.state, RecorderState::Recording);
    assert_eq!(reloaded.meeting_key.as_deref(), Some(KEY));
    assert_eq!(reloaded.mic, ChannelStatus::Capturing);
    assert!(reloaded.revision >= published.revision);
    assert!(reloaded.segment_count >= 1);
}

#[test]
fn a_reload_while_paused_reads_back_paused_with_the_frozen_clock() {
    let harness = recording();
    harness.recorder.pause(KEY).expect("pauses");
    let first = harness.recorder.state();
    harness.advance(30);
    let second = harness.recorder.state();
    assert_eq!(first.state, RecorderState::Paused);
    assert_eq!(first.elapsed_ms, second.elapsed_ms);
}

#[test]
fn the_revision_only_goes_up_so_a_late_event_can_be_dropped() {
    let harness = recording();
    harness.recorder.pause(KEY).expect("pauses");
    harness.recorder.resume(KEY).expect("resumes");
    harness.recorder.stop(KEY).expect("stops");
    let revisions: Vec<u64> = harness
        .events
        .all()
        .iter()
        .map(|snapshot| snapshot.revision)
        .collect();
    assert!(revisions.windows(2).all(|pair| pair[0] <= pair[1]));
    assert!(revisions.first() < revisions.last());
}

#[test]
fn losing_one_channel_mid_call_keeps_the_other_recording() {
    let harness = recording();
    harness.backend.break_channel(
        Channel::Mic,
        CaptureFault::DeviceLost("unplugged".to_string()),
    );
    wait_until(|| harness.recorder.state().mic == ChannelStatus::Unavailable);
    let snapshot = harness.recorder.state();
    assert_eq!(snapshot.state, RecorderState::Recording);
    assert_eq!(snapshot.system, ChannelStatus::Capturing);
    assert!(snapshot.notice.is_some());
    assert!(!harness.backend.is_live(Channel::Mic));
    assert!(harness.backend.is_live(Channel::System));
}

#[test]
fn the_call_reads_as_waiting_until_the_first_audible_buffer_arrives() {
    let harness = recording();
    assert!(!harness.recorder.state().has_heard_call);
    let revision = harness.recorder.state().revision;
    (harness.backend.sink(Channel::System))(CaptureEvent::Heard(Channel::System));
    wait_until(|| harness.recorder.state().has_heard_call);
    assert!(harness.recorder.state().revision > revision);
    (harness.backend.sink(Channel::System))(CaptureEvent::Heard(Channel::System));
    harness.backend.speak(Channel::Mic, WINDOW);
    wait_until(|| harness.store.count(KEY) == Ok(1));
    assert!(harness.recorder.state().has_heard_call);
}

#[test]
fn a_call_channel_denied_after_start_leaves_mic_only_with_the_audio_recording_pane() {
    let harness = recording();
    harness
        .backend
        .break_channel(Channel::System, CaptureFault::Denied);
    wait_until(|| harness.recorder.state().system == ChannelStatus::Denied);
    let snapshot = harness.recorder.state();
    assert_eq!(snapshot.state, RecorderState::Recording);
    assert_eq!(snapshot.mic, ChannelStatus::Capturing);
    let notice = snapshot.notice.expect("a notice explains it");
    assert_eq!(notice.kind, FailureKind::PermissionDenied);
    assert_eq!(notice.pane, Some(SettingsPane::ScreenRecording));
    assert!(notice.message.contains("System Audio Recording"));
}

#[test]
fn losing_the_last_channel_fails_the_recorder_and_keeps_what_was_heard() {
    let harness = recording();
    harness.backend.speak(Channel::Mic, WINDOW);
    wait_until(|| harness.store.count(KEY) == Ok(1));
    harness.backend.break_channel(
        Channel::Mic,
        CaptureFault::DeviceLost("unplugged".to_string()),
    );
    harness.backend.break_channel(
        Channel::System,
        CaptureFault::DeviceLost("gone".to_string()),
    );
    wait_until(|| harness.recorder.state().state == RecorderState::Failed);
    assert!(!harness.backend.is_live(Channel::System));
    assert_eq!(harness.recorder.segments(KEY).expect("reads").len(), 1);
    assert_eq!(
        harness.recorder.stop(KEY).expect("acknowledges").state,
        RecorderState::Idle
    );
}

#[test]
fn a_recording_nobody_can_see_stops_after_the_grace_period() {
    let harness = recording();
    harness.recorder.watch(false, 1_000);
    harness.recorder.watch(false, 20_000);
    assert_eq!(harness.recorder.state().state, RecorderState::Recording);
    harness.recorder.watch(false, 31_000);
    let snapshot = harness.recorder.state();
    assert_eq!(snapshot.state, RecorderState::Failed);
    assert_eq!(
        snapshot.failure.expect("has a failure").kind,
        FailureKind::NoWindow
    );
    assert!(!harness.backend.is_live(Channel::Mic));
    assert!(!harness.backend.is_live(Channel::System));
}

#[test]
fn a_visible_window_resets_the_unseen_clock() {
    let harness = recording();
    harness.recorder.watch(false, 1_000);
    harness.recorder.watch(true, 20_000);
    harness.recorder.watch(false, 40_000);
    harness.recorder.watch(false, 60_000);
    assert_eq!(harness.recorder.state().state, RecorderState::Recording);
}

#[test]
fn the_watchdog_ignores_an_idle_recorder() {
    let harness = harness();
    harness.recorder.watch(false, 1_000);
    harness.recorder.watch(false, 90_000);
    assert_eq!(harness.recorder.state().state, RecorderState::Idle);
}

#[test]
fn quitting_stops_the_capture_and_leaves_the_recorder_idle() {
    let harness = recording();
    harness.recorder.shutdown();
    assert!(!harness.backend.is_live(Channel::Mic));
    assert!(!harness.backend.is_live(Channel::System));
    assert_eq!(harness.recorder.state().state, RecorderState::Idle);
}

#[test]
fn quitting_twice_is_safe() {
    let harness = recording();
    harness.recorder.shutdown();
    harness.recorder.shutdown();
    assert_eq!(harness.recorder.state().state, RecorderState::Idle);
}

#[test]
fn quitting_an_idle_recorder_does_nothing() {
    let harness = harness();
    harness.recorder.shutdown();
    assert_eq!(harness.recorder.state().state, RecorderState::Idle);
}

#[test]
fn a_retry_after_a_failure_keeps_the_transcript_of_the_same_meeting() {
    let harness = recording();
    harness.backend.speak(Channel::Mic, WINDOW);
    wait_until(|| harness.store.count(KEY) == Ok(1));
    harness.recorder.watch(false, 0);
    harness.recorder.watch(false, 40_000);
    assert_eq!(harness.recorder.state().state, RecorderState::Failed);
    harness.recorder.start(KEY, true).expect("retries");
    harness.backend.speak(Channel::Mic, WINDOW);
    wait_until(|| harness.store.count(KEY) == Ok(2));
    assert_eq!(harness.recorder.segments(KEY).expect("reads").len(), 2);
    assert_eq!(harness.recorder.state().meeting_key.as_deref(), Some(KEY));
}

#[test]
fn a_capture_follows_pause_resume_and_stop() {
    let harness = recording();
    assert_eq!(harness.store.states(KEY), [CaptureState::Recording]);
    harness.recorder.pause(KEY).expect("pauses");
    assert_eq!(harness.store.states(KEY), [CaptureState::Paused]);
    harness.recorder.resume(KEY).expect("resumes");
    assert_eq!(harness.store.states(KEY), [CaptureState::Recording]);
    harness.recorder.stop(KEY).expect("stops");
    assert_eq!(harness.store.states(KEY), [CaptureState::Stopped]);
}

#[test]
fn a_failed_recording_marks_its_capture_failed_and_a_retry_opens_a_new_one() {
    let harness = recording();
    harness.recorder.watch(false, 0);
    harness.recorder.watch(false, 40_000);
    assert_eq!(harness.store.states(KEY), [CaptureState::Failed]);
    harness.recorder.start(KEY, true).expect("retries");
    assert_eq!(
        harness.store.states(KEY),
        [CaptureState::Failed, CaptureState::Recording]
    );
}

#[test]
fn losing_both_channels_marks_the_capture_failed() {
    let harness = recording();
    harness.backend.break_channel(
        Channel::Mic,
        CaptureFault::DeviceLost("unplugged".to_string()),
    );
    harness.backend.break_channel(
        Channel::System,
        CaptureFault::DeviceLost("gone".to_string()),
    );
    wait_until(|| harness.store.states(KEY) == [CaptureState::Failed]);
}

#[test]
fn a_start_that_captures_nothing_leaves_no_empty_capture_behind() {
    let backend = FakeBackend::new(true);
    backend.refuse(Channel::Mic, CaptureFault::Denied);
    backend.refuse(Channel::System, CaptureFault::Denied);
    let harness = harness_with(backend, FakeEngine::new(Behavior::Echo));
    harness.recorder.start(KEY, true).expect("answers");
    assert_eq!(harness.recorder.state().state, RecorderState::Failed);
    assert!(harness.store.capture_ids(KEY).is_empty());
}

#[test]
fn quitting_marks_a_live_capture_stopped_and_keeps_its_text() {
    let harness = recording();
    harness.backend.speak(Channel::Mic, WINDOW);
    wait_until(|| harness.store.count(KEY) == Ok(1));
    harness.recorder.shutdown();
    assert_eq!(harness.store.states(KEY), [CaptureState::Stopped]);
    assert_eq!(harness.store.count(KEY), Ok(1));
    assert!(harness.engine.ended().is_empty());
}

#[test]
fn a_fake_capture_is_saved_to_the_database_and_the_typescript_query_reads_it_back() {
    let fixture = Fixture::new();
    let backend = Arc::new(FakeBackend::new(true));
    let engine = Arc::new(FakeEngine::new(Behavior::Echo));
    let recorder = Recorder::with_window(
        backend.clone(),
        engine.clone(),
        Arc::new(fixture.store()),
        Arc::new(Collected::default()),
        WINDOW,
    );
    recorder.start(HARBORLINE, true).expect("starts");
    backend.speak(Channel::Mic, WINDOW * 2);
    backend.speak(Channel::System, WINDOW);
    wait_until(|| recorder.state().segment_count == 3);
    recorder.stop(HARBORLINE).expect("stops");

    let lines = fixture.typescript_rows("readMeetingTranscript", &[HARBORLINE]);
    let channels: Vec<Value> = lines.iter().map(|row| row[1].clone()).collect();
    assert_eq!(lines.len(), 3);
    assert_eq!(
        channels
            .iter()
            .filter(|channel| **channel == Value::Text("mic".to_string()))
            .count(),
        2
    );
    let facts = fixture.typescript_rows("listMeetingTextFacts", &[]);
    assert_eq!(facts[0][0], Value::Text(HARBORLINE.to_string()));
    assert_eq!(facts[0][1], Value::Integer(3));
    assert_eq!(facts[0][3], Value::Integer(0));
    let saved = fixture.rows("SELECT id FROM meeting_captures", &[]);
    assert_eq!(
        engine.ended(),
        [saved[0][0].clone()].map(|id| match id {
            Value::Text(text) => text,
            other => panic!("capture id is text, got {other:?}"),
        })
    );
}

fn start_times(harness: &Harness, key: &str) -> Vec<u64> {
    harness
        .recorder
        .segments(key)
        .expect("reads")
        .iter()
        .map(|segment| segment.start_ms)
        .collect()
}

#[test]
fn leaving_pauses_with_its_cause_and_holds_the_end_in_the_snapshot() {
    let harness = recording();
    let paused = harness.recorder.leave(KEY, true).expect("leaves");
    assert_eq!(paused.state, RecorderState::Paused);
    assert_eq!(paused.pause_cause, Some(PauseCause::Left));
    assert_eq!(paused.left_at, Some(T0));
    assert_eq!(paused.leave_end_at, Some(T0 + LEAVE_GRACE_MS));
    assert_eq!(paused.rejoin_until, Some(T0 + LEAVE_GRACE_MS));
    assert!(!harness.backend.is_live(Channel::Mic));
    assert_eq!(harness.store.states(KEY), [CaptureState::Paused]);
}

#[test]
fn a_pause_only_leave_holds_no_end() {
    let harness = recording();
    let paused = harness.recorder.leave(KEY, false).expect("leaves");
    assert_eq!(paused.pause_cause, Some(PauseCause::Left));
    assert_eq!(paused.leave_end_at, None);
}

#[test]
fn my_own_pause_has_no_end_and_is_never_resumed_by_a_rejoin() {
    let harness = recording();
    let paused = harness.recorder.pause(KEY).expect("pauses");
    assert_eq!(paused.pause_cause, Some(PauseCause::Me));
    assert_eq!(paused.leave_end_at, None);
    assert!(matches!(
        harness.recorder.rejoin(KEY),
        Err(RecorderError::Refused(_))
    ));
    assert_eq!(harness.recorder.state().state, RecorderState::Paused);
    assert!(!harness.backend.is_live(Channel::Mic));
}

#[test]
fn a_rejoin_resumes_a_leave_and_clears_its_cause_without_holding() {
    let harness = recording();
    harness.recorder.leave(KEY, true).expect("leaves");
    let back = harness.recorder.rejoin(KEY).expect("rejoins");
    assert_eq!(back.state, RecorderState::Recording);
    assert_eq!(back.pause_cause, None);
    assert_eq!(back.leave_end_at, None);
    assert_eq!(back.keep_going_until, None);
    assert!(harness.backend.is_live(Channel::Mic));
    let again = harness.recorder.leave(KEY, true).expect("leaves again");
    assert_eq!(again.pause_cause, Some(PauseCause::Left));
}

#[test]
fn a_rejoin_after_the_stop_is_refused_and_changes_nothing() {
    let harness = recording();
    harness.recorder.leave(KEY, true).expect("leaves");
    harness.recorder.stop(KEY).expect("stops");
    assert!(matches!(
        harness.recorder.rejoin(KEY),
        Err(RecorderError::Refused(_))
    ));
    let idle = harness.recorder.state();
    assert_eq!(idle.state, RecorderState::Idle);
    assert_eq!(idle.pause_cause, None);
    assert_eq!(idle.leave_end_at, None);
}

#[test]
fn a_leave_rejoin_and_keep_going_name_their_meeting() {
    let harness = recording();
    harness.recorder.leave(KEY, true).expect("leaves");
    assert!(matches!(
        harness.recorder.rejoin(OTHER_KEY),
        Err(RecorderError::Refused(_))
    ));
    assert!(matches!(
        harness.recorder.keep_going(OTHER_KEY),
        Err(RecorderError::Refused(_))
    ));
    assert!(matches!(
        harness.recorder.leave(OTHER_KEY, true),
        Err(RecorderError::Refused(_))
    ));
    assert_eq!(harness.recorder.state().state, RecorderState::Paused);
}

#[test]
fn a_reload_during_a_leave_reads_back_the_same_end() {
    let harness = recording();
    let paused = harness.recorder.leave(KEY, true).expect("leaves");
    harness.advance(20);
    let reloaded = harness.recorder.state();
    assert_eq!(reloaded.leave_end_at, paused.leave_end_at);
    assert_eq!(reloaded.pause_cause, Some(PauseCause::Left));
    assert_eq!(reloaded.elapsed_ms, paused.elapsed_ms);
}

#[test]
fn keep_going_after_a_leave_resumes_now_and_refuses_the_next_leave() {
    let harness = recording();
    harness.recorder.leave(KEY, true).expect("leaves");
    let kept = harness.recorder.keep_going(KEY).expect("keeps going");
    assert_eq!(kept.state, RecorderState::Recording);
    assert_eq!(kept.pause_cause, None);
    assert_eq!(kept.leave_end_at, None);
    assert_eq!(kept.rejoin_until, None);
    assert_eq!(kept.left_at, None);
    assert_eq!(kept.keep_going_until, Some(T0 + KEEP_GOING_MS));
    assert!(harness.backend.is_live(Channel::System));
    assert!(matches!(
        harness.recorder.leave(KEY, true),
        Err(RecorderError::Refused(_))
    ));
    assert_eq!(harness.recorder.state().state, RecorderState::Recording);
}

#[test]
fn keep_going_while_recording_only_holds_the_time() {
    let harness = recording();
    let kept = harness.recorder.keep_going(KEY).expect("keeps going");
    assert_eq!(kept.state, RecorderState::Recording);
    assert!(kept.keep_going_until.is_some());
    assert_eq!(harness.store.states(KEY), [CaptureState::Recording]);
}

#[test]
fn keep_going_refuses_a_pause_of_mine() {
    let harness = recording();
    harness.recorder.pause(KEY).expect("pauses");
    assert!(matches!(
        harness.recorder.keep_going(KEY),
        Err(RecorderError::Refused(_))
    ));
    assert_eq!(harness.recorder.state().state, RecorderState::Paused);
}

#[test]
fn resuming_a_leave_by_hand_holds_like_keep_going() {
    let harness = recording();
    harness.recorder.leave(KEY, true).expect("leaves");
    let resumed = harness.recorder.resume(KEY).expect("resumes");
    assert!(resumed.keep_going_until.is_some());
    assert!(matches!(
        harness.recorder.leave(KEY, true),
        Err(RecorderError::Refused(_))
    ));
}

#[test]
fn resuming_my_own_pause_holds_nothing() {
    let harness = recording();
    harness.recorder.pause(KEY).expect("pauses");
    let resumed = harness.recorder.resume(KEY).expect("resumes");
    assert_eq!(resumed.keep_going_until, None);
}

#[test]
fn a_new_capture_forgets_the_hold_and_the_cause() {
    let harness = recording();
    harness.recorder.keep_going(KEY).expect("keeps going");
    harness.recorder.stop(KEY).expect("stops");
    let started = harness.recorder.start(KEY, true).expect("starts again");
    assert_eq!(started.keep_going_until, None);
    assert_eq!(started.pause_cause, None);
    harness.recorder.leave(KEY, true).expect("leaves");
    harness.recorder.stop(KEY).expect("stops");
    let idle = harness.recorder.state();
    assert_eq!(idle.pause_cause, None);
    assert_eq!(idle.leave_end_at, None);
}

#[test]
fn a_rejoin_that_cannot_capture_fails_with_no_cause_and_no_end() {
    let harness = recording();
    harness.recorder.leave(KEY, true).expect("leaves");
    harness.backend.refuse(Channel::Mic, CaptureFault::Denied);
    harness
        .backend
        .refuse(Channel::System, CaptureFault::Denied);
    let failed = harness.recorder.rejoin(KEY).expect("answers");
    assert_eq!(failed.state, RecorderState::Failed);
    assert_eq!(failed.pause_cause, None);
    assert_eq!(failed.leave_end_at, None);
}

#[test]
fn a_first_capture_starts_its_clock_at_zero() {
    let harness = recording();
    harness.backend.speak(Channel::Mic, WINDOW);
    wait_until(|| harness.store.count(KEY) == Ok(1));
    assert_eq!(start_times(&harness, KEY), [0]);
}

#[test]
fn a_second_capture_of_the_same_meeting_continues_from_the_first_start() {
    let harness = harness();
    harness
        .store
        .open(KEY, T0 - HOUR_MS)
        .expect("an earlier capture");
    harness.recorder.start(KEY, true).expect("starts");
    harness.backend.speak(Channel::Mic, WINDOW);
    wait_until(|| harness.store.count(KEY) == Ok(1));
    assert_eq!(start_times(&harness, KEY), [hour()]);
}

#[test]
fn a_retry_of_a_failed_capture_keeps_the_gap_and_its_own_elapsed_time() {
    let harness = harness();
    harness
        .store
        .open(KEY, T0 - HOUR_MS)
        .expect("an earlier capture");
    harness.recorder.start(KEY, true).expect("starts");
    harness.recorder.watch(false, 0);
    harness.recorder.watch(false, 40_000);
    assert_eq!(harness.recorder.state().state, RecorderState::Failed);
    harness.recorder.start(KEY, true).expect("retries");
    harness.backend.speak(Channel::Mic, WINDOW);
    wait_until(|| harness.store.count(KEY) == Ok(1));
    assert_eq!(start_times(&harness, KEY), [hour()]);
}

fn hour() -> u64 {
    u64::try_from(HOUR_MS).expect("positive")
}

fn ms_of(samples: usize) -> u64 {
    u64::try_from(samples).expect("positive") * 1_000 / 16_000
}

#[test]
fn a_rejoin_inside_the_bound_resumes_and_one_past_it_is_refused() {
    let harness = recording();
    harness.recorder.leave(KEY, true).expect("leaves");
    harness.advance(LEAVE_GRACE_MS);
    let back = harness.recorder.rejoin(KEY).expect("rejoins at the bound");
    assert_eq!(back.state, RecorderState::Recording);
    harness.recorder.leave(KEY, true).expect("leaves again");
    harness.advance(LEAVE_GRACE_MS + 1);
    assert!(matches!(
        harness.recorder.rejoin(KEY),
        Err(RecorderError::Refused(_))
    ));
    let still = harness.recorder.state();
    assert_eq!(still.state, RecorderState::Paused);
    assert_eq!(still.pause_cause, Some(PauseCause::Left));
    assert!(!harness.backend.is_live(Channel::Mic));
}

#[test]
fn a_pause_only_leave_never_rejoins_hours_later() {
    let harness = recording();
    let paused = harness.recorder.leave(KEY, false).expect("leaves");
    assert_eq!(paused.leave_end_at, None);
    assert_eq!(paused.rejoin_until, Some(T0 + LEAVE_GRACE_MS));
    harness.advance(3 * HOUR_MS);
    assert!(matches!(
        harness.recorder.rejoin(KEY),
        Err(RecorderError::Refused(_))
    ));
    assert_eq!(harness.recorder.state().state, RecorderState::Paused);
}

#[test]
fn a_hand_resume_or_keep_going_still_works_past_the_bound() {
    let harness = recording();
    harness.recorder.leave(KEY, false).expect("leaves");
    harness.advance(HOUR_MS);
    let resumed = harness.recorder.resume(KEY).expect("resumes by hand");
    assert_eq!(resumed.state, RecorderState::Recording);
    harness.advance(HOUR_MS);
    harness.recorder.stop(KEY).expect("stops");
    harness.recorder.start(KEY, true).expect("starts again");
    harness.recorder.leave(KEY, false).expect("leaves");
    harness.advance(HOUR_MS);
    let kept = harness.recorder.keep_going(KEY).expect("keeps going");
    assert_eq!(kept.state, RecorderState::Recording);
}

#[test]
fn a_new_call_ends_a_lapsed_leave_of_another_meeting_and_asks_its_own_consent() {
    let harness = recording();
    harness.recorder.leave(KEY, false).expect("leaves");
    harness.advance(HOUR_MS);
    let asked = harness.recorder.start(OTHER_KEY, false).expect("asks");
    assert_eq!(asked.state, RecorderState::Consenting);
    assert_eq!(asked.meeting_key.as_deref(), Some(OTHER_KEY));
    assert_eq!(harness.store.states(KEY), [CaptureState::Stopped]);
}

#[test]
fn a_new_call_does_not_end_a_leave_still_inside_the_bound() {
    let harness = recording();
    harness.recorder.leave(KEY, false).expect("leaves");
    harness.advance(LEAVE_GRACE_MS);
    assert!(matches!(
        harness.recorder.start(OTHER_KEY, false),
        Err(RecorderError::Refused(_))
    ));
    assert_eq!(harness.recorder.state().state, RecorderState::Paused);
}

#[test]
fn a_leave_of_thirty_seconds_moves_the_clock_of_later_lines_by_thirty_seconds() {
    let harness = recording();
    harness.backend.speak(Channel::Mic, WINDOW);
    wait_until(|| harness.store.count(KEY) == Ok(1));
    harness.recorder.leave(KEY, true).expect("leaves");
    harness.advance(30_000);
    harness.recorder.rejoin(KEY).expect("rejoins");
    harness.backend.speak(Channel::Mic, WINDOW);
    wait_until(|| harness.store.count(KEY) == Ok(2));
    assert_eq!(start_times(&harness, KEY), [0, 30_000 + ms_of(WINDOW)]);
}

#[test]
fn an_own_pause_also_counts_its_time_on_the_clock_of_later_lines() {
    let harness = recording();
    harness.recorder.pause(KEY).expect("pauses");
    harness.advance(45_000);
    harness.recorder.resume(KEY).expect("resumes");
    harness.backend.speak(Channel::Mic, WINDOW);
    wait_until(|| harness.store.count(KEY) == Ok(1));
    assert_eq!(start_times(&harness, KEY), [45_000]);
}

#[test]
fn a_tail_before_a_leave_is_written_at_its_own_time() {
    let harness = recording();
    harness.backend.speak(Channel::Mic, WINDOW / 2 * 3);
    wait_until(|| harness.store.count(KEY) == Ok(1));
    harness.recorder.leave(KEY, true).expect("leaves");
    harness.advance(10_000);
    harness.recorder.rejoin(KEY).expect("rejoins");
    wait_until(|| harness.store.count(KEY) == Ok(2));
    harness.backend.speak(Channel::Mic, WINDOW);
    wait_until(|| harness.store.count(KEY) == Ok(3));
    let times = start_times(&harness, KEY);
    assert_eq!(times[0], 0);
    assert_eq!(times[1], ms_of(WINDOW));
    assert_eq!(times[2], 10_000 + ms_of(WINDOW + WINDOW / 2));
}

#[test]
fn a_keep_going_never_fails_against_a_leave_landing_at_the_same_time() {
    for _ in 0..40 {
        let harness = recording();
        let leaver = harness.recorder.clone();
        let leaving = std::thread::spawn(move || leaver.leave(KEY, true));
        let kept = harness.recorder.keep_going(KEY);
        let left = leaving.join().expect("joins");
        assert!(kept.is_ok(), "keep going failed: {kept:?}");
        assert!(left.is_ok() || matches!(left, Err(RecorderError::Refused(_))));
    }
}

#[test]
fn another_meeting_after_a_stop_starts_its_clock_at_zero() {
    let harness = recording();
    harness.recorder.stop(KEY).expect("stops");
    harness.recorder.start(OTHER_KEY, true).expect("starts");
    harness.backend.speak(Channel::Mic, WINDOW);
    wait_until(|| harness.store.count(OTHER_KEY) == Ok(1));
    assert_eq!(start_times(&harness, OTHER_KEY), [0]);
}

fn starts_of(harness: &Harness, key: &str, channel: Channel) -> Vec<u64> {
    harness
        .recorder
        .segments(key)
        .expect("reads")
        .iter()
        .filter(|segment| segment.channel == channel)
        .map(|segment| segment.start_ms)
        .collect()
}

#[test]
fn pause_me_writes_zeros_for_the_mic_and_the_call_keeps_being_written() {
    let harness = recording();
    let paused = harness.recorder.set_mic(KEY, true).expect("pauses the mic");
    assert!(paused.is_mic_paused);
    assert_eq!(paused.state, RecorderState::Recording);
    harness.backend.speak(Channel::Mic, WINDOW);
    harness.backend.speak(Channel::System, WINDOW);
    harness.recorder.stop(KEY).expect("stops");
    assert_eq!(starts_of(&harness, KEY, Channel::Mic), Vec::<u64>::new());
    assert_eq!(starts_of(&harness, KEY, Channel::System), [0]);
}

#[test]
fn pause_me_keeps_both_captures_open_and_raises_no_notice() {
    let harness = recording();
    let paused = harness.recorder.set_mic(KEY, true).expect("pauses the mic");
    assert_eq!(paused.mic, ChannelStatus::Capturing);
    assert_eq!(paused.system, ChannelStatus::Capturing);
    assert!(paused.notice.is_none());
    assert!(harness.backend.is_live(Channel::Mic));
    assert!(harness.backend.is_live(Channel::System));
}

#[test]
fn speech_said_before_pause_me_is_still_written() {
    let harness = recording();
    harness.backend.speak(Channel::Mic, WINDOW);
    harness.recorder.set_mic(KEY, true).expect("pauses the mic");
    harness.backend.speak(Channel::Mic, WINDOW);
    harness.recorder.stop(KEY).expect("stops");
    assert_eq!(starts_of(&harness, KEY, Channel::Mic), [0]);
}

#[test]
fn resume_me_brings_the_mic_back() {
    let harness = recording();
    harness.recorder.set_mic(KEY, true).expect("pauses the mic");
    harness.backend.speak(Channel::Mic, WINDOW);
    let resumed = harness
        .recorder
        .set_mic(KEY, false)
        .expect("resumes the mic");
    assert!(!resumed.is_mic_paused);
    harness.backend.speak(Channel::Mic, WINDOW);
    harness.recorder.stop(KEY).expect("stops");
    assert_eq!(starts_of(&harness, KEY, Channel::Mic), [ms_of(WINDOW)]);
}

#[test]
fn a_mic_muted_for_thirty_seconds_keeps_the_time_of_later_lines_against_the_call() {
    let harness = recording();
    let muted = 30 * 16_000;
    harness.backend.speak(Channel::System, WINDOW);
    harness.backend.speak(Channel::Mic, WINDOW);
    harness.recorder.set_mic(KEY, true).expect("pauses the mic");
    harness.backend.speak(Channel::Mic, muted);
    harness.backend.stay_silent(Channel::System, muted);
    harness
        .recorder
        .set_mic(KEY, false)
        .expect("resumes the mic");
    harness.backend.speak(Channel::System, WINDOW);
    harness.backend.speak(Channel::Mic, WINDOW);
    harness.recorder.stop(KEY).expect("stops");
    let mic = starts_of(&harness, KEY, Channel::Mic);
    let call = starts_of(&harness, KEY, Channel::System);
    assert_eq!(mic.len(), 2);
    assert_eq!(call.len(), 2);
    assert_eq!(mic[0], 0);
    assert_eq!(call[0], 0);
    assert_eq!(mic[1], call[1]);
    assert_eq!(mic[1], ms_of(WINDOW + muted));
}

#[test]
fn what_i_say_muted_to_someone_in_the_room_never_reaches_the_transcript() {
    let harness = recording();
    harness
        .engine
        .say(Channel::Mic, "the Northwind invoice is wrong");
    harness.recorder.set_mic(KEY, true).expect("pauses the mic");
    for _ in 0..5 {
        harness.backend.speak(Channel::Mic, WINDOW);
    }
    harness.backend.speak(Channel::System, WINDOW);
    harness.recorder.stop(KEY).expect("stops");
    let segments = harness.recorder.segments(KEY).expect("reads");
    assert_eq!(segments.len(), 1);
    assert_eq!(segments[0].channel, Channel::System);
}

#[test]
fn the_mic_gate_survives_pause_transcript_and_resume_transcript() {
    let harness = recording();
    harness.recorder.set_mic(KEY, true).expect("pauses the mic");
    let paused = harness.recorder.pause(KEY).expect("pauses");
    assert!(paused.is_mic_paused);
    let resumed = harness.recorder.resume(KEY).expect("resumes");
    assert!(resumed.is_mic_paused);
    harness.backend.speak(Channel::Mic, WINDOW);
    harness.backend.speak(Channel::System, WINDOW);
    harness.recorder.stop(KEY).expect("stops");
    assert_eq!(starts_of(&harness, KEY, Channel::Mic), Vec::<u64>::new());
    assert_eq!(starts_of(&harness, KEY, Channel::System).len(), 1);
}

#[test]
fn the_mic_gate_survives_a_leave_and_an_automatic_rejoin() {
    let harness = recording();
    harness.recorder.set_mic(KEY, true).expect("pauses the mic");
    harness.recorder.leave(KEY, true).expect("leaves");
    let back = harness.recorder.rejoin(KEY).expect("rejoins");
    assert!(back.is_mic_paused);
    harness.backend.speak(Channel::Mic, WINDOW);
    harness.recorder.stop(KEY).expect("stops");
    assert_eq!(starts_of(&harness, KEY, Channel::Mic), Vec::<u64>::new());
}

#[test]
fn the_mic_gate_survives_keep_going_after_a_leave() {
    let harness = recording();
    harness.recorder.set_mic(KEY, true).expect("pauses the mic");
    harness.recorder.leave(KEY, false).expect("leaves");
    let kept = harness.recorder.keep_going(KEY).expect("keeps going");
    assert!(kept.is_mic_paused);
    harness.backend.speak(Channel::Mic, WINDOW);
    harness.recorder.stop(KEY).expect("stops");
    assert_eq!(starts_of(&harness, KEY, Channel::Mic), Vec::<u64>::new());
}

#[test]
fn the_mic_can_be_paused_while_the_transcript_is_paused_and_stays_off_after_resume() {
    let harness = recording();
    harness.recorder.pause(KEY).expect("pauses");
    let paused = harness.recorder.set_mic(KEY, true).expect("pauses the mic");
    assert_eq!(paused.state, RecorderState::Paused);
    assert!(paused.is_mic_paused);
    harness.recorder.resume(KEY).expect("resumes");
    harness.backend.speak(Channel::Mic, WINDOW);
    harness.recorder.stop(KEY).expect("stops");
    assert_eq!(starts_of(&harness, KEY, Channel::Mic), Vec::<u64>::new());
}

#[test]
fn a_new_capture_opens_the_mic_again() {
    let harness = recording();
    harness.recorder.set_mic(KEY, true).expect("pauses the mic");
    let stopped = harness.recorder.stop(KEY).expect("stops");
    assert!(!stopped.is_mic_paused);
    let again = harness.recorder.start(KEY, true).expect("starts again");
    assert!(!again.is_mic_paused);
    harness.backend.speak(Channel::Mic, WINDOW);
    harness.recorder.stop(KEY).expect("stops again");
    assert_eq!(starts_of(&harness, KEY, Channel::Mic).len(), 1);
}

#[test]
fn a_retry_after_a_failure_opens_the_mic_again() {
    let harness = recording();
    harness.recorder.set_mic(KEY, true).expect("pauses the mic");
    harness.backend.break_channel(
        Channel::Mic,
        CaptureFault::DeviceLost("headset".to_string()),
    );
    harness
        .backend
        .break_channel(Channel::System, CaptureFault::Failed("tap".to_string()));
    wait_until(|| harness.recorder.state().state == RecorderState::Failed);
    assert!(!harness.recorder.state().is_mic_paused);
    let again = harness.recorder.start(KEY, true).expect("retries");
    assert!(!again.is_mic_paused);
    harness.backend.speak(Channel::Mic, WINDOW);
    harness.recorder.stop(KEY).expect("stops");
    assert_eq!(starts_of(&harness, KEY, Channel::Mic).len(), 1);
}

#[test]
fn pausing_the_mic_names_its_meeting_and_refuses_another() {
    let harness = recording();
    assert!(matches!(
        harness.recorder.set_mic(OTHER_KEY, true),
        Err(RecorderError::Refused(_))
    ));
    assert!(!harness.recorder.state().is_mic_paused);
}

#[test]
fn pausing_the_mic_of_an_idle_recorder_is_refused() {
    let harness = harness();
    assert!(matches!(
        harness.recorder.set_mic(KEY, true),
        Err(RecorderError::Refused(_))
    ));
}

#[test]
fn a_second_pause_me_changes_nothing_and_publishes_nothing() {
    let harness = recording();
    harness.recorder.set_mic(KEY, true).expect("pauses the mic");
    let published = harness.events.all().len();
    let revision = harness.recorder.state().revision;
    let again = harness.recorder.set_mic(KEY, true).expect("pauses again");
    assert!(again.is_mic_paused);
    assert_eq!(again.revision, revision);
    assert_eq!(harness.events.all().len(), published);
}

#[test]
fn pause_me_and_resume_me_each_raise_the_revision_and_publish() {
    let harness = recording();
    let before = harness.recorder.state().revision;
    let paused = harness.recorder.set_mic(KEY, true).expect("pauses the mic");
    let resumed = harness
        .recorder
        .set_mic(KEY, false)
        .expect("resumes the mic");
    assert!(paused.revision > before);
    assert!(resumed.revision > paused.revision);
    let last = harness.events.all().pop().expect("published");
    assert!(!last.is_mic_paused);
}

#[test]
fn a_reload_reads_back_the_paused_mic_from_rust() {
    let harness = recording();
    harness.recorder.set_mic(KEY, true).expect("pauses the mic");
    assert!(harness.recorder.state().is_mic_paused);
}

fn samples_of(window: &AudioWindow) -> (usize, usize) {
    let heard = window
        .samples
        .iter()
        .filter(|sample| **sample != 0.0)
        .count();
    let muted = window
        .samples
        .iter()
        .filter(|sample| **sample == 0.0)
        .count();
    (heard, muted)
}

#[test]
fn a_window_that_straddles_the_press_reaches_the_engine_with_zeros_after_it() {
    let harness = recording();
    harness.backend.speak(Channel::Mic, WINDOW / 2);
    harness.recorder.set_mic(KEY, true).expect("pauses the mic");
    harness.backend.speak(Channel::Mic, WINDOW / 2);
    harness.recorder.stop(KEY).expect("stops");
    let windows = harness.engine.windows_of(Channel::Mic);
    assert_eq!(windows.len(), 1);
    assert_eq!(windows[0].samples.len(), WINDOW);
    assert!(windows[0].samples[..WINDOW / 2]
        .iter()
        .all(|sample| *sample == 0.3));
    assert!(windows[0].samples[WINDOW / 2..]
        .iter()
        .all(|sample| *sample == 0.0));
    assert_eq!(starts_of(&harness, KEY, Channel::Mic), [0]);
}

#[test]
fn a_window_that_straddles_resume_me_keeps_its_zeros_and_the_next_line_its_time() {
    let harness = recording();
    harness.recorder.set_mic(KEY, true).expect("pauses the mic");
    harness.backend.speak(Channel::Mic, WINDOW / 2);
    harness
        .recorder
        .set_mic(KEY, false)
        .expect("resumes the mic");
    harness.backend.speak(Channel::Mic, WINDOW / 2);
    harness.backend.speak(Channel::Mic, WINDOW);
    harness.recorder.stop(KEY).expect("stops");
    let windows = harness.engine.windows_of(Channel::Mic);
    assert_eq!(windows.len(), 2);
    assert_eq!(samples_of(&windows[0]), (WINDOW / 2, WINDOW / 2));
    assert!(windows[0].samples[..WINDOW / 2]
        .iter()
        .all(|sample| *sample == 0.0));
    assert_eq!(samples_of(&windows[1]), (WINDOW, 0));
    assert_eq!(windows[1].start_ms, ms_of(WINDOW));
}

#[test]
fn the_press_does_not_wait_for_the_recorder_gate_another_call_holds() {
    let harness = recording();
    let (done, answer) = std::sync::mpsc::channel();
    let answered = std::thread::scope(|scope| {
        let held = harness.recorder.shared.gate();
        scope.spawn(|| {
            let _ = done.send(harness.recorder.set_mic(KEY, true));
        });
        let answered = answer.recv_timeout(Duration::from_secs(2));
        if answered.is_ok() {
            harness.backend.speak(Channel::Mic, WINDOW);
        }
        drop(held);
        answered
    });
    let paused = answered
        .expect("the press returned while the gate was held")
        .expect("pauses the mic");
    assert!(paused.is_mic_paused);
    harness.recorder.stop(KEY).expect("stops");
    assert_eq!(harness.engine.windows_of(Channel::Mic), Vec::new());
}

fn gate_states_when_a_capture_stops(harness: &Harness) -> Arc<Mutex<Vec<bool>>> {
    let states = Arc::new(Mutex::new(Vec::new()));
    let seen = Arc::clone(&states);
    let gate = Arc::clone(&harness.recorder.shared.mic_gate);
    let backend = Arc::clone(&harness.backend);
    harness.backend.when_a_capture_stops(Arc::new(move || {
        seen.lock().expect("lock").push(gate.is_closed());
        backend.speak(Channel::Mic, WINDOW);
    }));
    states
}

fn assert_closed_at_every_stop(states: &Arc<Mutex<Vec<bool>>>) {
    let states = states.lock().expect("lock");
    assert!(!states.is_empty());
    assert!(states.iter().all(|is_closed| *is_closed));
}

#[test]
fn a_stop_keeps_the_mic_gate_closed_until_the_capture_has_stopped() {
    let harness = recording();
    harness.recorder.set_mic(KEY, true).expect("pauses the mic");
    let states = gate_states_when_a_capture_stops(&harness);
    let stopped = harness.recorder.stop(KEY).expect("stops");
    assert!(!stopped.is_mic_paused);
    assert_closed_at_every_stop(&states);
    assert_eq!(harness.engine.windows_of(Channel::Mic), Vec::new());
}

#[test]
fn a_failure_keeps_the_mic_gate_closed_until_the_capture_has_stopped() {
    let harness = recording();
    harness.recorder.set_mic(KEY, true).expect("pauses the mic");
    let states = gate_states_when_a_capture_stops(&harness);
    harness
        .backend
        .break_channel(Channel::System, CaptureFault::Failed("tap".to_string()));
    harness.backend.break_channel(
        Channel::Mic,
        CaptureFault::DeviceLost("headset".to_string()),
    );
    wait_until(|| harness.recorder.state().state == RecorderState::Failed);
    wait_until(|| !harness.backend.is_live(Channel::Mic));
    assert!(!harness.recorder.state().is_mic_paused);
    assert_closed_at_every_stop(&states);
}

#[test]
fn quitting_keeps_the_mic_gate_closed_until_the_capture_has_stopped() {
    let harness = recording();
    harness.recorder.set_mic(KEY, true).expect("pauses the mic");
    let states = gate_states_when_a_capture_stops(&harness);
    harness.recorder.shutdown();
    assert!(!harness.recorder.state().is_mic_paused);
    assert_closed_at_every_stop(&states);
}

#[test]
fn stopping_a_call_writes_the_language_the_engine_heard_on_the_capture() {
    let harness = recording();
    harness.engine.hears("it");
    harness.backend.speak(Channel::System, WINDOW + 600);
    harness.recorder.stop(KEY).expect("stops");
    assert_eq!(harness.store.languages(KEY), ["it"]);
}

#[test]
fn a_call_the_engine_never_placed_keeps_the_language_empty() {
    let harness = recording();
    harness.recorder.stop(KEY).expect("stops");
    assert_eq!(harness.store.languages(KEY), [""]);
}
