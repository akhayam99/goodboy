use std::sync::Arc;

use tauri::{State, Window};

use super::error::VoiceError;
use super::session::{Captures, StartParams};
use super::types::StartedCapture;

fn check_window(caller: &str, claimed: &str) -> Result<(), VoiceError> {
    if caller != claimed {
        return Err(VoiceError::WrongWindow);
    }
    Ok(())
}

async fn blocking<T, Work>(captures: &Arc<Captures>, work: Work) -> Result<T, VoiceError>
where
    T: Send + 'static,
    Work: FnOnce(Arc<Captures>) -> Result<T, VoiceError> + Send + 'static,
{
    let captures = Arc::clone(captures);
    tauri::async_runtime::spawn_blocking(move || work(captures))
        .await
        .map_err(|error| VoiceError::Failed(error.to_string()))?
}

#[tauri::command]
pub(crate) async fn voice_capture_start(
    captures: State<'_, Arc<Captures>>,
    window: Window,
    window_label: String,
    language: String,
) -> Result<StartedCapture, VoiceError> {
    check_window(window.label(), &window_label)?;
    blocking(&captures, move |captures| {
        captures
            .start(StartParams {
                window_label: &window_label,
                language: &language,
            })
            .map(|capture_id| StartedCapture { capture_id })
    })
    .await
}

#[tauri::command]
pub(crate) async fn voice_capture_stop(
    captures: State<'_, Arc<Captures>>,
    capture_id: String,
) -> Result<(), VoiceError> {
    let pending = blocking(&captures, move |captures| captures.stop(&capture_id)).await?;
    tauri::async_runtime::spawn_blocking(move || pending.run());
    Ok(())
}

#[tauri::command]
pub(crate) async fn voice_capture_cancel(
    captures: State<'_, Arc<Captures>>,
    capture_id: String,
) -> Result<(), VoiceError> {
    blocking(&captures, move |captures| {
        captures.cancel(&capture_id);
        Ok(())
    })
    .await
}

#[cfg(test)]
mod tests {
    use super::check_window;
    use crate::voice::error::VoiceError;

    #[test]
    fn a_window_can_only_name_itself() {
        assert_eq!(check_window("main", "main"), Ok(()));
        assert_eq!(check_window("win-2", "main"), Err(VoiceError::WrongWindow));
    }
}
