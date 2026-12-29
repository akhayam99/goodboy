use serde::de::IgnoredAny;
use serde::Deserialize;
use serde_json::{json, Value};
use tauri::State;

use super::{
    encode_project_path, get_json, get_json_paged, get_json_paged_marked, read_token, send_json,
    GitlabError, GitlabTokenCache, GitlabUser, PROVIDER,
};
use crate::integrations::new_issue::flight::create_once;
use crate::integrations::new_issue::{
    bound_text, is_public, mentions, short_key, CreatedIssue, IssueContainer, IssueDraft,
    IssuePerson, IssuePlaces, NewIssueError, NEWEST,
};

const PLACES_PATH: &str = "/projects?membership=true&with_issues_enabled=true&archived=false&simple=true&order_by=last_activity_at";
const NO_SUCH_PERSON: &str = "That person has no access to this project.";

struct Account {
    host: String,
    token: String,
}

#[derive(Debug, Deserialize)]
struct Made {
    iid: i64,
    web_url: String,
    #[serde(default)]
    description: Option<String>,
    #[serde(default)]
    assignees: Option<Vec<IgnoredAny>>,
}

#[derive(Debug, Deserialize)]
struct Place {
    path_with_namespace: String,
    #[serde(default)]
    visibility: Option<String>,
}

fn new_issue_error(error: GitlabError) -> NewIssueError {
    let message = error.to_string();
    match &error {
        GitlabError::NoToken(_) | GitlabError::Credential(_) | GitlabError::Secret(_) => {
            NewIssueError::BadKey(message)
        }
        GitlabError::InvalidInput(_) | GitlabError::InsecureHost(_) => {
            NewIssueError::Refused(message)
        }
        _ => NewIssueError::of_failure(error.failure(), &message),
    }
}

fn read_error(error: GitlabError) -> NewIssueError {
    new_issue_error(error).before_the_write()
}

fn account_of(
    workspace_id: &str,
    project_id: Option<&str>,
    cache: &GitlabTokenCache,
) -> Result<Account, NewIssueError> {
    Ok(Account {
        host: bound_text(PROVIDER, workspace_id, project_id, "host")?,
        token: read_token(workspace_id, project_id, cache).map_err(read_error)?,
    })
}

fn issue_of(draft: &IssueDraft, made: Made) -> CreatedIssue {
    CreatedIssue {
        key: short_key(&draft.container, made.iid),
        is_person_lost: draft.lost_its_person(made.assignees.as_deref()),
        url: made.web_url,
    }
}

fn body_of(draft: &IssueDraft) -> Result<Value, NewIssueError> {
    let mut body = json!({ "title": draft.title, "description": draft.body });
    if let Some(assignee) = draft.assignee() {
        let id: i64 = assignee
            .parse()
            .map_err(|_| NewIssueError::Refused(NO_SUCH_PERSON.to_string()))?;
        body["assignee_id"] = Value::from(id);
    }
    Ok(body)
}

fn issues_path(container: &str) -> String {
    format!("/projects/{}/issues", encode_project_path(container))
}

async fn find(account: &Account, draft: &IssueDraft) -> Result<Vec<CreatedIssue>, NewIssueError> {
    let path = format!(
        "{}?scope=all&order_by=created_at&sort=desc&per_page={NEWEST}",
        issues_path(&draft.container)
    );
    let newest: Vec<Made> = get_json(&account.host, &account.token, &path)
        .await
        .map_err(new_issue_error)?;
    let hits = newest
        .into_iter()
        .filter(|issue| mentions(issue.description.as_deref().unwrap_or(""), &draft.source));
    Ok(hits.map(|issue| issue_of(draft, issue)).collect())
}

async fn write(
    account: &Account,
    draft: &IssueDraft,
    body: &Value,
) -> Result<CreatedIssue, NewIssueError> {
    let made: Made = send_json(
        reqwest::Method::POST,
        &account.host,
        &account.token,
        &issues_path(&draft.container),
        body,
    )
    .await
    .map_err(new_issue_error)?;
    Ok(issue_of(draft, made))
}

async fn create(account: &Account, draft: &IssueDraft) -> Result<CreatedIssue, NewIssueError> {
    let body = body_of(draft)?;
    create_once(draft, || find(account, draft), write(account, draft, &body)).await
}

async fn places(account: &Account) -> Result<IssuePlaces, NewIssueError> {
    let found = get_json_paged_marked::<Place>(&account.host, &account.token, PLACES_PATH)
        .await
        .map_err(read_error)?;
    let places = found
        .items
        .into_iter()
        .map(|place| IssueContainer {
            id: place.path_with_namespace.clone(),
            name: place.path_with_namespace,
            is_public: is_public(place.visibility.as_deref()),
        })
        .collect();
    Ok(IssuePlaces {
        places,
        is_cut: found.is_truncated,
    })
}

async fn people(account: &Account, container: &str) -> Result<Vec<IssuePerson>, NewIssueError> {
    let path = format!("/projects/{}/users", encode_project_path(container));
    let found: Vec<GitlabUser> = get_json_paged(&account.host, &account.token, &path)
        .await
        .map_err(read_error)?;
    Ok(found
        .into_iter()
        .map(|user| IssuePerson {
            id: user.id.to_string(),
            name: user.name,
        })
        .collect())
}

#[tauri::command]
pub async fn gitlab_create_issue(
    workspace_id: String,
    project_id: Option<String>,
    draft: IssueDraft,
    cache: State<'_, GitlabTokenCache>,
) -> Result<CreatedIssue, NewIssueError> {
    let account = account_of(&workspace_id, project_id.as_deref(), &cache)?;
    create(&account, &draft).await
}

#[tauri::command]
pub async fn gitlab_issue_places(
    workspace_id: String,
    project_id: Option<String>,
    cache: State<'_, GitlabTokenCache>,
) -> Result<IssuePlaces, NewIssueError> {
    places(&account_of(&workspace_id, project_id.as_deref(), &cache)?).await
}

#[tauri::command]
pub async fn gitlab_issue_people(
    workspace_id: String,
    project_id: Option<String>,
    container: String,
    cache: State<'_, GitlabTokenCache>,
) -> Result<Vec<IssuePerson>, NewIssueError> {
    let account = account_of(&workspace_id, project_id.as_deref(), &cache)?;
    people(&account, &container).await
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::integrations::new_issue::testing::{draft_from, Reply, ScriptedHost};

    async fn account(replies: Vec<Reply>) -> (ScriptedHost, Account) {
        let host = ScriptedHost::start(replies).await;
        let account = Account {
            host: host.base.clone(),
            token: "stand-in".to_string(),
        };
        (host, account)
    }

    fn task_from(source: &str) -> IssueDraft {
        IssueDraft {
            container: "harborline/payments/ledger-core".to_string(),
            ..draft_from(source)
        }
    }

    fn made(description: &str) -> Value {
        json!({ "iid": 12, "web_url": "https://gitlab.example/12", "description": description })
    }

    #[tokio::test]
    async fn the_task_goes_to_the_project_on_the_sheet_with_the_text_on_the_sheet() {
        let (host, account) = account(vec![
            Reply::Json(200, json!([])),
            Reply::Json(201, made("Text")),
        ])
        .await;
        let mut draft = task_from("https://slack.example/gitlab-body");
        draft.assignee_id = Some("42".to_string());

        let issue = create(&account, &draft).await.expect("made");

        assert_eq!(issue.key, "ledger-core#12");
        assert_eq!(issue.url, "https://gitlab.example/12");
        let asks = host.asks();
        assert_eq!(
            asks[0].line,
            "GET /api/v4/projects/harborline%2Fpayments%2Fledger-core/issues?scope=all&order_by=created_at&sort=desc&per_page=50"
        );
        assert_eq!(
            asks[1].line,
            "POST /api/v4/projects/harborline%2Fpayments%2Fledger-core/issues"
        );
        assert_eq!(
            asks[1].body,
            json!({ "title": draft.title, "description": draft.body, "assignee_id": 42 })
        );
    }

    #[tokio::test]
    async fn a_lost_answer_is_settled_by_the_link_in_the_text() {
        let draft = task_from("https://slack.example/gitlab-lost");
        let (host, account) = account(vec![
            Reply::Json(200, json!([])),
            Reply::HangUp,
            Reply::Json(200, json!([made(&draft.body)])),
        ])
        .await;
        let issue = create(&account, &draft).await.expect("found");
        assert_eq!(issue.key, "ledger-core#12");
        assert_eq!(host.asks().len(), 3);
    }

    #[tokio::test]
    async fn a_key_that_only_reads_says_so_and_makes_nothing() {
        let (_host, account) = account(vec![
            Reply::Json(200, json!([])),
            Reply::Json(
                403,
                json!({ "error": "insufficient_scope", "error_description": "The request requires higher privileges than provided by the access token." }),
            ),
        ])
        .await;
        let error = create(&account, &task_from("https://slack.example/gitlab-read"))
            .await
            .expect_err("read only");
        assert_eq!(error.kind(), "read_only");
    }

    #[tokio::test]
    async fn a_person_gitlab_cannot_know_is_refused_before_anything_is_sent() {
        let (host, account) = account(Vec::new()).await;
        let mut draft = task_from("https://slack.example/gitlab-person");
        draft.assignee_id = Some("luca".to_string());
        let error = create(&account, &draft).await.expect_err("refused");
        assert_eq!(error.kind(), "refused");
        assert!(host.asks().is_empty());
    }

    #[tokio::test]
    async fn a_person_gitlab_leaves_out_without_a_word_is_told() {
        for (slug, picked, assignees, is_lost) in [
            ("lost", Some("42"), json!([]), true),
            ("kept", Some("42"), json!([{ "id": 42 }]), false),
            ("nobody", None, json!([]), false),
        ] {
            let mut answer = made("Text");
            answer["assignees"] = assignees;
            let (_host, account) =
                account(vec![Reply::Json(200, json!([])), Reply::Json(201, answer)]).await;
            let mut draft = task_from(&format!("https://slack.example/gitlab-person-{slug}"));
            draft.assignee_id = picked.map(str::to_string);
            let issue = create(&account, &draft).await.expect("made");
            assert_eq!(issue.is_person_lost, is_lost, "{slug}");
        }
    }

    #[tokio::test]
    async fn the_fields_offer_projects_that_take_issues_and_their_people() {
        let (host, account) = account(vec![
            Reply::Json(
                200,
                json!([
                    { "path_with_namespace": "harborline/ledger-core", "visibility": "public" },
                    { "path_with_namespace": "harborline/notes", "visibility": "internal" },
                    { "path_with_namespace": "harborline/odd" },
                ]),
            ),
            Reply::Json(
                200,
                json!([{ "id": 42, "username": "luca", "name": "Luca Prim" }]),
            ),
        ])
        .await;
        let found = places(&account).await.expect("places");
        assert!(!found.is_cut);
        assert_eq!(found.places[0].id, "harborline/ledger-core");
        let said: Vec<_> = found.places.iter().map(|place| place.is_public).collect();
        assert_eq!(said, vec![Some(true), Some(false), None]);
        let person = people(&account, "harborline/ledger-core")
            .await
            .expect("people")
            .remove(0);
        assert_eq!(
            (person.id.as_str(), person.name.as_str()),
            ("42", "Luca Prim")
        );
        let asks = host.asks();
        assert!(asks[0]
            .line
            .contains("with_issues_enabled=true&archived=false"));
        assert!(asks[1]
            .line
            .contains("/projects/harborline%2Fledger-core/users?per_page=100"));
    }
}
