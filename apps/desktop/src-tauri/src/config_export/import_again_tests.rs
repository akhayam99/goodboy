use crate::config_export::apply::{apply_bundle, ImportResult};
use crate::config_export::bundle::ConfigBundle;
use crate::config_export::error::ConfigExportError;
use crate::config_export::export::build_bundle;
use crate::config_export::fixtures::export_conn;
use crate::config_export::groups::ExportGroups;
use crate::config_export::preview::{build_import_preview, ImportPreview, PreviewRequest};
use rusqlite::Connection;
use std::collections::{HashMap, HashSet};
use std::path::PathBuf;

const AT: &str = "2026-01-01T00:00:00Z";

struct Folder(PathBuf);

impl Drop for Folder {
    fn drop(&mut self) {
        let _ = std::fs::remove_dir_all(&self.0);
    }
}

fn folder(name: &str) -> Folder {
    let path = std::env::temp_dir().join(format!(
        "goodboy-import-again-{name}-{}",
        std::process::id()
    ));
    let _ = std::fs::remove_dir_all(&path);
    std::fs::create_dir_all(&path).unwrap();
    Folder(path)
}

fn value(path: Option<&PathBuf>) -> serde_json::Value {
    let step = |id: &str| serde_json::json!({"id": id, "workflowId": "ship", "ordinal": 0, "name": id, "promptPrefix": ""});
    serde_json::json!({
        "schemaVersion": 3, "exportedAt": AT,
        "workspaces": [{
            "id": "first-mac", "name": "Northwind", "createdAt": AT, "updatedAt": AT,
            "projects": [{"id": "payments", "name": "payments-api", "rootPath": path, "kind": "repo",
                          "createdAt": AT, "updatedAt": AT}],
            "overrides": {"defaultProviderId": null, "defaultBranchPrefix": "backup"}
        }],
        "skills": [{"id": "skill", "workspaceId": "first-mac", "name": "release", "description": "",
            "filePath": "", "body": "", "frontmatterJson": "{}", "createdAt": AT, "updatedAt": AT}],
        "phaseTemplates": [
            {"id": "ship", "workspaceId": "first-mac", "name": "Ship", "description": "", "steps": [step("build"), step("check")],
             "thenSuggestId": "after", "isOrderKept": true, "createdAt": AT, "updatedAt": AT},
            {"id": "after", "workspaceId": "first-mac", "name": "After", "description": "", "steps": [],
             "isOrderKept": true, "createdAt": AT, "updatedAt": AT},
            {"id": "once", "workspaceId": "first-mac", "name": "Once", "description": "", "steps": [],
             "isPreset": false, "isOrderKept": true, "createdAt": AT, "updatedAt": AT}
        ],
        "permissionRules": [{"id": "no-push", "scope": "workspace", "workspaceId": "first-mac",
            "patternTool": "Bash", "patternArgsMatcher": "git push", "decision": "deny",
            "priority": 0, "createdAt": AT, "updatedAt": AT}],
        "budgetRules": [],
        "scripts": [{"id": "deploy", "projectId": "payments", "name": "deploy", "body": "echo",
            "createdAt": AT, "updatedAt": AT}],
        "toolBindings": [{"workspaceId": "first-mac", "provider": "linear", "configJson": "{}"}]
    })
}

fn parse(value: serde_json::Value) -> ConfigBundle {
    serde_json::from_value(value).expect("a backup")
}

fn conn_with(id: &str) -> Connection {
    let conn = export_conn();
    conn.execute(
        "INSERT INTO workspaces (id, name, slug, created_at, updated_at) VALUES (?1, 'Northwind', ?1, 1, 1)",
        [id],
    )
    .unwrap();
    conn
}

fn import(
    conn: &Connection,
    bundle: ConfigBundle,
    target: Option<&str>,
) -> Result<ImportResult, ConfigExportError> {
    let targets = bundle
        .workspaces
        .iter()
        .map(|workspace| (workspace.id.clone(), target.map(str::to_string)))
        .collect();
    apply_bundle(conn, bundle, &targets, &HashMap::new(), false)
}

fn preview(conn: &Connection, bundle: ConfigBundle, target: Option<&str>) -> ImportPreview {
    build_import_preview(
        conn,
        bundle,
        PreviewRequest {
            sha256: "sha",
            project_parent: None,
            workspace_targets: &HashMap::from([(
                "first-mac".to_string(),
                target.map(str::to_string),
            )]),
        },
    )
    .expect("the preview builds")
}

fn rows(conn: &Connection, sql: &str) -> Vec<String> {
    conn.prepare(sql)
        .unwrap()
        .query_map([], |row| row.get(0))
        .unwrap()
        .map(Result::unwrap)
        .collect()
}

fn counts_in(conn: &Connection, id: &str) -> Vec<String> {
    rows(
        conn,
        &format!(
            "SELECT 'skills ' || COUNT(*) FROM skills WHERE workspace_id = '{id}'
             UNION ALL SELECT 'presets ' || COUNT(*) FROM workflows WHERE workspace_id = '{id}' AND is_preset = 1
             UNION ALL SELECT 'single ' || COUNT(*) FROM workflows WHERE workspace_id = '{id}' AND is_preset = 0
             UNION ALL SELECT 'rules ' || COUNT(*) FROM permission_rules WHERE workspace_id = '{id}'
             UNION ALL SELECT 'scripts ' || COUNT(*) FROM project_scripts s JOIN projects p ON p.id = s.project_id WHERE p.workspace_id = '{id}'
             UNION ALL SELECT 'links ' || COUNT(*) FROM integration_bindings WHERE workspace_id = '{id}'"
        ),
    )
}

const ONE_OF_EACH: [&str; 6] = [
    "skills 1",
    "presets 2",
    "single 1",
    "rules 1",
    "scripts 1",
    "links 1",
];

#[test]
fn the_same_file_three_times_into_a_workspace_with_new_ids_leaves_one_of_each() {
    let first = folder("times-first");
    let second = folder("times-second");
    let conn = conn_with("mine");
    import(&conn, parse(value(Some(&first.0))), Some("mine")).unwrap();
    import(&conn, parse(value(Some(&second.0))), None).unwrap();
    assert_eq!(counts_in(&conn, "first-mac"), ONE_OF_EACH);

    for _ in 0..2 {
        import(&conn, parse(value(Some(&second.0))), Some("first-mac")).unwrap();
    }
    assert_eq!(counts_in(&conn, "first-mac"), ONE_OF_EACH);
}

#[test]
fn what_changed_in_the_backup_reaches_a_workspace_with_new_ids() {
    let conn = conn_with("mine");
    import(&conn, parse(value(None)), Some("mine")).unwrap();
    import(&conn, parse(value(None)), None).unwrap();
    let mut next = value(None);
    next["skills"][0]["body"] = serde_json::json!("newer");
    import(&conn, parse(next), Some("first-mac")).unwrap();
    assert_eq!(
        rows(
            &conn,
            "SELECT body FROM skills WHERE workspace_id = 'first-mac'"
        ),
        ["newer"]
    );
}

#[test]
fn the_backup_of_a_merged_workspace_goes_back_and_forth_with_one_of_each() {
    let on_first = folder("trip-first");
    let on_second = folder("trip-second");
    let groups = ExportGroups::default();
    let first_mac = export_conn();
    import(&first_mac, parse(value(Some(&on_first.0))), None).unwrap();
    let second_mac = conn_with("mine");
    let sent = build_bundle(&first_mac, &groups, &HashSet::new()).unwrap();
    let paths = HashMap::from([(
        "payments".to_string(),
        on_second.0.to_string_lossy().into_owned(),
    )]);
    apply_bundle(
        &second_mac,
        sent,
        &HashMap::from([("first-mac".to_string(), Some("mine".to_string()))]),
        &paths,
        false,
    )
    .unwrap();

    for target in [None, Some("mine"), Some("mine")] {
        let back = build_bundle(&second_mac, &groups, &HashSet::new()).unwrap();
        import(&first_mac, back, target).unwrap();
    }
    assert_eq!(
        rows(
            &first_mac,
            "SELECT 'rules ' || COUNT(*) FROM permission_rules WHERE workspace_id = 'mine'"
        ),
        ["rules 1"]
    );
}

#[test]
fn what_a_workflow_suggests_next_stays_in_its_workspace() {
    let conn = conn_with("mine");
    import(&conn, parse(value(None)), Some("mine")).unwrap();
    import(&conn, parse(value(None)), None).unwrap();
    for target in ["mine", "first-mac", "first-mac"] {
        import(&conn, parse(value(None)), Some(target)).unwrap();
    }
    assert_eq!(
        rows(
            &conn,
            "SELECT w.workspace_id || ' to ' || next.workspace_id FROM workflows w
             LEFT JOIN workflows next ON next.id = w.then_suggest_id
             WHERE w.then_suggest_id IS NOT NULL ORDER BY 1"
        ),
        ["first-mac to first-mac", "mine to mine"]
    );
}

#[test]
fn a_workflow_that_comes_back_has_every_step_of_the_backup() {
    let conn = conn_with("first-mac");
    import(&conn, parse(value(None)), Some("first-mac")).unwrap();
    conn.execute_batch(
        "UPDATE steps SET deleted_at = 5 WHERE id = 'check';
         UPDATE workflows SET deleted_at = 6 WHERE id = 'ship';",
    )
    .unwrap();
    import(&conn, parse(value(None)), Some("first-mac")).unwrap();
    assert_eq!(
        rows(
            &conn,
            "SELECT s.id FROM steps s JOIN workflows w ON w.id = s.workflow_id
             WHERE w.id = 'ship' AND w.deleted_at IS NULL AND s.deleted_at IS NULL ORDER BY 1"
        ),
        ["build", "check"]
    );
}

#[test]
fn an_import_can_still_fail_half_way_and_then_changes_nothing() {
    let here = folder("half-way");
    let conn = conn_with("mine");
    let mut broken = value(Some(&here.0));
    broken["permissionRules"] = serde_json::json!([]);
    let mut second = broken["workspaces"][0].clone();
    second["id"] = serde_json::json!("second");
    second["projects"] = serde_json::json!([]);
    second["overrides"]["replyVoice"] = serde_json::json!("a voice of a newer version");
    broken["workspaces"].as_array_mut().unwrap().push(second);
    let failed = import(&conn, parse(broken), None);
    assert!(failed.is_err(), "the import can fail after the first write");
    assert!(conn.is_autocommit());
    assert_eq!(rows(&conn, "SELECT id FROM workspaces"), ["mine"]);
    assert!(rows(&conn, "SELECT id FROM projects").is_empty());
}

#[test]
fn the_preview_is_silent_when_the_merge_changes_nothing_and_speaks_for_each_setting() {
    let conn = conn_with("first-mac");
    import(&conn, parse(value(None)), Some("first-mac")).unwrap();
    let said = |backup: serde_json::Value| {
        let shown = preview(&conn, parse(backup), Some("first-mac"));
        let found = &shown.workspace_matches[0];
        found.has_replaced_settings || found.has_replaced_rules
    };
    assert!(!said(value(None)), "the same backup again");

    conn.execute_batch(
        "INSERT INTO provider_credentials (id, provider_id, label, created_at)
         VALUES ('one', 'anthropic', 'Work', 1), ('two', 'anthropic', 'Home', 1);
         UPDATE workspaces SET default_provider_id = 'codex', default_branch_prefix = 'mine',
           default_verbosity = 'brief', provider_bindings = '{\"anthropic\":\"one\"}', task_models = '{\"a\":1}',
           role_models = '{\"a\":1}', parallel_agents = 0, provider_pool = '{\"a\":1}',
           attribution_footer = 0, reply_voice = 'formal', reply_style_note = 'mine',
           reply_template_fixed = 'mine', reply_template_no_change = 'mine', resolve_on_github = 0,
           resolve_commit_style = 'new', after_merge = 'ask', default_branch_template = 'mine',
           workflow_rules = '{\"a\":1}', model_weights = '{\"a\":1}'",
    )
    .unwrap();
    let other = serde_json::json!({
        "defaultProviderId": "anthropic", "defaultBranchPrefix": "theirs", "defaultVerbosity": "verbose",
        "providerBindings": {"anthropic": "two"}, "taskModels": {"a": 2}, "roleModels": {"a": 2},
        "parallelAgents": true, "providerPool": {"a": 2}, "attributionFooter": true,
        "replyVoice": "terse", "replyStyleNote": "theirs", "replyTemplateFixed": "theirs",
        "replyTemplateNoChange": "theirs", "resolveOnGithub": true, "resolveCommitStyle": "fixup",
        "afterMerge": "local", "defaultBranchTemplate": "theirs", "workflowRules": {"a": 2},
        "modelWeights": {"a": 2}
    });
    for (key, next) in other.as_object().unwrap() {
        let mut backup = value(None);
        backup["workspaces"][0]["overrides"] =
            serde_json::json!({"defaultProviderId": null, "defaultBranchPrefix": null});
        assert!(!said(backup.clone()), "nothing is replaced yet");
        backup["workspaces"][0]["overrides"][key] = next.clone();
        assert!(said(backup), "{key} is replaced and the page is silent");
    }
}

#[test]
fn a_key_that_is_only_on_the_other_mac_never_replaces_the_one_chosen_here() {
    let conn = conn_with("first-mac");
    conn.execute_batch(
        "INSERT INTO provider_credentials (id, provider_id, label, created_at)
         VALUES ('key-here', 'anthropic', 'Work', 1);
         UPDATE workspaces SET provider_bindings = '{\"anthropic\":\"key-here\"}';",
    )
    .unwrap();
    let mut backup = value(None);
    backup["workspaces"][0]["overrides"]["providerBindings"] =
        serde_json::json!({"anthropic": "key-of-the-other-mac"});
    import(&conn, parse(backup), Some("first-mac")).unwrap();
    assert_eq!(
        rows(&conn, "SELECT provider_bindings FROM workspaces"),
        ["{\"anthropic\":\"key-here\"}"]
    );
}

#[test]
fn an_edit_here_is_named_before_the_backup_replaces_it() {
    let here = folder("named");
    let conn = conn_with("first-mac");
    import(&conn, parse(value(Some(&here.0))), Some("first-mac")).unwrap();
    let named = || {
        preview(&conn, parse(value(Some(&here.0))), Some("first-mac")).workspace_matches[0]
            .replaced_names
            .clone()
    };
    assert!(named().is_empty(), "the same backup again");

    conn.execute_batch(
        "UPDATE skills SET body = 'edited here';
         UPDATE steps SET prompt_prefix = 'edited here' WHERE id = 'build';
         UPDATE permission_rules SET decision = 'allow';
         UPDATE project_scripts SET body = 'edited here';",
    )
    .unwrap();
    assert_eq!(named(), ["release", "Ship", "Bash(git push)", "deploy"]);
    let as_new = preview(&conn, parse(value(Some(&here.0))), None);
    assert!(as_new.workspace_matches[0].replaced_names.is_empty());
}

#[test]
fn a_key_that_is_here_is_taken_and_the_others_stay() {
    let conn = conn_with("first-mac");
    conn.execute_batch(
        "INSERT INTO provider_credentials (id, provider_id, label, created_at)
         VALUES ('one', 'anthropic', 'Work', 1), ('two', 'openrouter', 'Work', 1), ('three', 'openrouter', 'Home', 1);
         UPDATE workspaces SET provider_bindings = '{\"anthropic\":\"one\",\"openrouter\":\"two\"}';",
    )
    .unwrap();
    let mut backup = value(None);
    backup["workspaces"][0]["overrides"]["providerBindings"] =
        serde_json::json!({"anthropic": "of-the-other-mac", "openrouter": "three"});
    import(&conn, parse(backup), Some("first-mac")).unwrap();
    assert_eq!(
        rows(&conn, "SELECT provider_bindings FROM workspaces"),
        ["{\"anthropic\":\"one\",\"openrouter\":\"three\"}"]
    );
}
