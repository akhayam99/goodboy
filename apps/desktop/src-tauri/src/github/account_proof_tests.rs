use super::*;

const HEAD: &str = "HTTP/2.0 200 OK\r\nX-Oauth-Scopes: gist, read:org, repo\r\n\r\n";
const USER: &str = r#"{"login":"robin-hale","name":"Robin Hale"}"#;

fn said(stdout: &str) -> Result<GhRunResult, GithubError> {
    Ok(GhRunResult {
        stdout: stdout.to_string(),
        stderr: String::new(),
        exit_code: 0,
    })
}

fn refused(stderr: &str) -> Result<GhRunResult, GithubError> {
    Ok(GhRunResult {
        stdout: String::new(),
        stderr: stderr.to_string(),
        exit_code: 1,
    })
}

#[test]
fn the_proof_says_who_what_and_which_rights() {
    let proof = account_proof(
        &|args| match args {
            ["api", "-i", "user"] => said(&format!("{HEAD}{USER}")),
            ["api", "repos/northwind/payments-api"] => {
                said(r#"{"full_name":"northwind/payments-api","permissions":{"push":true}}"#)
            }
            _ => said(r#"{"total_count":3,"items":[{"number":212,"title":"Retried webhooks"}]}"#),
        },
        Some("northwind/payments-api"),
    )
    .unwrap();

    assert_eq!(proof.user, "robin-hale");
    assert_eq!(
        proof.scopes,
        Some(vec![
            "gist".to_string(),
            "read:org".to_string(),
            "repo".to_string()
        ])
    );
    assert_eq!(
        proof.repo,
        Some(ProofRepo {
            name: "northwind/payments-api".to_string(),
            can_push: true
        })
    );
    assert_eq!(proof.issue_count, Some(3));
    assert_eq!(proof.issues[0].number, 212);
}

#[test]
fn a_repository_that_is_not_there_leaves_the_person_proven() {
    let proof = account_proof(
        &|args| match args {
            ["api", "-i", "user"] => said(&format!("HTTP/2.0 200 OK\n\n{USER}")),
            _ => refused("gh: Not Found (HTTP 404)"),
        },
        Some("northwind/payments-api"),
    )
    .unwrap();

    assert_eq!(proof.scopes, None);
    assert_eq!(proof.repo, None);
    assert_eq!(proof.issue_count, None);
}

#[test]
fn an_odd_repository_path_never_reaches_gh() {
    for path in ["northwind", "a/b/c", "../user", "northwind/pay?x=1", "/x"] {
        assert!(!is_repo_path(path), "{path}");
    }
    assert!(is_repo_path("northwind/payments-api"));
}

#[test]
fn a_failure_has_a_kind_and_never_the_words_of_the_tool() {
    let failure = |stderr: &'static str| {
        let error = account_proof(&move |_| refused(stderr), None).unwrap_err();
        assert!(!serde_json::to_string(&error).unwrap().contains("stand-in"));
        error.failure().unwrap().kind
    };

    assert_eq!(
        failure("gh: Bad credentials stand-in (HTTP 401)"),
        HostFailureKind::BadCredentials
    );
    assert_eq!(
        failure("error connecting to api.github.com stand-in"),
        HostFailureKind::Network
    );
}

#[test]
fn a_mac_without_gh_says_so() {
    let error = account_proof(&|_| Err(GithubError::NotFound), None).unwrap_err();
    assert_eq!(error.kind(), "gh_missing");
}

#[test]
fn the_status_reads_the_rights_github_lists_beside_the_account() {
    let head = "HTTP/2.0 200 OK\r\nX-Oauth-Scopes: gist, repo, workflow\r\n\r\n";

    assert_eq!(
        signed_in(&|_| said(&format!("{head}{USER}"))),
        Some(SignedIn {
            login: "robin-hale".to_string(),
            scopes: vec![
                "gist".to_string(),
                "repo".to_string(),
                "workflow".to_string()
            ],
        })
    );
}

#[test]
fn an_account_whose_rights_github_does_not_list_is_still_signed_in() {
    assert_eq!(
        signed_in(&|_| said(&format!("HTTP/2.0 200 OK\n\n{USER}"))),
        Some(SignedIn {
            login: "robin-hale".to_string(),
            scopes: Vec::new(),
        })
    );
    assert_eq!(
        signed_in(&|_| said("HTTP/2.0 200 OK\r\n\r\nnot json")),
        None
    );
}
