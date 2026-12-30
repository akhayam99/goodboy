use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use tauri::State;

use super::{
    adf_field_to_markdown, api_base, browse_url, get_json, next_project_offset, read_token,
    send_json, site_root, text_to_adf, Credentials, JiraError, JiraProjectPage, JiraSearchPage,
    JiraTokenCache, JiraUser, PROJECT_PAGE_SIZE, PROVIDER,
};
use crate::integrations::new_issue::flight::create_once;
use crate::integrations::new_issue::{
    bound_text, mentions, CreatedIssue, IssueContainer, IssueDraft, IssuePerson, IssuePlaces,
    NewIssueError, NEWEST,
};
use crate::integrations::quote::quoted_literal;
use crate::util::limits::MAX_PAGES;
use crate::util::percent_encode;

const META_PAGE_SIZE: i64 = 200;
const PEOPLE: u32 = 200;
const USUAL_TYPE: &str = "task";
const PERSON_FIELD: &str = "assignee";
const FILLED_FIELDS: [&str; 6] = [
    "project",
    "issuetype",
    "summary",
    "description",
    "reporter",
    PERSON_FIELD,
];
const NO_TYPE: &str = "This project takes no kind of task that can be made from here.";

struct Site {
    root: String,
    base: String,
    email: String,
    token: String,
}

impl Site {
    fn credentials(&self) -> Credentials<'_> {
        Credentials {
            root: &self.root,
            email: &self.email,
            token: &self.token,
        }
    }
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct JiraIssueKind {
    pub type_id: String,
    pub type_name: String,
    pub needs: Vec<String>,
    pub is_person_needed: bool,
}

#[derive(Debug, Deserialize)]
struct IssueType {
    id: String,
    name: String,
    #[serde(default)]
    subtask: bool,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct IssueTypes {
    #[serde(default)]
    issue_types: Vec<IssueType>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct IssueField {
    field_id: String,
    name: String,
    #[serde(default)]
    required: bool,
    #[serde(default)]
    has_default_value: bool,
}

#[derive(Debug, Deserialize)]
struct IssueFields {
    #[serde(default)]
    fields: Vec<IssueField>,
    #[serde(default)]
    total: i64,
}

#[derive(Debug, Deserialize)]
struct Made {
    key: String,
}

fn new_issue_error(error: JiraError) -> NewIssueError {
    let message = error.to_string();
    match &error {
        JiraError::NoToken(_) | JiraError::Credential(_) | JiraError::Secret(_) => {
            NewIssueError::BadKey(message)
        }
        JiraError::InvalidInput(_) | JiraError::InsecureHost(_) => NewIssueError::Refused(message),
        _ => NewIssueError::of_failure(error.failure(), &message),
    }
}

fn read_error(error: JiraError) -> NewIssueError {
    new_issue_error(error).before_the_write()
}

fn site_of(
    workspace_id: &str,
    project_id: Option<&str>,
    cache: &JiraTokenCache,
) -> Result<Site, NewIssueError> {
    let site_url = bound_text(PROVIDER, workspace_id, project_id, "siteUrl")?;
    let email = bound_text(PROVIDER, workspace_id, project_id, "email")?;
    let token = read_token(workspace_id, project_id, cache).map_err(read_error)?;
    Ok(Site {
        root: site_root(&site_url).map_err(read_error)?,
        base: api_base(&site_url).map_err(read_error)?,
        email,
        token,
    })
}

fn is_link(text: &str) -> bool {
    (text.starts_with("https://") || text.starts_with("http://"))
        && !text.contains(char::is_whitespace)
}

fn link_lines(document: &mut Value) {
    let Some(blocks) = document["content"].as_array_mut() else {
        return;
    };
    for node in blocks
        .iter_mut()
        .filter_map(|block| block.pointer_mut("/content/0"))
    {
        let Some(link) = node["text"].as_str().filter(|text| is_link(text)) else {
            continue;
        };
        node["marks"] = json!([{ "type": "link", "attrs": { "href": link } }]);
    }
}

fn fields_of(draft: &IssueDraft, type_id: &str) -> Value {
    let mut description = text_to_adf(&draft.body);
    link_lines(&mut description);
    let mut fields = json!({
        "project": { "key": draft.container },
        "issuetype": { "id": type_id },
        "summary": draft.title,
        "description": description,
    });
    if let Some(assignee) = draft.assignee() {
        fields[PERSON_FIELD] = json!({ "id": assignee });
    }
    json!({ "fields": fields })
}

async fn find(site: &Site, draft: &IssueDraft) -> Result<Vec<CreatedIssue>, NewIssueError> {
    let jql = format!(
        "project = {} ORDER BY created DESC",
        quoted_literal(draft.container.trim())
    );
    let url = format!(
        "{}/search/jql?jql={}&fields=description&maxResults={NEWEST}",
        site.base,
        percent_encode(&jql)
    );
    let page: JiraSearchPage = get_json(&site.credentials(), &url)
        .await
        .map_err(new_issue_error)?;
    let hits = page.issues.into_iter().filter(|issue| {
        let text = issue
            .fields
            .as_ref()
            .map(|fields| adf_field_to_markdown(fields.description.as_ref()))
            .unwrap_or_default();
        mentions(&text, &draft.source)
    });
    Ok(hits
        .map(|issue| CreatedIssue {
            url: browse_url(&site.root, &issue.key),
            key: issue.key,
            is_person_lost: false,
        })
        .collect())
}

async fn write(
    site: &Site,
    draft: &IssueDraft,
    type_id: &str,
) -> Result<CreatedIssue, NewIssueError> {
    let made: Made = send_json(
        &site.credentials(),
        reqwest::Method::POST,
        &format!("{}/issue", site.base),
        &fields_of(draft, type_id),
    )
    .await
    .map_err(new_issue_error)?;
    Ok(CreatedIssue {
        url: browse_url(&site.root, &made.key),
        key: made.key,
        is_person_lost: false,
    })
}

async fn create(site: &Site, draft: &IssueDraft) -> Result<CreatedIssue, NewIssueError> {
    let Some(type_id) = draft.type_id.as_deref() else {
        return Err(NewIssueError::Refused(NO_TYPE.to_string()));
    };
    create_once(draft, || find(site, draft), write(site, draft, type_id)).await
}

async fn places(site: &Site) -> Result<IssuePlaces, NewIssueError> {
    let mut places = Vec::new();
    let mut start_at: i64 = 0;
    for _ in 0..MAX_PAGES {
        let url = format!(
            "{}/project/search?action=create&orderBy=name&startAt={start_at}&maxResults={PROJECT_PAGE_SIZE}",
            site.base
        );
        let page: JiraProjectPage = get_json(&site.credentials(), &url)
            .await
            .map_err(read_error)?;
        let next = next_project_offset(&page);
        places.extend(page.values.into_iter().map(|project| IssueContainer {
            id: project.key,
            name: project.name,
            is_public: None,
        }));
        match next {
            Some(offset) if offset > start_at => start_at = offset,
            _ => {
                return Ok(IssuePlaces {
                    places,
                    is_cut: false,
                })
            }
        }
    }
    Ok(IssuePlaces {
        places,
        is_cut: true,
    })
}

async fn people(site: &Site, project: &str) -> Result<Vec<IssuePerson>, NewIssueError> {
    let url = format!(
        "{}/user/assignable/search?project={}&maxResults={PEOPLE}",
        site.base,
        percent_encode(project)
    );
    let found: Vec<JiraUser> = get_json(&site.credentials(), &url)
        .await
        .map_err(read_error)?;
    Ok(found
        .into_iter()
        .filter(|user| user.active != Some(false))
        .map(|user| IssuePerson {
            id: user.account_id,
            name: user.display_name,
        })
        .collect())
}

fn usual_type(types: Vec<IssueType>) -> Option<IssueType> {
    let mut whole: Vec<IssueType> = types.into_iter().filter(|kind| !kind.subtask).collect();
    let at = whole
        .iter()
        .position(|kind| kind.name.eq_ignore_ascii_case(USUAL_TYPE))
        .unwrap_or(0);
    (at < whole.len()).then(|| whole.swap_remove(at))
}

async fn required_fields(site: &Site, types_url: &str) -> Result<Vec<IssueField>, NewIssueError> {
    let mut required = Vec::new();
    let mut start_at: i64 = 0;
    for _ in 0..MAX_PAGES {
        let url = format!("{types_url}?startAt={start_at}&maxResults={META_PAGE_SIZE}");
        let page: IssueFields = get_json(&site.credentials(), &url)
            .await
            .map_err(read_error)?;
        let read = page.fields.len() as i64;
        required.extend(
            page.fields
                .into_iter()
                .filter(|field| field.required && !field.has_default_value),
        );
        start_at += read;
        if read == 0 || start_at >= page.total {
            break;
        }
    }
    Ok(required)
}

async fn issue_kind(site: &Site, project: &str) -> Result<JiraIssueKind, NewIssueError> {
    let types_url = format!(
        "{}/issue/createmeta/{}/issuetypes",
        site.base,
        percent_encode(project)
    );
    let types: IssueTypes = get_json(
        &site.credentials(),
        &format!("{types_url}?maxResults={META_PAGE_SIZE}"),
    )
    .await
    .map_err(read_error)?;
    let kind =
        usual_type(types.issue_types).ok_or_else(|| NewIssueError::Refused(NO_TYPE.to_string()))?;
    let required =
        required_fields(site, &format!("{types_url}/{}", percent_encode(&kind.id))).await?;
    Ok(JiraIssueKind {
        type_id: kind.id,
        type_name: kind.name,
        is_person_needed: required.iter().any(|field| field.field_id == PERSON_FIELD),
        needs: required
            .into_iter()
            .filter(|field| !FILLED_FIELDS.contains(&field.field_id.as_str()))
            .map(|field| field.name)
            .collect(),
    })
}

#[tauri::command]
pub async fn jira_create_issue(
    workspace_id: String,
    project_id: Option<String>,
    draft: IssueDraft,
    cache: State<'_, JiraTokenCache>,
) -> Result<CreatedIssue, NewIssueError> {
    let site = site_of(&workspace_id, project_id.as_deref(), &cache)?;
    create(&site, &draft).await
}

#[tauri::command]
pub async fn jira_issue_places(
    workspace_id: String,
    project_id: Option<String>,
    cache: State<'_, JiraTokenCache>,
) -> Result<IssuePlaces, NewIssueError> {
    places(&site_of(&workspace_id, project_id.as_deref(), &cache)?).await
}

#[tauri::command]
pub async fn jira_issue_people(
    workspace_id: String,
    project_id: Option<String>,
    container: String,
    cache: State<'_, JiraTokenCache>,
) -> Result<Vec<IssuePerson>, NewIssueError> {
    let site = site_of(&workspace_id, project_id.as_deref(), &cache)?;
    people(&site, &container).await
}

#[tauri::command]
pub async fn jira_issue_kind(
    workspace_id: String,
    project_id: Option<String>,
    container: String,
    cache: State<'_, JiraTokenCache>,
) -> Result<JiraIssueKind, NewIssueError> {
    let site = site_of(&workspace_id, project_id.as_deref(), &cache)?;
    issue_kind(&site, &container).await
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::integrations::new_issue::testing::{draft_from, Reply, ScriptedHost};
    use crate::util::wire_shape::assert_wire_roundtrip;

    async fn site(replies: Vec<Reply>) -> (ScriptedHost, Site) {
        let host = ScriptedHost::start(replies).await;
        let site = Site {
            root: site_root(&host.base).expect("root"),
            base: api_base(&host.base).expect("base"),
            email: "robin@harborline.example".to_string(),
            token: "stand-in".to_string(),
        };
        (host, site)
    }

    fn task_from(source: &str) -> IssueDraft {
        IssueDraft {
            container: "HBL".to_string(),
            type_id: Some("10001".to_string()),
            ..draft_from(source)
        }
    }

    fn no_issues() -> Reply {
        Reply::Json(200, json!({ "issues": [] }))
    }

    #[tokio::test]
    async fn the_task_goes_to_the_project_on_the_sheet_and_its_link_can_be_pressed() {
        let source = "https://slack.example/jira-body";
        let (host, site) = site(vec![
            no_issues(),
            Reply::Json(201, json!({ "id": "1", "key": "HBL-9", "self": "x" })),
        ])
        .await;
        let mut draft = task_from(source);
        draft.assignee_id = Some("acc-1".to_string());

        let issue = create(&site, &draft).await.expect("made");

        assert_eq!(issue.key, "HBL-9");
        assert_eq!(issue.url, format!("{}/browse/HBL-9", host.base));
        let asks = host.asks();
        assert!(asks[0].line.starts_with("GET /rest/api/3/search/jql?jql="));
        assert_eq!(asks[1].line, "POST /rest/api/3/issue");
        let fields = &asks[1].body["fields"];
        assert_eq!(fields["project"], json!({ "key": "HBL" }));
        assert_eq!(fields["issuetype"], json!({ "id": "10001" }));
        assert_eq!(fields["summary"], draft.title);
        assert_eq!(fields["assignee"], json!({ "id": "acc-1" }));
        assert_eq!(
            fields["description"]["content"][1]["content"][0],
            json!({
                "type": "text",
                "text": source,
                "marks": [{ "type": "link", "attrs": { "href": source } }],
            })
        );
        assert_eq!(
            fields["description"]["content"][2]["content"][0]["marks"],
            json!([{ "type": "em" }])
        );
    }

    #[tokio::test]
    async fn a_lost_answer_is_settled_by_the_link_in_the_text() {
        let draft = task_from("https://slack.example/jira-lost");
        let held = fields_of(&draft, "10001")["fields"]["description"].clone();
        let (host, site) = site(vec![
            no_issues(),
            Reply::HangUp,
            Reply::Json(
                200,
                json!({ "issues": [
                    { "key": "HBL-9", "fields": { "description": held } },
                    { "key": "HBL-8", "fields": { "description": null } },
                ] }),
            ),
        ])
        .await;
        let issue = create(&site, &draft).await.expect("found");
        assert_eq!(issue.key, "HBL-9");
        assert_eq!(host.asks().len(), 3);
    }

    #[tokio::test]
    async fn a_field_jira_wants_is_said_in_its_words() {
        let (_host, site) = site(vec![
            no_issues(),
            Reply::Json(
                400,
                json!({ "errorMessages": [], "errors": { "customfield_1": "Area is required." } }),
            ),
        ])
        .await;
        let error = create(&site, &task_from("https://slack.example/jira-field"))
            .await
            .expect_err("refused");
        assert_eq!(error.kind(), "refused");
        assert_eq!(error.to_string(), "customfield_1: Area is required.");
    }

    #[tokio::test]
    async fn what_a_project_needs_is_read_before_the_task_is_made() {
        let (host, site) = site(vec![
            Reply::Json(
                200,
                json!({ "issueTypes": [
                    { "id": "10000", "name": "Epic", "subtask": false },
                    { "id": "10003", "name": "Subtask", "subtask": true },
                    { "id": "10001", "name": "Task", "subtask": false },
                ] }),
            ),
            Reply::Json(
                200,
                json!({ "total": 6, "fields": [
                    { "fieldId": "summary", "name": "Summary", "required": true, "hasDefaultValue": false },
                    { "fieldId": "assignee", "name": "Assignee", "required": true, "hasDefaultValue": false },
                    { "fieldId": "priority", "name": "Priority", "required": true, "hasDefaultValue": true },
                    { "fieldId": "customfield_2", "name": "Notes", "required": false, "hasDefaultValue": false },
                ] }),
            ),
            Reply::Json(
                200,
                json!({ "total": 6, "fields": [
                    { "fieldId": "reporter", "name": "Reporter", "required": true, "hasDefaultValue": false },
                    { "fieldId": "customfield_1", "name": "Area", "required": true, "hasDefaultValue": false },
                ] }),
            ),
        ])
        .await;
        let kind = issue_kind(&site, "HBL").await.expect("kind");
        assert_eq!(
            kind,
            JiraIssueKind {
                type_id: "10001".to_string(),
                type_name: "Task".to_string(),
                needs: vec!["Area".to_string()],
                is_person_needed: true,
            }
        );
        let asks = host.asks();
        assert_eq!(
            asks[2].line,
            "GET /rest/api/3/issue/createmeta/HBL/issuetypes/10001?startAt=4&maxResults=200"
        );
    }

    #[test]
    fn a_project_without_a_task_type_takes_its_first_whole_one() {
        let kind = |name: &str, subtask: bool| IssueType {
            id: name.to_string(),
            name: name.to_string(),
            subtask,
        };
        let picked = usual_type(vec![kind("Step", true), kind("Request", false)]);
        assert_eq!(picked.map(|kind| kind.name).as_deref(), Some("Request"));
        assert!(usual_type(vec![kind("Step", true)]).is_none());
        assert!(usual_type(Vec::new()).is_none());
    }

    #[tokio::test]
    async fn the_fields_offer_projects_that_take_a_task_and_people_who_can_have_it() {
        let (host, site) = site(vec![
            Reply::Json(
                200,
                json!({ "values": [{ "id": "1", "key": "HBL", "name": "Harborline" }], "isLast": true }),
            ),
            Reply::Json(
                200,
                json!([
                    { "accountId": "a1", "displayName": "Luca Prim", "active": true },
                    { "accountId": "a2", "displayName": "Dana Reyes", "active": false },
                ]),
            ),
        ])
        .await;
        let found = places(&site).await.expect("places");
        assert_eq!(
            (found.places[0].id.as_str(), found.places[0].name.as_str()),
            ("HBL", "Harborline")
        );
        assert!(!found.is_cut);
        assert_eq!(people(&site, "HBL").await.expect("people").len(), 1);
        let asks = host.asks();
        assert!(asks[0].line.contains("action=create"));
        assert!(asks[1].line.contains("/user/assignable/search?project=HBL"));
    }

    #[tokio::test]
    async fn a_list_of_projects_with_more_behind_it_says_so() {
        let pages = |last: bool| -> Vec<Reply> {
            (0..i64::from(MAX_PAGES))
                .map(|at| {
                    let is_last = last && at + 1 == i64::from(MAX_PAGES);
                    Reply::Json(
                        200,
                        json!({
                            "values": [{ "id": "1", "key": format!("HB{at}"), "name": "Harborline" }],
                            "startAt": at * PROJECT_PAGE_SIZE,
                            "maxResults": PROJECT_PAGE_SIZE,
                            "isLast": is_last,
                        }),
                    )
                })
                .collect()
        };
        for is_cut in [true, false] {
            let (_host, site) = site(pages(!is_cut)).await;
            let found = places(&site).await.expect("places");
            assert_eq!(found.places.len(), MAX_PAGES as usize);
            assert_eq!(found.is_cut, is_cut);
        }
    }

    #[test]
    fn wire_shape_of_a_kind_of_issue() {
        assert_wire_roundtrip::<JiraIssueKind>(json!({
            "typeId": "10001",
            "typeName": "Task",
            "needs": ["Area"],
            "isPersonNeeded": false,
        }));
    }
}
