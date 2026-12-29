use super::line::Line;
use super::{slack_call, Pager, SlackCallSpec, SlackError, SlackMessageRaw};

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
