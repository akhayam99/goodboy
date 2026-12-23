use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Mutex;

use serde::{Deserialize, Serialize};
use serde_json::Value;
use tauri::{AppHandle, Emitter, Manager, State};

use super::alerts::ArmedCall;
use super::alerts_runner::CallAlerts;
use super::alerts_window::{
    can_close_chip, hide_chip, is_chip_due, is_chip_wanted, is_indicator_needed,
    is_indicator_required, is_main_frontmost, is_reminder_in_front, resize_chip, show_chip,
    ChipAnchor, ChipDecision, DueParams, CHIP_LABEL,
};
use super::error::CalendarError;
use crate::meeting_recorder::state::RecorderState;
use crate::meeting_recorder::Recorder;
use crate::util::lock_or_recover;

pub(crate) const CHIP_VIEW_EVENT: &str = "calendar-chip-view";
pub(crate) const CHIP_ACTION_EVENT: &str = "calendar-chip-action";
const MAIN_WINDOW: &str = "main";
const MAX_VIEW_BYTES: usize = 64 * 1024;

#[derive(Debug, Clone, Default)]
pub(crate) struct Held {
    pub view: Option<Value>,
    pub decision: Option<ChipDecision>,
    pub dismissed: Option<String>,
    pub sent_can_close: Option<bool>,
    pub is_indicator_closed: bool,
}

const FAULT_KEY_PREFIX: &str = "error:";

fn is_fault_key(key: &str) -> bool {
    key.starts_with(FAULT_KEY_PREFIX)
}

#[derive(Debug, Clone, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct ChipFrame {
    pub view: Value,
    pub can_close: bool,
    pub is_decision_closed: bool,
}

#[derive(Default)]
pub(crate) struct ChipView {
    held: Mutex<Held>,
    is_header_shown: AtomicBool,
}

impl ChipView {
    pub(crate) fn set_header_shown(&self, is_shown: bool) {
        self.is_header_shown.store(is_shown, Ordering::SeqCst);
    }

    pub(crate) fn is_header_shown(&self) -> bool {
        self.is_header_shown.load(Ordering::SeqCst)
    }

    fn show(&self, view: Value, decision: Option<ChipDecision>) {
        let mut held = lock_or_recover(&self.held);
        let is_next_decision = match (&decision, &held.dismissed) {
            (Some(next), Some(dismissed)) => &next.key != dismissed,
            _ => false,
        };
        let is_fault_over =
            decision.is_none() && held.dismissed.as_deref().is_some_and(is_fault_key);
        if is_next_decision || is_fault_over {
            held.dismissed = None;
        }
        let is_new_decision = match (&decision, &held.dismissed) {
            (Some(next), dismissed) => dismissed.as_ref() != Some(&next.key),
            (None, _) => false,
        };
        if is_new_decision {
            held.is_indicator_closed = false;
        }
        held.view = Some(view);
        held.decision = decision;
    }

    fn clear(&self, is_capture_running: bool) {
        let mut held = lock_or_recover(&self.held);
        let dismissed = held
            .dismissed
            .take()
            .filter(|key| is_capture_running && !is_fault_key(key));
        let view = held.view.take().filter(|_| is_capture_running);
        *held = Held {
            view,
            dismissed,
            is_indicator_closed: held.is_indicator_closed && is_capture_running,
            ..Held::default()
        };
    }

    pub(crate) fn note_state(&self, state: RecorderState) {
        if is_indicator_required(state) {
            return;
        }
        lock_or_recover(&self.held).is_indicator_closed = false;
    }

    pub(crate) fn note_sent(&self, can_close: bool) {
        lock_or_recover(&self.held).sent_can_close = Some(can_close);
    }

    fn dismiss(&self, is_indicator: bool) {
        let mut held = lock_or_recover(&self.held);
        if let Some(decision) = held.decision.as_ref() {
            held.dismissed = Some(decision.key.clone());
        }
        if is_indicator {
            held.is_indicator_closed = true;
        }
    }

    pub(crate) fn held(&self) -> Held {
        lock_or_recover(&self.held).clone()
    }
}

pub(crate) fn is_header_in_front(is_header_shown: bool, is_main_frontmost: bool) -> bool {
    is_header_shown && is_main_frontmost
}

pub(crate) fn header_in_front(app: &AppHandle, chip: &ChipView) -> bool {
    is_header_in_front(chip.is_header_shown(), is_main_frontmost(app))
}

pub(crate) fn on_main_page_load<R: tauri::Runtime>(app: &AppHandle<R>) {
    if let Some(chip) = app.try_state::<ChipView>() {
        chip.set_header_shown(false);
    }
    if let Some(alerts) = app.try_state::<CallAlerts>() {
        alerts.wake_chip();
    }
}

pub(crate) fn is_held_due(held: &Held, state: RecorderState, is_main_frontmost: bool) -> bool {
    is_chip_due(DueParams {
        has_view: held.view.is_some(),
        decision: held.decision.as_ref(),
        dismissed: held.dismissed.as_deref(),
        state,
        is_main_frontmost,
        is_indicator_closed: held.is_indicator_closed,
    })
}

pub(crate) fn is_held_shown(
    held: &Held,
    state: RecorderState,
    is_header_front: bool,
    is_main_front: bool,
) -> bool {
    is_held_due(held, state, is_header_front)
        && !is_reminder_in_front(held.decision.as_ref(), is_main_front)
}

pub(crate) fn is_hide_allowed(state: RecorderState, is_main_frontmost: bool) -> bool {
    !is_chip_wanted(state, is_main_frontmost)
}

pub(crate) fn is_dismiss_allowed(held: &Held, state: RecorderState) -> bool {
    held.view.is_some() && can_close_chip(held.decision.as_ref(), state)
}

fn is_decision_closed(held: &Held) -> bool {
    held.decision
        .as_ref()
        .is_some_and(|decision| held.dismissed.as_deref() == Some(decision.key.as_str()))
}

fn has_pill_behind(view: Option<&Value>) -> bool {
    view.and_then(|view| view.get("pill"))
        .is_some_and(|pill| !pill.is_null())
}

pub(crate) fn is_decision_closed_alone(held: &Held, state: RecorderState) -> bool {
    let is_capturing = matches!(state, RecorderState::Recording | RecorderState::Paused);
    let can_close = held
        .decision
        .as_ref()
        .is_some_and(|decision| decision.can_close);
    is_capturing && can_close && !is_decision_closed(held) && has_pill_behind(held.view.as_ref())
}

pub(crate) fn frame_of(held: &Held, state: RecorderState) -> Option<ChipFrame> {
    let view = held.view.clone()?;
    let can_close = can_close_chip(held.decision.as_ref(), state);
    Some(ChipFrame {
        view,
        can_close,
        is_decision_closed: is_decision_closed(held),
    })
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(tag = "kind", rename_all = "kebab-case")]
pub(crate) enum ChipAction {
    Join,
    Hide,
    Joined {
        call: Value,
    },
    Transcribe,
    ModelRetry,
    ModelCancel,
    CloseCard,
    #[serde(rename_all = "camelCase")]
    Recorder {
        op: RecorderOp,
        meeting_key: String,
    },
    #[serde(rename_all = "camelCase")]
    OpenMeeting {
        meeting_key: String,
    },
    OpenSettings {
        pane: String,
    },
    #[serde(rename_all = "camelCase")]
    LeftCall {
        meeting_key: String,
        can_end: bool,
    },
    #[serde(rename_all = "camelCase")]
    BackInCall {
        meeting_key: String,
    },
    #[serde(rename_all = "camelCase")]
    KeepGoing {
        meeting_key: String,
    },
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "kebab-case")]
pub(crate) enum RecorderOp {
    Start,
    Pause,
    Resume,
    PauseMe,
    ResumeMe,
    Stop,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum Step {
    Op(RecorderOp),
    Left { can_end: bool },
    Back,
    Keep,
}

fn step_of(action: &ChipAction) -> Option<(Step, &str)> {
    match action {
        ChipAction::Recorder { op, meeting_key } => Some((Step::Op(*op), meeting_key)),
        ChipAction::LeftCall {
            meeting_key,
            can_end,
        } => Some((Step::Left { can_end: *can_end }, meeting_key)),
        ChipAction::BackInCall { meeting_key } => Some((Step::Back, meeting_key)),
        ChipAction::KeepGoing { meeting_key } => Some((Step::Keep, meeting_key)),
        _ => None,
    }
}

async fn run_recorder_step(
    recorder: &Recorder,
    step: Step,
    meeting_key: String,
) -> Result<(), CalendarError> {
    let recorder = recorder.clone();
    tauri::async_runtime::spawn_blocking(move || {
        let result = match step {
            Step::Op(RecorderOp::Start) => recorder.start(&meeting_key, true),
            Step::Op(RecorderOp::Pause) => recorder.pause(&meeting_key),
            Step::Op(RecorderOp::Resume) => recorder.resume(&meeting_key),
            Step::Op(RecorderOp::PauseMe) => recorder.set_mic(&meeting_key, true),
            Step::Op(RecorderOp::ResumeMe) => recorder.set_mic(&meeting_key, false),
            Step::Op(RecorderOp::Stop) => recorder.stop(&meeting_key),
            Step::Left { can_end } => recorder.leave(&meeting_key, can_end),
            Step::Back => recorder.rejoin(&meeting_key),
            Step::Keep => recorder.keep_going(&meeting_key),
        };
        result
            .map(|_| ())
            .map_err(|error| CalendarError::Failed(error.to_string()))
    })
    .await
    .map_err(|error| CalendarError::Failed(error.to_string()))?
}

pub(crate) fn checked_view(view: Value) -> Result<Value, CalendarError> {
    if !view.is_object() {
        return Err(CalendarError::Refused(
            "the call chip view is not an object".to_string(),
        ));
    }
    if view.to_string().len() > MAX_VIEW_BYTES {
        return Err(CalendarError::Refused(
            "the call chip view is too large".to_string(),
        ));
    }
    Ok(view)
}

fn failed(error: tauri::Error) -> CalendarError {
    CalendarError::Failed(error.to_string())
}

#[tauri::command]
pub async fn calendar_alerts_arm(
    alerts: State<'_, CallAlerts>,
    calls: Vec<ArmedCall>,
) -> Result<usize, CalendarError> {
    Ok(alerts.arm(calls))
}

fn sync_chip(app: &AppHandle, chip: &ChipView, state: RecorderState) -> Result<(), CalendarError> {
    chip.note_state(state);
    let held = chip.held();
    let is_frontmost = header_in_front(app, chip);
    if !is_held_shown(&held, state, is_frontmost, is_main_frontmost(app)) {
        return hide_chip(app);
    }
    let Some(frame) = frame_of(&held, state) else {
        return Ok(());
    };
    let can_close = frame.can_close;
    if show_chip(app)? {
        chip.note_sent(can_close);
        return Ok(());
    }
    app.emit_to(CHIP_LABEL, CHIP_VIEW_EVENT, frame)
        .map_err(failed)?;
    chip.note_sent(can_close);
    Ok(())
}

#[tauri::command]
pub async fn calendar_chip_show(
    app: AppHandle,
    chip: State<'_, ChipView>,
    recorder: State<'_, Recorder>,
    view: Value,
    decision: Option<ChipDecision>,
) -> Result<(), CalendarError> {
    let view = checked_view(view)?;
    chip.show(view, decision);
    sync_chip(&app, &chip, recorder.state().state)
}

#[tauri::command]
pub async fn calendar_chip_hide(
    app: AppHandle,
    chip: State<'_, ChipView>,
    recorder: State<'_, Recorder>,
) -> Result<(), CalendarError> {
    let state = recorder.state().state;
    if !is_hide_allowed(state, header_in_front(&app, &chip)) {
        return Ok(());
    }
    chip.clear(is_indicator_required(state));
    hide_chip(&app)
}

#[tauri::command]
pub async fn calendar_chip_dismiss(
    app: AppHandle,
    chip: State<'_, ChipView>,
    recorder: State<'_, Recorder>,
) -> Result<(), CalendarError> {
    let held = chip.held();
    let state = recorder.state().state;
    if !is_dismiss_allowed(&held, state) {
        return Ok(());
    }
    if is_decision_closed_alone(&held, state) {
        chip.dismiss(false);
        return sync_chip(&app, &chip, state);
    }
    chip.dismiss(is_indicator_needed(state, header_in_front(&app, &chip)));
    hide_chip(&app)
}

#[tauri::command]
pub async fn calendar_chip_view(
    chip: State<'_, ChipView>,
    recorder: State<'_, Recorder>,
) -> Result<Option<ChipFrame>, CalendarError> {
    let frame = frame_of(&chip.held(), recorder.state().state);
    if let Some(frame) = frame.as_ref() {
        chip.note_sent(frame.can_close);
    }
    Ok(frame)
}

#[tauri::command]
pub async fn calendar_chip_header(
    window: tauri::Window,
    chip: State<'_, ChipView>,
    alerts: State<'_, CallAlerts>,
    is_shown: bool,
) -> Result<(), CalendarError> {
    if window.label() != MAIN_WINDOW {
        return Ok(());
    }
    chip.set_header_shown(is_shown);
    alerts.wake_chip();
    Ok(())
}

#[tauri::command]
pub async fn calendar_chip_resize(
    app: AppHandle,
    width: f64,
    height: f64,
) -> Result<Option<ChipAnchor>, CalendarError> {
    resize_chip(&app, width, height)
}

#[tauri::command]
pub async fn calendar_chip_act(
    app: AppHandle,
    recorder: State<'_, Recorder>,
    action: ChipAction,
) -> Result<(), CalendarError> {
    if let Some((step, meeting_key)) = step_of(&action) {
        run_recorder_step(&recorder, step, meeting_key.to_string()).await?;
    }
    app.emit_to(MAIN_WINDOW, CHIP_ACTION_EVENT, action)
        .map_err(failed)
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn a_chip_action_reads_its_kind() {
        for (wire, action) in [
            (json!({ "kind": "join" }), ChipAction::Join),
            (json!({ "kind": "hide" }), ChipAction::Hide),
            (
                json!({ "kind": "joined", "call": { "id": "northwind-sync" } }),
                ChipAction::Joined {
                    call: json!({ "id": "northwind-sync" }),
                },
            ),
            (json!({ "kind": "transcribe" }), ChipAction::Transcribe),
            (json!({ "kind": "model-retry" }), ChipAction::ModelRetry),
            (json!({ "kind": "model-cancel" }), ChipAction::ModelCancel),
            (json!({ "kind": "close-card" }), ChipAction::CloseCard),
            (
                json!({ "kind": "recorder", "op": "pause", "meetingKey": "harborline-sync" }),
                ChipAction::Recorder {
                    op: RecorderOp::Pause,
                    meeting_key: "harborline-sync".to_string(),
                },
            ),
            (
                json!({ "kind": "recorder", "op": "pause-me", "meetingKey": "harborline-sync" }),
                ChipAction::Recorder {
                    op: RecorderOp::PauseMe,
                    meeting_key: "harborline-sync".to_string(),
                },
            ),
            (
                json!({ "kind": "recorder", "op": "resume-me", "meetingKey": "harborline-sync" }),
                ChipAction::Recorder {
                    op: RecorderOp::ResumeMe,
                    meeting_key: "harborline-sync".to_string(),
                },
            ),
            (
                json!({ "kind": "open-meeting", "meetingKey": "harborline-sync" }),
                ChipAction::OpenMeeting {
                    meeting_key: "harborline-sync".to_string(),
                },
            ),
            (
                json!({ "kind": "open-settings", "pane": "microphone" }),
                ChipAction::OpenSettings {
                    pane: "microphone".to_string(),
                },
            ),
            (
                json!({ "kind": "left-call", "meetingKey": "harborline-sync", "canEnd": true }),
                ChipAction::LeftCall {
                    meeting_key: "harborline-sync".to_string(),
                    can_end: true,
                },
            ),
            (
                json!({ "kind": "back-in-call", "meetingKey": "harborline-sync" }),
                ChipAction::BackInCall {
                    meeting_key: "harborline-sync".to_string(),
                },
            ),
            (
                json!({ "kind": "keep-going", "meetingKey": "harborline-sync" }),
                ChipAction::KeepGoing {
                    meeting_key: "harborline-sync".to_string(),
                },
            ),
        ] {
            assert_eq!(
                serde_json::from_value::<ChipAction>(wire.clone()).unwrap(),
                action
            );
            assert_eq!(serde_json::to_value(&action).unwrap(), wire);
        }
    }

    #[test]
    fn a_chip_action_refuses_an_unknown_kind() {
        assert!(serde_json::from_value::<ChipAction>(json!({ "kind": "merge" })).is_err());
        assert!(serde_json::from_value::<ChipAction>(json!({ "kind": "open" })).is_err());
        assert!(serde_json::from_value::<ChipAction>(
            json!({ "kind": "recorder", "op": "discard", "meetingKey": "acme" })
        )
        .is_err());
    }

    #[test]
    fn the_recorder_steps_name_their_meeting_and_the_rest_name_none() {
        let key = "harborline-sync".to_string();
        let keep = ChipAction::KeepGoing {
            meeting_key: key.clone(),
        };
        assert_eq!(step_of(&keep), Some((Step::Keep, "harborline-sync")));
        let back = ChipAction::BackInCall {
            meeting_key: key.clone(),
        };
        assert_eq!(step_of(&back), Some((Step::Back, "harborline-sync")));
        let left = ChipAction::LeftCall {
            meeting_key: key.clone(),
            can_end: false,
        };
        assert_eq!(
            step_of(&left),
            Some((Step::Left { can_end: false }, "harborline-sync"))
        );
        let stop = ChipAction::Recorder {
            op: RecorderOp::Stop,
            meeting_key: key,
        };
        assert_eq!(
            step_of(&stop),
            Some((Step::Op(RecorderOp::Stop), "harborline-sync"))
        );
        for op in [RecorderOp::PauseMe, RecorderOp::ResumeMe] {
            let mic = ChipAction::Recorder {
                op,
                meeting_key: "harborline-sync".to_string(),
            };
            assert_eq!(step_of(&mic), Some((Step::Op(op), "harborline-sync")));
        }
        assert_eq!(step_of(&ChipAction::Hide), None);
        assert_eq!(step_of(&ChipAction::Transcribe), None);
    }

    #[test]
    fn a_chip_action_needs_its_meeting_and_its_end_flag() {
        for wire in [
            json!({ "kind": "keep-going" }),
            json!({ "kind": "back-in-call" }),
            json!({ "kind": "left-call", "meetingKey": "harborline-sync" }),
        ] {
            assert!(serde_json::from_value::<ChipAction>(wire).is_err());
        }
    }

    #[test]
    fn a_chip_action_has_no_delete() {
        for kind in ["stop-and-delete", "delete", "discard"] {
            assert!(serde_json::from_value::<ChipAction>(
                json!({ "kind": kind, "meetingKey": "harborline-sync" })
            )
            .is_err());
        }
    }

    #[test]
    fn a_view_is_an_object_of_bounded_size() {
        assert!(checked_view(json!({ "kind": "soon" })).is_ok());
        assert!(matches!(
            checked_view(json!("soon")),
            Err(CalendarError::Refused(_))
        ));
        let large = json!({ "title": "a".repeat(MAX_VIEW_BYTES) });
        assert!(matches!(
            checked_view(large),
            Err(CalendarError::Refused(_))
        ));
    }

    fn decision(key: &str, can_close: bool) -> Option<ChipDecision> {
        Some(ChipDecision {
            key: key.to_string(),
            can_close,
            is_reminder: false,
        })
    }

    #[test]
    fn the_chip_view_keeps_only_the_latest() {
        let chip = ChipView::default();
        assert_eq!(chip.held().view, None);
        chip.show(json!({ "kind": "soon" }), None);
        chip.show(json!({ "kind": "in-call" }), None);
        assert_eq!(chip.held().view, Some(json!({ "kind": "in-call" })));
        chip.clear(false);
        assert_eq!(chip.held().view, None);
    }

    #[test]
    fn closing_a_decision_keeps_its_key_until_another_decision_comes() {
        let chip = ChipView::default();
        chip.show(
            json!({ "kind": "offered" }),
            decision("offered:acme-sync", true),
        );
        chip.dismiss(false);
        assert_eq!(chip.held().dismissed.as_deref(), Some("offered:acme-sync"));
        chip.show(
            json!({ "kind": "offered" }),
            decision("offered:acme-sync", true),
        );
        assert_eq!(chip.held().dismissed.as_deref(), Some("offered:acme-sync"));
        chip.show(
            json!({ "kind": "transcribing" }),
            decision("cut:acme-sync:1", true),
        );
        assert_eq!(chip.held().dismissed, None);
    }

    #[test]
    fn a_closed_decision_stays_closed_through_a_frame_with_no_decision() {
        let chip = ChipView::default();
        chip.show(
            json!({ "kind": "transcribing" }),
            decision("ended:acme-sync:900", true),
        );
        chip.dismiss(false);
        chip.show(json!({ "kind": "transcribing" }), None);
        assert_eq!(
            chip.held().dismissed.as_deref(),
            Some("ended:acme-sync:900")
        );
        chip.show(
            json!({ "kind": "transcribing" }),
            decision("ended:acme-sync:900", true),
        );
        assert!(!is_held_due(&chip.held(), RecorderState::Recording, true));
    }

    #[test]
    fn a_hide_while_a_capture_runs_keeps_the_closed_decision() {
        let chip = ChipView::default();
        chip.show(
            json!({ "kind": "transcribing" }),
            decision("ended:acme-sync:900", true),
        );
        chip.dismiss(false);
        chip.clear(true);
        assert_eq!(chip.held().decision, None);
        assert_eq!(
            chip.held().dismissed.as_deref(),
            Some("ended:acme-sync:900")
        );
        chip.clear(false);
        assert_eq!(chip.held().view, None);
        assert_eq!(chip.held().dismissed, None);
    }

    #[test]
    fn a_hide_while_a_capture_runs_keeps_the_indicator_for_when_the_header_goes() {
        let chip = ChipView::default();
        chip.show(
            json!({ "kind": "transcribing" }),
            decision("ended:northwind-sync:900", true),
        );
        chip.set_header_shown(true);
        chip.clear(true);
        assert!(!is_held_due(
            &chip.held(),
            RecorderState::Recording,
            is_header_in_front(chip.is_header_shown(), true)
        ));
        chip.set_header_shown(false);
        assert_indicator_kept(&chip);
        assert!(!is_held_due(&chip.held(), RecorderState::Idle, false));
    }

    #[test]
    fn a_closed_error_comes_back_when_the_fault_clears_and_returns() {
        let chip = ChipView::default();
        chip.show(
            json!({ "kind": "transcribing" }),
            decision("error:acme-sync:mic-only", true),
        );
        chip.dismiss(false);
        chip.show(json!({ "kind": "transcribing" }), None);
        assert_eq!(chip.held().dismissed, None);
        chip.show(
            json!({ "kind": "transcribing" }),
            decision("error:acme-sync:mic-only", true),
        );
        assert!(is_held_due(&chip.held(), RecorderState::Recording, true));
    }

    #[test]
    fn a_closed_error_stays_closed_while_the_same_fault_lasts() {
        let chip = ChipView::default();
        chip.show(
            json!({ "kind": "transcribing" }),
            decision("error:acme-sync:mic-only", true),
        );
        chip.dismiss(false);
        chip.show(
            json!({ "kind": "transcribing" }),
            decision("error:acme-sync:mic-only", true),
        );
        assert!(!is_held_due(&chip.held(), RecorderState::Recording, true));
    }

    #[test]
    fn a_hide_while_a_capture_runs_forgets_a_closed_error() {
        let chip = ChipView::default();
        chip.show(
            json!({ "kind": "transcribing" }),
            decision("error:acme-sync:call-only", true),
        );
        chip.dismiss(false);
        chip.clear(true);
        assert_eq!(chip.held().dismissed, None);
    }

    #[test]
    fn the_last_frame_sent_survives_a_new_view_and_is_forgotten_with_the_chip() {
        let chip = ChipView::default();
        assert_eq!(chip.held().sent_can_close, None);
        chip.show(
            json!({ "kind": "transcribing" }),
            decision("ended:acme:1", true),
        );
        chip.note_sent(true);
        chip.show(
            json!({ "kind": "transcribing" }),
            decision("ended:acme:1", false),
        );
        assert_eq!(chip.held().sent_can_close, Some(true));
        chip.clear(false);
        assert_eq!(chip.held().sent_can_close, None);
    }

    #[test]
    fn a_hide_is_refused_while_the_chip_is_wanted_and_allowed_otherwise() {
        assert!(!is_hide_allowed(RecorderState::Recording, false));
        assert!(!is_hide_allowed(RecorderState::Paused, false));
        assert!(!is_hide_allowed(RecorderState::Consenting, true));
        assert!(is_hide_allowed(RecorderState::Recording, true));
        assert!(is_hide_allowed(RecorderState::Idle, false));
    }

    #[test]
    fn a_running_transcript_can_be_closed_and_a_step_that_needs_an_answer_cannot() {
        let chip = ChipView::default();
        assert!(!is_dismiss_allowed(&chip.held(), RecorderState::Recording));
        chip.show(
            json!({ "kind": "transcribing" }),
            decision("ended:acme-sync:900", true),
        );
        let held = chip.held();
        assert!(is_dismiss_allowed(&held, RecorderState::Recording));
        assert!(is_dismiss_allowed(&held, RecorderState::Idle));
        assert!(!is_dismiss_allowed(&held, RecorderState::Consenting));
        chip.show(json!({ "kind": "transcribing" }), None);
        for (state, is_allowed) in [
            (RecorderState::Recording, true),
            (RecorderState::Paused, true),
            (RecorderState::Stopping, true),
            (RecorderState::Idle, false),
            (RecorderState::Consenting, false),
            (RecorderState::Failed, false),
        ] {
            assert_eq!(is_dismiss_allowed(&chip.held(), state), is_allowed);
        }
        chip.show(
            json!({ "kind": "transcribing" }),
            decision("cut:acme-sync:1000", false),
        );
        assert!(!is_dismiss_allowed(&chip.held(), RecorderState::Recording));
    }

    #[test]
    fn closing_a_view_without_a_decision_keeps_no_key() {
        let chip = ChipView::default();
        chip.show(json!({ "kind": "transcribing" }), None);
        chip.dismiss(false);
        assert_eq!(chip.held().dismissed, None);
        assert!(!chip.held().is_indicator_closed);
    }

    #[test]
    fn a_closed_indicator_stays_hidden_until_there_is_something_to_decide() {
        let chip = ChipView::default();
        chip.show(json!({ "kind": "transcribing" }), None);
        assert!(is_held_due(&chip.held(), RecorderState::Recording, false));
        chip.dismiss(true);
        assert!(!is_held_due(&chip.held(), RecorderState::Recording, false));
        chip.show(json!({ "kind": "transcribing" }), None);
        chip.note_state(RecorderState::Paused);
        assert!(!is_held_due(&chip.held(), RecorderState::Paused, false));
        chip.show(
            json!({ "kind": "transcribing" }),
            decision("ended:acme-sync:900", true),
        );
        assert!(is_held_due(&chip.held(), RecorderState::Recording, false));
        assert!(!chip.held().is_indicator_closed);
    }

    #[test]
    fn a_closed_decision_takes_the_indicator_with_it_and_the_same_one_stays_closed() {
        let chip = ChipView::default();
        chip.show(
            json!({ "kind": "transcribing" }),
            decision("ended:acme-sync:900", true),
        );
        chip.dismiss(true);
        chip.show(
            json!({ "kind": "transcribing" }),
            decision("ended:acme-sync:900", true),
        );
        assert!(!is_held_due(&chip.held(), RecorderState::Recording, false));
        chip.show(json!({ "kind": "transcribing" }), None);
        assert!(!is_held_due(&chip.held(), RecorderState::Recording, false));
    }

    #[test]
    fn a_closed_indicator_comes_back_with_a_new_transcript() {
        let chip = ChipView::default();
        chip.show(json!({ "kind": "transcribing" }), None);
        chip.dismiss(true);
        chip.note_state(RecorderState::Stopping);
        assert!(chip.held().is_indicator_closed);
        chip.note_state(RecorderState::Idle);
        assert!(!chip.held().is_indicator_closed);
        chip.show(json!({ "kind": "transcribing" }), None);
        assert!(is_held_due(&chip.held(), RecorderState::Recording, false));
    }

    #[test]
    fn a_hide_keeps_a_closed_indicator_closed_only_while_the_capture_runs() {
        let chip = ChipView::default();
        chip.show(json!({ "kind": "transcribing" }), None);
        chip.dismiss(true);
        chip.clear(true);
        assert!(chip.held().is_indicator_closed);
        chip.clear(false);
        assert!(!chip.held().is_indicator_closed);
    }

    #[test]
    fn a_decision_closed_with_goodboy_in_front_leaves_the_indicator_for_later() {
        let chip = ChipView::default();
        chip.show(
            json!({ "kind": "transcribing" }),
            decision("ended:acme-sync:900", true),
        );
        chip.dismiss(false);
        assert!(!is_held_due(&chip.held(), RecorderState::Recording, true));
        assert!(is_held_due(&chip.held(), RecorderState::Recording, false));
    }

    #[test]
    fn a_quiet_view_is_due_only_when_goodboy_is_not_in_front() {
        let chip = ChipView::default();
        chip.show(json!({ "kind": "transcribing" }), None);
        let held = chip.held();
        assert!(!is_held_due(&held, RecorderState::Recording, true));
        assert!(is_held_due(&held, RecorderState::Recording, false));
    }

    #[test]
    fn a_closed_decision_is_not_due_while_goodboy_is_open() {
        let chip = ChipView::default();
        chip.show(
            json!({ "kind": "offered" }),
            decision("offered:acme-sync", true),
        );
        assert!(is_held_due(&chip.held(), RecorderState::Idle, true));
        chip.dismiss(false);
        assert!(!is_held_due(&chip.held(), RecorderState::Idle, true));
    }

    #[test]
    fn a_frame_tells_the_window_whether_it_can_close() {
        let chip = ChipView::default();
        chip.show(
            json!({ "kind": "offered" }),
            decision("offered:acme-sync", true),
        );
        let frame = frame_of(&chip.held(), RecorderState::Idle).unwrap();
        assert_eq!(
            serde_json::to_value(&frame).unwrap(),
            json!({ "view": { "kind": "offered" }, "canClose": true, "isDecisionClosed": false })
        );
        let running = frame_of(&chip.held(), RecorderState::Recording).unwrap();
        assert!(running.can_close);
        let consenting = frame_of(&chip.held(), RecorderState::Consenting).unwrap();
        assert!(!consenting.can_close);
        chip.show(
            json!({ "kind": "notice" }),
            decision("notice:acme-sync", false),
        );
        assert!(
            !frame_of(&chip.held(), RecorderState::Idle)
                .unwrap()
                .can_close
        );
        chip.show(json!({ "kind": "transcribing" }), None);
        assert!(
            frame_of(&chip.held(), RecorderState::Recording)
                .unwrap()
                .can_close
        );
        assert!(
            !frame_of(&chip.held(), RecorderState::Idle)
                .unwrap()
                .can_close
        );
        chip.clear(false);
        assert_eq!(frame_of(&chip.held(), RecorderState::Idle), None);
    }

    fn card_over_pill() -> Value {
        json!({ "kind": "card", "pill": { "kind": "pill" } })
    }

    #[test]
    fn the_x_of_a_card_over_a_running_transcript_closes_only_the_card() {
        let chip = ChipView::default();
        chip.show(
            card_over_pill(),
            decision("error:harborline-sync:call-only", true),
        );
        let open = chip.held();
        assert!(is_decision_closed_alone(&open, RecorderState::Recording));
        assert!(is_decision_closed_alone(&open, RecorderState::Paused));
        assert!(
            !frame_of(&open, RecorderState::Recording)
                .unwrap()
                .is_decision_closed
        );
        chip.dismiss(false);
        let closed = chip.held();
        assert!(!closed.is_indicator_closed);
        assert!(is_held_due(&closed, RecorderState::Recording, false));
        let frame = frame_of(&closed, RecorderState::Recording).unwrap();
        assert!(frame.is_decision_closed);
        assert!(frame.can_close);
        assert!(!is_decision_closed_alone(&closed, RecorderState::Recording));
        chip.dismiss(true);
        assert!(!is_held_due(&chip.held(), RecorderState::Recording, false));
    }

    #[test]
    fn the_next_different_decision_shows_its_card_again() {
        let chip = ChipView::default();
        chip.show(
            card_over_pill(),
            decision("error:harborline-sync:call-only", true),
        );
        chip.dismiss(false);
        chip.show(card_over_pill(), decision("left:harborline-sync:900", true));
        let held = chip.held();
        assert!(
            !frame_of(&held, RecorderState::Paused)
                .unwrap()
                .is_decision_closed
        );
        assert!(is_decision_closed_alone(&held, RecorderState::Paused));
    }

    #[test]
    fn a_closed_fault_card_comes_back_when_the_fault_clears_and_returns() {
        let chip = ChipView::default();
        chip.show(
            card_over_pill(),
            decision("error:harborline-sync:mic-only", true),
        );
        chip.dismiss(false);
        chip.show(
            card_over_pill(),
            decision("error:harborline-sync:mic-only", true),
        );
        assert!(
            frame_of(&chip.held(), RecorderState::Recording)
                .unwrap()
                .is_decision_closed
        );
        chip.show(json!({ "kind": "pill" }), None);
        chip.show(
            card_over_pill(),
            decision("error:harborline-sync:mic-only", true),
        );
        assert!(
            !frame_of(&chip.held(), RecorderState::Recording)
                .unwrap()
                .is_decision_closed
        );
    }

    #[test]
    fn a_card_closes_whole_with_no_capture_no_pill_behind_it_or_no_x() {
        let chip = ChipView::default();
        chip.show(card_over_pill(), decision("saved:harborline-sync", true));
        for state in [
            RecorderState::Idle,
            RecorderState::Stopping,
            RecorderState::Consenting,
            RecorderState::Failed,
        ] {
            assert!(!is_decision_closed_alone(&chip.held(), state));
        }
        chip.show(
            json!({ "kind": "card", "pill": null }),
            decision("soon:900", true),
        );
        assert!(!is_decision_closed_alone(
            &chip.held(),
            RecorderState::Recording
        ));
        chip.show(card_over_pill(), decision("cut:harborline-sync:900", false));
        assert!(!is_decision_closed_alone(
            &chip.held(),
            RecorderState::Recording
        ));
        chip.show(json!({ "kind": "pill" }), None);
        assert!(!is_decision_closed_alone(
            &chip.held(),
            RecorderState::Recording
        ));
    }

    #[test]
    fn goodboy_counts_as_in_front_only_while_its_header_is_on_screen() {
        assert!(is_header_in_front(true, true));
        assert!(!is_header_in_front(false, true));
        assert!(!is_header_in_front(true, false));
        assert!(!ChipView::default().is_header_shown());
    }

    fn running_transcript() -> ChipView {
        let chip = ChipView::default();
        chip.show(
            json!({ "kind": "transcribing" }),
            decision("error:harborline-sync:mic-only", true),
        );
        chip
    }

    fn assert_indicator_kept(chip: &ChipView) {
        let in_front = is_header_in_front(chip.is_header_shown(), true);
        assert!(is_held_due(
            &chip.held(),
            RecorderState::Recording,
            in_front
        ));
        assert!(!is_hide_allowed(RecorderState::Recording, in_front));
        assert!(is_dismiss_allowed(&chip.held(), RecorderState::Recording));
        assert!(
            frame_of(&chip.held(), RecorderState::Recording)
                .unwrap()
                .can_close
        );
    }

    #[test]
    fn a_transcript_keeps_its_chip_on_the_launcher_with_goodboy_in_front() {
        let chip = running_transcript();
        chip.set_header_shown(true);
        chip.set_header_shown(false);
        assert_indicator_kept(&chip);
    }

    #[test]
    fn a_transcript_keeps_its_chip_on_the_boot_screen_after_a_reload() {
        let app = tauri::test::mock_app();
        app.manage(running_transcript());
        app.state::<ChipView>().set_header_shown(true);
        on_main_page_load(app.handle());
        assert_indicator_kept(&app.state::<ChipView>());
    }

    #[test]
    fn a_transcript_keeps_its_chip_on_a_route_with_no_header() {
        assert_indicator_kept(&running_transcript());
    }

    #[test]
    fn the_header_in_front_lets_a_running_transcript_stay_quiet() {
        let chip = ChipView::default();
        chip.show(json!({ "kind": "transcribing" }), None);
        chip.set_header_shown(true);
        let in_front = is_header_in_front(chip.is_header_shown(), true);
        assert!(!is_held_due(
            &chip.held(),
            RecorderState::Recording,
            in_front
        ));
        assert!(is_held_due(
            &chip.held(),
            RecorderState::Recording,
            is_header_in_front(false, true)
        ));
    }
}
