use serde_json::Value;
use tauri::State;

use super::find_reply::{find_reply, slack_time, ReplySearch};
use super::{get_thread, post_reply, read_token, SlackError, SlackTokenCache, API_BASE};

const UNCONFIRMED: &str = "It may have been sent. Do not send it again. Tell the person.";

pub(crate) struct AgentReply {
    pub channel: String,
    pub thread_ts: String,
    pub text: String,
    pub signature: Option<String>,
}

async fn newest_time(base: &str, token: &str, reply: &AgentReply) -> Option<String> {
    let messages = get_thread(base, token, &reply.channel, &reply.thread_ts)
        .await
        .ok()?;
    messages
        .into_iter()
        .map(|message| message.ts)
        .filter(|ts| slack_time(ts).is_some())
        .max_by_key(|ts| slack_time(ts))
}

fn encoded(message: impl serde::Serialize) -> Result<Value, SlackError> {
    serde_json::to_value(message).map_err(|error| SlackError::InvalidShape(error.to_string()))
}

async fn post_once(base: &str, token: &str, reply: &AgentReply) -> Result<Value, SlackError> {
    let since = newest_time(base, token, reply).await;
    let posted = post_reply(
        base,
        token,
        &reply.channel,
        &reply.thread_ts,
        &reply.text,
        reply.signature.as_deref(),
    )
    .await;
    match posted {
        Ok(message) => return encoded(message),
        Err(SlackError::Unconfirmed(_)) => {}
        Err(error) => return Err(error),
    }
    if let Some(since_ts) = since {
        let signed = reply
            .signature
            .as_ref()
            .map(|signature| format!("{}\n{signature}", reply.text));
        let texts: Vec<String> = std::iter::once(reply.text.clone()).chain(signed).collect();
        let search = ReplySearch {
            channel: &reply.channel,
            thread_ts: &reply.thread_ts,
            since_ts: &since_ts,
            texts: &texts,
        };
        if let Ok(Some(message)) = find_reply(base, token, search).await {
            return encoded(message);
        }
    }
    Ok(serde_json::json!({ "status": "unconfirmed", "message": UNCONFIRMED }))
}

pub(crate) async fn post_agent_reply(
    workspace_id: &str,
    project_id: Option<&str>,
    reply: AgentReply,
    cache: State<'_, SlackTokenCache>,
) -> Result<Value, SlackError> {
    let token = read_token(workspace_id, project_id, &cache)?;
    post_once(API_BASE, &token, &reply).await
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::integrations::http::test_support::{http_response, serve_sequence};

    fn ok(body: &str) -> String {
        http_response("200 OK", &[], body)
    }

    fn thread(messages: &str) -> String {
        ok(&format!(r#"{{"ok":true,"messages":[{messages}]}}"#))
    }

    const ROOT: &str = r#"{"user":"U1","ts":"1700000000.000100","text":"Is it fixed?"}"#;
    const EARLIER: &str = r#"{"user":"UME","ts":"1700000001.000100","text":"Fixed &amp; live"}"#;
    const MINE: &str = r#"{"user":"UME","ts":"1700000009.000300","text":"Fixed &amp; live"}"#;
    const ME: &str = r#"{"ok":true,"user_id":"UME"}"#;

    async fn answer_to(responses: Vec<String>) -> (Result<Value, SlackError>, usize) {
        let count = responses.len();
        let (base, requests) = serve_sequence(responses).await;
        let reply = AgentReply {
            channel: "C1".to_string(),
            thread_ts: "1700000000.000100".to_string(),
            text: "Fixed & live".to_string(),
            signature: Some("Written with Goodboy".to_string()),
        };
        let answer = post_once(&base, "xoxp-mock", &reply).await;
        let requests = requests.await.expect("every answer was asked for");
        assert_eq!(requests.len(), count);
        let posts = requests
            .iter()
            .filter(|request| request.starts_with("POST /chat.postMessage"))
            .count();
        (answer, posts)
    }

    fn server_error() -> String {
        http_response("500 Internal Server Error", &[], "oops")
    }

    #[tokio::test]
    async fn a_lost_answer_with_the_message_there_says_sent() {
        let (answer, posts) = answer_to(vec![
            thread(ROOT),
            server_error(),
            ok(ME),
            thread(&format!("{ROOT},{MINE}")),
        ])
        .await;
        assert_eq!(answer.expect("sent")["ts"], "1700000009.000300");
        assert_eq!(posts, 1);
    }

    #[tokio::test]
    async fn a_lost_answer_with_no_message_tells_the_agent_not_to_repeat_it() {
        let before = format!("{ROOT},{EARLIER}");
        let (answer, posts) = answer_to(vec![
            thread(&before),
            server_error(),
            ok(ME),
            thread(&before),
        ])
        .await;
        assert_eq!(
            answer.expect("a result, not an error")["message"],
            UNCONFIRMED
        );
        assert_eq!(posts, 1);
    }

    #[tokio::test]
    async fn a_thread_nobody_can_read_still_gets_the_reply_and_the_doubt() {
        let (answer, posts) = answer_to(vec![server_error(), server_error()]).await;
        assert_eq!(answer.expect("a result")["status"], "unconfirmed");
        assert_eq!(posts, 1);
    }

    #[tokio::test]
    async fn a_clear_no_stays_an_error_for_the_agent() {
        let (answer, posts) = answer_to(vec![
            thread(ROOT),
            ok(r#"{"ok":false,"error":"not_in_channel"}"#),
        ])
        .await;
        assert_eq!(answer.expect_err("refused").kind(), "api");
        assert_eq!(posts, 1);
    }
}
