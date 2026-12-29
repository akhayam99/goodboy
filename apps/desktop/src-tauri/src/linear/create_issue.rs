use serde::Deserialize;
use serde_json::{json, Value};
use tauri::State;

use super::{graphql_at, read_token, LinearError, LinearTokenCache, API_URL};
use crate::integrations::new_issue::error::{is_read_only, reason_of};
use crate::integrations::new_issue::flight::create_once;
use crate::integrations::new_issue::{
    mentions, CreatedIssue, IssueContainer, IssueDraft, IssuePerson, IssuePlaces, NewIssueError,
    NEWEST,
};

const CREATE_MUTATION: &str = r#"
mutation CreateIssue($input: IssueCreateInput!) {
  issueCreate(input: $input) { success issue { identifier url } }
}
"#;

const NEWEST_QUERY: &str = r#"
query NewestIssues($team: ID!, $first: Int!) {
  issues(first: $first, orderBy: createdAt, filter: { team: { id: { eq: $team } } }) {
    nodes { id identifier url description }
  }
}
"#;

const TEAMS_QUERY: &str = r#"
query Teams { teams(first: 250) { nodes { id name } pageInfo { hasNextPage } } }
"#;

const PEOPLE_QUERY: &str = r#"
query TeamPeople($team: String!) {
  team(id: $team) { members(first: 250) { nodes { id name active } } }
}
"#;

const NOT_MADE: &str = "Linear did not make the task.";

#[derive(Debug, Deserialize)]
struct Nodes<T> {
    nodes: Vec<T>,
}

#[derive(Debug, Deserialize)]
struct Made {
    identifier: String,
    url: String,
}

#[derive(Debug, Deserialize)]
struct CreatePayload {
    success: bool,
    issue: Option<Made>,
}

#[derive(Debug, Deserialize)]
struct CreateResponse {
    #[serde(rename = "issueCreate")]
    issue_create: CreatePayload,
}

#[derive(Debug, Deserialize)]
struct Newest {
    id: String,
    identifier: String,
    url: String,
    #[serde(default)]
    description: Option<String>,
}

#[derive(Debug, Deserialize)]
struct NewestResponse {
    issues: Nodes<Newest>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct PageInfo {
    has_next_page: bool,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct Teams {
    nodes: Vec<IssueContainer>,
    page_info: PageInfo,
}

#[derive(Debug, Deserialize)]
struct TeamsResponse {
    teams: Teams,
}

#[derive(Debug, Deserialize)]
struct Member {
    id: String,
    name: String,
    active: bool,
}

#[derive(Debug, Deserialize)]
struct TeamMembers {
    members: Nodes<Member>,
}

#[derive(Debug, Deserialize)]
struct PeopleResponse {
    team: TeamMembers,
}

fn error_type_of(body: &str) -> Option<String> {
    let parsed: Value = serde_json::from_str(body).ok()?;
    let errors = parsed.get("errors").unwrap_or(&parsed);
    errors
        .get(0)?
        .pointer("/extensions/type")?
        .as_str()
        .map(str::to_lowercase)
}

fn new_issue_error(error: LinearError) -> NewIssueError {
    let message = error.to_string();
    let body = match &error {
        LinearError::NoToken(_) | LinearError::Credential(_) | LinearError::Secret(_) => {
            return NewIssueError::BadKey(message);
        }
        LinearError::GraphQl(body) | LinearError::Http { body, .. } => body,
        _ => return NewIssueError::of_failure(error.failure(), &message),
    };
    let reason = reason_of(body);
    match error_type_of(body).as_deref() {
        Some("authentication error" | "forbidden" | "feature not accessible")
            if is_read_only(body) =>
        {
            NewIssueError::ReadOnly(reason)
        }
        Some("authentication error") => NewIssueError::BadKey(reason),
        Some("forbidden" | "feature not accessible") => NewIssueError::Denied(reason),
        Some("ratelimited") => NewIssueError::RateLimited(reason),
        Some("invalid input" | "user error" | "graphql error" | "usage limit exceeded") => {
            NewIssueError::Refused(reason)
        }
        _ => NewIssueError::of_failure(error.failure(), body),
    }
}

fn input_of(draft: &IssueDraft) -> Value {
    let mut input = json!({
        "id": draft.request_id,
        "teamId": draft.container,
        "title": draft.title,
        "description": draft.body,
    });
    if let Some(assignee) = draft.assignee() {
        input["assigneeId"] = Value::from(assignee);
    }
    input
}

async fn find(
    url: &str,
    token: &str,
    draft: &IssueDraft,
) -> Result<Vec<CreatedIssue>, NewIssueError> {
    let found: NewestResponse = graphql_at(
        url,
        token,
        NEWEST_QUERY,
        Some(json!({ "team": draft.container, "first": NEWEST })),
    )
    .await
    .map_err(new_issue_error)?;
    let hits = found.issues.nodes.into_iter().filter(|issue| {
        issue.id == draft.request_id
            || mentions(issue.description.as_deref().unwrap_or(""), &draft.source)
    });
    Ok(hits
        .map(|issue| CreatedIssue {
            key: issue.identifier,
            url: issue.url,
            is_person_lost: false,
        })
        .collect())
}

async fn write(url: &str, token: &str, draft: &IssueDraft) -> Result<CreatedIssue, NewIssueError> {
    let answer: CreateResponse = graphql_at(
        url,
        token,
        CREATE_MUTATION,
        Some(json!({ "input": input_of(draft) })),
    )
    .await
    .map_err(new_issue_error)?;
    if !answer.issue_create.success {
        return Err(NewIssueError::Refused(NOT_MADE.to_string()));
    }
    let made = answer
        .issue_create
        .issue
        .ok_or_else(|| NewIssueError::Unconfirmed(NOT_MADE.to_string()))?;
    Ok(CreatedIssue {
        key: made.identifier,
        url: made.url,
        is_person_lost: false,
    })
}

async fn create(url: &str, token: &str, draft: &IssueDraft) -> Result<CreatedIssue, NewIssueError> {
    create_once(draft, || find(url, token, draft), write(url, token, draft)).await
}

async fn places(url: &str, token: &str) -> Result<IssuePlaces, NewIssueError> {
    let found: TeamsResponse = graphql_at(url, token, TEAMS_QUERY, None)
        .await
        .map_err(|error| new_issue_error(error).before_the_write())?;
    Ok(IssuePlaces {
        places: found.teams.nodes,
        is_cut: found.teams.page_info.has_next_page,
    })
}

async fn people(url: &str, token: &str, team: &str) -> Result<Vec<IssuePerson>, NewIssueError> {
    let found: PeopleResponse = graphql_at(url, token, PEOPLE_QUERY, Some(json!({ "team": team })))
        .await
        .map_err(|error| new_issue_error(error).before_the_write())?;
    let members = found.team.members.nodes.into_iter();
    Ok(members
        .filter(|member| member.active)
        .map(|member| IssuePerson {
            id: member.id,
            name: member.name,
        })
        .collect())
}

#[tauri::command]
pub async fn linear_create_issue(
    workspace_id: String,
    project_id: Option<String>,
    draft: IssueDraft,
    cache: State<'_, LinearTokenCache>,
) -> Result<CreatedIssue, NewIssueError> {
    let token =
        read_token(&workspace_id, project_id.as_deref(), &cache).map_err(new_issue_error)?;
    create(API_URL, &token, &draft).await
}

#[tauri::command]
pub async fn linear_issue_places(
    workspace_id: String,
    project_id: Option<String>,
    cache: State<'_, LinearTokenCache>,
) -> Result<IssuePlaces, NewIssueError> {
    let token =
        read_token(&workspace_id, project_id.as_deref(), &cache).map_err(new_issue_error)?;
    places(API_URL, &token).await
}

#[tauri::command]
pub async fn linear_issue_people(
    workspace_id: String,
    project_id: Option<String>,
    container: String,
    cache: State<'_, LinearTokenCache>,
) -> Result<Vec<IssuePerson>, NewIssueError> {
    let token =
        read_token(&workspace_id, project_id.as_deref(), &cache).map_err(new_issue_error)?;
    people(API_URL, &token, &container).await
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::integrations::new_issue::testing::{draft_from, Reply, ScriptedHost};

    const NO_ISSUES: &str = r#"{"data":{"issues":{"nodes":[]}}}"#;

    fn read(text: &str) -> Reply {
        Reply::Json(200, serde_json::from_str(text).expect("json"))
    }

    fn made() -> Reply {
        Reply::Json(
            200,
            json!({ "data": { "issueCreate": {
                "success": true,
                "issue": { "identifier": "LED-231", "url": "https://linear.example/LED-231" }
            } } }),
        )
    }

    #[tokio::test]
    async fn the_task_goes_to_the_team_on_the_sheet_with_the_text_on_the_sheet() {
        let host = ScriptedHost::start(vec![read(NO_ISSUES), made()]).await;
        let mut draft = draft_from("https://slack.example/linear-body");
        draft.assignee_id = Some("user-1".to_string());
        draft.title = "t".repeat(400);

        let issue = create(&host.base, "stand-in", &draft).await.expect("made");

        assert_eq!(issue.key, "LED-231");
        let asks = host.asks();
        assert_eq!(
            asks[0].body["variables"],
            json!({ "team": "ledger-core", "first": 50 })
        );
        assert_eq!(
            asks[1].body["variables"]["input"],
            json!({
                "id": draft.request_id,
                "teamId": "ledger-core",
                "title": draft.title,
                "description": draft.body,
                "assigneeId": "user-1",
            })
        );
    }

    #[tokio::test]
    async fn nobody_is_assigned_unless_the_person_picked_someone() {
        let input = input_of(&draft_from("https://slack.example/linear-nobody"));
        assert!(input.get("assigneeId").is_none());
    }

    #[tokio::test]
    async fn a_lost_answer_is_settled_by_the_link_in_the_text() {
        let draft = draft_from("https://slack.example/linear-lost");
        let host = ScriptedHost::start(vec![
            read(NO_ISSUES),
            Reply::HangUp,
            Reply::Json(
                200,
                json!({ "data": { "issues": { "nodes": [
                    { "id": "other", "identifier": "LED-230", "url": "link/LED-230", "description": null },
                    { "id": "made", "identifier": "LED-231", "url": "link/LED-231", "description": draft.body },
                ] } } }),
            ),
        ])
        .await;

        let issue = create(&host.base, "stand-in", &draft).await.expect("found");

        assert_eq!(issue.key, "LED-231");
        assert_eq!(host.asks().len(), 3);
    }

    #[tokio::test]
    async fn an_answer_that_never_came_and_is_not_there_is_a_doubt() {
        let host = ScriptedHost::start(vec![read(NO_ISSUES), Reply::HangUp, read(NO_ISSUES)]).await;
        let draft = draft_from("https://slack.example/linear-doubt");
        let error = create(&host.base, "stand-in", &draft)
            .await
            .expect_err("doubt");
        assert_eq!(error.kind(), "unconfirmed");
    }

    #[test]
    fn each_word_of_linear_reads_as_one_answer() {
        let error = |kind: &str, message: &str| {
            json!([{ "message": message, "extensions": { "type": kind } }]).to_string()
        };
        for (kind, message, expected) in [
            ("authentication error", "no", "bad_key"),
            ("forbidden", "Invalid scope: `write` required", "read_only"),
            ("forbidden", "no", "denied"),
            ("feature not accessible", "no", "denied"),
            ("ratelimited", "slow down", "rate_limited"),
            ("invalid input", "Title is too long", "refused"),
            ("usage limit exceeded", "The plan is full", "refused"),
            ("internal error", "boom", "unconfirmed"),
            ("lock timeout", "boom", "unconfirmed"),
        ] {
            let body = error(kind, message);
            let read = new_issue_error(LinearError::GraphQl(body.clone()));
            assert_eq!(read.kind(), expected, "{kind}");
            assert_eq!(read.to_string(), message);
            let wrapped = format!("{{\"errors\":{body}}}");
            let read = new_issue_error(LinearError::Http {
                status: 400,
                body: wrapped,
            });
            assert!(
                read.kind() == expected || expected == "unconfirmed",
                "{kind} over http"
            );
        }
        let missing = new_issue_error(LinearError::NoToken("w1".to_string()));
        assert_eq!(missing.kind(), "bad_key");
        let gateway = new_issue_error(LinearError::Http {
            status: 502,
            body: "gateway".to_string(),
        });
        assert_eq!(gateway.kind(), "unconfirmed");
    }

    #[tokio::test]
    async fn the_field_offers_teams_and_only_people_who_are_still_there() {
        let host = ScriptedHost::start(vec![
            read(r#"{"data":{"teams":{"nodes":[{"id":"t1","name":"ledger-core"}],"pageInfo":{"hasNextPage":true}}}}"#),
            read(
                r#"{"data":{"team":{"members":{"nodes":[{"id":"u1","name":"Luca Prim","active":true},{"id":"u2","name":"Dana Reyes","active":false}]}}}}"#,
            ),
        ])
        .await;
        let teams = places(&host.base, "stand-in").await.expect("teams");
        assert_eq!(teams.places[0].name, "ledger-core");
        assert_eq!(teams.places[0].is_public, None);
        assert!(teams.is_cut);
        let found = people(&host.base, "stand-in", "t1").await.expect("people");
        assert_eq!(found.len(), 1);
        assert_eq!(found[0].name, "Luca Prim");
        assert_eq!(host.asks()[1].body["variables"], json!({ "team": "t1" }));
    }
}
