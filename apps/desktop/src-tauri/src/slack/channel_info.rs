use serde::Serialize;
use tauri::State;

use super::desk::SlackDesk;
use super::line::Line;
use super::{person_line, slack_call, SlackCallSpec, SlackChannelRaw, SlackError, SlackTokenCache};

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "lowercase")]
pub enum SlackChannelKind {
    Public,
    Private,
    Direct,
    Group,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SlackChannelInfo {
    pub id: String,
    pub name: String,
    pub kind: SlackChannelKind,
    pub last_read: Option<String>,
}

pub(super) fn kind_of(raw: &SlackChannelRaw) -> Option<SlackChannelKind> {
    if raw.is_im == Some(true) {
        return Some(SlackChannelKind::Direct);
    }
    if raw.is_mpim == Some(true) {
        return Some(SlackChannelKind::Group);
    }
    raw.is_private.map(|is_private| match is_private {
        true => SlackChannelKind::Private,
        false => SlackChannelKind::Public,
    })
}

pub(crate) async fn channel_info(
    line: &Line,
    channel: &str,
) -> Result<SlackChannelInfo, SlackError> {
    let call = slack_call(&line.base, &SlackCallSpec::ChannelInfo { channel });
    let envelope = line.send(call).await?;
    let raw: SlackChannelRaw =
        serde_json::from_value(envelope.get("channel").cloned().unwrap_or_default())
            .map_err(|error| SlackError::InvalidShape(error.to_string()))?;
    let kind = kind_of(&raw).ok_or_else(|| {
        SlackError::InvalidShape("slack did not say if this channel is public".to_string())
    })?;
    Ok(SlackChannelInfo {
        id: raw.id.unwrap_or_else(|| channel.to_string()),
        name: raw.name.unwrap_or_default(),
        kind,
        last_read: raw.last_read,
    })
}

#[tauri::command]
pub async fn slack_channel_info(
    workspace_id: String,
    channel_id: String,
    cache: State<'_, SlackTokenCache>,
    desk: State<'_, SlackDesk>,
) -> Result<SlackChannelInfo, SlackError> {
    let line = person_line(&workspace_id, None, &cache, &desk)?;
    channel_info(&line, &channel_id).await
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::integrations::http::test_support::{http_response, serve_once};
    use crate::slack::testing::still_line;
    use crate::util::wire_shape::assert_wire_value;

    async fn info_of(channel: &str) -> Result<SlackChannelInfo, SlackError> {
        let body = format!(r#"{{"ok":true,"channel":{channel}}}"#);
        let base = serve_once(http_response("200 OK", &[], &body)).await;
        channel_info(&still_line(&base), "C1").await
    }

    #[tokio::test]
    async fn slack_says_what_a_channel_is_and_how_far_i_read() {
        for (channel, kind) in [
            (
                r#"{"id":"C1","is_private":false}"#,
                SlackChannelKind::Public,
            ),
            (
                r#"{"id":"C1","is_private":true}"#,
                SlackChannelKind::Private,
            ),
            (r#"{"id":"D1","is_im":true}"#, SlackChannelKind::Direct),
            (
                r#"{"id":"G1","is_mpim":true,"is_private":true}"#,
                SlackChannelKind::Group,
            ),
        ] {
            assert_eq!(info_of(channel).await.expect("an answer").kind, kind);
        }
        let info = info_of(
            r#"{"id":"C1","name":"ledger-core","is_private":false,"last_read":"1700000000.000100"}"#,
        )
        .await
        .expect("an answer");
        assert_wire_value(
            &info,
            serde_json::json!({
                "id": "C1",
                "name": "ledger-core",
                "kind": "public",
                "lastRead": "1700000000.000100"
            }),
        );
    }

    #[tokio::test]
    async fn an_answer_that_does_not_say_public_or_private_is_an_error() {
        let error = info_of(r#"{"id":"C1","name":"ledger-core"}"#)
            .await
            .expect_err("unknown is not public");
        assert_eq!(error.kind(), "shape");
    }
}
