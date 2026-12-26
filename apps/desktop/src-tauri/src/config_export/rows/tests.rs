use crate::config_export::apply::{apply_bundle, ImportResult};
use crate::config_export::bundle::ConfigBundle;
use crate::config_export::error::ConfigExportError;
use crate::config_export::fixtures::export_conn;
use crate::config_export::folders::FolderHolder;
use crate::config_export::preview::{build_import_preview, ImportPreview, PreviewRequest};
use rusqlite::Connection;
use std::collections::HashMap;
use std::path::PathBuf;

const AT: &str = "2026-01-01T00:00:00Z";

type Targets = HashMap<String, Option<String>>;

struct Folder(PathBuf);

impl Drop for Folder {
    fn drop(&mut self) {
        let _ = std::fs::remove_dir_all(&self.0);
    }
}

impl Folder {
    fn path(&self) -> String {
        self.0.to_string_lossy().into_owned()
    }
}

fn folder(name: &str) -> Folder {
    let path =
        std::env::temp_dir().join(format!("goodboy-import-rows-{name}-{}", std::process::id()));
    let _ = std::fs::remove_dir_all(&path);
    std::fs::create_dir_all(&path).unwrap();
    Folder(path)
}

fn workspace(id: &str, projects: serde_json::Value) -> serde_json::Value {
    serde_json::json!({
        "id": id, "name": "Northwind", "projects": projects, "createdAt": AT, "updatedAt": AT,
        "overrides": {"defaultProviderId": null, "defaultBranchPrefix": "backup"}
    })
}

fn project(id: &str, path: Option<&str>) -> serde_json::Value {
    serde_json::json!({
        "id": id, "name": "payments-api", "rootPath": path, "kind": "repo",
        "createdAt": AT, "updatedAt": AT
    })
}

fn bundle(workspaces: Vec<serde_json::Value>) -> serde_json::Value {
    serde_json::json!({
        "schemaVersion": 3, "exportedAt": AT, "workspaces": workspaces,
        "skills": [], "phaseTemplates": [], "permissionRules": [], "budgetRules": [],
        "scripts": [], "toolBindings": []
    })
}

fn full_backup() -> ConfigBundle {
    let mut value = bundle(vec![workspace("first-mac", serde_json::json!([]))]);
    value["skills"] = serde_json::json!([{
        "id": "skill", "workspaceId": "first-mac", "name": "release", "description": "",
        "filePath": "release.md", "body": "from the backup", "frontmatterJson": "{}",
        "createdAt": AT, "updatedAt": AT
    }]);
    value["phaseTemplates"] = serde_json::json!([{
        "id": "flow", "workspaceId": "first-mac", "name": "Ship", "description": "from the backup",
        "steps": [], "createdAt": AT, "updatedAt": AT
    }]);
    value["permissionRules"] = serde_json::json!([{
        "id": "no-push", "scope": "workspace", "workspaceId": "first-mac", "sessionId": null,
        "patternTool": "Bash", "patternArgsMatcher": "git push", "decision": "deny",
        "priority": 0, "createdAt": AT, "updatedAt": AT
    }]);
    parse(value)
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

fn has_folder(conn: &Connection, id: &str, workspace_id: &str, path: &str) {
    conn.execute(
        "INSERT INTO projects (id, workspace_id, name, root_path, kind, created_at, updated_at)
         VALUES (?1, ?2, 'payments-api', ?3, 'repo', 1, 1)",
        [id, workspace_id, path],
    )
    .unwrap();
}

fn to(id: &str, target: Option<&str>) -> Targets {
    HashMap::from([(id.to_string(), target.map(str::to_string))])
}

fn preview(conn: &Connection, bundle: ConfigBundle, targets: &Targets) -> ImportPreview {
    build_import_preview(
        conn,
        bundle,
        PreviewRequest {
            sha256: "sha",
            project_parent: None,
            workspace_targets: targets,
        },
    )
    .expect("the preview builds")
}

fn chosen_by_the_page(preview: &ImportPreview) -> Targets {
    preview
        .workspace_matches
        .iter()
        .map(|found| {
            let target = found.existing_id.clone().filter(|_| !found.is_name_only);
            (found.bundle_id.clone(), target)
        })
        .collect()
}

fn import(
    conn: &Connection,
    bundle: ConfigBundle,
    targets: &Targets,
) -> Result<ImportResult, ConfigExportError> {
    apply_bundle(conn, bundle, targets, &HashMap::new(), false)
}

fn rows(conn: &Connection, sql: &str) -> Vec<String> {
    conn.prepare(sql)
        .unwrap()
        .query_map([], |row| row.get(0))
        .unwrap()
        .map(Result::unwrap)
        .collect()
}

const OWNERS: &str = "SELECT kind || ' in ' || workspace_id FROM (
    SELECT 'rule' AS kind, workspace_id FROM permission_rules
    UNION ALL SELECT 'skill', workspace_id FROM skills
    UNION ALL SELECT 'workflow', workspace_id FROM workflows)
  WHERE workspace_id = 'mine' ORDER BY 1";

#[test]
fn a_rule_of_another_workspace_stays_where_it_is() {
    let conn = conn_with("mine");
    import(&conn, full_backup(), &to("first-mac", Some("mine"))).unwrap();
    assert_eq!(
        rows(&conn, OWNERS),
        ["rule in mine", "skill in mine", "workflow in mine"]
    );

    import(&conn, full_backup(), &to("first-mac", None)).unwrap();
    assert_eq!(
        rows(&conn, OWNERS),
        ["rule in mine", "skill in mine", "workflow in mine"],
        "the deny rule left the workspace that is here"
    );
}

#[test]
fn a_skill_or_workflow_of_another_workspace_keeps_what_was_edited_in_it() {
    let conn = conn_with("mine");
    import(&conn, full_backup(), &to("first-mac", Some("mine"))).unwrap();
    conn.execute_batch(
        "UPDATE skills SET body = 'edited here';
         UPDATE workflows SET description = 'edited here';",
    )
    .unwrap();

    import(&conn, full_backup(), &to("first-mac", None)).unwrap();
    assert_eq!(
        rows(&conn, "SELECT body FROM skills WHERE workspace_id = 'mine'"),
        ["edited here"]
    );
    assert_eq!(
        rows(
            &conn,
            "SELECT description FROM workflows WHERE workspace_id = 'mine'"
        ),
        ["edited here"]
    );
}

#[test]
fn a_workspace_added_beside_a_disconnected_namesake_gets_its_own_rows() {
    let conn = conn_with("mine");
    import(&conn, full_backup(), &to("first-mac", Some("mine"))).unwrap();
    conn.execute(
        "UPDATE workspaces SET disconnected_at = 5 WHERE id = 'mine'",
        [],
    )
    .unwrap();

    let shown = preview(&conn, full_backup(), &HashMap::new());
    assert_eq!(shown.workspace_matches[0].existing_id, None);
    import(&conn, full_backup(), &chosen_by_the_page(&shown)).unwrap();
    assert_eq!(
        rows(
            &conn,
            "SELECT 'skill ' || name FROM skills WHERE workspace_id = 'first-mac'
             UNION ALL SELECT 'workflow ' || name FROM workflows WHERE workspace_id = 'first-mac'"
        ),
        ["skill release", "workflow Ship"]
    );
}

#[test]
fn a_script_of_another_folder_stays_with_it() {
    let here = folder("here");
    let copy = folder("copy");
    let conn = conn_with("mine");
    has_folder(&conn, "payments", "mine", &here.path());
    conn.execute(
        "INSERT INTO project_scripts (id, project_id, name, body, created_at, updated_at)
         VALUES ('deploy', 'payments', 'deploy', 'echo mine', 1, 1)",
        [],
    )
    .unwrap();
    let mut value = bundle(vec![workspace(
        "first-mac",
        serde_json::json!([project("payments", Some(&copy.path()))]),
    )]);
    value["scripts"] = serde_json::json!([{
        "id": "deploy", "projectId": "payments", "name": "deploy", "body": "echo backup",
        "createdAt": AT, "updatedAt": AT
    }]);

    import(&conn, parse(value), &to("first-mac", None)).unwrap();
    assert_eq!(
        rows(
            &conn,
            "SELECT body FROM project_scripts WHERE project_id = 'payments'"
        ),
        ["echo mine"]
    );
}

#[test]
fn a_workspace_here_is_offered_to_one_workspace_of_the_backup() {
    let first = folder("first");
    let second = folder("second");
    let conn = conn_with("mine");
    let backup = || {
        parse(bundle(vec![
            workspace(
                "one",
                serde_json::json!([project("payments", Some(&first.path()))]),
            ),
            workspace(
                "two",
                serde_json::json!([project("ledger", Some(&second.path()))]),
            ),
        ]))
    };
    let shown = preview(&conn, backup(), &HashMap::new());
    let offered: Vec<Option<&str>> = shown
        .workspace_matches
        .iter()
        .map(|found| found.existing_id.as_deref())
        .collect();
    assert_eq!(offered, [Some("mine"), None]);
    assert!(shown.workspace_matches[0].is_name_only);
    assert!(import(&conn, backup(), &chosen_by_the_page(&shown)).is_ok());
}

#[test]
fn the_workspace_with_the_same_id_is_offered_before_a_namesake() {
    let conn = conn_with("two");
    let backup = parse(bundle(vec![
        workspace("one", serde_json::json!([])),
        workspace("two", serde_json::json!([])),
    ]));
    let shown = preview(&conn, backup, &HashMap::new());
    assert_eq!(shown.workspace_matches[0].existing_id, None);
    assert_eq!(
        shown.workspace_matches[1].existing_id.as_deref(),
        Some("two")
    );
    assert!(!shown.workspace_matches[1].is_name_only);
}

#[test]
fn two_workspaces_sent_into_one_bring_each_folder_once() {
    let first = folder("rollback-first");
    let second = folder("rollback-second");
    let conn = conn_with("mine");
    let targets = HashMap::from([
        ("one".to_string(), Some("mine".to_string())),
        ("two".to_string(), Some("mine".to_string())),
    ]);
    let backup = parse(bundle(vec![
        workspace(
            "one",
            serde_json::json!([project("payments", Some(&first.path()))]),
        ),
        workspace(
            "two",
            serde_json::json!([project("ledger", Some(&second.path()))]),
        ),
    ]));
    import(&conn, backup, &targets).expect("each folder is written once");
    assert_eq!(
        rows(&conn, "SELECT id FROM projects ORDER BY id"),
        ["ledger", "payments"]
    );
}

#[test]
fn a_setting_the_backup_does_not_have_stays() {
    let conn = conn_with("first-mac");
    conn.execute_batch(
        "UPDATE workspaces SET after_merge = 'ask', reply_voice = 'formal', resolve_on_github = 0,
           workflow_rules = '{\"a\":1}', default_branch_template = '{prefix}/{title}';",
    )
    .unwrap();
    let mut value = bundle(vec![workspace("first-mac", serde_json::json!([]))]);
    value["schemaVersion"] = serde_json::json!(2);

    import(&conn, parse(value), &to("first-mac", Some("first-mac"))).unwrap();
    assert_eq!(
        rows(
            &conn,
            "SELECT COALESCE(after_merge, 'erased') || ' ' || COALESCE(reply_voice, 'erased') || ' ' ||
                    COALESCE(resolve_on_github, 'erased') || ' ' || COALESCE(workflow_rules, 'erased')
             FROM workspaces"
        ),
        ["ask formal 0 {\"a\":1}"]
    );
}

#[test]
fn an_empty_working_rule_never_erases_the_one_here() {
    let conn = conn_with("mine");
    conn.execute(
        "INSERT INTO workspace_profiles (workspace_id, about_work, working_rules, updated_at)
         VALUES ('mine', 'Payments for shops', 'Never touch the ledger', 1)",
        [],
    )
    .unwrap();
    let backup = || {
        let mut value = bundle(vec![workspace("first-mac", serde_json::json!([]))]);
        value["workspaces"][0]["profile"] =
            serde_json::json!({"aboutWork": null, "workingRules": null});
        parse(value)
    };
    let targets = chosen_by_the_page(&preview(&conn, backup(), &HashMap::new()));
    assert_eq!(targets["first-mac"], None, "a name alone is a guess");
    import(&conn, backup(), &to("first-mac", Some("mine"))).unwrap();
    assert_eq!(
        rows(
            &conn,
            "SELECT COALESCE(working_rules, 'erased') FROM workspace_profiles"
        ),
        ["Never touch the ledger"]
    );
}

#[test]
fn a_folder_removed_from_a_connected_workspace_is_said_to_be_removed() {
    let here = folder("removed");
    let conn = conn_with("mine");
    conn.execute("UPDATE workspaces SET name = 'Mine'", [])
        .unwrap();
    has_folder(&conn, "own", "mine", &here.path());
    conn.execute("UPDATE projects SET disconnected_at = 5", [])
        .unwrap();
    let backup = parse(bundle(vec![workspace(
        "first-mac",
        serde_json::json!([project("payments", Some(&here.path()))]),
    )]));
    let shown = preview(&conn, backup, &HashMap::new());
    assert_eq!(
        shown.project_matches[0].held_by,
        Some(FolderHolder {
            workspace_name: "Mine".to_string(),
            is_disconnected: false,
            is_removed: true,
        })
    );
}

#[test]
fn a_link_gets_a_new_id_each_time() {
    let conn = conn_with("cascadia");
    let backup = || {
        let mut value = bundle(vec![workspace("northwind", serde_json::json!([]))]);
        value["toolBindings"] = serde_json::json!([{
            "workspaceId": "northwind", "provider": "linear", "configJson": "{}"
        }]);
        parse(value)
    };
    import(&conn, backup(), &to("northwind", None)).unwrap();
    conn.execute_batch(
        "UPDATE integration_bindings SET workspace_id = 'cascadia' WHERE workspace_id = 'northwind';
         DELETE FROM workspaces WHERE id = 'northwind';",
    )
    .unwrap();
    let result = import(&conn, backup(), &to("northwind", None));
    assert!(result.is_ok(), "{:?}", result.err());
}

#[test]
fn importing_twice_as_offered_leaves_one_of_each() {
    let here = folder("twice");
    let conn = export_conn();
    let backup = || {
        let mut value = serde_json::to_value(full_backup()).unwrap();
        value["workspaces"] = serde_json::json!([workspace(
            "first-mac",
            serde_json::json!([project("payments", Some(&here.path()))])
        )]);
        parse(value)
    };
    for _ in 0..2 {
        let targets = chosen_by_the_page(&preview(&conn, backup(), &HashMap::new()));
        import(&conn, backup(), &targets).unwrap();
    }
    assert_eq!(
        rows(
            &conn,
            "SELECT 'w' || COUNT(*) FROM workspaces UNION ALL SELECT 'p' || COUNT(*) FROM projects
             UNION ALL SELECT 's' || COUNT(*) FROM skills UNION ALL SELECT 'f' || COUNT(*) FROM workflows
             UNION ALL SELECT 'r' || COUNT(*) FROM permission_rules"
        ),
        ["w1", "p1", "s1", "f1", "r1"]
    );
}

#[test]
fn a_step_of_another_workflow_stays_and_what_points_to_a_new_id_follows() {
    let conn = conn_with("mine");
    let backup = || {
        let mut value = bundle(vec![workspace("first-mac", serde_json::json!([]))]);
        let workflow = |id: &str, name: &str, next: Option<&str>| {
            serde_json::json!({
                "id": id, "workspaceId": "first-mac", "name": name, "description": "",
                "steps": [{"id": format!("{id}-step"), "workflowId": id, "ordinal": 0,
                           "name": "Build", "promptPrefix": "from the backup"}],
                "thenSuggestId": next, "isOrderKept": true, "createdAt": AT, "updatedAt": AT
            })
        };
        value["phaseTemplates"] = serde_json::json!([
            workflow("ship", "Ship", Some("check")),
            workflow("check", "Check", None)
        ]);
        parse(value)
    };
    import(&conn, backup(), &to("first-mac", Some("mine"))).unwrap();
    conn.execute("UPDATE steps SET prompt_prefix = 'edited here'", [])
        .unwrap();

    import(&conn, backup(), &to("first-mac", None)).unwrap();
    let steps_in = |workspace_id: &str| {
        rows(
            &conn,
            &format!(
                "SELECT w.name || ': ' || s.prompt_prefix FROM steps s
                 JOIN workflows w ON w.id = s.workflow_id
                 WHERE w.workspace_id = '{workspace_id}' ORDER BY w.name"
            ),
        )
    };
    assert_eq!(
        steps_in("mine"),
        ["Check: edited here", "Ship: edited here"]
    );
    assert_eq!(
        steps_in("first-mac"),
        ["Check: from the backup", "Ship: from the backup"]
    );
    assert_eq!(
        rows(
            &conn,
            "SELECT next.workspace_id FROM workflows w JOIN workflows next ON next.id = w.then_suggest_id
             ORDER BY 1"
        ),
        ["first-mac", "mine"]
    );
}

#[test]
fn a_row_of_the_chosen_workspace_is_updated_and_a_deleted_workflow_comes_back() {
    let conn = conn_with("first-mac");
    import(&conn, full_backup(), &to("first-mac", Some("first-mac"))).unwrap();
    conn.execute_batch(
        "UPDATE skills SET body = 'old'; UPDATE permission_rules SET decision = 'allow';
         UPDATE workflows SET deleted_at = 5;",
    )
    .unwrap();

    import(&conn, full_backup(), &to("first-mac", Some("first-mac"))).unwrap();
    assert_eq!(
        rows(
            &conn,
            "SELECT body FROM skills UNION ALL SELECT decision FROM permission_rules
             UNION ALL SELECT name FROM workflows WHERE deleted_at IS NULL"
        ),
        ["from the backup", "deny", "Ship"]
    );
}

#[test]
fn a_rule_for_every_workspace_never_replaces_one_of_a_workspace() {
    let conn = conn_with("mine");
    import(&conn, full_backup(), &to("first-mac", Some("mine"))).unwrap();
    let mut value = bundle(vec![]);
    value["permissionRules"] = serde_json::json!([{
        "id": "no-push", "scope": "global", "workspaceId": null, "sessionId": null,
        "patternTool": "Bash", "patternArgsMatcher": "ls", "decision": "allow",
        "priority": 0, "createdAt": AT, "updatedAt": AT
    }]);
    value["budgetRules"] = serde_json::json!([{
        "id": "cap", "provider": "openai", "period": "monthly", "capUsd": 10.0,
        "alertThresholdPct": 80.0, "createdAt": AT
    }]);

    for _ in 0..2 {
        import(&conn, parse(value.clone()), &HashMap::new()).unwrap();
        value["permissionRules"][0]["id"] = serde_json::json!("everywhere");
    }
    assert_eq!(
        rows(
            &conn,
            "SELECT scope || ' ' || decision FROM permission_rules WHERE id = 'no-push'"
        ),
        ["workspace deny"]
    );
    assert_eq!(
        rows(&conn, "SELECT 'caps ' || COUNT(*) FROM budget_rules"),
        ["caps 1"]
    );
}

#[test]
fn a_row_whose_workspace_or_folder_is_not_in_the_backup_is_left_out() {
    let conn = conn_with("mine");
    let mut value = serde_json::to_value(full_backup()).unwrap();
    for (kind, key) in [
        ("skills", "workspaceId"),
        ("phaseTemplates", "workspaceId"),
        ("permissionRules", "workspaceId"),
    ] {
        value[kind][0][key] = serde_json::json!("mine");
    }
    value["scripts"] = serde_json::json!([{
        "id": "deploy", "projectId": "nowhere", "name": "deploy", "body": "echo",
        "createdAt": AT, "updatedAt": AT
    }]);
    value["toolBindings"] = serde_json::json!([
        {"workspaceId": "mine", "provider": "linear", "configJson": "{}"},
        {"workspaceId": "first-mac", "projectId": "nowhere", "provider": "linear", "configJson": "{}"}
    ]);

    let result = import(&conn, parse(value), &to("first-mac", None)).unwrap();
    assert_eq!(result.stats.scripts, 0);
    assert_eq!(result.stats.tool_bindings, 0);
    assert!(rows(&conn, OWNERS).is_empty());
}

#[test]
fn the_preview_says_when_a_merge_replaces_settings_or_working_rules() {
    let conn = conn_with("mine");
    let backup = |rules: Option<&str>| {
        let mut value = bundle(vec![workspace("first-mac", serde_json::json!([]))]);
        value["workspaces"][0]["profile"] = serde_json::json!({"workingRules": rules});
        parse(value)
    };
    let replaced = |rules: Option<&str>, target: Option<&str>| {
        let shown = preview(&conn, backup(rules), &to("first-mac", target));
        let found = &shown.workspace_matches[0];
        (found.has_replaced_settings, found.has_replaced_rules)
    };
    assert_eq!(
        replaced(Some("From the backup"), Some("mine")),
        (false, false)
    );

    conn.execute_batch(
        "UPDATE workspaces SET default_branch_prefix = 'mine';
         INSERT INTO workspace_profiles (workspace_id, working_rules, updated_at)
         VALUES ('mine', 'Never touch the ledger', 1);",
    )
    .unwrap();
    assert_eq!(
        replaced(Some("From the backup"), Some("mine")),
        (true, true)
    );
    assert_eq!(replaced(None, Some("mine")), (true, false));
    assert_eq!(replaced(Some("From the backup"), None), (false, false));
}

#[test]
fn an_app_preference_is_replaced_only_by_a_value_and_the_preview_counts_it() {
    let conn = export_conn();
    conn.execute_batch(
        "INSERT INTO settings (key, value, updated_at)
         VALUES ('editor.binary', 'zed', 1), ('providers.hiddenModels', '[\"mine\"]', 1);",
    )
    .unwrap();
    let mut value = bundle(vec![]);
    value["appPreferences"] = serde_json::json!({"editorBinary": "code", "hiddenModelsJson": "[]"});

    let shown = preview(&conn, parse(value.clone()), &HashMap::new());
    assert_eq!(shown.group_stats.len(), 1);
    assert_eq!(shown.group_stats[0].group, "appPreferences");
    assert_eq!(shown.group_stats[0].updates, 1);

    import(&conn, parse(value), &HashMap::new()).unwrap();
    assert_eq!(
        rows(&conn, "SELECT value FROM settings ORDER BY key"),
        ["code", "[\"mine\"]"]
    );
}
