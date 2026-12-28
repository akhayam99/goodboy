use tauri::{State, Window};

use super::core::Said;
use super::voices::VoiceStatus;
use super::{ReplyStatus, VoiceReply};
use crate::util::MessageError;

fn check_window(caller: &str, claimed: &str) -> Result<(), MessageError> {
    if caller != claimed {
        return Err(MessageError::Refused(
            "a window speaks and stops only its own reply".to_string(),
        ));
    }
    Ok(())
}

#[tauri::command(async)]
pub(crate) fn voice_reply_status(reply: State<'_, VoiceReply>) -> ReplyStatus {
    reply.status()
}

#[tauri::command(async)]
pub(crate) fn voice_reply_speak(
    reply: State<'_, VoiceReply>,
    window: Window,
    window_label: String,
    reply_id: String,
    language: String,
    text: String,
    is_ask: bool,
) -> Result<(), MessageError> {
    check_window(window.label(), &window_label)?;
    reply.speak(Said {
        window_label,
        reply_id,
        language,
        text,
        is_ask,
    })
}

#[tauri::command(async)]
pub(crate) fn voice_reply_stop(
    reply: State<'_, VoiceReply>,
    window: Window,
    window_label: String,
) -> Result<(), MessageError> {
    check_window(window.label(), &window_label)?;
    reply.stop(&window_label);
    Ok(())
}

#[tauri::command(async)]
pub(crate) fn voice_reply_model_download(
    reply: State<'_, VoiceReply>,
    languages: Vec<String>,
) -> Result<Vec<VoiceStatus>, MessageError> {
    reply.download(&languages)
}

#[tauri::command(async)]
pub(crate) fn voice_reply_model_cancel(
    reply: State<'_, VoiceReply>,
) -> Result<Vec<VoiceStatus>, MessageError> {
    reply.cancel_downloads()
}

#[tauri::command(async)]
pub(crate) fn voice_reply_model_remove(
    reply: State<'_, VoiceReply>,
    language: String,
) -> Result<VoiceStatus, MessageError> {
    reply.remove(&language)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_window_cannot_speak_or_stop_for_another_window() {
        assert!(check_window("main", "main").is_ok());
        assert!(matches!(
            check_window("main", "second"),
            Err(MessageError::Refused(_))
        ));
    }
}
