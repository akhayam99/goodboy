use std::collections::HashMap;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};

use super::Recorder;
use crate::meeting_recorder::capture::{
    Capture, CaptureBackend, CaptureEvent, CaptureFault, CaptureSink, Channel,
};
use crate::meeting_recorder::engine::fake::{Behavior, FakeEngine};
use crate::meeting_recorder::error::RecorderError;
use crate::meeting_recorder::events::collect::Collected;
use crate::meeting_recorder::state::{
    ChannelStatus, EngineStatus, FailureKind, RecorderState, SettingsPane,
};
use crate::meeting_recorder::store::tests::{Fixture, HARBORLINE};
use crate::meeting_recorder::transcript::memory::MemoryTranscript;
use crate::meeting_recorder::transcript::{CaptureState, TranscriptStore};
use rusqlite::types::Value;

const KEY: &str = "harborline-standup-2026-11-30";
const OTHER_KEY: &str = "northwind-review-2026-12-01";
const WINDOW: usize = 1_000;

struct FakeCapture {
    is_live: Arc<AtomicBool>,
}

impl Capture for FakeCapture {
    fn stop(self: Box<Self>) {
        self.is_live.store(false, Ordering::SeqCst);
    }
}

struct FakeBackend {
    is_available: bool,
    faults: Mutex<HashMap<Channel, CaptureFault>>,
    sinks: Mutex<HashMap<Channel, CaptureSink>>,
    live: Mutex<HashMap<Channel, Arc<AtomicBool>>>,
}

impl FakeBackend {
    fn new(is_available: bool) -> Self {
        FakeBackend {
            is_available,
            faults: Mutex::new(HashMap::new()),
            sinks: Mutex::new(HashMap::new()),
            live: Mutex::new(HashMap::new()),
        }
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
        Ok(Box::new(FakeCapture { is_live: flag }))
    }
}

struct Harness {
    recorder: Recorder,
    backend: Arc<FakeBackend>,
    engine: Arc<FakeEngine>,
    store: Arc<MemoryTranscript>,
    events: Arc<Collected>,
}

fn harness_with(backend: FakeBackend, engine: FakeEngine) -> Harness {
    let backend = Arc::new(backend);
    let engine = Arc::new(engine);
    let store = Arc::new(MemoryTranscript::default());
    let events = Arc::new(Collected::default());
    let recorder = Recorder::with_window(
        backend.clone(),
        engine.clone(),
        store.clone(),
        events.clone(),
        WINDOW,
    );
    Harness {
        recorder,
        backend,
        engine,
        store,
        events,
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
fn discard_removes_the_text_of_a_stopped_meeting() {
    let harness = recording();
    harness.backend.speak(Channel::Mic, WINDOW + 600);
    harness.recorder.stop(KEY).expect("stops");
    assert_eq!(harness.store.count(KEY), Ok(2));
    let snapshot = harness.recorder.discard(KEY).expect("discards");
    assert_eq!(snapshot.state, RecorderState::Idle);
    assert_eq!(harness.store.count(KEY), Ok(0));
    assert_eq!(
        harness.recorder.segments(KEY).map(|lines| lines.len()),
        Ok(0)
    );
}

#[test]
fn discard_refuses_while_the_meeting_is_still_being_captured() {
    let harness = recording();
    harness.backend.speak(Channel::Mic, WINDOW + 600);
    assert!(matches!(
        harness.recorder.discard(KEY),
        Err(RecorderError::Refused(_))
    ));
    harness.recorder.pause(KEY).expect("pauses");
    assert!(matches!(
        harness.recorder.discard(KEY),
        Err(RecorderError::Refused(_))
    ));
}

#[test]
fn discard_of_another_meeting_leaves_the_live_one_alone() {
    let harness = recording();
    harness.recorder.discard(OTHER_KEY).expect("answers");
    assert_eq!(harness.recorder.state().state, RecorderState::Recording);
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
    std::thread::sleep(Duration::from_millis(30));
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
