use tauri::State;

use super::capture_move::{MoveReceipt, MoveRequest};
use super::error::RecorderError;
use super::recorder::Recorder;
use super::state::RecorderSnapshot;
use super::transcript::Segment;

async fn blocking<T, Work>(recorder: &Recorder, work: Work) -> Result<T, RecorderError>
where
    T: Send + 'static,
    Work: FnOnce(Recorder) -> Result<T, RecorderError> + Send + 'static,
{
    let recorder = recorder.clone();
    tauri::async_runtime::spawn_blocking(move || work(recorder))
        .await
        .map_err(|error| RecorderError::Failed(error.to_string()))?
}

#[tauri::command(async)]
pub(crate) fn meeting_recorder_state(recorder: State<'_, Recorder>) -> RecorderSnapshot {
    recorder.state()
}

#[tauri::command(async)]
pub(crate) fn meeting_recorder_segments(
    recorder: State<'_, Recorder>,
    meeting_key: String,
) -> Result<Vec<Segment>, RecorderError> {
    recorder.segments(&meeting_key)
}

#[tauri::command]
pub(crate) async fn meeting_recorder_start(
    recorder: State<'_, Recorder>,
    meeting_key: String,
    has_consent: bool,
) -> Result<RecorderSnapshot, RecorderError> {
    blocking(&recorder, move |recorder| {
        recorder.start(&meeting_key, has_consent)
    })
    .await
}

#[tauri::command]
pub(crate) async fn meeting_recorder_pause(
    recorder: State<'_, Recorder>,
    meeting_key: String,
) -> Result<RecorderSnapshot, RecorderError> {
    blocking(&recorder, move |recorder| recorder.pause(&meeting_key)).await
}

#[tauri::command]
pub(crate) async fn meeting_recorder_set_mic(
    recorder: State<'_, Recorder>,
    meeting_key: String,
    is_paused: bool,
) -> Result<RecorderSnapshot, RecorderError> {
    blocking(&recorder, move |recorder| {
        recorder.set_mic(&meeting_key, is_paused)
    })
    .await
}

#[tauri::command]
pub(crate) async fn meeting_recorder_resume(
    recorder: State<'_, Recorder>,
    meeting_key: String,
) -> Result<RecorderSnapshot, RecorderError> {
    blocking(&recorder, move |recorder| recorder.resume(&meeting_key)).await
}

#[tauri::command]
pub(crate) async fn meeting_recorder_stop(
    recorder: State<'_, Recorder>,
    meeting_key: String,
) -> Result<RecorderSnapshot, RecorderError> {
    blocking(&recorder, move |recorder| recorder.stop(&meeting_key)).await
}

#[tauri::command]
pub(crate) async fn meeting_recorder_move_captures(
    recorder: State<'_, Recorder>,
    request: MoveRequest,
) -> Result<MoveReceipt, RecorderError> {
    blocking(&recorder, move |recorder| recorder.move_captures(&request)).await
}

#[tauri::command]
pub(crate) async fn meeting_recorder_undo_move(
    recorder: State<'_, Recorder>,
    receipt: MoveReceipt,
) -> Result<(), RecorderError> {
    blocking(&recorder, move |recorder| recorder.undo_move(&receipt)).await
}
