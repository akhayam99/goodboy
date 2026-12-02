use std::sync::Mutex;

use serde::{Deserialize, Serialize};
use serde_json::Value;
use tauri::{AppHandle, Emitter, State};

use super::alerts::ArmedCall;
use super::alerts_runner::CallAlerts;
use super::alerts_window::{hide_chip, is_chip_wanted, resize_chip, show_chip, CHIP_LABEL};
use super::error::CalendarError;
use crate::meeting_recorder::Recorder;

pub(crate) const CHIP_VIEW_EVENT: &str = "calendar-chip-view";
pub(crate) const CHIP_ACTION_EVENT: &str = "calendar-chip-action";
const MAIN_WINDOW: &str = "main";
const MAX_VIEW_BYTES: usize = 64 * 1024;

#[derive(Default)]
pub(crate) struct ChipView(Mutex<Option<Value>>);

impl ChipView {
    fn set(&self, view: Option<Value>) {
        *self
            .0
            .lock()
            .unwrap_or_else(|poisoned| poisoned.into_inner()) = view;
    }

    fn get(&self) -> Option<Value> {
        self.0
            .lock()
            .unwrap_or_else(|poisoned| poisoned.into_inner())
            .clone()
    }
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(tag = "kind", rename_all = "kebab-case")]
pub(crate) enum ChipAction {
    Join,
    Snooze,
    Hide,
    Return,
    NotNow,
    Joined {
        call: Value,
    },
    Open {
        #[serde(rename = "rowKey")]
        row_key: String,
    },
    Transcribe,
    ModelRetry,
    ModelCancel,
    CloseSaved,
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

#[tauri::command]
pub async fn calendar_alerts_snooze(
    alerts: State<'_, CallAlerts>,
    event_id: String,
    at: i64,
) -> Result<bool, CalendarError> {
    Ok(alerts.snooze(&event_id, at))
}

#[tauri::command]
pub async fn calendar_chip_show(
    app: AppHandle,
    chip: State<'_, ChipView>,
    view: Value,
    height: f64,
) -> Result<(), CalendarError> {
    let view = checked_view(view)?;
    chip.set(Some(view.clone()));
    if show_chip(&app, height)? {
        return Ok(());
    }
    app.emit_to(CHIP_LABEL, CHIP_VIEW_EVENT, view)
        .map_err(failed)
}

#[tauri::command]
pub async fn calendar_chip_hide(
    app: AppHandle,
    chip: State<'_, ChipView>,
    recorder: State<'_, Recorder>,
) -> Result<(), CalendarError> {
    if is_chip_wanted(recorder.state().state) {
        return Ok(());
    }
    chip.set(None);
    hide_chip(&app)
}

#[tauri::command]
pub async fn calendar_chip_view(chip: State<'_, ChipView>) -> Result<Option<Value>, CalendarError> {
    Ok(chip.get())
}

#[tauri::command]
pub async fn calendar_chip_resize(app: AppHandle, height: f64) -> Result<(), CalendarError> {
    resize_chip(&app, height)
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
            (json!({ "kind": "snooze" }), ChipAction::Snooze),
            (json!({ "kind": "hide" }), ChipAction::Hide),
            (json!({ "kind": "return" }), ChipAction::Return),
            (json!({ "kind": "not-now" }), ChipAction::NotNow),
            (
                json!({ "kind": "joined", "call": { "id": "northwind-sync" } }),
                ChipAction::Joined {
                    call: json!({ "id": "northwind-sync" }),
                },
            ),
            (
                json!({ "kind": "open", "rowKey": "session-1" }),
                ChipAction::Open {
                    row_key: "session-1".to_string(),
                },
            ),
            (json!({ "kind": "transcribe" }), ChipAction::Transcribe),
            (json!({ "kind": "model-retry" }), ChipAction::ModelRetry),
            (json!({ "kind": "model-cancel" }), ChipAction::ModelCancel),
            (json!({ "kind": "close-saved" }), ChipAction::CloseSaved),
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

    #[test]
    fn the_chip_view_keeps_only_the_latest() {
        let chip = ChipView::default();
        assert_eq!(chip.get(), None);
        chip.set(Some(json!({ "kind": "soon" })));
        chip.set(Some(json!({ "kind": "in-call" })));
        assert_eq!(chip.get(), Some(json!({ "kind": "in-call" })));
        chip.set(None);
        assert_eq!(chip.get(), None);
    }
}
