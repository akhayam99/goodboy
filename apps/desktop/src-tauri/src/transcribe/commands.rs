use tauri::State;

use super::engine::is_language_code;
use super::model::ModelSnapshot;
use super::Transcribe;
use crate::util::MessageError;

#[tauri::command(async)]
pub(crate) fn transcribe_model_status(transcribe: State<'_, Transcribe>) -> ModelSnapshot {
    transcribe.model().snapshot()
}

#[tauri::command(async)]
pub(crate) fn transcribe_model_retry(transcribe: State<'_, Transcribe>) -> ModelSnapshot {
    transcribe.model().begin()
}

#[tauri::command(async)]
pub(crate) fn transcribe_model_cancel(transcribe: State<'_, Transcribe>) -> ModelSnapshot {
    transcribe.model().cancel()
}

#[tauri::command(async)]
pub(crate) fn transcribe_language(transcribe: State<'_, Transcribe>) -> String {
    transcribe.engine().language()
}

#[tauri::command(async)]
pub(crate) fn transcribe_set_language(
    transcribe: State<'_, Transcribe>,
    language: String,
) -> Result<String, MessageError> {
    if !is_language_code(&language) {
        return Err(MessageError::Refused(
            "a language is auto or a two letter code such as it or en".to_string(),
        ));
    }
    transcribe.engine().set_language(&language);
    Ok(language)
}
