use std::future::Future;

use serde::de::IgnoredAny;
use serde::Deserialize;

use super::{classify_token_failure, read_token, run_gh, GhRunResult, GithubError, TokenFailure};
use crate::gh_allowlist;
use crate::integrations::new_issue::error::reason_of;
use crate::integrations::new_issue::flight::create_once;
use crate::integrations::new_issue::{
    is_public, mentions, short_key, CreatedIssue, IssueContainer, IssueDraft, IssuePerson,
    IssuePlaces, NewIssueError, NEWEST,
};

const PLACES: usize = 200;
const COLLABORATORS_JQ: &str = ".[] | [.login, .avatar_url] | @tsv";
const SAID_NO_MARKERS: [&str; 6] = [
    "graphql:",
    "http 403",
    "http 404",
    "http 422",
    "has disabled issues",
    "assign user:",
];
const NO_ADDRESS: &str = "GitHub gave no address for the task.";

#[derive(Debug, Deserialize)]
struct Newest {
    number: i64,
    url: String,
    #[serde(default)]
    body: String,
    #[serde(default)]
    assignees: Option<Vec<IgnoredAny>>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct Repo {
    name_with_owner: String,
    #[serde(default)]
    has_issues_enabled: bool,
    #[serde(default)]
    is_archived: bool,
    #[serde(default)]
    visibility: Option<String>,
}

fn run_error(error: GithubError) -> NewIssueError {
    let message = error.to_string();
    match error {
        GithubError::NotFound | GithubError::Credential(_) | GithubError::Secret(_) => {
            NewIssueError::BadKey(message)
        }
        GithubError::Validation(_) => NewIssueError::Refused(message),
        _ => NewIssueError::Unconfirmed(message),
    }
}

fn said_error(result: &GhRunResult) -> NewIssueError {
    let reason = reason_of(&result.stderr);
    match classify_token_failure(&result.stderr) {
        TokenFailure::MissingScope => NewIssueError::ReadOnly(reason),
        TokenFailure::Expired | TokenFailure::BadCredentials => NewIssueError::BadKey(reason),
        TokenFailure::RateLimited => NewIssueError::RateLimited(reason),
        TokenFailure::Certificate | TokenFailure::Network => NewIssueError::Unconfirmed(reason),
        TokenFailure::Unverified => {
            let said = result.stderr.to_lowercase();
            match SAID_NO_MARKERS.iter().any(|marker| said.contains(marker)) {
                true => NewIssueError::Refused(reason),
                false => NewIssueError::Unconfirmed(reason),
            }
        }
    }
}

async fn ask<Run, Ran>(run: &Run, args: &[&str]) -> Result<String, NewIssueError>
where
    Run: Fn(Vec<String>) -> Ran,
    Ran: Future<Output = Result<GhRunResult, GithubError>>,
{
    let args: Vec<String> = args.iter().map(|arg| arg.to_string()).collect();
    gh_allowlist::check_args(&args).map_err(NewIssueError::Refused)?;
    let result = run(args).await.map_err(run_error)?;
    if result.exit_code != 0 {
        return Err(said_error(&result));
    }
    Ok(result.stdout)
}

fn read_json<T: serde::de::DeserializeOwned>(stdout: &str) -> Result<T, NewIssueError> {
    serde_json::from_str(stdout).map_err(|error| NewIssueError::Unconfirmed(error.to_string()))
}

async fn find<Run, Ran>(run: &Run, draft: &IssueDraft) -> Result<Vec<CreatedIssue>, NewIssueError>
where
    Run: Fn(Vec<String>) -> Ran,
    Ran: Future<Output = Result<GhRunResult, GithubError>>,
{
    let limit = NEWEST.to_string();
    let stdout = ask(
        run,
        &[
            "issue",
            "list",
            "--repo",
            &draft.container,
            "--state",
            "all",
            "--limit",
            &limit,
            "--json",
            "number,url,body,assignees",
        ],
    )
    .await?;
    let newest: Vec<Newest> = read_json(&stdout)?;
    let hits = newest
        .into_iter()
        .filter(|issue| mentions(&issue.body, &draft.source));
    Ok(hits
        .map(|issue| CreatedIssue {
            key: short_key(&draft.container, issue.number),
            is_person_lost: draft.lost_its_person(issue.assignees.as_deref()),
            url: issue.url,
        })
        .collect())
}

fn issue_in(stdout: &str, container: &str) -> Option<CreatedIssue> {
    let url = stdout
        .lines()
        .map(str::trim)
        .rfind(|line| line.starts_with("https://"))?;
    let number: i64 = url.rsplit_once("/issues/")?.1.parse().ok()?;
    Some(CreatedIssue {
        key: short_key(container, number),
        url: url.to_string(),
        is_person_lost: false,
    })
}

async fn write<Run, Ran>(run: &Run, draft: &IssueDraft) -> Result<CreatedIssue, NewIssueError>
where
    Run: Fn(Vec<String>) -> Ran,
    Ran: Future<Output = Result<GhRunResult, GithubError>>,
{
    let mut args = vec![
        "issue",
        "create",
        "--repo",
        &draft.container,
        "--title",
        &draft.title,
        "--body",
        &draft.body,
    ];
    if let Some(assignee) = draft.assignee() {
        args.extend(["--assignee", assignee]);
    }
    let stdout = match ask(run, &args).await {
        Ok(stdout) => stdout,
        Err(failure) => return after_a_failure(run, draft, failure).await,
    };
    issue_in(&stdout, &draft.container)
        .ok_or_else(|| NewIssueError::Unconfirmed(NO_ADDRESS.to_string()))
}

async fn after_a_failure<Run, Ran>(
    run: &Run,
    draft: &IssueDraft,
    failure: NewIssueError,
) -> Result<CreatedIssue, NewIssueError>
where
    Run: Fn(Vec<String>) -> Ran,
    Ran: Future<Output = Result<GhRunResult, GithubError>>,
{
    if draft.assignee().is_none() || matches!(failure, NewIssueError::Unconfirmed(_)) {
        return Err(failure);
    }
    let Ok(found) = find(run, draft).await else {
        return Err(NewIssueError::Unconfirmed(failure.to_string()));
    };
    found
        .into_iter()
        .find(|issue| !draft.known_urls.contains(&issue.url))
        .ok_or(failure)
}

async fn create<Run, Ran>(run: &Run, draft: &IssueDraft) -> Result<CreatedIssue, NewIssueError>
where
    Run: Fn(Vec<String>) -> Ran,
    Ran: Future<Output = Result<GhRunResult, GithubError>>,
{
    create_once(draft, || find(run, draft), write(run, draft)).await
}

async fn places<Run, Ran>(run: &Run) -> Result<IssuePlaces, NewIssueError>
where
    Run: Fn(Vec<String>) -> Ran,
    Ran: Future<Output = Result<GhRunResult, GithubError>>,
{
    let limit = (PLACES + 1).to_string();
    let fields = "nameWithOwner,hasIssuesEnabled,isArchived,visibility";
    let stdout = ask(run, &["repo", "list", "--limit", &limit, "--json", fields])
        .await
        .map_err(NewIssueError::before_the_write)?;
    let repos: Vec<Repo> = read_json(&stdout).map_err(NewIssueError::before_the_write)?;
    let is_cut = repos.len() > PLACES;
    let places = repos
        .into_iter()
        .take(PLACES)
        .filter(|repo| repo.has_issues_enabled && !repo.is_archived)
        .map(|repo| IssueContainer {
            id: repo.name_with_owner.clone(),
            name: repo.name_with_owner,
            is_public: is_public(repo.visibility.as_deref()),
        })
        .collect();
    Ok(IssuePlaces { places, is_cut })
}

async fn people<Run, Ran>(run: &Run, container: &str) -> Result<Vec<IssuePerson>, NewIssueError>
where
    Run: Fn(Vec<String>) -> Ran,
    Ran: Future<Output = Result<GhRunResult, GithubError>>,
{
    let path = format!("repos/{container}/collaborators?per_page=100");
    let stdout = ask(run, &["api", &path, "--jq", COLLABORATORS_JQ])
        .await
        .map_err(NewIssueError::before_the_write)?;
    Ok(stdout
        .lines()
        .filter_map(|line| line.split('\t').next())
        .map(str::trim)
        .filter(|login| !login.is_empty())
        .map(|login| IssuePerson {
            id: login.to_string(),
            name: login.to_string(),
        })
        .collect())
}

async fn run_apart(args: Vec<String>, token: Option<String>) -> Result<GhRunResult, GithubError> {
    tauri::async_runtime::spawn_blocking(move || {
        let args: Vec<&str> = args.iter().map(String::as_str).collect();
        run_gh(&args, None, token.as_deref())
    })
    .await
    .map_err(|error| GithubError::Spawn(std::io::Error::other(error.to_string())))?
}

async fn token_of(
    workspace_id: String,
    project_id: Option<String>,
) -> Result<Option<String>, NewIssueError> {
    tauri::async_runtime::spawn_blocking(move || {
        read_token(Some(&workspace_id), project_id.as_deref())
    })
    .await
    .map_err(|error| NewIssueError::Unreachable(error.to_string()))?
    .map_err(run_error)
}

#[tauri::command]
pub async fn github_create_issue(
    workspace_id: String,
    project_id: Option<String>,
    draft: IssueDraft,
) -> Result<CreatedIssue, NewIssueError> {
    let token = token_of(workspace_id, project_id).await?;
    create(&|args| run_apart(args, token.clone()), &draft).await
}

#[tauri::command]
pub async fn github_issue_places(
    workspace_id: String,
    project_id: Option<String>,
) -> Result<IssuePlaces, NewIssueError> {
    let token = token_of(workspace_id, project_id).await?;
    places(&|args| run_apart(args, token.clone())).await
}

#[tauri::command]
pub async fn github_issue_people(
    workspace_id: String,
    project_id: Option<String>,
    container: String,
) -> Result<Vec<IssuePerson>, NewIssueError> {
    let token = token_of(workspace_id, project_id).await?;
    people(&|args| run_apart(args, token.clone()), &container).await
}

#[cfg(test)]
mod tests {
    use std::future::ready;
    use std::sync::Mutex;

    use super::*;
    use crate::integrations::new_issue::testing::draft_from;

    type Answer = Result<GhRunResult, GithubError>;

    struct FakeGh {
        answers: Mutex<Vec<Answer>>,
        asks: Mutex<Vec<Vec<String>>>,
    }

    impl FakeGh {
        fn new(mut answers: Vec<Answer>) -> Self {
            answers.reverse();
            FakeGh {
                answers: Mutex::new(answers),
                asks: Mutex::new(Vec::new()),
            }
        }

        fn run(&self, args: Vec<String>) -> std::future::Ready<Answer> {
            self.asks.lock().expect("asks").push(args);
            let answer = self.answers.lock().expect("answers").pop();
            ready(answer.expect("one more ask than answers"))
        }

        fn asks(&self) -> Vec<Vec<String>> {
            self.asks.lock().expect("asks").clone()
        }
    }

    fn said(stdout: &str) -> Answer {
        Ok(GhRunResult {
            stdout: stdout.to_string(),
            stderr: String::new(),
            exit_code: 0,
        })
    }

    fn failed(stderr: &str) -> Answer {
        Ok(GhRunResult {
            stdout: String::new(),
            stderr: stderr.to_string(),
            exit_code: 1,
        })
    }

    fn task_from(source: &str) -> IssueDraft {
        IssueDraft {
            container: "harborline/ledger-core".to_string(),
            ..draft_from(source)
        }
    }

    #[tokio::test]
    async fn the_task_goes_to_the_repository_on_the_sheet_with_the_text_on_the_sheet() {
        let gh = FakeGh::new(vec![
            said("[]"),
            said("\nhttps://github.com/harborline/ledger-core/issues/12\n"),
        ]);
        let mut draft = task_from("https://slack.example/github-body");
        draft.assignee_id = Some("luca-prim".to_string());

        let issue = create(&|args| gh.run(args), &draft).await.expect("made");

        assert_eq!(issue.key, "ledger-core#12");
        assert_eq!(
            issue.url,
            "https://github.com/harborline/ledger-core/issues/12"
        );
        assert_eq!(
            gh.asks()[1],
            vec![
                "issue",
                "create",
                "--repo",
                "harborline/ledger-core",
                "--title",
                draft.title.as_str(),
                "--body",
                draft.body.as_str(),
                "--assignee",
                "luca-prim",
            ]
        );
    }

    #[tokio::test]
    async fn a_run_that_never_ended_is_settled_by_the_link_in_the_text() {
        let draft = task_from("https://slack.example/github-lost");
        let held = serde_json::json!([
            { "number": 13, "url": "link/13", "body": draft.body },
            { "number": 11, "url": "link/11", "body": "" },
        ]);
        let gh = FakeGh::new(vec![
            said("[]"),
            Err(GithubError::Timeout),
            said(&held.to_string()),
        ]);
        let issue = create(&|args| gh.run(args), &draft).await.expect("found");
        assert_eq!(issue.key, "ledger-core#13");
    }

    #[tokio::test]
    async fn a_person_github_refuses_after_the_task_is_there_does_not_hide_the_task() {
        let no_person = "GraphQL: Could not resolve to a User with the login of 'luca-prim'. (replaceActorsForAssignable)";
        let mut draft = task_from("https://slack.example/github-no-person");
        draft.assignee_id = Some("luca-prim".to_string());
        let held = |assignees: serde_json::Value| {
            serde_json::json!([
                { "number": 14, "url": "link/14", "body": draft.body, "assignees": assignees }
            ])
            .to_string()
        };
        let lost = held(serde_json::json!([]));
        let kept = held(serde_json::json!([{ "login": "luca-prim" }]));
        let gh = FakeGh::new(vec![said("[]"), failed(no_person), said(&lost)]);
        let issue = create(&|args| gh.run(args), &draft).await.expect("found");
        assert_eq!(issue.key, "ledger-core#14");
        assert!(issue.is_person_lost);

        draft.source = "https://slack.example/github-person-kept".to_string();
        let kept = kept.replace("github-no-person", "github-person-kept");
        let gh = FakeGh::new(vec![said("[]"), Err(GithubError::Timeout), said(&kept)]);
        let issue = create(&|args| gh.run(args), &draft).await.expect("found");
        assert!(!issue.is_person_lost);

        draft.source = "https://slack.example/github-no-task".to_string();
        let gh = FakeGh::new(vec![said("[]"), failed(no_person), said("[]")]);
        let error = create(&|args| gh.run(args), &draft)
            .await
            .expect_err("refused");
        assert_eq!(error.kind(), "refused");

        draft.source = "https://slack.example/github-no-look".to_string();
        let gh = FakeGh::new(vec![
            said("[]"),
            failed(no_person),
            Err(GithubError::Timeout),
            Err(GithubError::Timeout),
        ]);
        let error = create(&|args| gh.run(args), &draft)
            .await
            .expect_err("doubt");
        assert_eq!(error.kind(), "unconfirmed");
    }

    #[test]
    fn each_sentence_of_gh_reads_as_one_answer() {
        for (stderr, kind) in [
            (
                "GraphQL: Resource not accessible by personal access token (createIssue)",
                "read_only",
            ),
            ("HTTP 401: Bad credentials", "bad_key"),
            ("GraphQL: Could not resolve to a Repository", "refused"),
            (
                "the 'harborline/ledger-core' repository has disabled issues",
                "refused",
            ),
            ("could not assign user: 'luca-prim' not found", "refused"),
            ("API rate limit exceeded", "rate_limited"),
            ("error connecting to api.github.com", "unconfirmed"),
            ("HTTP 502", "unconfirmed"),
            ("", "unconfirmed"),
        ] {
            let result = failed(stderr).expect("result");
            assert_eq!(said_error(&result).kind(), kind, "{stderr}");
        }
        assert_eq!(run_error(GithubError::NotFound).kind(), "bad_key");
        assert_eq!(run_error(GithubError::Timeout).kind(), "unconfirmed");
    }

    #[tokio::test]
    async fn a_repository_that_is_no_repository_runs_nothing() {
        let gh = FakeGh::new(Vec::new());
        let draft = IssueDraft {
            container: "ledger-core --web".to_string(),
            ..draft_from("https://slack.example/github-odd")
        };
        let error = create(&|args| gh.run(args), &draft)
            .await
            .expect_err("refused");
        assert_eq!(error.kind(), "refused");
        assert!(gh.asks().is_empty());
    }

    #[tokio::test]
    async fn the_fields_offer_repositories_that_take_issues_and_their_people() {
        let gh = FakeGh::new(vec![
            said(
                r#"[{"nameWithOwner":"harborline/ledger-core","hasIssuesEnabled":true,"isArchived":false,"visibility":"PUBLIC"},{"nameWithOwner":"harborline/notes","hasIssuesEnabled":true,"isArchived":false,"visibility":"INTERNAL"},{"nameWithOwner":"harborline/odd","hasIssuesEnabled":true,"isArchived":false},{"nameWithOwner":"harborline/old","hasIssuesEnabled":true,"isArchived":true},{"nameWithOwner":"harborline/mute","hasIssuesEnabled":false,"isArchived":false}]"#,
            ),
            said("luca-prim\thttps://avatars.example/1\n\n"),
        ]);
        let found = places(&|args| gh.run(args)).await.expect("places");
        assert!(!found.is_cut);
        let read: Vec<_> = found
            .places
            .iter()
            .map(|place| (place.id.as_str(), place.is_public))
            .collect();
        assert_eq!(
            read,
            vec![
                ("harborline/ledger-core", Some(true)),
                ("harborline/notes", Some(false)),
                ("harborline/odd", None),
            ]
        );
        let faces = people(&|args| gh.run(args), "harborline/ledger-core")
            .await
            .expect("people");
        assert_eq!(faces.len(), 1);
        assert_eq!(faces[0].name, "luca-prim");
    }

    #[tokio::test]
    async fn a_list_of_repositories_with_more_behind_it_says_so() {
        let answer = |count: usize| {
            let repos: Vec<_> = (0..count)
                .map(|at| {
                    serde_json::json!({
                        "nameWithOwner": format!("harborline/service-{at}"),
                        "hasIssuesEnabled": true,
                        "isArchived": false,
                    })
                })
                .collect();
            said(&serde_json::Value::from(repos).to_string())
        };
        for (count, is_cut) in [(PLACES, false), (PLACES + 1, true)] {
            let gh = FakeGh::new(vec![answer(count)]);
            let found = places(&|args| gh.run(args)).await.expect("places");
            assert_eq!((found.places.len(), found.is_cut), (PLACES, is_cut));
        }
    }
}
