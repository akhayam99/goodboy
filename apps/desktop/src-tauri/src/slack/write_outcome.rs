use super::SlackError;

const REFUSALS: [&str; 60] = [
    "access_denied",
    "accesslimited",
    "already_reacted",
    "app_access_restricted",
    "as_user_not_supported",
    "attachment_payload_limit_exceeded",
    "bad_timestamp",
    "cannot_reply_to_message",
    "deprecated_endpoint",
    "duplicate_channel_not_found",
    "duplicate_message_not_found",
    "ekm_access_denied",
    "enterprise_is_restricted",
    "external_channel_migrating",
    "invalid_arg_name",
    "invalid_arguments",
    "invalid_array_arg",
    "invalid_blocks",
    "invalid_blocks_format",
    "invalid_charset",
    "invalid_form_data",
    "invalid_metadata_format",
    "invalid_metadata_schema",
    "invalid_name",
    "invalid_post_type",
    "is_archived",
    "markdown_text_conflict",
    "message_limit_exceeded",
    "messages_tab_disabled",
    "metadata_must_be_sent_from_app",
    "metadata_too_large",
    "method_deprecated",
    "missing_argument",
    "missing_post_type",
    "msg_blocks_too_long",
    "msg_too_long",
    "no_access",
    "no_item_specified",
    "no_permission",
    "no_reaction",
    "no_text",
    "not_in_channel",
    "not_reactable",
    "org_login_required",
    "posting_to_channel_denied",
    "restricted_action",
    "restricted_action_non_threadable_channel",
    "restricted_action_read_only_channel",
    "restricted_action_thread_locked",
    "restricted_action_thread_only_channel",
    "send_on_behalf_not_allowed",
    "slack_connect_file_link_sharing_blocked",
    "team_access_not_granted",
    "team_added_to_org",
    "team_not_found",
    "thread_locked",
    "too_many_attachments",
    "too_many_emoji",
    "too_many_reactions",
    "two_factor_setup_required",
];

fn is_refusal(error: &SlackError) -> bool {
    match error {
        SlackError::Auth(_)
        | SlackError::NoRight(_)
        | SlackError::RateLimited(_)
        | SlackError::NotFound(_)
        | SlackError::NoToken(_)
        | SlackError::NotNoted(_)
        | SlackError::Unneeded
        | SlackError::Credential(_)
        | SlackError::Secret(_) => true,
        SlackError::Api(detail) => {
            let token = detail.split(':').next().unwrap_or_default();
            REFUSALS.contains(&token)
        }
        SlackError::Http { .. }
        | SlackError::Timeout(_)
        | SlackError::Blocked { .. }
        | SlackError::InvalidShape(_)
        | SlackError::Unconfirmed(_) => false,
    }
}

pub(super) fn error_of_write(error: SlackError) -> SlackError {
    if is_refusal(&error) || matches!(error, SlackError::Blocked { .. }) {
        return error;
    }
    SlackError::Unconfirmed(error.to_string())
}

#[cfg(test)]
mod tests {
    use super::super::testing::still_line;
    use super::super::{add_reaction, post_reply, Post};
    use super::*;
    use crate::integrations::http::test_support::{
        http_response, serve_once, silent_server, within_bound,
    };

    const POST: Post<'static> = Post {
        channel: "C1",
        thread_ts: Some("1700000000.000100"),
        text: "On it",
        signature: None,
    };

    async fn post_against(response: String) -> SlackError {
        let base = serve_once(response).await;
        post_reply(&still_line(&base), POST)
            .await
            .expect_err("the post must not succeed")
    }

    fn envelope(error: &str) -> String {
        http_response(
            "200 OK",
            &[],
            &format!(r#"{{"ok":false,"error":"{error}"}}"#),
        )
    }

    #[tokio::test]
    async fn a_clear_no_from_slack_keeps_its_own_kind() {
        for (word, kind) in [
            ("channel_not_found", "not_found"),
            ("not_in_channel", "api"),
            ("is_archived", "api"),
            ("msg_too_long", "api"),
            ("invalid_auth", "auth"),
            ("token_revoked", "auth"),
            ("not_allowed_token_type", "auth"),
            ("missing_scope", "scope"),
            ("no_permission", "api"),
            ("accesslimited", "api"),
            ("team_added_to_org", "api"),
            ("ratelimited", "rate_limited"),
        ] {
            assert_eq!(post_against(envelope(word)).await.kind(), kind, "{word}");
        }
        let limited = http_response("429 Too Many Requests", &[("Retry-After", "30")], "");
        assert_eq!(post_against(limited).await.kind(), "rate_limited");
    }

    #[tokio::test]
    async fn a_no_that_is_not_of_slack_is_not_about_the_key() {
        for status in ["401 Unauthorized", "403 Forbidden"] {
            for (body, kind) in [
                ("<html>Blocked by the network</html>", "blocked"),
                (r#"{"message":"sign in first"}"#, "blocked"),
                (r#"{"error":"sign in first"}"#, "blocked"),
                ("", "blocked"),
                (r#"{"ok":false,"error":"invalid_auth"}"#, "auth"),
                (r#"{"ok":false,"error":"missing_scope"}"#, "scope"),
            ] {
                let error = post_against(http_response(status, &[], body)).await;
                assert_eq!(error.kind(), kind, "{status} {body}");
            }
        }
    }

    #[tokio::test]
    async fn an_answer_that_leaves_doubt_is_unconfirmed() {
        for word in [
            "fatal_error",
            "internal_error",
            "service_unavailable",
            "request_timeout",
            "a_word_nobody_wrote_down",
        ] {
            assert_eq!(
                post_against(envelope(word)).await.kind(),
                "unconfirmed",
                "{word}"
            );
        }
        for response in [
            http_response("500 Internal Server Error", &[], "oops"),
            http_response("503 Service Unavailable", &[], ""),
            http_response("200 OK", &[], "not json"),
            "HTTP/1.1 200 OK\r\nContent-Length: 90\r\n\r\ncut".to_string(),
        ] {
            assert_eq!(post_against(response).await.kind(), "unconfirmed");
        }
    }

    #[tokio::test]
    async fn a_write_with_no_answer_in_time_is_unconfirmed() {
        let server = silent_server();
        let line = still_line(&server.base);
        let (reply, reaction) = within_bound(async {
            tokio::join!(
                post_reply(&line, POST),
                add_reaction(&line, "C1", "1.0", "eyes"),
            )
        })
        .await;
        let wire = serde_json::to_value(reply.expect_err("silent")).expect("wire");
        assert_eq!(wire["kind"], "unconfirmed");
        assert_eq!(reaction.expect_err("silent").kind(), "unconfirmed");
    }
}
