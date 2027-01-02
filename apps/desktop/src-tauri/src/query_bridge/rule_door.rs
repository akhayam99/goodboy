use std::time::Duration;

use serde_json::{json, Value};
use tauri::{AppHandle, Manager, Runtime};

use super::dispatch::Scope;
use super::mount::{handoff_on, MOUNT_EVENT};
use super::protocol::{BridgeError, VerbSpec, RULE_HOLDS};
use crate::db::Db;

const PATIENCE: Duration = Duration::from_secs(20);
const RULES_UNREAD: &str = "No answer came from your permission rules";

fn act_of(provider: &str, verb: &str) -> Option<&'static str> {
    match (provider, verb) {
        ("github", "push") => Some("push"),
        ("github", "pr-create") | ("gitlab", "mr-create") => Some("pullRequest"),
        ("github", "pr-merge") | ("gitlab", "mr-merge") | ("bitbucket", "pr-merge") => {
            Some("merge")
        }
        _ => None,
    }
}

fn held(spec: &VerbSpec, rule: &str) -> BridgeError {
    BridgeError::coded(
        RULE_HOLDS,
        format!(
            "{rule}, so {} {} did not run and nothing was sent. Do not try another way. Tell the person what is ready: they can do it in Goodboy, or change the rule in Settings.",
            spec.provider, spec.verb
        ),
    )
}

fn verdict(spec: &VerbSpec, answer: Result<Value, BridgeError>) -> Result<(), BridgeError> {
    let Ok(answer) = answer else {
        return Err(held(spec, RULES_UNREAD));
    };
    match answer.get("rule") {
        Some(Value::Null) => Ok(()),
        Some(Value::String(rule)) => Err(held(spec, rule)),
        _ => Err(held(spec, RULES_UNREAD)),
    }
}

fn has_no_holding_rule(conn: &rusqlite::Connection) -> bool {
    conn.query_row(
        "SELECT NOT EXISTS (SELECT 1 FROM permission_rules WHERE decision IN ('deny', 'ask'))",
        [],
        |row| row.get(0),
    )
    .unwrap_or(false)
}

async fn refuse_within<R: Runtime>(
    app: &AppHandle<R>,
    scope: &Scope<'_>,
    spec: &VerbSpec,
    patience: Duration,
) -> Result<(), BridgeError> {
    let Some(act) = act_of(spec.provider, spec.verb) else {
        return Ok(());
    };
    let mount = scope.resolved.as_ref();
    let project = mount
        .and_then(|row| row.project_id.as_deref())
        .or(scope.project_id());
    let is_force = scope
        .args
        .get("force-with-lease")
        .and_then(Value::as_bool)
        .unwrap_or(false);
    let answer = handoff_on(
        app,
        MOUNT_EVENT,
        patience,
        held(spec, RULES_UNREAD),
        json!({
            "provider": "rules",
            "verb": "check",
            "sessionId": scope.session,
            "workspaceId": scope.workspace,
            "projectId": project,
            "args": {
                "act": act,
                "branch": mount.map(|row| row.branch.as_str()),
                "isForce": is_force,
            },
        }),
    )
    .await;
    verdict(spec, answer)
}

pub(super) async fn refuse<R: Runtime>(
    app: &AppHandle<R>,
    scope: &Scope<'_>,
    spec: &VerbSpec,
) -> Result<(), BridgeError> {
    let is_free = app
        .state::<Db>()
        .0
        .lock()
        .is_ok_and(|conn| has_no_holding_rule(&conn));
    if is_free {
        return Ok(());
    }
    refuse_within(app, scope, spec, PATIENCE).await
}

#[cfg(test)]
mod tests {
    use tauri::Listener;

    use super::super::auto_child::{refuse_caller, Caller, TurnKind};
    use super::super::dispatch::Args;
    use super::super::mount::mount_command_result;
    use super::super::protocol::{spec_for, Access, CATALOG};
    use super::*;

    const SHORT: Duration = Duration::from_millis(60);
    const LONG: Duration = Duration::from_secs(10);
    const FORBIDS: &str = "A permission rule forbids \"git push\"";

    const JUDGED: [(&str, &str); 6] = [
        ("github", "push"),
        ("github", "pr-create"),
        ("github", "pr-merge"),
        ("gitlab", "mr-create"),
        ("gitlab", "mr-merge"),
        ("bitbucket", "pr-merge"),
    ];

    fn spec(provider: &str, verb: &str) -> &'static VerbSpec {
        spec_for(provider, verb).expect("a catalogued verb")
    }

    fn scope(args: &Args) -> Scope<'_> {
        Scope {
            workspace: "harborline",
            session: "session-ledger",
            project: Some("ledger-core".to_string()),
            mount: None,
            run_id: None,
            args,
            resolved: None,
        }
    }

    fn asked(
        spec: &VerbSpec,
        args: &Args,
        patience: Duration,
        reply: Option<Value>,
    ) -> (Result<(), BridgeError>, Vec<Value>) {
        let app = tauri::test::mock_app();
        let (told, heard) = std::sync::mpsc::channel::<Value>();
        app.listen_any(MOUNT_EVENT, move |event| {
            let request: Value = serde_json::from_str(event.payload()).expect("a request");
            let id = request["id"].as_str().expect("an id").to_string();
            told.send(request).expect("told");
            if let Some(data) = reply.clone() {
                mount_command_result(id, true, None, None, Some(data));
            }
        });
        let answer = tauri::async_runtime::block_on(refuse_within(
            app.handle(),
            &scope(args),
            spec,
            patience,
        ));
        (answer, heard.try_iter().collect())
    }

    #[test]
    fn a_hand_started_turn_reaches_every_judged_verb_so_the_rule_is_what_holds_it() {
        for (provider, verb) in JUDGED {
            let spec = spec(provider, verb);
            assert!(refuse_caller(spec, Caller::Turn(TurnKind::HandStarted)).is_ok());

            let (answer, _) = asked(spec, &Args::new(), LONG, Some(json!({ "rule": FORBIDS })));
            let error = answer.expect_err("held");

            assert_eq!(error.code.as_deref(), Some(RULE_HOLDS), "{provider} {verb}");
            assert!(error.message.starts_with(FORBIDS), "{}", error.message);
            assert!(error.message.contains(&format!("{provider} {verb}")));
        }
    }

    #[test]
    fn no_rule_lets_the_verb_through() {
        let (answer, heard) = asked(
            spec("github", "push"),
            &Args::from([("force-with-lease".to_string(), Value::from(true))]),
            LONG,
            Some(json!({ "rule": null })),
        );

        assert!(answer.is_ok());
        assert_eq!(heard.len(), 1);
        assert_eq!(heard[0]["provider"], "rules");
        assert_eq!(heard[0]["workspaceId"], "harborline");
        assert_eq!(heard[0]["projectId"], "ledger-core");
        assert_eq!(heard[0]["args"]["act"], "push");
        assert_eq!(heard[0]["args"]["isForce"], true);
    }

    #[test]
    fn a_person_with_no_rule_that_holds_never_waits_for_the_window() {
        let conn = rusqlite::Connection::open_in_memory().expect("database");
        assert!(!has_no_holding_rule(&conn));
        conn.execute_batch("CREATE TABLE permission_rules (decision TEXT NOT NULL);")
            .expect("schema");
        assert!(has_no_holding_rule(&conn));
        for (decision, is_free) in [("allow", true), ("ask", false)] {
            conn.execute("INSERT INTO permission_rules VALUES (?1)", [decision])
                .expect("rule");
            assert_eq!(has_no_holding_rule(&conn), is_free, "{decision}");
        }
        conn.execute("UPDATE permission_rules SET decision = 'deny'", [])
            .expect("rule");
        assert!(!has_no_holding_rule(&conn));
    }

    #[test]
    fn an_answer_that_says_nothing_of_the_rule_holds() {
        for data in [json!({}), json!(null), json!({ "rule": 4 })] {
            let (answer, _) = asked(spec("github", "push"), &Args::new(), LONG, Some(data));
            let error = answer.expect_err("held");

            assert_eq!(error.code.as_deref(), Some(RULE_HOLDS));
            assert!(error.message.starts_with(RULES_UNREAD));
        }
    }

    #[test]
    fn a_window_that_never_answers_holds() {
        let (answer, heard) = asked(spec("github", "pr-merge"), &Args::new(), SHORT, None);

        assert_eq!(heard.len(), 1);
        assert_eq!(answer.expect_err("held").code.as_deref(), Some(RULE_HOLDS));
    }

    #[test]
    fn a_verb_no_rule_can_name_asks_nobody() {
        let (answer, heard) = asked(
            spec("github", "pr-comment-create"),
            &Args::new(),
            SHORT,
            None,
        );

        assert!(answer.is_ok());
        assert!(heard.is_empty());
    }

    #[test]
    fn every_publishing_verb_is_judged_or_left_out_on_purpose() {
        let left_out: Vec<(&str, &str)> = CATALOG
            .iter()
            .filter(|spec| spec.access == Access::Publish)
            .map(|spec| (spec.provider, spec.verb))
            .filter(|(provider, verb)| act_of(provider, verb).is_none())
            .collect();

        assert_eq!(
            left_out,
            [
                ("github", "pr-ready"),
                ("gitlab", "mr-approve"),
                ("gitlab", "mr-unapprove"),
                ("bitbucket", "pr-approve"),
                ("bitbucket", "pr-unapprove"),
                ("bitbucket", "pr-request-changes"),
                ("bitbucket", "pr-unrequest-changes"),
                ("bitbucket", "pr-decline"),
            ]
        );
    }

    #[test]
    fn the_dispatch_asks_the_rules_before_any_arm_that_publishes() {
        let source = include_str!("dispatch.rs");
        let at = |words: &str| source.find(words).expect("the dispatch still says it");
        let door = at("super::rule_door::refuse(app, &scope, spec).await?");

        assert!(door < at("super::mount::create_request("));
        assert!(door < at("run_write(app, &request.provider"));
    }
}
