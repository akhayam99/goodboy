use serde::{Deserialize, Serialize};
use tauri::State;

use super::{
    current_user_url, get_json, get_json_optional, map_user, map_workspace, workspace_url,
    BitbucketConnection, BitbucketError, BitbucketTokenCache, BitbucketUserRaw,
    BitbucketWorkspaceRaw, Credentials, API_BASE, PROVIDER,
};
use crate::integration_credentials;
use crate::util::percent_encode;

#[derive(Debug, Deserialize)]
struct RepoPage {
    #[serde(default)]
    size: Option<u64>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct BitbucketTokenProof {
    pub connection: BitbucketConnection,
    pub repo_count: Option<u64>,
    pub can_read_repos: bool,
}

async fn token_proof(
    base: &str,
    credentials: &Credentials<'_>,
    workspace: &str,
) -> Result<BitbucketTokenProof, BitbucketError> {
    let user: BitbucketUserRaw = get_json(credentials, &current_user_url(base)).await?;
    let found: Option<BitbucketWorkspaceRaw> =
        get_json_optional(credentials, &workspace_url(base, workspace)).await?;
    let Some(found) = found else {
        return Err(BitbucketError::NotFound(
            "no workspace answers to this name".to_string(),
        ));
    };
    let repos_url = format!(
        "{base}/repositories/{}?role=member&pagelen=1",
        percent_encode(workspace.trim().trim_matches('/'))
    );
    let (repo_count, can_read_repos) = match get_json::<RepoPage>(credentials, &repos_url).await {
        Ok(page) => (page.size, true),
        Err(BitbucketError::Forbidden(_)) => (None, false),
        Err(error) => return Err(error),
    };
    Ok(BitbucketTokenProof {
        connection: BitbucketConnection {
            user: map_user(user),
            workspace: map_workspace(found),
        },
        repo_count,
        can_read_repos,
    })
}

#[tauri::command]
pub async fn bitbucket_token_proof(
    credential_id: String,
    workspace_slug: String,
    email: String,
    api_token: Option<String>,
    cache: State<'_, BitbucketTokenCache>,
) -> Result<BitbucketTokenProof, BitbucketError> {
    let api_token =
        integration_credentials::secret_to_verify(PROVIDER, &credential_id, api_token, cache.0)?;
    let credentials = Credentials {
        email: &email,
        token: &api_token,
    };
    token_proof(API_BASE, &credentials, &workspace_slug).await
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::integrations::failure::HostFailureKind;
    use crate::integrations::stub_host::{answer, StubHost};

    const USER: &str =
        r#"{"display_name":"Robin Hale","account_id":"a1","nickname":"robin","uuid":"{u}"}"#;
    const WORKSPACE: &str = r#"{"slug":"harborline","name":"Harborline","uuid":"{w}"}"#;

    fn held() -> Credentials<'static> {
        Credentials {
            email: "",
            token: "stand-in",
        }
    }

    #[tokio::test]
    async fn the_proof_says_who_where_and_how_many_repositories() {
        let host = StubHost::start(vec![
            answer("/user", 200, USER),
            answer("/workspaces/harborline", 200, WORKSPACE),
            answer(
                "/repositories/harborline",
                200,
                r#"{"size":12,"values":[]}"#,
            ),
        ])
        .await;

        let proof = token_proof(&host.base, &held(), "harborline")
            .await
            .unwrap();

        assert_eq!(proof.connection.workspace.name, "Harborline");
        assert_eq!(proof.repo_count, Some(12));
        assert!(proof.can_read_repos);
    }

    #[tokio::test]
    async fn a_token_without_the_repository_right_is_weak_and_not_dead() {
        let host = StubHost::start(vec![
            answer("/user", 200, USER),
            answer("/workspaces/harborline", 200, WORKSPACE),
            answer(
                "/repositories/harborline",
                403,
                r#"{"type":"error","error":{"message":"lacks","detail":{"required":["read:repository:bitbucket"]}}}"#,
            ),
        ])
        .await;

        let proof = token_proof(&host.base, &held(), "harborline")
            .await
            .unwrap();

        assert!(!proof.can_read_repos);
    }

    #[tokio::test]
    async fn a_wrong_workspace_is_not_the_fault_of_the_token() {
        let host = StubHost::start(vec![answer("/user", 200, USER)]).await;

        let missing = token_proof(&host.base, &held(), "nobody")
            .await
            .unwrap_err();

        assert_eq!(
            missing.failure().map(|failure| failure.kind),
            Some(HostFailureKind::NotFound)
        );
    }

    #[test]
    fn a_token_travels_alone_when_there_is_no_email() {
        let signed = |email: &'static str| {
            let credentials = Credentials {
                email,
                token: "stand-in",
            };
            let request = credentials
                .sign(crate::integrations::http::client().get("https://api.bitbucket.org/2.0/user"))
                .build()
                .unwrap();
            request.headers()["authorization"]
                .to_str()
                .unwrap()
                .split(' ')
                .next()
                .unwrap()
                .to_string()
        };
        assert_eq!(signed(""), "Bearer");
        assert_eq!(signed("robin@harborline.dev"), "Basic");
    }
}
