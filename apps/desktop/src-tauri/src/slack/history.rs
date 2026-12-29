use tauri::State;

use super::desk::SlackDesk;
use super::line::Line;
use super::{
    map_message, person_line, slack_call, Pager, SlackCallSpec, SlackError, SlackMessage,
    SlackMessageRaw, SlackTokenCache, PAGE_LEN,
};

pub(super) struct HistoryPage {
    pub messages: Vec<SlackMessageRaw>,
    pub next: Option<String>,
}

pub(super) async fn history_page(
    line: &Line,
    channel: &str,
    limit: u32,
    cursor: Option<&str>,
) -> Result<HistoryPage, SlackError> {
    let spec = SlackCallSpec::History {
        channel,
        limit,
        cursor,
    };
    let envelope = line.send(slack_call(&line.base, &spec)).await?;
    let mut messages: Vec<SlackMessageRaw> = Vec::new();
    let next = Pager::new().absorb(&envelope, "messages", &mut messages)?;
    Ok(HistoryPage { messages, next })
}

#[tauri::command]
pub async fn slack_list_channel_messages(
    workspace_id: String,
    channel_id: String,
    cache: State<'_, SlackTokenCache>,
    desk: State<'_, SlackDesk>,
) -> Result<Vec<SlackMessage>, SlackError> {
    let line = person_line(&workspace_id, None, &cache, &desk)?;
    let page = history_page(&line, &channel_id, PAGE_LEN, None).await?;
    Ok(page.messages.into_iter().map(map_message).collect())
}
