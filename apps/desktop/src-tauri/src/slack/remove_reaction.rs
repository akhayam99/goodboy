use tauri::State;

use super::desk::SlackDesk;
use super::line::Line;
use super::{person_line, slack_call, write_outcome, SlackCallSpec, SlackError, SlackTokenCache};

async fn remove_reaction(
    line: &Line,
    channel: &str,
    message_ts: &str,
    name: &str,
) -> Result<(), SlackError> {
    let spec = SlackCallSpec::RemoveReaction {
        channel,
        message_ts,
        name,
    };
    line.send(slack_call(&line.base, &spec))
        .await
        .map_err(write_outcome::error_of_write)?;
    Ok(())
}

#[tauri::command]
pub async fn slack_remove_reaction(
    workspace_id: String,
    channel_id: String,
    message_ts: String,
    name: String,
    cache: State<'_, SlackTokenCache>,
    desk: State<'_, SlackDesk>,
) -> Result<(), SlackError> {
    let line = person_line(&workspace_id, None, &cache, &desk)?;
    remove_reaction(&line, &channel_id, &message_ts, &name).await
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::integrations::http::test_support::{http_response, serve_sequence};
    use crate::slack::testing::still_line;

    #[tokio::test]
    async fn a_reaction_is_taken_off_by_message_and_name() {
        let answer = http_response("200 OK", &[], r#"{"ok":true}"#);
        let (base, requests) = serve_sequence(vec![answer]).await;

        remove_reaction(&still_line(&base), "C1", "1700000000.000100", "eyes")
            .await
            .expect("taken off");

        let request = requests.await.expect("asked").remove(0);
        assert!(request.starts_with("POST /reactions.remove"));
        assert!(request.contains(r#""timestamp":"1700000000.000100""#));
    }

    #[tokio::test]
    async fn a_reaction_that_is_not_there_is_a_clear_no() {
        let answer = http_response("200 OK", &[], r#"{"ok":false,"error":"no_reaction"}"#);
        let (base, _requests) = serve_sequence(vec![answer]).await;

        let error = remove_reaction(&still_line(&base), "C1", "1.0", "eyes")
            .await
            .expect_err("nothing to take off");

        assert_eq!(error.kind(), "api");
        assert!(error.to_string().contains("no_reaction"));
    }
}
