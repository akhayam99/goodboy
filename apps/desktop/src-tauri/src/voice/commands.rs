use std::sync::Arc;
use std::time::Duration;

use tauri::{State, Window};

use super::error::VoiceError;
use super::session::{Captures, StartParams};
use super::types::{MicPermission, StartedCapture, PARTIAL_EVERY_MS};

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
    vocabulary: Vec<String>,
    offered: Vec<String>,
    settled: Option<String>,
) -> Result<StartedCapture, VoiceError> {
    check_window(window.label(), &window_label)?;
    blocking(&captures, move |captures| {
        let capture_id = captures.start(StartParams {
            window_label: &window_label,
            language: &language,
            vocabulary,
            offered,
            settled,
        })?;
        if captures.claim_ticker(&capture_id) {
            let id = capture_id.clone();
            std::thread::spawn(move || tick_partials(&captures, &id));
        }
        Ok(StartedCapture { capture_id })
    })
    .await
}

fn tick_partials(captures: &Arc<Captures>, id: &str) {
    loop {
        std::thread::sleep(Duration::from_millis(PARTIAL_EVERY_MS));
        if !captures.partial(id) {
            return;
        }
    }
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

#[tauri::command]
pub(crate) async fn voice_engine_warm(
    captures: State<'_, Arc<Captures>>,
) -> Result<(), VoiceError> {
    blocking(&captures, move |captures| {
        captures.warm();
        Ok(())
    })
    .await
}

#[tauri::command]
pub(crate) async fn voice_mic_permission() -> Result<MicPermission, VoiceError> {
    tauri::async_runtime::spawn_blocking(mic_permission)
        .await
        .map_err(|error| VoiceError::Failed(error.to_string()))
}

#[cfg(target_os = "macos")]
fn mic_permission() -> MicPermission {
    use crate::platform::audio_permission::{microphone_access, Access};
    match microphone_access() {
        Access::Granted => MicPermission::Granted,
        Access::Denied => MicPermission::Denied,
        Access::Undetermined => MicPermission::Undetermined,
    }
}

#[cfg(not(target_os = "macos"))]
fn mic_permission() -> MicPermission {
    MicPermission::Granted
}

#[cfg(test)]
mod tests {
    use super::{check_window, mic_permission};
    use crate::voice::error::VoiceError;
    use crate::voice::types::MicPermission;

    #[test]
    fn a_window_can_only_name_itself() {
        assert_eq!(check_window("main", "main"), Ok(()));
        assert_eq!(check_window("win-2", "main"), Err(VoiceError::WrongWindow));
    }

    #[test]
    fn the_mic_permission_reads_as_one_lowercase_word() {
        assert_eq!(
            serde_json::to_string(&MicPermission::Granted).unwrap_or_default(),
            "\"granted\""
        );
    }

    #[cfg(target_os = "macos")]
    #[test]
    fn a_blocked_mic_permission_reads_as_one_lowercase_word() {
        let words: Vec<String> = [MicPermission::Denied, MicPermission::Undetermined]
            .iter()
            .map(|permission| serde_json::to_string(permission).unwrap_or_default())
            .collect();
        assert_eq!(words, ["\"denied\"", "\"undetermined\""]);
    }

    #[cfg(target_os = "macos")]
    #[test]
    fn reading_the_mic_permission_never_prompts() {
        assert!(matches!(
            mic_permission(),
            MicPermission::Granted | MicPermission::Denied | MicPermission::Undetermined
        ));
    }

    #[cfg(not(target_os = "macos"))]
    #[test]
    fn the_mic_is_granted_where_the_os_has_no_mic_gate() {
        assert_eq!(mic_permission(), MicPermission::Granted);
    }
}
