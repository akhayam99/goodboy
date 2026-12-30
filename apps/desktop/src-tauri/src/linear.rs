use serde::{Deserialize, Serialize};
use tauri::State;
use thiserror::Error;

use crate::integration_credentials::{self, IntegrationCredentialError};
use crate::integrations::failure::{self, HostFailure, HostFailureKind};
use crate::integrations::http::{self, TransportFailure};
use crate::integrations::task_search::{TaskSearch, TaskState};
use crate::secrets;

pub(crate) mod create_issue;
pub(crate) mod key_proof;

const PROVIDER: &str = "linear";

integration_credentials::token_cache!(LinearTokenCache);

const AUTHENTICATION_ERROR_TYPE: &str = "\"authentication error\"";
const API_URL: &str = "https://api.linear.app/graphql";

#[derive(Debug, Error)]
pub enum LinearError {
    #[error("http error {status}: {body}")]
    Http { status: u16, body: String },
    #[error("http error 429: {body}")]
    RateLimited {
        retry_after_seconds: Option<u64>,
        body: String,
    },
    #[error("request timed out: {0}")]
    Timeout(String),
    #[error("graphql error: {0}")]
    GraphQl(String),
    #[error("invalid response shape: {0}")]
    InvalidShape(String),
    #[error("no personal API key stored for workspace {0}")]
    NoToken(String),
    #[error("credential store error: {0}")]
    Credential(#[from] IntegrationCredentialError),
    #[error("secret store error: {0}")]
    Secret(#[from] secrets::SecretError),
}

crate::util::impl_error_serialize!(LinearError, failure);

impl LinearError {
    fn kind(&self) -> &'static str {
        match self {
            LinearError::Http { .. } => "http",
            LinearError::RateLimited { .. } => "rate_limited",
            LinearError::Timeout(_) => "timeout",
            LinearError::GraphQl(_) => "graphql",
            LinearError::InvalidShape(_) => "shape",
            LinearError::NoToken(_) => "no_token",
            LinearError::Credential(_) => "credential",
            LinearError::Secret(_) => "secret",
        }
    }

    fn failure(&self) -> Option<HostFailure> {
        match self {
            LinearError::Http { body, .. } | LinearError::GraphQl(body)
                if is_authentication_error(body) =>
            {
                Some(HostFailure::of_kind(HostFailureKind::BadCredentials, body))
            }
            LinearError::Http { status, body } => {
                Some(failure::failure_of_status(*status, None, body))
            }
            LinearError::RateLimited {
                retry_after_seconds,
                body,
            } => Some(failure::failure_of_status(429, *retry_after_seconds, body)),
            LinearError::Timeout(message) => {
                Some(HostFailure::of_kind(HostFailureKind::Timeout, message))
            }
            LinearError::NoToken(_) => Some(HostFailure::of_kind(
                HostFailureKind::BadCredentials,
                &self.to_string(),
            )),
            LinearError::GraphQl(_)
            | LinearError::InvalidShape(_)
            | LinearError::Credential(_)
            | LinearError::Secret(_) => None,
        }
    }
}

fn is_authentication_error(body: &str) -> bool {
    body.contains(AUTHENTICATION_ERROR_TYPE)
}

fn http_failure(status: u16, retry_after_seconds: Option<u64>, body: String) -> LinearError {
    match status {
        429 => LinearError::RateLimited {
            retry_after_seconds,
            body,
        },
        _ => LinearError::Http { status, body },
    }
}

impl From<reqwest::Error> for LinearError {
    fn from(e: reqwest::Error) -> Self {
        match TransportFailure::from(&e) {
            TransportFailure::Timeout(message) => LinearError::Timeout(message),
            TransportFailure::Network(body) => LinearError::Http { status: 0, body },
        }
    }
}

#[derive(Serialize)]
struct GraphQlRequest<'a> {
    query: &'a str,
    #[serde(skip_serializing_if = "Option::is_none")]
    variables: Option<serde_json::Value>,
}

async fn graphql<T: serde::de::DeserializeOwned>(
    token: &str,
    query: &str,
    variables: Option<serde_json::Value>,
) -> Result<T, LinearError> {
    graphql_at(API_URL, token, query, variables).await
}

async fn graphql_at<T: serde::de::DeserializeOwned>(
    url: &str,
    token: &str,
    query: &str,
    variables: Option<serde_json::Value>,
) -> Result<T, LinearError> {
    let res = http::client()
        .post(url)
        .header("Authorization", token)
        .header("Content-Type", "application/json")
        .json(&GraphQlRequest { query, variables })
        .send()
        .await?;
    let status = res.status();
    let retry_after = failure::retry_after_of(res.headers());
    let text = res.text().await?;
    if !status.is_success() {
        return Err(http_failure(status.as_u16(), retry_after, text));
    }
    let body: serde_json::Value =
        serde_json::from_str(&text).map_err(|e| LinearError::InvalidShape(e.to_string()))?;
    if let Some(errors) = body.get("errors") {
        return Err(LinearError::GraphQl(errors.to_string()));
    }
    let data = body
        .get("data")
        .cloned()
        .ok_or_else(|| LinearError::InvalidShape("missing data".into()))?;
    serde_json::from_value(data).map_err(|e| LinearError::InvalidShape(e.to_string()))
}

pub(crate) fn read_token(
    workspace_id: &str,
    project_id: Option<&str>,
    cache: &LinearTokenCache,
) -> Result<String, LinearError> {
    integration_credentials::read_for_binding(PROVIDER, workspace_id, project_id, cache.0)?
        .ok_or_else(|| LinearError::NoToken(workspace_id.to_string()))
}

#[derive(Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LinearOrganization {
    pub url_key: String,
    pub name: String,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct LinearViewer {
    pub id: String,
    pub name: String,
    pub email: String,
    pub organization: LinearOrganization,
}

const VIEWER_QUERY: &str = r#"
query Viewer {
  viewer {
    id
    name
    email
    organization { urlKey name }
  }
}
"#;

#[derive(Debug, Serialize, Deserialize)]
pub struct LinearIssueState {
    pub name: String,
    #[serde(rename = "type")]
    pub kind: String,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct LinearIssueTeam {
    pub key: String,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct LinearIssuePerson {
    pub name: String,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct LinearIssueProject {
    pub name: String,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct LinearIssueLabel {
    pub name: String,
    pub color: String,
}

#[derive(Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LinearAttachment {
    pub id: String,
    pub title: Option<String>,
    pub url: String,
    pub source_type: Option<String>,
    pub metadata: Option<serde_json::Value>,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct LinearAttachmentNodes {
    pub nodes: Vec<LinearAttachment>,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct LinearIssueLabelNodes {
    pub nodes: Vec<LinearIssueLabel>,
}

#[derive(Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LinearIssue {
    pub id: String,
    pub identifier: String,
    pub title: String,
    pub description: Option<String>,
    pub url: String,
    pub state: LinearIssueState,
    pub team: LinearIssueTeam,
    pub priority: Option<i64>,
    pub priority_label: Option<String>,
    pub assignee: Option<LinearIssuePerson>,
    #[serde(default)]
    pub creator: Option<LinearIssuePerson>,
    pub project: Option<LinearIssueProject>,
    pub labels: LinearIssueLabelNodes,
    pub updated_at: String,
    pub branch_name: String,
    pub attachments: LinearAttachmentNodes,
}

const ISSUES_QUERY: &str = r#"
query AssignedIssues($filter: IssueFilter!) {
  issues(first: 50, filter: $filter, orderBy: updatedAt) {
    nodes {
      id
      identifier
      title
      description
      url
      state { name type }
      team { key }
      priority
      priorityLabel
      assignee { name }
      creator { name }
      project { name }
      labels { nodes { name color } }
      updatedAt
      branchName
      attachments(first: 10) {
        nodes { id title url sourceType metadata }
      }
    }
  }
}
"#;

const ISSUES_BY_ID_QUERY: &str = r#"
query IssuesByIds($ids: [String!]!) {
  issues(first: 250, filter: { id: { in: $ids } }) {
    nodes {
      id
      identifier
      title
      description
      url
      state { name type }
      team { key }
      priority
      priorityLabel
      assignee { name }
      creator { name }
      project { name }
      labels { nodes { name color } }
      updatedAt
      branchName
      attachments(first: 10) {
        nodes { id title url sourceType metadata }
      }
    }
  }
}
"#;

const TEAM_KEYS_QUERY: &str = r#"
query TeamKeys {
  teams(first: 250) {
    nodes { key }
  }
}
"#;

const ISSUE_QUERY: &str = r#"
query Issue($issueId: String!) {
  issue(id: $issueId) {
    id
    identifier
    title
    description
    url
    state { name type }
    team { key }
    priority
    priorityLabel
    assignee { name }
    creator { name }
    project { name }
    labels { nodes { name color } }
    updatedAt
    branchName
    attachments(first: 10) {
      nodes { id title url sourceType metadata }
    }
  }
}
"#;

#[derive(Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LinearCommentUser {
    pub name: String,
    #[serde(default)]
    pub avatar_url: Option<String>,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct LinearCommentParent {
    pub id: String,
}

#[derive(Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LinearIssueComment {
    pub id: String,
    pub body: String,
    pub created_at: String,
    pub user: Option<LinearCommentUser>,
    #[serde(default)]
    pub parent: Option<LinearCommentParent>,
}

const COMMENT_PAGE_SIZE: u32 = 100;
const COMMENT_PAGE_LIMIT: usize = 20;

const ISSUE_COMMENTS_QUERY: &str = r#"
query IssueComments($issueId: String!, $first: Int!, $after: String) {
  issue(id: $issueId) {
    comments(first: $first, after: $after) {
      nodes {
        id
        body
        createdAt
        parent { id }
        user { name avatarUrl }
      }
      pageInfo { hasNextPage endCursor }
    }
  }
}
"#;

const COMMENT_CREATE_MUTATION: &str = r#"
mutation CommentCreate($input: CommentCreateInput!) {
  commentCreate(input: $input) {
    success
    comment {
      id
      body
      createdAt
      parent { id }
      user { name avatarUrl }
    }
  }
}
"#;

fn issue_comments_variables(issue_id: &str, after: Option<&str>) -> serde_json::Value {
    serde_json::json!({
        "issueId": issue_id,
        "first": COMMENT_PAGE_SIZE,
        "after": after
    })
}

fn next_comment_cursor(page_info: &LinearPageInfo) -> Option<String> {
    if !page_info.has_next_page {
        return None;
    }
    page_info
        .end_cursor
        .clone()
        .filter(|cursor| !cursor.is_empty())
}

fn comment_create_variables(
    issue_id: &str,
    body: &str,
    parent_id: Option<&str>,
) -> serde_json::Value {
    let mut input = serde_json::json!({
        "issueId": issue_id,
        "body": body
    });
    if let Some(parent) = parent_id {
        input["parentId"] = serde_json::json!(parent);
    }
    serde_json::json!({ "input": input })
}

const ISSUE_UPDATE_MUTATION: &str = r#"
mutation IssueUpdate($issueId: String!, $input: IssueUpdateInput!) {
  issueUpdate(id: $issueId, input: $input) {
    success
    issue { description }
  }
}
"#;

#[derive(Debug, Serialize, Deserialize)]
pub struct LinearWorkflowState {
    pub id: String,
    pub name: String,
    #[serde(rename = "type")]
    pub kind: String,
    pub position: f64,
}

const TEAM_STATES_QUERY: &str = r#"
query IssueTeamStates($issueId: String!) {
  issue(id: $issueId) {
    team {
      states { nodes { id name type position } }
    }
  }
}
"#;

const ISSUE_STATE_UPDATE_MUTATION: &str = r#"
mutation IssueStateUpdate($issueId: String!, $input: IssueUpdateInput!) {
  issueUpdate(id: $issueId, input: $input) {
    success
    issue { state { name type } }
  }
}
"#;

fn ordered_states(mut states: Vec<LinearWorkflowState>) -> Vec<LinearWorkflowState> {
    states.sort_by(|a, b| {
        a.position
            .partial_cmp(&b.position)
            .unwrap_or(std::cmp::Ordering::Equal)
    });
    states
}

fn issue_state_update_variables(issue_id: &str, state_id: &str) -> serde_json::Value {
    serde_json::json!({
        "issueId": issue_id,
        "input": { "stateId": state_id }
    })
}

#[derive(Debug, Serialize, Deserialize)]
pub struct LinearTeamMember {
    pub id: String,
    pub name: String,
    #[serde(default = "default_active")]
    pub active: bool,
}

fn default_active() -> bool {
    true
}

const TEAM_MEMBERS_QUERY: &str = r#"
query IssueTeamMembers($issueId: String!) {
  issue(id: $issueId) {
    team {
      members(first: 250) { nodes { id name active } }
    }
  }
}
"#;

const ISSUE_ASSIGNEE_UPDATE_MUTATION: &str = r#"
mutation IssueAssigneeUpdate($issueId: String!, $input: IssueUpdateInput!) {
  issueUpdate(id: $issueId, input: $input) {
    success
    issue { assignee { name } }
  }
}
"#;

fn active_members_by_name(members: Vec<LinearTeamMember>) -> Vec<LinearTeamMember> {
    let mut active: Vec<LinearTeamMember> =
        members.into_iter().filter(|member| member.active).collect();
    active.sort_by_key(|member| member.name.to_lowercase());
    active
}

fn issue_assignee_update_variables(issue_id: &str, assignee_id: Option<&str>) -> serde_json::Value {
    serde_json::json!({
        "issueId": issue_id,
        "input": { "assigneeId": assignee_id }
    })
}

#[tauri::command]
pub async fn linear_validate_connection(
    credential_id: String,
    token: Option<String>,
    cache: State<'_, LinearTokenCache>,
) -> Result<LinearViewer, LinearError> {
    let token =
        integration_credentials::secret_to_verify(PROVIDER, &credential_id, token, cache.0)?;
    let viewer: ViewerResponse = graphql(&token, VIEWER_QUERY, None).await?;
    Ok(viewer.viewer)
}

#[tauri::command]
pub async fn linear_connect(
    credential_id: String,
    token: Option<String>,
    cache: State<'_, LinearTokenCache>,
) -> Result<(), LinearError> {
    let token =
        integration_credentials::secret_to_verify(PROVIDER, &credential_id, token, cache.0)?;
    integration_credentials::store_secret(&credential_id, &token, cache.0)?;
    Ok(())
}

#[tauri::command]
pub async fn linear_fetch_assigned_issues(
    workspace_id: String,
    project_id: Option<String>,
    team_id: Option<String>,
    cache: State<'_, LinearTokenCache>,
) -> Result<Vec<LinearIssue>, LinearError> {
    let token = read_token(&workspace_id, project_id.as_deref(), &cache)?;
    let mut filter = serde_json::json!({
        "assignee": { "isMe": { "eq": true } },
        "state": { "type": { "nin": ["completed", "canceled"] } }
    });
    if let Some(team_id) = team_id {
        filter["team"] = serde_json::json!({ "id": { "eq": team_id } });
    }
    let resp: IssuesResponse = graphql(
        &token,
        ISSUES_QUERY,
        Some(serde_json::json!({ "filter": filter })),
    )
    .await?;
    Ok(resp.issues.nodes)
}

fn search_filter(search: &TaskSearch) -> serde_json::Value {
    let mut clauses: Vec<serde_json::Value> = Vec::new();
    let phrases: Vec<serde_json::Value> = search
        .plain_phrases()
        .iter()
        .map(|words| {
            let all: Vec<serde_json::Value> = words
                .iter()
                .map(|word| {
                    serde_json::json!({ "or": [
                        { "title": { "containsIgnoreCaseAndAccent": word } },
                        { "description": { "containsIgnoreCaseAndAccent": word } }
                    ] })
                })
                .collect();
            serde_json::json!({ "and": all })
        })
        .collect();
    if !phrases.is_empty() {
        clauses.push(serde_json::json!({ "or": phrases }));
    }
    match search.state {
        TaskState::Open => clauses
            .push(serde_json::json!({ "state": { "type": { "nin": ["completed", "canceled"] } } })),
        TaskState::Done => clauses
            .push(serde_json::json!({ "state": { "type": { "in": ["completed", "canceled"] } } })),
        TaskState::All => {}
    }
    if search.is_mine {
        clauses.push(serde_json::json!({ "assignee": { "isMe": { "eq": true } } }));
    }
    match clauses.is_empty() {
        true => serde_json::json!({}),
        false => serde_json::json!({ "and": clauses }),
    }
}

#[tauri::command]
pub async fn linear_search_issues(
    workspace_id: String,
    project_id: Option<String>,
    phrases: Vec<Vec<String>>,
    state: TaskState,
    is_mine: bool,
    cache: State<'_, LinearTokenCache>,
) -> Result<Vec<LinearIssue>, LinearError> {
    let search = TaskSearch {
        phrases,
        state,
        is_mine,
    };
    let token = read_token(&workspace_id, project_id.as_deref(), &cache)?;
    let resp: IssuesResponse = graphql(
        &token,
        ISSUES_QUERY,
        Some(serde_json::json!({ "filter": search_filter(&search) })),
    )
    .await?;
    Ok(resp.issues.nodes)
}

#[tauri::command]
pub async fn linear_fetch_issue(
    workspace_id: String,
    project_id: Option<String>,
    issue_id: String,
    cache: State<'_, LinearTokenCache>,
) -> Result<LinearIssue, LinearError> {
    let token = read_token(&workspace_id, project_id.as_deref(), &cache)?;
    let resp: IssueResponse = graphql(
        &token,
        ISSUE_QUERY,
        Some(serde_json::json!({ "issueId": issue_id })),
    )
    .await?;
    resp.issue
        .ok_or_else(|| LinearError::InvalidShape("missing issue".into()))
}

#[tauri::command]
pub async fn linear_fetch_issues_by_ids(
    workspace_id: String,
    project_id: Option<String>,
    issue_ids: Vec<String>,
    cache: State<'_, LinearTokenCache>,
) -> Result<Vec<LinearIssue>, LinearError> {
    let token = read_token(&workspace_id, project_id.as_deref(), &cache)?;
    let resp: IssuesResponse = graphql(
        &token,
        ISSUES_BY_ID_QUERY,
        Some(serde_json::json!({ "ids": issue_ids })),
    )
    .await?;
    Ok(resp.issues.nodes)
}

#[tauri::command]
pub async fn linear_fetch_team_keys(
    workspace_id: String,
    project_id: Option<String>,
    cache: State<'_, LinearTokenCache>,
) -> Result<Vec<String>, LinearError> {
    let token = read_token(&workspace_id, project_id.as_deref(), &cache)?;
    let resp: TeamKeysResponse = graphql(&token, TEAM_KEYS_QUERY, None).await?;
    Ok(resp.teams.nodes.into_iter().map(|node| node.key).collect())
}

#[tauri::command]
pub async fn linear_fetch_issue_comments(
    workspace_id: String,
    project_id: Option<String>,
    issue_id: String,
    cache: State<'_, LinearTokenCache>,
) -> Result<Vec<LinearIssueComment>, LinearError> {
    let token = read_token(&workspace_id, project_id.as_deref(), &cache)?;
    let mut comments: Vec<LinearIssueComment> = Vec::new();
    let mut cursor: Option<String> = None;
    for _ in 0..COMMENT_PAGE_LIMIT {
        let resp: IssueCommentsResponse = graphql(
            &token,
            ISSUE_COMMENTS_QUERY,
            Some(issue_comments_variables(&issue_id, cursor.as_deref())),
        )
        .await?;
        let page = resp
            .issue
            .ok_or_else(|| LinearError::InvalidShape("missing issue".into()))?
            .comments;
        comments.extend(page.nodes);
        cursor = next_comment_cursor(&page.page_info);
        if cursor.is_none() {
            break;
        }
    }
    comments.sort_by(|a, b| a.created_at.cmp(&b.created_at));
    Ok(comments)
}

#[tauri::command]
pub async fn linear_create_comment(
    workspace_id: String,
    project_id: Option<String>,
    issue_id: String,
    body: String,
    parent_id: Option<String>,
    cache: State<'_, LinearTokenCache>,
) -> Result<LinearIssueComment, LinearError> {
    let token = read_token(&workspace_id, project_id.as_deref(), &cache)?;
    let resp: CommentCreateResponse = graphql(
        &token,
        COMMENT_CREATE_MUTATION,
        Some(comment_create_variables(
            &issue_id,
            &body,
            parent_id.as_deref(),
        )),
    )
    .await?;
    if !resp.comment_create.success {
        return Err(LinearError::GraphQl(format!(
            "commentCreate rejected for {}",
            issue_id
        )));
    }
    resp.comment_create
        .comment
        .ok_or_else(|| LinearError::InvalidShape("missing comment".into()))
}

#[tauri::command]
pub async fn linear_update_issue(
    workspace_id: String,
    project_id: Option<String>,
    issue_id: String,
    description: String,
    cache: State<'_, LinearTokenCache>,
) -> Result<String, LinearError> {
    let token = read_token(&workspace_id, project_id.as_deref(), &cache)?;
    let resp: IssueUpdateResponse = graphql(
        &token,
        ISSUE_UPDATE_MUTATION,
        Some(serde_json::json!({
            "issueId": issue_id,
            "input": { "description": description }
        })),
    )
    .await?;
    if !resp.issue_update.success {
        return Err(LinearError::GraphQl(format!(
            "issueUpdate rejected for {}",
            issue_id
        )));
    }
    let issue = resp
        .issue_update
        .issue
        .ok_or_else(|| LinearError::InvalidShape("missing issue".into()))?;
    Ok(issue.description.unwrap_or_default())
}

#[tauri::command]
pub async fn linear_fetch_team_states(
    workspace_id: String,
    project_id: Option<String>,
    issue_id: String,
    cache: State<'_, LinearTokenCache>,
) -> Result<Vec<LinearWorkflowState>, LinearError> {
    let token = read_token(&workspace_id, project_id.as_deref(), &cache)?;
    let resp: TeamStatesResponse = graphql(
        &token,
        TEAM_STATES_QUERY,
        Some(serde_json::json!({ "issueId": issue_id })),
    )
    .await?;
    let issue = resp
        .issue
        .ok_or_else(|| LinearError::InvalidShape("missing issue".into()))?;
    Ok(ordered_states(issue.team.states.nodes))
}

#[tauri::command]
pub async fn linear_update_issue_state(
    workspace_id: String,
    project_id: Option<String>,
    issue_id: String,
    state_id: String,
    cache: State<'_, LinearTokenCache>,
) -> Result<LinearIssueState, LinearError> {
    let token = read_token(&workspace_id, project_id.as_deref(), &cache)?;
    let resp: IssueStateUpdateResponse = graphql(
        &token,
        ISSUE_STATE_UPDATE_MUTATION,
        Some(issue_state_update_variables(&issue_id, &state_id)),
    )
    .await?;
    if !resp.issue_update.success {
        return Err(LinearError::GraphQl(format!(
            "issueUpdate rejected for {}",
            issue_id
        )));
    }
    resp.issue_update
        .issue
        .map(|issue| issue.state)
        .ok_or_else(|| LinearError::InvalidShape("missing issue".into()))
}

#[tauri::command]
pub async fn linear_fetch_team_members(
    workspace_id: String,
    project_id: Option<String>,
    issue_id: String,
    cache: State<'_, LinearTokenCache>,
) -> Result<Vec<LinearTeamMember>, LinearError> {
    let token = read_token(&workspace_id, project_id.as_deref(), &cache)?;
    let resp: TeamMembersResponse = graphql(
        &token,
        TEAM_MEMBERS_QUERY,
        Some(serde_json::json!({ "issueId": issue_id })),
    )
    .await?;
    let issue = resp
        .issue
        .ok_or_else(|| LinearError::InvalidShape("missing issue".into()))?;
    Ok(active_members_by_name(issue.team.members.nodes))
}

#[tauri::command]
pub async fn linear_update_issue_assignee(
    workspace_id: String,
    project_id: Option<String>,
    issue_id: String,
    assignee_id: Option<String>,
    cache: State<'_, LinearTokenCache>,
) -> Result<Option<LinearIssuePerson>, LinearError> {
    let token = read_token(&workspace_id, project_id.as_deref(), &cache)?;
    let resp: IssueAssigneeUpdateResponse = graphql(
        &token,
        ISSUE_ASSIGNEE_UPDATE_MUTATION,
        Some(issue_assignee_update_variables(
            &issue_id,
            assignee_id.as_deref(),
        )),
    )
    .await?;
    if !resp.issue_update.success {
        return Err(LinearError::GraphQl(format!(
            "issueUpdate rejected for {}",
            issue_id
        )));
    }
    resp.issue_update
        .issue
        .map(|issue| issue.assignee)
        .ok_or_else(|| LinearError::InvalidShape("missing issue".into()))
}

#[derive(Deserialize)]
struct TeamMembers {
    members: Nodes<LinearTeamMember>,
}

#[derive(Deserialize)]
struct IssueTeamMembers {
    team: TeamMembers,
}

#[derive(Deserialize)]
struct TeamMembersResponse {
    issue: Option<IssueTeamMembers>,
}

#[derive(Deserialize)]
struct IssueWithAssignee {
    assignee: Option<LinearIssuePerson>,
}

#[derive(Deserialize)]
struct IssueAssigneeUpdatePayload {
    success: bool,
    issue: Option<IssueWithAssignee>,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct IssueAssigneeUpdateResponse {
    issue_update: IssueAssigneeUpdatePayload,
}

#[derive(Deserialize)]
struct TeamStates {
    states: Nodes<LinearWorkflowState>,
}

#[derive(Deserialize)]
struct IssueTeam {
    team: TeamStates,
}

#[derive(Deserialize)]
struct TeamStatesResponse {
    issue: Option<IssueTeam>,
}

#[derive(Deserialize)]
struct IssueWithState {
    state: LinearIssueState,
}

#[derive(Deserialize)]
struct IssueStateUpdatePayload {
    success: bool,
    issue: Option<IssueWithState>,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct IssueStateUpdateResponse {
    issue_update: IssueStateUpdatePayload,
}

#[derive(Deserialize)]
struct ViewerResponse {
    viewer: LinearViewer,
}

#[derive(Deserialize)]
struct LinearTeamKey {
    key: String,
}

#[derive(Deserialize)]
struct TeamKeysResponse {
    teams: Nodes<LinearTeamKey>,
}

#[derive(Deserialize)]
struct Nodes<T> {
    nodes: Vec<T>,
}

#[derive(Deserialize)]
struct IssuesResponse {
    issues: Nodes<LinearIssue>,
}

#[derive(Deserialize)]
struct IssueResponse {
    issue: Option<LinearIssue>,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct LinearPageInfo {
    #[serde(default)]
    has_next_page: bool,
    #[serde(default)]
    end_cursor: Option<String>,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct CommentPage {
    nodes: Vec<LinearIssueComment>,
    page_info: LinearPageInfo,
}

#[derive(Deserialize)]
struct IssueComments {
    comments: CommentPage,
}

#[derive(Deserialize)]
struct IssueCommentsResponse {
    issue: Option<IssueComments>,
}

#[derive(Deserialize)]
struct IssueDescription {
    description: Option<String>,
}

#[derive(Deserialize)]
struct IssueUpdatePayload {
    success: bool,
    issue: Option<IssueDescription>,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct IssueUpdateResponse {
    issue_update: IssueUpdatePayload,
}

#[derive(Deserialize)]
struct CommentCreatePayload {
    success: bool,
    comment: Option<LinearIssueComment>,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct CommentCreateResponse {
    comment_create: CommentCreatePayload,
}

#[cfg(test)]
mod wire_shape;

#[cfg(test)]
mod tests {
    use super::*;

    fn search_of(phrases: &[&[&str]], state: TaskState, is_mine: bool) -> TaskSearch {
        TaskSearch {
            phrases: phrases
                .iter()
                .map(|words| words.iter().map(|word| word.to_string()).collect())
                .collect(),
            state,
            is_mine,
        }
    }

    #[test]
    fn search_filter_wants_every_word_of_one_phrase_in_the_title_or_the_text() {
        let filter = search_filter(&search_of(
            &[&["scheda", "pagament"], &["payout", "card"]],
            TaskState::Open,
            false,
        ));

        let phrases = &filter["and"][0]["or"];
        assert_eq!(phrases.as_array().unwrap().len(), 2);
        assert_eq!(phrases[1]["and"].as_array().unwrap().len(), 2);
        assert_eq!(
            phrases[1]["and"][0]["or"][0]["title"]["containsIgnoreCaseAndAccent"],
            "payout"
        );
        assert_eq!(
            phrases[1]["and"][1]["or"][1]["description"]["containsIgnoreCaseAndAccent"],
            "card"
        );
        assert_eq!(
            filter["and"][1]["state"]["type"]["nin"],
            serde_json::json!(["completed", "canceled"])
        );
        assert_eq!(filter["and"].as_array().unwrap().len(), 2);
    }

    #[test]
    fn search_filter_without_words_keeps_only_the_scope() {
        assert_eq!(
            search_filter(&search_of(&[], TaskState::All, true)),
            serde_json::json!({ "and": [{ "assignee": { "isMe": { "eq": true } } }] })
        );
        assert_eq!(
            search_filter(&search_of(&[], TaskState::Done, false)),
            serde_json::json!({ "and": [{ "state": { "type": { "in": ["completed", "canceled"] } } }] })
        );
    }

    #[test]
    fn comment_create_variables_nest_the_issue_and_the_body_under_input() {
        let variables = comment_create_variables("issue-42", "ship it", None);

        assert_eq!(variables["input"]["issueId"], "issue-42");
        assert_eq!(variables["input"]["body"], "ship it");
        assert!(variables.get("issueId").is_none());
        assert!(variables.get("body").is_none());
    }

    #[test]
    fn comment_create_variables_leave_out_the_parent_for_a_new_thread() {
        let variables = comment_create_variables("issue-42", "ship it", None);

        assert!(variables["input"].get("parentId").is_none());
    }

    #[test]
    fn comment_create_variables_nest_the_parent_for_a_reply() {
        let variables = comment_create_variables("issue-42", "ship it", Some("comment-7"));

        assert_eq!(variables["input"]["parentId"], "comment-7");
        assert_eq!(variables["input"]["body"], "ship it");
    }

    #[test]
    fn comment_page_cursor_stops_on_the_last_page() {
        let more = LinearPageInfo {
            has_next_page: true,
            end_cursor: Some("cursor-2".into()),
        };
        let last = LinearPageInfo {
            has_next_page: false,
            end_cursor: Some("cursor-3".into()),
        };

        assert_eq!(next_comment_cursor(&more), Some("cursor-2".to_string()));
        assert_eq!(next_comment_cursor(&last), None);
    }

    #[test]
    fn comment_parses_its_parent_and_the_author_avatar() {
        let raw = r#"{
            "id": "c2",
            "body": "agreed",
            "createdAt": "2026-09-20T10:00:00Z",
            "parent": { "id": "c1" },
            "user": { "name": "Robin Vale", "avatarUrl": "https://linear.example/robin.png" }
        }"#;
        let comment: LinearIssueComment = serde_json::from_str(raw).unwrap();

        assert_eq!(
            comment.parent.map(|parent| parent.id),
            Some("c1".to_string())
        );
        assert_eq!(
            comment.user.and_then(|user| user.avatar_url),
            Some("https://linear.example/robin.png".to_string())
        );
    }

    #[test]
    fn issue_comments_query_pages_and_asks_for_the_parent() {
        assert!(ISSUE_COMMENTS_QUERY.contains("comments(first: $first, after: $after)"));
        assert!(ISSUE_COMMENTS_QUERY.contains("parent { id }"));
        assert!(ISSUE_COMMENTS_QUERY.contains("pageInfo { hasNextPage endCursor }"));
    }

    #[test]
    fn comment_create_mutation_asks_linear_for_the_created_comment_back() {
        assert!(COMMENT_CREATE_MUTATION.contains("$input: CommentCreateInput!"));
        assert!(COMMENT_CREATE_MUTATION.contains("commentCreate(input: $input)"));
        assert!(COMMENT_CREATE_MUTATION.contains("createdAt"));
    }

    #[test]
    fn issue_state_update_sends_only_the_state_under_input() {
        let variables = issue_state_update_variables("issue-42", "state-7");

        assert_eq!(variables["issueId"], "issue-42");
        assert_eq!(variables["input"]["stateId"], "state-7");
        assert!(variables["input"].get("description").is_none());
        assert!(ISSUE_STATE_UPDATE_MUTATION.contains("issue { state { name type } }"));
    }

    #[test]
    fn issue_assignee_update_sends_the_assignee_or_null_under_input() {
        let assigned = issue_assignee_update_variables("issue-42", Some("user-7"));
        let cleared = issue_assignee_update_variables("issue-42", None);

        assert_eq!(assigned["issueId"], "issue-42");
        assert_eq!(assigned["input"]["assigneeId"], "user-7");
        assert!(cleared["input"]["assigneeId"].is_null());
        assert!(ISSUE_ASSIGNEE_UPDATE_MUTATION.contains("issue { assignee { name } }"));
    }

    #[test]
    fn team_members_keep_only_active_people_sorted_by_name() {
        let member = |id: &str, name: &str, active: bool| LinearTeamMember {
            id: id.into(),
            name: name.into(),
            active,
        };
        let members = active_members_by_name(vec![
            member("u1", "zoe", true),
            member("u2", "Ada", true),
            member("u3", "Mia", false),
        ]);

        assert_eq!(
            members.iter().map(|m| m.id.as_str()).collect::<Vec<_>>(),
            vec!["u2", "u1"]
        );
    }

    #[test]
    fn team_states_come_back_in_the_order_linear_draws_them() {
        let state = |id: &str, position: f64| LinearWorkflowState {
            id: id.into(),
            name: id.into(),
            kind: "started".into(),
            position,
        };

        let ordered = ordered_states(vec![
            state("done", 3.0),
            state("todo", 1.0),
            state("doing", 2.0),
        ]);

        assert_eq!(
            ordered.iter().map(|s| s.id.as_str()).collect::<Vec<_>>(),
            vec!["todo", "doing", "done"]
        );
    }

    #[test]
    fn issue_parses_its_creator_and_tolerates_a_missing_one() {
        let base = r#"{
            "id": "i1", "identifier": "NW-214", "title": "Retry the webhook",
            "description": null, "url": "https://linear.example/NW-214",
            "state": { "name": "Todo", "type": "unstarted" }, "team": { "key": "NW" },
            "priority": 0, "priorityLabel": "No priority", "assignee": null,
            "project": null, "labels": { "nodes": [] }, "updatedAt": "2026-09-20T10:00:00Z",
            "branchName": "nw-214", "attachments": { "nodes": [] }CREATOR
        }"#;
        let with: LinearIssue = serde_json::from_str(
            &base.replace("CREATOR", r#", "creator": { "name": "Mara Lin" }"#),
        )
        .unwrap();
        let without: LinearIssue = serde_json::from_str(&base.replace("CREATOR", "")).unwrap();

        assert_eq!(with.creator.map(|c| c.name), Some("Mara Lin".to_string()));
        assert!(without.creator.is_none());
        assert!(ISSUE_QUERY.contains("creator { name }"));
        assert!(ISSUES_QUERY.contains("creator { name }"));
    }

    #[tokio::test]
    async fn a_silent_server_times_out_on_every_request_path() {
        use crate::integrations::http::test_support::{
            assert_error_shape, silent_server, within_bound,
        };
        let server = silent_server();
        let error = within_bound(graphql_at::<serde_json::Value>(
            &server.base,
            "token",
            "query { viewer { id } }",
            None,
        ))
        .await
        .unwrap_err();
        assert_error_shape(&error, "timeout");
    }

    #[tokio::test]
    async fn a_refused_connection_keeps_the_http_kind() {
        use crate::integrations::http::test_support::{
            assert_error_shape, closed_base, within_bound,
        };
        let base = closed_base();
        let error = within_bound(graphql_at::<serde_json::Value>(
            &base,
            "token",
            "query { viewer { id } }",
            None,
        ))
        .await
        .unwrap_err();
        assert_error_shape(&error, "http");
    }

    #[test]
    fn every_http_status_reads_as_one_failure_kind_on_the_wire() {
        for (status, kind) in [
            (0u16, "network"),
            (401, "bad_credentials"),
            (403, "denied"),
            (404, "not_found"),
            (500, "failed"),
            (502, "failed"),
        ] {
            let wire = serde_json::to_value(http_failure(status, None, "body".into())).unwrap();
            assert_eq!(wire["failureKind"], kind, "status {status}");
            assert_eq!(wire["status"], status, "status {status}");
        }
        let limited = serde_json::to_value(http_failure(429, Some(9), "slow".into())).unwrap();
        assert_eq!(limited["kind"], "rate_limited");
        assert_eq!(limited["retryAfterSeconds"], 9);
        let graphql = serde_json::to_value(LinearError::GraphQl("x".into())).unwrap();
        assert!(graphql.get("failureKind").is_none());
    }

    #[test]
    fn an_ended_key_reads_as_bad_credentials_whatever_status_carries_it() {
        let body = r#"{"errors":[{"message":"Authentication required, not authenticated","extensions":{"type":"authentication error","userError":true}}]}"#;
        for error in [
            http_failure(400, None, body.into()),
            http_failure(401, None, body.into()),
            LinearError::GraphQl(body.into()),
        ] {
            let wire = serde_json::to_value(error).unwrap();
            assert_eq!(wire["failureKind"], "bad_credentials");
        }
    }

    #[tokio::test]
    async fn a_gateway_error_page_is_an_http_error_not_a_decode_error() {
        use crate::integrations::http::test_support::{http_response, serve_once, within_bound};
        let base = serve_once(http_response(
            "502 Bad Gateway",
            &[("Content-Type", "text/html")],
            "<html>bad gateway</html>",
        ))
        .await;
        let error = within_bound(graphql_at::<serde_json::Value>(
            &base,
            "token",
            "query { viewer { id } }",
            None,
        ))
        .await
        .unwrap_err();
        assert!(matches!(
            error,
            LinearError::Http { status: 502, ref body } if body.contains("bad gateway")
        ));
        let wire = serde_json::to_value(&error).unwrap();
        assert_eq!(wire["failureKind"], "failed");
        assert_eq!(wire["status"], 502);
    }

    #[tokio::test]
    async fn a_rate_limited_answer_keeps_the_retry_hint() {
        use crate::integrations::http::test_support::{http_response, serve_once, within_bound};
        let base = serve_once(http_response(
            "429 Too Many Requests",
            &[("Retry-After", "9")],
            "{}",
        ))
        .await;
        let error = within_bound(graphql_at::<serde_json::Value>(
            &base,
            "token",
            "query { viewer { id } }",
            None,
        ))
        .await
        .unwrap_err();
        assert!(matches!(
            error,
            LinearError::RateLimited {
                retry_after_seconds: Some(9),
                ..
            }
        ));
    }

    #[tokio::test]
    async fn a_good_answer_that_is_not_json_is_a_shape_error() {
        use crate::integrations::http::test_support::{http_response, serve_once, within_bound};
        let base = serve_once(http_response("200 OK", &[], "not json")).await;
        let error = within_bound(graphql_at::<serde_json::Value>(
            &base,
            "token",
            "query { viewer { id } }",
            None,
        ))
        .await
        .unwrap_err();
        assert!(matches!(error, LinearError::InvalidShape(_)));
    }
}
