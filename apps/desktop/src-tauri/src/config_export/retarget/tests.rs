use crate::config_export::apply::apply_bundle;
use crate::config_export::bundle::ConfigBundle;
use crate::config_export::fixtures::export_conn;
use crate::config_export::preview::{build_import_preview, ImportPreview, PreviewRequest};
use crate::config_export::retarget::WorkspaceTargets;
use rusqlite::Connection;
use std::collections::HashMap;

const AT: &str = "2026-01-01T00:00:00Z";

fn bundle(workspace_id: &str, host: &str) -> ConfigBundle {
    serde_json::from_value(serde_json::json!({
        "schemaVersion": 3,
        "exportedAt": AT,
        "workspaces": [{
            "id": workspace_id,
            "name": "Harborline",
            "projects": [
                {"id": "ledger", "name": "ledger-core", "rootPath": "/repo/ledger-core", "kind": "repo", "createdAt": AT, "updatedAt": AT},
                {"id": "relay", "name": "notify-relay", "rootPath": "/repo/notify-relay", "kind": "repo", "createdAt": AT, "updatedAt": AT}
            ],
            "createdAt": AT,
            "updatedAt": AT,
            "overrides": {"defaultProviderId": null, "defaultBranchPrefix": "imported"}
        }],
        "skills": [{"id": "skill", "workspaceId": workspace_id, "name": "release", "description": "", "filePath": "", "body": "imported", "frontmatterJson": "{}", "createdAt": AT, "updatedAt": AT}],
        "phaseTemplates": [
            {"id": "ship", "workspaceId": workspace_id, "name": "Ship", "description": "", "createdAt": AT, "updatedAt": AT, "thenSuggestId": "check",
             "steps": [{"id": "ship-1", "workflowId": "ship", "ordinal": 0, "name": "Build", "promptPrefix": ""}]},
            {"id": "check", "workspaceId": workspace_id, "name": "Check", "description": "", "createdAt": AT, "updatedAt": AT, "steps": []}
        ],
        "permissionRules": [{"id": "rule", "scope": "workspace", "workspaceId": workspace_id, "sessionId": null, "patternTool": "Bash", "patternArgsMatcher": "git status", "decision": "allow", "priority": 0, "createdAt": AT, "updatedAt": AT}],
        "budgetRules": [],
        "scripts": [
            {"id": "deploy", "projectId": "ledger", "name": "deploy", "body": "echo ledger", "createdAt": AT, "updatedAt": AT},
            {"id": "relay-test", "projectId": "relay", "name": "test", "body": "echo relay", "createdAt": AT, "updatedAt": AT}
        ],
        "toolBindings": [
            {"workspaceId": workspace_id, "provider": "gitlab", "configJson": format!("{{\"host\":\"{host}\",\"group\":\"new\"}}")},
            {"workspaceId": workspace_id, "provider": "jira", "configJson": format!("{{\"siteUrl\":\"{host}\"}}")}
        ]
    }))
    .expect("a bundle")
}

fn present(workspace_id: &str) -> Connection {
    let conn = export_conn();
    conn.execute_batch(&format!(
        "INSERT INTO workspaces (id, name, slug, created_at, updated_at) VALUES ('{workspace_id}', 'Harborline', 'harborline', 1, 1);
         INSERT INTO projects (id, workspace_id, name, root_path, kind, created_at, updated_at)
         VALUES ('ledger', '{workspace_id}', 'ledger-core', '/repo/ledger-core', 'repo', 1, 1);
         INSERT INTO integration_credentials (id, provider, label, account, created_at, updated_at)
         VALUES ('cred-gitlab', 'gitlab', 'GitLab', 'dev', 1, 1), ('cred-jira', 'jira', 'Jira', 'dev', 1, 1);
         INSERT INTO integration_bindings (id, workspace_id, project_id, provider, credential_id, config, created_at, updated_at)
         VALUES ('b-gitlab', '{workspace_id}', NULL, 'gitlab', 'cred-gitlab', '{{\"host\":\"https://gitlab.acme.test\"}}', 1, 1),
                ('b-jira', '{workspace_id}', NULL, 'jira', 'cred-jira', '{{\"siteUrl\":\"https://acme.jira.test\"}}', 1, 1);"
    ))
    .expect("seed");
    conn
}

fn apply(conn: &Connection, bundle: ConfigBundle, targets: &WorkspaceTargets) {
    let result =
        apply_bundle(conn, bundle, targets, &HashMap::new(), false).expect("the import runs");
    assert!(result.ok);
}

fn preview(conn: &Connection, bundle: ConfigBundle, targets: &WorkspaceTargets) -> ImportPreview {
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

fn text(conn: &Connection, sql: &str) -> String {
    conn.query_row(sql, [], |row| row.get(0)).expect(sql)
}

fn count(conn: &Connection, sql: &str) -> i64 {
    conn.query_row(sql, [], |row| row.get(0)).expect(sql)
}

fn stat(preview: &ImportPreview, group: &str) -> (usize, usize) {
    preview
        .group_stats
        .iter()
        .find(|stat| stat.group == group)
        .map_or((0, 0), |stat| (stat.adds, stat.updates))
}

fn into(from: &str, to: Option<&str>) -> WorkspaceTargets {
    HashMap::from([(from.to_string(), to.map(str::to_string))])
}

#[test]
fn an_import_never_moves_a_saved_token_to_another_host() {
    let conn = present("here");
    let targets = into("there", Some("here"));

    let shown = preview(&conn, bundle("there", "https://elsewhere.test"), &targets);
    let hosts: Vec<(&str, &str, &str, &str)> = shown
        .kept_hosts
        .iter()
        .map(|host| {
            (
                host.workspace_name.as_str(),
                host.provider.as_str(),
                host.kept_host.as_str(),
                host.imported_host.as_str(),
            )
        })
        .collect();
    assert_eq!(
        hosts,
        [
            (
                "Harborline",
                "gitlab",
                "https://gitlab.acme.test",
                "https://elsewhere.test"
            ),
            (
                "Harborline",
                "jira",
                "https://acme.jira.test",
                "https://elsewhere.test"
            ),
        ]
    );
    assert_eq!(stat(&shown, "toolBindings"), (0, 0));

    apply(&conn, bundle("there", "https://elsewhere.test"), &targets);
    assert_eq!(
        count(
            &conn,
            "SELECT COUNT(*) FROM integration_bindings WHERE config LIKE '%elsewhere%'"
        ),
        0
    );
    assert_eq!(
        text(
            &conn,
            "SELECT config FROM integration_bindings WHERE id = 'b-gitlab'"
        ),
        r#"{"host":"https://gitlab.acme.test"}"#
    );
}

#[test]
fn the_same_workspace_id_keeps_the_host_too() {
    let conn = present("here");
    apply(
        &conn,
        bundle("here", "https://elsewhere.test"),
        &HashMap::new(),
    );
    assert_eq!(
        count(
            &conn,
            "SELECT COUNT(*) FROM integration_bindings WHERE config LIKE '%elsewhere%'"
        ),
        0
    );
}

#[test]
fn the_same_host_takes_the_rest_of_the_imported_config() {
    let conn = present("here");
    let targets = into("there", Some("here"));
    let same = "HTTPS://gitlab.acme.test/";
    assert_eq!(
        preview(&conn, bundle("there", same), &targets)
            .kept_hosts
            .len(),
        1
    );
    apply(&conn, bundle("there", same), &targets);
    let config = text(
        &conn,
        "SELECT config FROM integration_bindings WHERE id = 'b-gitlab'",
    );
    assert!(config.contains("new"), "{config}");
}

#[test]
fn a_merge_moves_everything_the_workspace_owns() {
    let conn = present("here");
    conn.execute_batch(
        "INSERT INTO skills (id, workspace_id, name, description, file_path, body, frontmatter_json, created_at, updated_at)
         VALUES ('own-skill', 'here', 'release', '', '', 'mine', '{}', 1, 1);
         INSERT INTO workflows (id, workspace_id, name, description, created_at, updated_at, is_preset)
         VALUES ('own-check', 'here', 'Check', 'mine', 1, 1, 1);",
    )
    .expect("seed");

    apply(
        &conn,
        bundle("there", "https://gitlab.acme.test"),
        &into("there", Some("here")),
    );

    assert_eq!(count(&conn, "SELECT COUNT(*) FROM workspaces"), 1);
    assert_eq!(
        text(&conn, "SELECT body FROM skills WHERE name = 'release'"),
        "mine"
    );
    assert_eq!(
        text(
            &conn,
            "SELECT then_suggest_id FROM workflows WHERE id = 'ship' AND workspace_id = 'here'"
        ),
        "own-check"
    );
    assert_eq!(
        text(
            &conn,
            "SELECT workspace_id FROM permission_rules WHERE id = 'rule'"
        ),
        "here"
    );
    assert_eq!(
        text(
            &conn,
            "SELECT workspace_id FROM projects WHERE id = 'relay'"
        ),
        "here"
    );
}

#[test]
fn add_as_a_new_workspace_leaves_the_present_one_alone() {
    let conn = present("here");
    apply(
        &conn,
        bundle("here", "https://gitlab.acme.test"),
        &HashMap::new(),
    );
    conn.execute_batch(
        "UPDATE skills SET body = 'mine'; UPDATE workspaces SET default_branch_prefix = 'mine';
         UPDATE projects SET root_path = '/moved/notify-relay' WHERE id = 'relay';",
    )
    .expect("edit");
    let targets = into("here", None);

    let shown = preview(&conn, bundle("here", "https://elsewhere.test"), &targets);
    assert_eq!(stat(&shown, "workspaces"), (1, 0));
    assert_eq!(stat(&shown, "projects"), (1, 0));
    assert_eq!(stat(&shown, "skills"), (1, 0));
    assert_eq!(stat(&shown, "phaseTemplates"), (2, 0));
    assert_eq!(stat(&shown, "scripts"), (1, 0));
    assert_eq!(stat(&shown, "toolBindings"), (2, 0));
    assert!(shown.kept_hosts.is_empty());

    apply(&conn, bundle("here", "https://elsewhere.test"), &targets);
    assert_eq!(count(&conn, "SELECT COUNT(*) FROM workspaces"), 2);
    assert_eq!(
        text(
            &conn,
            "SELECT default_branch_prefix FROM workspaces WHERE id = 'here'"
        ),
        "mine"
    );
    assert_eq!(
        text(&conn, "SELECT body FROM skills WHERE id = 'skill'"),
        "mine"
    );
    assert_eq!(
        text(
            &conn,
            "SELECT workspace_id FROM projects WHERE id = 'ledger'"
        ),
        "here"
    );
    let added = "(SELECT id FROM workspaces WHERE id <> 'here')";
    assert_eq!(
        text(
            &conn,
            &format!("SELECT root_path FROM projects WHERE workspace_id = {added}")
        ),
        "/repo/notify-relay"
    );
    assert_eq!(
        text(
            &conn,
            &format!(
                "SELECT s.body FROM project_scripts s JOIN projects p ON p.id = s.project_id WHERE p.workspace_id = {added}"
            )
        ),
        "echo relay"
    );
    assert_eq!(
        text(
            &conn,
            &format!(
                "SELECT n.name FROM workflows w JOIN workflows n ON n.id = w.then_suggest_id
                 JOIN steps s ON s.workflow_id = w.id WHERE w.workspace_id = {added} AND n.workspace_id = {added}"
            )
        ),
        "Check"
    );
    assert_eq!(
        count(
            &conn,
            "SELECT COUNT(*) FROM integration_bindings WHERE config LIKE '%elsewhere%' AND credential_id IN ('cred-gitlab', 'cred-jira')"
        ),
        0
    );
}

#[test]
fn the_preview_counts_the_merge_it_offers_before_a_choice() {
    let conn = present("here");
    let shown = preview(
        &conn,
        bundle("there", "https://gitlab.acme.test"),
        &HashMap::new(),
    );
    assert_eq!(stat(&shown, "workspaces"), (0, 1));
    let added = preview(
        &conn,
        bundle("there", "https://gitlab.acme.test"),
        &into("there", None),
    );
    assert_eq!(stat(&added, "workspaces"), (1, 0));
}
