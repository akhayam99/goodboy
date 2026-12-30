use tauri::State;

use super::desk::SlackDesk;
use super::history::history_page;
use super::line::Line;
use super::same_text::is_same_text;
use super::{
    get_thread, map_message, person_line, SlackError, SlackMessage, SlackTokenCache, PAGE_LEN, TALK,
};

pub(super) struct ReplySearch<'a> {
    pub channel: &'a str,
    pub thread_ts: &'a str,
    pub since_ts: &'a str,
    pub texts: &'a [String],
}

fn slack_time(ts: &str) -> Option<(u64, u64)> {
    let (seconds, fraction) = ts.split_once('.')?;
    Some((seconds.parse().ok()?, fraction.parse().ok()?))
}

fn is_after(ts: &str, since_ts: &str) -> bool {
    match (slack_time(ts), slack_time(since_ts)) {
        (Some(at), Some(since)) => at > since,
        _ => false,
    }
}

async fn messages_of(
    line: &Line,
    channel: &str,
    thread_ts: &str,
) -> Result<Vec<SlackMessage>, SlackError> {
    if thread_ts != TALK {
        return get_thread(line, channel, thread_ts).await;
    }
    let page = history_page(line, channel, PAGE_LEN, None).await?;
    Ok(page.messages.into_iter().map(map_message).collect())
}

pub(super) async fn find_reply(
    line: &Line,
    search: ReplySearch<'_>,
) -> Result<Option<SlackMessage>, SlackError> {
    let me = line.person().await?.user_id;
    let messages = messages_of(line, search.channel, search.thread_ts).await?;
    Ok(messages.into_iter().find(|message| {
        message.user_id.as_deref() == Some(me.as_str())
            && is_after(&message.ts, search.since_ts)
            && search
                .texts
                .iter()
                .any(|text| is_same_text(text, &message.text))
    }))
}

#[tauri::command]
#[allow(clippy::too_many_arguments)]
pub async fn slack_has_reply(
    workspace_id: String,
    project_id: Option<String>,
    channel_id: String,
    thread_ts: String,
    since_ts: String,
    texts: Vec<String>,
    cache: State<'_, SlackTokenCache>,
    desk: State<'_, SlackDesk>,
) -> Result<bool, SlackError> {
    let line = person_line(&workspace_id, project_id.as_deref(), &cache, &desk)?;
    let search = ReplySearch {
        channel: &channel_id,
        thread_ts: &thread_ts,
        since_ts: &since_ts,
        texts: &texts,
    };
    Ok(find_reply(&line, search).await?.is_some())
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::integrations::http::test_support::{http_response, serve_sequence};
    use crate::slack::testing::still_line;

    const SINCE: &str = "1700000000.000200";

    fn ok(body: &str) -> String {
        http_response("200 OK", &[], body)
    }

    async fn found_in(messages: serde_json::Value) -> Option<SlackMessage> {
        found_by("1700000000.000100", messages).await.0
    }

    async fn found_by(
        thread_ts: &str,
        messages: serde_json::Value,
    ) -> (Option<SlackMessage>, String) {
        let thread = serde_json::json!({"ok": true, "messages": messages}).to_string();
        let (base, requests) =
            serve_sequence(vec![ok(r#"{"ok":true,"user_id":"UME"}"#), ok(&thread)]).await;
        let texts = [
            "Fixed & live, <@U1>: https://acme.test/run?a=1&b=2".to_string(),
            "Fixed & live, <@U1>: https://acme.test/run?a=1&b=2\n\n_Written by Goodboy_"
                .to_string(),
        ];
        let search = ReplySearch {
            channel: "C1",
            thread_ts,
            since_ts: SINCE,
            texts: &texts,
        };
        let found = find_reply(&still_line(&base), search).await.expect("read");
        let asked = requests.await.expect("requests").join("\n");
        (found, asked)
    }

    fn stored(user: &str, ts: &str, text: &str) -> serde_json::Value {
        serde_json::json!({"user": user, "ts": ts, "text": text})
    }

    const REWRITTEN: &str =
        "Fixed &amp; live, <@U1|robin>: <https://acme.test/run?a=1&amp;b=2>\n\n_Written by Goodboy_";

    #[tokio::test]
    async fn my_reply_is_found_with_the_footer_and_with_what_slack_rewrote() {
        let found = found_in(serde_json::json!([
            stored("U1", "1700000000.000100", "Is it fixed?"),
            stored("UME", "1700000009.000300", REWRITTEN),
        ]))
        .await;
        assert_eq!(
            found.map(|message| message.ts).as_deref(),
            Some("1700000009.000300")
        );
    }

    #[tokio::test]
    async fn the_same_words_of_someone_else_or_from_before_are_not_my_reply() {
        assert!(found_in(serde_json::json!([stored(
            "U1",
            "1700000009.000300",
            REWRITTEN
        )]))
        .await
        .is_none());
        assert!(
            found_in(serde_json::json!([stored("UME", SINCE, REWRITTEN)]))
                .await
                .is_none()
        );
    }

    #[tokio::test]
    async fn my_direct_message_is_looked_for_in_the_conversation() {
        let messages = serde_json::json!([stored("UME", "1700000009.000300", REWRITTEN)]);
        let (found, asked) = found_by(TALK, messages).await;

        assert!(found.is_some());
        assert!(asked.contains("conversations.history"));
        assert!(!asked.contains("conversations.replies"));
    }

    #[tokio::test]
    async fn a_reply_deleted_in_slack_is_not_found() {
        assert!(found_in(serde_json::json!([stored(
            "U1",
            "1700000000.000100",
            "Is it fixed?"
        )]))
        .await
        .is_none());
    }

    #[test]
    fn a_time_of_slack_compares_by_value() {
        assert!(is_after("1700000000.000201", SINCE));
        assert!(!is_after(SINCE, SINCE));
        assert!(!is_after("not a time", SINCE));
    }
}
