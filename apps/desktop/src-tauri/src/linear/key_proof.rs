use serde::{Deserialize, Serialize};
use tauri::State;

use super::{graphql_at, LinearError, LinearTokenCache, LinearViewer, API_URL, PROVIDER};
use crate::integration_credentials;

const PROOF_QUERY: &str = r#"
query KeyProof($filter: IssueFilter) {
  viewer { id name email organization { urlKey name } }
  issues(filter: $filter, first: 3) { nodes { identifier title } }
}
"#;

#[derive(Debug, Serialize, Deserialize, PartialEq, Eq)]
pub struct LinearProofIssue {
    pub identifier: String,
    pub title: String,
}

#[derive(Debug, Deserialize)]
struct Nodes {
    nodes: Vec<LinearProofIssue>,
}

#[derive(Debug, Deserialize)]
struct ProofResponse {
    viewer: LinearViewer,
    issues: Nodes,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct LinearKeyProof {
    pub viewer: LinearViewer,
    pub issues: Vec<LinearProofIssue>,
}

async fn key_proof(url: &str, token: &str) -> Result<LinearKeyProof, LinearError> {
    let filter = serde_json::json!({
        "assignee": { "isMe": { "eq": true } },
        "state": { "type": { "nin": ["completed", "canceled"] } }
    });
    let found: ProofResponse = graphql_at(
        url,
        token,
        PROOF_QUERY,
        Some(serde_json::json!({ "filter": filter })),
    )
    .await?;
    Ok(LinearKeyProof {
        viewer: found.viewer,
        issues: found.issues.nodes,
    })
}

#[tauri::command]
pub async fn linear_key_proof(
    credential_id: String,
    token: Option<String>,
    cache: State<'_, LinearTokenCache>,
) -> Result<LinearKeyProof, LinearError> {
    let token =
        integration_credentials::secret_to_verify(PROVIDER, &credential_id, token, cache.0)?;
    key_proof(API_URL, &token).await
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::integrations::failure::HostFailureKind;
    use crate::integrations::stub_host::{answer, StubHost};

    #[tokio::test]
    async fn the_proof_of_a_key_says_who_it_is_and_shows_three_issues() {
        let host = StubHost::start(vec![answer(
            "/graphql",
            200,
            r#"{"data":{"viewer":{"id":"u1","name":"Robin Hale","email":"robin@harborline.dev","organization":{"urlKey":"harborline","name":"Harborline"}},"issues":{"nodes":[{"identifier":"HBL-412","title":"Retried webhooks post a second credit"}]}}}"#,
        )])
        .await;

        let proof = key_proof(&format!("{}/graphql", host.base), "stand-in")
            .await
            .unwrap();

        assert_eq!(proof.viewer.name, "Robin Hale");
        assert_eq!(proof.issues[0].identifier, "HBL-412");
    }

    #[tokio::test]
    async fn a_dead_key_is_refused() {
        let host = StubHost::start(vec![answer(
            "/graphql",
            401,
            r#"{"errors":[{"message":"Authentication required"}]}"#,
        )])
        .await;

        let refused = key_proof(&format!("{}/graphql", host.base), "stand-in")
            .await
            .unwrap_err();

        assert_eq!(
            refused.failure().map(|failure| failure.kind),
            Some(HostFailureKind::BadCredentials)
        );
    }
}
