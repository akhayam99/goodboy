use std::sync::Arc;

use serde::Serialize;
use tauri::State;

use super::desk::SlackDesk;
use super::line::Line;
use super::{
    map_connection, reject_bot_token, slack_call, Rights, SlackAuthTestRaw, SlackCallSpec,
    SlackConnection, SlackError, SlackTokenCache, PROVIDER,
};
use crate::integration_credentials;

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SlackTokenProof {
    pub connection: SlackConnection,
    pub scopes: Option<Vec<String>>,
}

pub(super) async fn token_proof(line: &Line) -> Result<SlackTokenProof, SlackError> {
    line.take_place("auth.test").await?;
    let call = slack_call(&line.base, &SlackCallSpec::AuthTest);
    let answer = line.answer(&call).await?;
    let raw: SlackAuthTestRaw = serde_json::from_value(answer.envelope)
        .map_err(|error| SlackError::InvalidShape(error.to_string()))?;
    let connection = map_connection(raw)?;
    let rights = Rights::of_scopes(answer.scopes.as_deref());
    line.pace().learn(&line.token, &connection, rights);
    Ok(SlackTokenProof {
        connection,
        scopes: answer.scopes,
    })
}

#[tauri::command]
pub async fn slack_token_proof(
    credential_id: String,
    user_token: Option<String>,
    cache: State<'_, SlackTokenCache>,
    desk: State<'_, SlackDesk>,
) -> Result<SlackTokenProof, SlackError> {
    let user_token =
        integration_credentials::secret_to_verify(PROVIDER, &credential_id, user_token, cache.0)?;
    reject_bot_token(&user_token)?;
    token_proof(&Line::of_person(user_token, Arc::clone(&desk.pace))).await
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::integrations::failure::HostFailureKind;
    use crate::integrations::stub_host::{answer, StubHost};
    use crate::slack::testing::still_line;

    #[tokio::test]
    async fn the_proof_reads_the_rights_from_the_header_of_slack() {
        let mut test = answer(
            "/auth.test",
            200,
            r#"{"ok":true,"team":"Harborline","team_id":"T1","user":"robin","user_id":"U1"}"#,
        );
        test.headers = &[(
            "x-oauth-scopes",
            "channels:read,channels:history, users:read",
        )];
        let host = StubHost::start(vec![test]).await;

        let proof = token_proof(&still_line(&host.base)).await.unwrap();

        assert_eq!(proof.connection.team_name, "Harborline");
        assert_eq!(proof.scopes.unwrap().len(), 3);
    }

    #[tokio::test]
    async fn a_dead_token_is_refused_and_a_silent_header_is_unknown() {
        let host = StubHost::start(vec![answer(
            "/auth.test",
            200,
            r#"{"ok":false,"error":"token_revoked"}"#,
        )])
        .await;
        let refused = token_proof(&still_line(&host.base)).await.unwrap_err();
        assert_eq!(
            refused.failure().map(|failure| failure.kind),
            Some(HostFailureKind::BadCredentials)
        );

        let host = StubHost::start(vec![answer(
            "/auth.test",
            200,
            r#"{"ok":true,"team":"Harborline","team_id":"T1","user":"robin","user_id":"U1"}"#,
        )])
        .await;
        assert_eq!(
            token_proof(&still_line(&host.base)).await.unwrap().scopes,
            None
        );
    }
}
