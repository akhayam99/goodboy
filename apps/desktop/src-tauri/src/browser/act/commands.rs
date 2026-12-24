use serde::Deserialize;
use tauri::{Manager, Runtime, Webview};

use super::live::{self, AnswerCall};
use crate::browser::commands::{check_owner, owned_tab};
use crate::browser::lend::{announce_lend, TabLend};
use crate::browser::reason::{self, ACT_UNSUPPORTED, NOT_LENT_NOW, OTHER_SESSION};
use crate::browser::registry::BrowserRegistry;
use crate::platform::web_act;
use crate::util::MessageError;

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct LetActArgs {
    tab_id: String,
    session_id: String,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct ActAnswerArgs {
    tab_id: String,
    session_id: String,
    ask_id: String,
    is_allowed: bool,
}

pub(crate) fn let_act<R: Runtime>(
    caller: &Webview<R>,
    tab_id: &str,
    session_id: &str,
) -> Result<TabLend, MessageError> {
    owned_tab(caller, tab_id)?;
    if !web_act::is_supported() {
        return Err(reason::refused(ACT_UNSUPPORTED));
    }
    let app = caller.app_handle();
    let registry = app.state::<BrowserRegistry>();
    let facts = registry
        .facts(tab_id)
        .ok_or_else(|| reason::failed(reason::TAB_GONE))?;
    if facts.session_id != session_id {
        return Err(reason::refused(OTHER_SESSION));
    }
    let update = registry
        .update_lend(tab_id, |lend| {
            lend.act.can_act = true;
        })
        .ok_or_else(|| reason::refused(NOT_LENT_NOW))?;
    announce_lend(app, &update.window_label, &update.lend);
    Ok(update.lend)
}

#[tauri::command]
pub async fn browser_tab_let_act(
    webview: Webview,
    args: LetActArgs,
) -> Result<TabLend, MessageError> {
    let_act(&webview, &args.tab_id, &args.session_id)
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
