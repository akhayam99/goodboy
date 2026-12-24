use serde::Deserialize;
use tauri::{Manager, Webview};

use super::live::{self, AnswerCall};
use crate::browser::commands::check_owner;
use crate::util::MessageError;

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct ActAnswerArgs {
    tab_id: String,
    session_id: String,
    ask_id: String,
    is_allowed: bool,
}

#[tauri::command]
pub async fn browser_act_answer(webview: Webview, args: ActAnswerArgs) -> Result<(), MessageError> {
    check_owner(&webview, &args.tab_id)?;
    let app = webview.app_handle().clone();
    tauri::async_runtime::spawn_blocking(move || {
        live::answer(
            &app,
            AnswerCall {
                tab_id: &args.tab_id,
                session_id: &args.session_id,
                ask_id: &args.ask_id,
                is_allowed: args.is_allowed,
            },
        )
    })
    .await
    .map_err(|error| MessageError::Failed(error.to_string()))?
}
