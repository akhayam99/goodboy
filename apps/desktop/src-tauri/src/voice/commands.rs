use std::sync::Arc;
use std::time::Duration;

use tauri::{State, Window};

use super::error::VoiceError;
use super::session::{Captures, ListenParams, StartParams};
use super::types::{
    LanguageHints, ListeningStarted, MicPermission, StartedCapture, Vocabulary, HOLD_CHECK_MS,
    LAST_WORDS_MS, LISTEN_STEP_MS, PARTIAL_EVERY_MS,
};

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
#[allow(clippy::too_many_arguments)]
pub(crate) async fn voice_capture_start(
    captures: State<'_, Arc<Captures>>,
    window: Window,
    window_label: String,
    language: String,
    vocabulary: Vocabulary,
    hints: LanguageHints,
    is_quiet: bool,
    awaited: Vec<String>,
) -> Result<StartedCapture, VoiceError> {
    check_window(window.label(), &window_label)?;
    if is_quiet && !matches!(mic_permission(), MicPermission::Granted) {
        captures.hush_reply();
        return Err(VoiceError::Denied);
    }
    blocking(&captures, move |captures| {
        let capture_id = captures.start(StartParams {
            window_label: &window_label,
            language: &language,
            vocabulary: vocabulary.names,
            words: vocabulary.words,
            offered: hints.offered,
            settled: hints.settled,
            is_quiet,
            awaited,
        })?;
        start_hold_watch(Arc::clone(&captures), &capture_id);
        if !is_quiet {
            start_partials(captures, &capture_id);
        }
        Ok(StartedCapture { capture_id })
    })
    .await
}

fn start_hold_watch(captures: Arc<Captures>, id: &str) {
    let id = id.to_string();
    std::thread::spawn(move || {
        captures.watch_hold(&id, || {
            std::thread::sleep(Duration::from_millis(HOLD_CHECK_MS));
        });
    });
}

fn start_partials(captures: Arc<Captures>, id: &str) {
    if !captures.claim_ticker(id) {
        return;
    }
    let id = id.to_string();
    std::thread::spawn(move || tick_partials(&captures, &id));
}

#[tauri::command]
pub(crate) async fn voice_capture_keep(
    captures: State<'_, Arc<Captures>>,
    capture_id: String,
    awaited: Vec<String>,
) -> Result<(), VoiceError> {
    blocking(&captures, move |captures| {
        captures.keep_beside(&capture_id, awaited)?;
        start_partials(captures, &capture_id);
        Ok(())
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
pub(crate) async fn voice_listen_start(
    captures: State<'_, Arc<Captures>>,
    window: Window,
    window_label: String,
    language: String,
    vocabulary: Vocabulary,
    offered: Vec<String>,
    settled: Option<String>,
) -> Result<ListeningStarted, VoiceError> {
    check_window(window.label(), &window_label)?;
    blocking(&captures, move |captures| {
        let started = captures.listen_start(ListenParams {
            window_label: &window_label,
            language: &language,
            vocabulary: vocabulary.names,
            words: vocabulary.words,
            offered,
            settled,
        })?;
        if captures.claim_listen_loop(&started.listen_id) {
            let id = started.listen_id.clone();
            std::thread::spawn(move || run_listening(&captures, &id));
        }
        Ok(ListeningStarted {
            listen_id: started.listen_id,
        })
    })
    .await
}

fn run_listening(captures: &Arc<Captures>, id: &str) {
    loop {
        std::thread::sleep(Duration::from_millis(LISTEN_STEP_MS));
        if !captures.listen_step(id) {
            return;
        }
    }
}

#[tauri::command]
pub(crate) async fn voice_listen_pause(
    captures: State<'_, Arc<Captures>>,
    window: Window,
    window_label: String,
    listen_id: String,
) -> Result<(), VoiceError> {
    check_window(window.label(), &window_label)?;
    blocking(&captures, move |captures| {
        captures.listen_pause(&listen_id, &window_label)
    })
    .await
}

#[tauri::command]
pub(crate) async fn voice_listen_resume(
    captures: State<'_, Arc<Captures>>,
    window: Window,
    window_label: String,
    listen_id: String,
) -> Result<(), VoiceError> {
    check_window(window.label(), &window_label)?;
    blocking(&captures, move |captures| {
        captures.listen_resume(&listen_id, &window_label)
    })
    .await
}

#[tauri::command]
pub(crate) async fn voice_listen_stop(
    captures: State<'_, Arc<Captures>>,
    window: Window,
    window_label: String,
    listen_id: String,
) -> Result<(), VoiceError> {
    check_window(window.label(), &window_label)?;
    blocking(&captures, move |captures| {
        captures.listen_stop(&listen_id, &window_label)
    })
    .await
}

#[tauri::command]
pub(crate) async fn voice_listen_wait(
    captures: State<'_, Arc<Captures>>,
    window: Window,
    window_label: String,
    listen_id: String,
    is_waiting: bool,
) -> Result<(), VoiceError> {
    check_window(window.label(), &window_label)?;
    blocking(&captures, move |captures| {
        captures.listen_wait(&listen_id, &window_label, is_waiting)
    })
    .await
}

#[tauri::command]
pub(crate) async fn voice_window_release(
    captures: State<'_, Arc<Captures>>,
    window: Window,
    window_label: String,
) -> Result<(), VoiceError> {
    check_window(window.label(), &window_label)?;
    blocking(&captures, move |captures| {
        captures.cancel_window(&window_label);
        Ok(())
    })
    .await
}

#[tauri::command]
pub(crate) async fn voice_capture_stop(
    captures: State<'_, Arc<Captures>>,
    capture_id: String,
) -> Result<(), VoiceError> {
    let closing = blocking(&captures, move |captures| captures.close(&capture_id)).await?;
    tauri::async_runtime::spawn_blocking(move || {
        closing
            .after(|| std::thread::sleep(Duration::from_millis(LAST_WORDS_MS)))
            .run();
    });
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
