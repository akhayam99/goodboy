use super::{
    ChannelStatus, Channels, EngineStatus, Failure, FailureKind, Live, Machine, RecorderState,
    SnapshotExtras,
};

fn live(channels: Channels) -> Live {
    Live {
        channels,
        notice: None,
    }
}
use crate::util::wire_shape::assert_wire_value;

const KEY: &str = "harborline-standup-2026-11-30";

const BOTH: Channels = Channels {
    mic: ChannelStatus::Capturing,
    system: ChannelStatus::Capturing,
};

const MIC_ONLY: Channels = Channels {
    mic: ChannelStatus::Capturing,
    system: ChannelStatus::Denied,
};

const NONE_LIVE: Channels = Channels {
    mic: ChannelStatus::Denied,
    system: ChannelStatus::Unavailable,
};

const EXTRAS: SnapshotExtras = SnapshotExtras {
    engine: EngineStatus::Ready,
    segment_count: 0,
    is_capture_available: true,
};

fn failure() -> Failure {
    Failure {
        kind: FailureKind::DeviceLost,
        message: "the microphone went away".to_string(),
        pane: None,
    }
}

fn recording() -> Machine {
    let mut machine = Machine::new();
    machine.start(KEY, live(BOTH), 1_000).expect("starts");
    machine
}

#[test]
fn a_new_machine_is_idle_with_no_meeting() {
    let machine = Machine::new();
    let snapshot = machine.snapshot(5_000, EXTRAS);
    assert_eq!(snapshot.state, RecorderState::Idle);
    assert_eq!(snapshot.meeting_key, None);
    assert_eq!(snapshot.elapsed_ms, 0);
    assert_eq!(snapshot.mic, ChannelStatus::Off);
}

#[test]
fn consent_then_start_reaches_recording() {
    let mut machine = Machine::new();
    machine.begin_consent(KEY).expect("asks for consent");
    assert_eq!(machine.state(), RecorderState::Consenting);
    assert_eq!(machine.meeting_key(), Some(KEY));
    machine.start(KEY, live(BOTH), 2_000).expect("starts");
    assert_eq!(machine.state(), RecorderState::Recording);
}

#[test]
fn start_goes_straight_from_idle_to_recording() {
    let mut machine = Machine::new();
    machine.start(KEY, live(MIC_ONLY), 0).expect("starts");
    let snapshot = machine.snapshot(0, EXTRAS);
    assert_eq!(snapshot.state, RecorderState::Recording);
    assert_eq!(snapshot.system, ChannelStatus::Denied);
}

#[test]
fn start_with_no_live_channel_is_refused_and_leaves_the_state() {
    let mut machine = Machine::new();
    assert!(machine.start(KEY, live(NONE_LIVE), 0).is_err());
    assert_eq!(machine.state(), RecorderState::Idle);
}

#[test]
fn pause_freezes_the_clock_and_resume_continues_it() {
    let mut machine = recording();
    machine.pause(4_000).expect("pauses");
    assert_eq!(machine.state(), RecorderState::Paused);
    assert_eq!(machine.snapshot(90_000, EXTRAS).elapsed_ms, 3_000);
    machine.resume(live(BOTH), 100_000).expect("resumes");
    assert_eq!(machine.state(), RecorderState::Recording);
    assert_eq!(machine.snapshot(102_000, EXTRAS).elapsed_ms, 5_000);
}

#[test]
fn pause_turns_every_channel_off() {
    let mut machine = recording();
    machine.pause(2_000).expect("pauses");
    assert_eq!(machine.snapshot(2_000, EXTRAS).mic, ChannelStatus::Off);
    assert_eq!(machine.snapshot(2_000, EXTRAS).system, ChannelStatus::Off);
}

#[test]
fn resume_with_no_live_channel_stays_paused() {
    let mut machine = recording();
    machine.pause(2_000).expect("pauses");
    assert!(machine.resume(live(NONE_LIVE), 3_000).is_err());
    assert_eq!(machine.state(), RecorderState::Paused);
}

#[test]
fn stop_goes_through_stopping_back_to_idle() {
    let mut machine = recording();
    machine.begin_stop(6_000).expect("begins to stop");
    assert_eq!(machine.state(), RecorderState::Stopping);
    assert_eq!(machine.snapshot(9_000, EXTRAS).elapsed_ms, 5_000);
    machine.finish_stop().expect("finishes");
    let snapshot = machine.snapshot(9_000, EXTRAS);
    assert_eq!(snapshot.state, RecorderState::Idle);
    assert_eq!(snapshot.meeting_key, None);
    assert_eq!(snapshot.elapsed_ms, 0);
}

#[test]
fn stop_works_from_paused() {
    let mut machine = recording();
    machine.pause(2_000).expect("pauses");
    machine.begin_stop(8_000).expect("begins to stop");
    assert_eq!(machine.snapshot(8_000, EXTRAS).elapsed_ms, 1_000);
}

#[test]
fn stop_from_consenting_returns_to_idle() {
    let mut machine = Machine::new();
    machine.begin_consent(KEY).expect("asks for consent");
    machine.begin_stop(0).expect("cancels");
    assert_eq!(machine.state(), RecorderState::Idle);
    assert_eq!(machine.meeting_key(), None);
}

#[test]
fn a_fault_while_recording_fails_and_keeps_the_elapsed_time() {
    let mut machine = recording();
    machine.fail(failure(), 7_000);
    let snapshot = machine.snapshot(50_000, EXTRAS);
    assert_eq!(snapshot.state, RecorderState::Failed);
    assert_eq!(snapshot.elapsed_ms, 6_000);
    assert_eq!(snapshot.mic, ChannelStatus::Off);
    assert_eq!(
        snapshot.failure.expect("has a failure").kind,
        FailureKind::DeviceLost
    );
}

#[test]
fn a_failed_recorder_stops_to_idle_and_clears_the_failure() {
    let mut machine = recording();
    machine.fail(failure(), 2_000);
    machine.begin_stop(3_000).expect("acknowledges");
    let snapshot = machine.snapshot(3_000, EXTRAS);
    assert_eq!(snapshot.state, RecorderState::Idle);
    assert_eq!(snapshot.failure, None);
}

#[test]
fn a_failed_recorder_can_start_again() {
    let mut machine = recording();
    machine.fail(failure(), 2_000);
    machine.start(KEY, live(BOTH), 9_000).expect("retries");
    let snapshot = machine.snapshot(10_000, EXTRAS);
    assert_eq!(snapshot.state, RecorderState::Recording);
    assert_eq!(snapshot.failure, None);
    assert_eq!(snapshot.elapsed_ms, 2_000);
}

#[test]
fn a_retry_for_another_meeting_starts_the_clock_at_zero() {
    let mut machine = recording();
    machine.fail(failure(), 2_000);
    machine
        .start("northwind-review-2026-12-01", live(BOTH), 9_000)
        .expect("starts");
    assert_eq!(machine.snapshot(10_000, EXTRAS).elapsed_ms, 1_000);
}

#[test]
fn losing_one_channel_keeps_recording_and_losing_the_last_one_reports_it() {
    let mut machine = Machine::new();
    machine.start(KEY, live(BOTH), 0).expect("starts");
    let notice = failure();
    let is_any_left = machine.lose_channel(
        super::Channel::Mic,
        ChannelStatus::Unavailable,
        notice.clone(),
    );
    assert!(is_any_left);
    let snapshot = machine.snapshot(1, EXTRAS);
    assert_eq!(snapshot.mic, ChannelStatus::Unavailable);
    assert_eq!(snapshot.system, ChannelStatus::Capturing);
    assert_eq!(snapshot.notice, Some(notice.clone()));
    let is_any_left =
        machine.lose_channel(super::Channel::System, ChannelStatus::Unavailable, notice);
    assert!(!is_any_left);
}

#[test]
fn a_failed_recorder_can_ask_for_consent_again() {
    let mut machine = recording();
    machine.fail(failure(), 2_000);
    machine.begin_consent(KEY).expect("asks again");
    assert_eq!(machine.state(), RecorderState::Consenting);
    assert_eq!(machine.snapshot(2_000, EXTRAS).failure, None);
}

#[test]
fn every_transition_that_does_not_exist_is_refused_and_changes_nothing() {
    let mut idle = Machine::new();
    assert!(idle.pause(0).is_err());
    assert!(idle.resume(live(BOTH), 0).is_err());
    assert!(idle.begin_stop(0).is_err());
    assert!(idle.finish_stop().is_err());

    let mut running = recording();
    assert!(running.start(KEY, live(BOTH), 0).is_err());
    assert!(running.begin_consent(KEY).is_err());
    assert!(running.resume(live(BOTH), 0).is_err());
    assert!(running.finish_stop().is_err());
    assert_eq!(running.state(), RecorderState::Recording);

    let mut paused = recording();
    paused.pause(2_000).expect("pauses");
    assert!(paused.pause(3_000).is_err());
    assert!(paused.start(KEY, live(BOTH), 3_000).is_err());
    assert_eq!(paused.state(), RecorderState::Paused);

    let mut stopping = recording();
    stopping.begin_stop(2_000).expect("begins to stop");
    assert!(stopping.pause(3_000).is_err());
    assert!(stopping.resume(live(BOTH), 3_000).is_err());
    assert!(stopping.begin_stop(3_000).is_err());
    assert!(stopping.start(KEY, live(BOTH), 3_000).is_err());
    assert!(stopping.begin_consent(KEY).is_err());
    assert_eq!(stopping.state(), RecorderState::Stopping);

    let mut consenting = Machine::new();
    consenting.begin_consent(KEY).expect("asks");
    assert!(consenting.pause(0).is_err());
    assert!(consenting.resume(live(BOTH), 0).is_err());
    assert!(consenting.finish_stop().is_err());
    assert!(consenting.begin_consent(KEY).is_err());
}

#[test]
fn a_partial_start_keeps_its_notice_until_the_recorder_pauses() {
    let mut machine = Machine::new();
    let notice = Failure {
        kind: FailureKind::PermissionDenied,
        message: "Goodboy cannot hear the call.".to_string(),
        pane: Some(super::SettingsPane::ScreenRecording),
    };
    machine
        .start(
            KEY,
            Live {
                channels: MIC_ONLY,
                notice: Some(notice.clone()),
            },
            0,
        )
        .expect("starts");
    assert_eq!(machine.snapshot(0, EXTRAS).notice, Some(notice));
    machine.pause(1).expect("pauses");
    assert_eq!(machine.snapshot(1, EXTRAS).notice, None);
}

#[test]
fn every_change_raises_the_revision() {
    let mut machine = Machine::new();
    let mut seen = vec![machine.snapshot(0, EXTRAS).revision];
    machine.begin_consent(KEY).expect("asks");
    seen.push(machine.snapshot(0, EXTRAS).revision);
    machine.start(KEY, live(BOTH), 0).expect("starts");
    seen.push(machine.snapshot(0, EXTRAS).revision);
    machine.pause(1).expect("pauses");
    seen.push(machine.snapshot(1, EXTRAS).revision);
    machine.resume(live(BOTH), 2).expect("resumes");
    seen.push(machine.snapshot(2, EXTRAS).revision);
    machine.begin_stop(3).expect("stops");
    seen.push(machine.snapshot(3, EXTRAS).revision);
    machine.finish_stop().expect("finishes");
    seen.push(machine.snapshot(3, EXTRAS).revision);
    assert!(seen.windows(2).all(|pair| pair[0] < pair[1]));
}

#[test]
fn a_clock_that_moves_back_never_makes_the_elapsed_time_negative() {
    let mut machine = Machine::new();
    machine.start(KEY, live(BOTH), 10_000).expect("starts");
    assert_eq!(machine.snapshot(5_000, EXTRAS).elapsed_ms, 0);
}

#[test]
fn the_snapshot_wire_shape_is_camel_case_with_kebab_states() {
    let mut machine = Machine::new();
    machine.start(KEY, live(MIC_ONLY), 0).expect("starts");
    assert_wire_value(
        &machine.snapshot(2_500, EXTRAS),
        serde_json::json!({
            "state": "recording",
            "revision": 1,
            "meetingKey": KEY,
            "elapsedMs": 2500,
            "mic": "capturing",
            "system": "denied",
            "failure": null,
            "notice": null,
            "hasHeardCall": false,
            "engine": "ready",
            "segmentCount": 0,
            "isCaptureAvailable": true,
        }),
    );
}

#[test]
fn the_call_is_heard_once_while_recording_and_forgotten_after_a_stop() {
    let mut machine = Machine::new();
    assert!(!machine.note_call_heard());
    machine.start(KEY, live(BOTH), 0).expect("starts");
    assert!(!machine.snapshot(0, EXTRAS).has_heard_call);
    assert!(machine.note_call_heard());
    assert!(!machine.note_call_heard());
    assert!(machine.snapshot(0, EXTRAS).has_heard_call);
    machine.pause(1_000).expect("pauses");
    machine.begin_stop(2_000).expect("stops");
    assert!(!machine.snapshot(2_000, EXTRAS).has_heard_call);
}

#[test]
fn a_failure_forgets_that_the_call_was_heard() {
    let mut machine = Machine::new();
    machine.start(KEY, live(BOTH), 0).expect("starts");
    assert!(machine.note_call_heard());
    machine.fail(
        Failure {
            kind: FailureKind::CaptureFailed,
            message: "gone".to_string(),
            pane: None,
        },
        1_000,
    );
    assert!(!machine.snapshot(1_000, EXTRAS).has_heard_call);
}

#[test]
fn the_failure_wire_shape_carries_the_settings_pane() {
    assert_wire_value(
        &Failure {
            kind: FailureKind::PermissionDenied,
            message: "Goodboy cannot use the microphone.".to_string(),
            pane: Some(super::SettingsPane::ScreenRecording),
        },
        serde_json::json!({
            "kind": "permission-denied",
            "message": "Goodboy cannot use the microphone.",
            "pane": "screenRecording",
        }),
    );
}
