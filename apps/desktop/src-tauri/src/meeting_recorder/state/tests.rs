use super::{
    ChannelStatus, Channels, EngineStatus, Failure, FailureKind, Live, Machine, PauseCause,
    RecorderState, SnapshotExtras, KEEP_GOING_MS, LEAVE_GRACE_MS,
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
            "isMicPaused": false,
            "pauseCause": null,
            "leaveEndAt": null,
            "leftAt": null,
            "rejoinUntil": null,
            "keepGoingUntil": null,
        }),
    );
}

#[test]
fn a_paused_mic_is_in_the_snapshot_and_bumps_the_revision() {
    let mut machine = recording();
    let before = machine.snapshot(2_000, EXTRAS).revision;
    assert!(machine.set_mic_paused(true).expect("pauses the mic"));
    let snapshot = machine.snapshot(2_000, EXTRAS);
    assert!(snapshot.is_mic_paused);
    assert_eq!(snapshot.revision, before + 1);
    assert_eq!(snapshot.mic, ChannelStatus::Capturing);
}

#[test]
fn pausing_a_paused_mic_changes_nothing() {
    let mut machine = recording();
    machine.set_mic_paused(true).expect("pauses the mic");
    let revision = machine.snapshot(2_000, EXTRAS).revision;
    assert!(!machine.set_mic_paused(true).expect("pauses again"));
    assert_eq!(machine.snapshot(2_000, EXTRAS).revision, revision);
}

#[test]
fn the_mic_can_be_paused_while_recording_or_paused_and_nowhere_else() {
    let mut machine = Machine::new();
    assert!(machine.set_mic_paused(true).is_err());
    machine.begin_consent(KEY).expect("asks");
    assert!(machine.set_mic_paused(true).is_err());
    machine.start(KEY, live(BOTH), 0).expect("starts");
    assert!(machine.set_mic_paused(true).is_ok());
    machine.pause(1_000).expect("pauses");
    assert!(machine.set_mic_paused(false).expect("resumes the mic"));
    machine.resume(live(BOTH), 2_000).expect("resumes");
    machine.begin_stop(3_000).expect("stops");
    assert!(machine.set_mic_paused(true).is_err());
}

#[test]
fn a_paused_mic_survives_a_pause_a_leave_and_a_resume() {
    let mut machine = recording();
    machine.set_mic_paused(true).expect("pauses the mic");
    machine.pause(2_000).expect("pauses");
    assert!(machine.snapshot(2_500, EXTRAS).is_mic_paused);
    machine.resume(live(BOTH), 3_000).expect("resumes");
    machine.leave(true, 4_000).expect("leaves");
    assert!(machine.snapshot(4_500, EXTRAS).is_mic_paused);
    machine.resume(live(BOTH), 5_000).expect("rejoins");
    assert!(machine.snapshot(5_500, EXTRAS).is_mic_paused);
}

#[test]
fn a_new_capture_a_stop_and_a_failure_reset_the_paused_mic() {
    let mut machine = recording();
    machine.set_mic_paused(true).expect("pauses the mic");
    machine.fail(failure(), 2_000);
    assert!(!machine.snapshot(2_000, EXTRAS).is_mic_paused);
    machine.start(KEY, live(BOTH), 3_000).expect("retries");
    machine.set_mic_paused(true).expect("pauses the mic");
    machine.begin_stop(4_000).expect("stops");
    assert!(!machine.snapshot(4_000, EXTRAS).is_mic_paused);
    machine.finish_stop().expect("finishes");
    machine.start(KEY, live(BOTH), 5_000).expect("starts again");
    machine.set_mic_paused(true).expect("pauses the mic");
    machine.pause(6_000).expect("pauses");
    machine.start(KEY, live(BOTH), 7_000).expect_err("refused");
    assert!(machine.snapshot(6_000, EXTRAS).is_mic_paused);
}

#[test]
fn a_leave_wire_shape_carries_the_cause_and_the_deadline() {
    let mut machine = recording();
    machine.leave(true, 5_000).expect("leaves");
    assert_wire_value(
        &machine.snapshot(6_000, EXTRAS),
        serde_json::json!({
            "state": "paused",
            "revision": 2,
            "meetingKey": KEY,
            "elapsedMs": 4000,
            "mic": "off",
            "system": "off",
            "failure": null,
            "notice": null,
            "hasHeardCall": false,
            "engine": "ready",
            "segmentCount": 0,
            "isCaptureAvailable": true,
            "isMicPaused": false,
            "pauseCause": "left",
            "leaveEndAt": 125000,
            "leftAt": 5000,
            "rejoinUntil": 125000,
            "keepGoingUntil": null,
        }),
    );
}

#[test]
fn a_leave_pauses_with_the_cause_left_and_an_end_two_minutes_away() {
    let mut machine = recording();
    machine.leave(true, 5_000).expect("leaves");
    let snapshot = machine.snapshot(9_000, EXTRAS);
    assert_eq!(snapshot.state, RecorderState::Paused);
    assert_eq!(snapshot.pause_cause, Some(PauseCause::Left));
    assert_eq!(snapshot.leave_end_at, Some(5_000 + LEAVE_GRACE_MS));
    assert_eq!(snapshot.elapsed_ms, 4_000);
}

#[test]
fn a_pause_only_leave_has_no_end_and_a_pause_of_mine_has_the_cause_me() {
    let mut left = recording();
    left.leave(false, 5_000).expect("leaves");
    assert_eq!(left.snapshot(5_000, EXTRAS).leave_end_at, None);
    let mut mine = recording();
    mine.pause(5_000).expect("pauses");
    let snapshot = mine.snapshot(5_000, EXTRAS);
    assert_eq!(snapshot.pause_cause, Some(PauseCause::Me));
    assert_eq!(snapshot.leave_end_at, None);
}

#[test]
fn every_leave_holds_a_rejoin_bound_even_when_it_cannot_end() {
    let mut ends = recording();
    ends.leave(true, 5_000).expect("leaves");
    let mut pauses = recording();
    pauses.leave(false, 5_000).expect("leaves");
    for machine in [&ends, &pauses] {
        let snapshot = machine.snapshot(5_000, EXTRAS);
        assert_eq!(snapshot.left_at, Some(5_000));
        assert_eq!(snapshot.rejoin_until, Some(5_000 + LEAVE_GRACE_MS));
        assert!(machine.can_rejoin(5_000 + LEAVE_GRACE_MS));
        assert!(!machine.can_rejoin(5_000 + LEAVE_GRACE_MS + 1));
        assert!(!machine.is_lapsed_leave(5_000 + LEAVE_GRACE_MS));
        assert!(machine.is_lapsed_leave(5_000 + LEAVE_GRACE_MS + 1));
    }
    assert_eq!(pauses.snapshot(5_000, EXTRAS).leave_end_at, None);
}

#[test]
fn a_pause_of_mine_has_no_rejoin_bound_and_is_never_a_lapsed_leave() {
    let mut mine = recording();
    mine.pause(5_000).expect("pauses");
    let snapshot = mine.snapshot(5_000, EXTRAS);
    assert_eq!(snapshot.left_at, None);
    assert_eq!(snapshot.rejoin_until, None);
    assert!(!mine.can_rejoin(5_000));
    assert!(!mine.is_lapsed_leave(1_000_000_000));
}

#[test]
fn a_resume_and_a_stop_forget_the_rejoin_bound() {
    let mut machine = recording();
    machine.leave(true, 5_000).expect("leaves");
    machine.resume(live(BOTH), 6_000).expect("resumes");
    let snapshot = machine.snapshot(6_000, EXTRAS);
    assert_eq!(snapshot.left_at, None);
    assert_eq!(snapshot.rejoin_until, None);
    assert!(!machine.can_rejoin(6_000));
    machine.leave(true, 7_000).expect("leaves again");
    machine.begin_stop(8_000).expect("stops");
    assert_eq!(machine.snapshot(8_000, EXTRAS).rejoin_until, None);
}

#[test]
fn a_leave_is_refused_unless_recording() {
    let mut idle = Machine::new();
    assert!(idle.leave(true, 0).is_err());
    let mut paused = recording();
    paused.pause(2_000).expect("pauses");
    assert!(paused.leave(true, 3_000).is_err());
    assert_eq!(
        paused.snapshot(3_000, EXTRAS).pause_cause,
        Some(PauseCause::Me)
    );
}

#[test]
fn a_resume_clears_the_cause_and_the_end() {
    let mut machine = recording();
    machine.leave(true, 5_000).expect("leaves");
    machine.resume(live(BOTH), 6_000).expect("resumes");
    let snapshot = machine.snapshot(6_000, EXTRAS);
    assert_eq!(snapshot.pause_cause, None);
    assert_eq!(snapshot.leave_end_at, None);
    assert_eq!(snapshot.keep_going_until, None);
}

#[test]
fn keep_going_holds_ten_minutes_and_refuses_a_leave_inside_them() {
    let mut machine = recording();
    machine.keep_going(5_000).expect("keeps going");
    assert_eq!(
        machine.snapshot(5_000, EXTRAS).keep_going_until,
        Some(5_000 + KEEP_GOING_MS)
    );
    assert!(machine.leave(true, 5_000 + KEEP_GOING_MS - 1).is_err());
    machine
        .leave(true, 5_000 + KEEP_GOING_MS)
        .expect("leaves after the hold");
}

#[test]
fn keep_going_is_refused_unless_recording() {
    let mut machine = recording();
    machine.pause(2_000).expect("pauses");
    assert!(machine.keep_going(3_000).is_err());
}

#[test]
fn a_stop_a_failure_and_a_new_start_forget_the_hold_and_the_cause() {
    let mut machine = recording();
    machine.keep_going(1_500).expect("keeps going");
    machine.begin_stop(2_000).expect("stops");
    assert_eq!(machine.snapshot(2_000, EXTRAS).keep_going_until, None);
    machine.finish_stop().expect("finishes");
    let mut failed = recording();
    failed.leave(true, 2_000).expect("leaves");
    failed.fail(failure(), 3_000);
    let snapshot = failed.snapshot(3_000, EXTRAS);
    assert_eq!(snapshot.pause_cause, None);
    assert_eq!(snapshot.leave_end_at, None);
    failed.start(KEY, live(BOTH), 4_000).expect("retries");
    assert_eq!(failed.snapshot(4_000, EXTRAS).keep_going_until, None);
}

#[test]
fn a_retry_is_a_failed_machine_of_the_same_meeting() {
    let mut machine = recording();
    assert!(!machine.is_retry(KEY));
    machine.fail(failure(), 2_000);
    assert!(machine.is_retry(KEY));
    assert!(!machine.is_retry("northwind-review-2026-12-01"));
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
