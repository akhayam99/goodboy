use super::apply_bundle;
use crate::config_export::bundle::{
    AppPreferencesBundle, ConfigBundle, ProjectBundle, ToolBindingBundle, WorkspaceBundle,
    WorkspaceOverridesBundle, SCHEMA_VERSION,
};
use crate::config_export::export::build_bundle;
use crate::config_export::fixtures::{bundled_project, export_conn};
use crate::config_export::groups::ExportGroups;
use crate::settings_overrides::{override_select_list, OVERRIDE_COLUMNS};
use rusqlite::types::Value;
use std::collections::HashMap;
use std::collections::HashSet;

#[test]
fn import_leaves_a_folder_in_the_workspace_that_has_it() {
    let conn = export_conn();
    conn.execute_batch(
        "INSERT INTO workspaces (id, name, slug, created_at, updated_at)
         VALUES ('other', 'Other', 'other', 1, 1);
         INSERT INTO projects (id, workspace_id, name, root_path, kind, created_at, updated_at)
         VALUES ('existing-project', 'other', 'old-name', '/repo/', 'repo', 1, 1);",
    )
    .unwrap();

    let bundle = ConfigBundle {
        schema_version: SCHEMA_VERSION,
        exported_at: "2026-01-01T00:00:00Z".to_string(),
        workspaces: vec![WorkspaceBundle {
            id: "importing".to_string(),
            name: "Importing".to_string(),
            root_path: None,
            projects: vec![bundled_project("imported-project", "/repo", "repo")],
            created_at: "2026-01-01T00:00:00Z".to_string(),
            updated_at: "2026-01-01T00:00:00Z".to_string(),
            overrides: WorkspaceOverridesBundle::default(),
            profile: None,
        }],
        skills: vec![],
        phase_templates: vec![],
        permission_rules: vec![],
        budget_rules: vec![],
        scripts: vec![],
        tool_bindings: vec![],
        app_preferences: AppPreferencesBundle::default(),
    };

    apply_bundle(&conn, bundle, &HashMap::new(), &HashMap::new(), false).expect("import failed");

    let (workspace_id, name): (String, String) = conn
        .query_row(
            "SELECT workspace_id, name FROM projects WHERE id = 'existing-project'",
            [],
            |row| Ok((row.get(0)?, row.get(1)?)),
        )
        .expect("existing project should still be present");
    assert_eq!(workspace_id, "other");
    assert_eq!(name, "old-name");

    let count: i64 = conn
        .query_row(
            "SELECT COUNT(*) FROM projects WHERE id = 'imported-project'",
            [],
            |row| row.get(0),
        )
        .unwrap();
    assert_eq!(
        count, 0,
        "the colliding path should not create a duplicate project"
    );
}

#[test]
fn workspace_target_merges_the_bundle_into_an_existing_workspace() {
    let conn = export_conn();
    conn.execute_batch(
        "INSERT INTO workspaces (id, name, slug, created_at, updated_at) VALUES ('existing', 'Existing', 'existing', 1, 1);",
    )
    .unwrap();
    let bundle = ConfigBundle {
        schema_version: SCHEMA_VERSION,
        exported_at: "2026-01-01T00:00:00Z".to_string(),
        workspaces: vec![WorkspaceBundle {
            id: "from-other-mac".to_string(),
            name: "Renamed".to_string(),
            root_path: None,
            projects: vec![],
            created_at: "2026-01-01T00:00:00Z".to_string(),
            updated_at: "2026-01-01T00:00:00Z".to_string(),
            overrides: WorkspaceOverridesBundle::default(),
            profile: None,
        }],
        skills: vec![],
        phase_templates: vec![],
        permission_rules: vec![],
        budget_rules: vec![],
        scripts: vec![],
        tool_bindings: vec![],
        app_preferences: AppPreferencesBundle::default(),
    };
    let mut targets = HashMap::new();
    targets.insert("from-other-mac".to_string(), Some("existing".to_string()));

    apply_bundle(&conn, bundle, &targets, &HashMap::new(), false).expect("import failed");

    let count: i64 = conn
        .query_row("SELECT COUNT(*) FROM workspaces", [], |row| row.get(0))
        .unwrap();
    assert_eq!(count, 1, "merging must not create a second workspace row");
    let name: String = conn
        .query_row(
            "SELECT name FROM workspaces WHERE id = 'existing'",
            [],
            |row| row.get(0),
        )
        .unwrap();
    assert_eq!(name, "Renamed");
}

#[test]
fn project_without_a_resolved_path_is_skipped_and_counted() {
    let conn = export_conn();
    let bundle = ConfigBundle {
        schema_version: SCHEMA_VERSION,
        exported_at: "2026-01-01T00:00:00Z".to_string(),
        workspaces: vec![WorkspaceBundle {
            id: "w".to_string(),
            name: "W".to_string(),
            root_path: None,
            projects: vec![ProjectBundle {
                id: "p".to_string(),
                name: "ledger-core".to_string(),
                root_path: None,
                kind: "repo".to_string(),
                description: None,
                starred_at: None,
                base_branch: None,
                root_commit: None,
                remote_url: None,
                created_at: "2026-01-01T00:00:00Z".to_string(),
                updated_at: "2026-01-01T00:00:00Z".to_string(),
            }],
            created_at: "2026-01-01T00:00:00Z".to_string(),
            updated_at: "2026-01-01T00:00:00Z".to_string(),
            overrides: WorkspaceOverridesBundle::default(),
            profile: None,
        }],
        skills: vec![],
        phase_templates: vec![],
        permission_rules: vec![],
        budget_rules: vec![],
        scripts: vec![],
        tool_bindings: vec![],
        app_preferences: AppPreferencesBundle::default(),
    };

    let result = apply_bundle(&conn, bundle, &HashMap::new(), &HashMap::new(), false)
        .expect("import failed");
    assert_eq!(result.stats.unresolved_projects, 1);
    let count: i64 = conn
        .query_row("SELECT COUNT(*) FROM projects", [], |row| row.get(0))
        .unwrap();
    assert_eq!(count, 0);
}

#[test]
fn scripts_round_trip_through_project_scripts_keyed_by_project() {
    let source = export_conn();
    source
        .execute_batch(
            "INSERT INTO workspaces (id, name, slug, created_at, updated_at) VALUES ('w', 'W', 'w', 1, 1);
             INSERT INTO projects (id, workspace_id, name, root_path, kind, created_at, updated_at)
             VALUES ('p', 'w', 'ledger-core', '/repo/ledger-core', 'repo', 1, 1);
             INSERT INTO project_scripts (id, project_id, name, body, sort_order, created_at, updated_at)
             VALUES ('deploy', 'p', 'deploy', 'echo hi', 2, 1, 1);",
        )
        .unwrap();

    let bundle =
        build_bundle(&source, &ExportGroups::default(), &HashSet::new()).expect("export failed");
    assert_eq!(bundle.scripts.len(), 1);
    assert_eq!(bundle.scripts[0].project_id, "p");
    assert_eq!(bundle.scripts[0].sort_order, 2);

    let target = export_conn();
    target
        .execute_batch(
            "INSERT INTO workspaces (id, name, slug, created_at, updated_at) VALUES ('w', 'W', 'w', 1, 1);
             INSERT INTO projects (id, workspace_id, name, root_path, kind, created_at, updated_at)
             VALUES ('p', 'w', 'ledger-core', '/repo/ledger-core', 'repo', 1, 1);",
        )
        .unwrap();
    apply_bundle(&target, bundle, &HashMap::new(), &HashMap::new(), false).expect("import failed");

    let (project_id, name, body): (String, String, String) = target
        .query_row(
            "SELECT project_id, name, body FROM project_scripts WHERE id = 'deploy'",
            [],
            |row| Ok((row.get(0)?, row.get(1)?, row.get(2)?)),
        )
        .expect("script imported");
    assert_eq!(project_id, "p");
    assert_eq!(name, "deploy");
    assert_eq!(body, "echo hi");
}

#[test]
fn workspace_overrides_json_round_trips_as_a_typed_value_not_a_string() {
    let source = export_conn();
    source
        .execute_batch(
            "INSERT INTO workspaces (id, name, slug, created_at, updated_at, provider_bindings, provider_pool)
             VALUES ('w', 'W', 'w', 1, 1, '{\"anthropic\":\"acct-1\"}', '[\"anthropic\",\"openai\"]');",
        )
        .unwrap();

    let bundle =
        build_bundle(&source, &ExportGroups::default(), &HashSet::new()).expect("export failed");
    let overrides = &bundle.workspaces[0].overrides;
    assert_eq!(
        overrides.provider_bindings,
        Some(serde_json::json!({"anthropic": "acct-1"}))
    );
    assert_eq!(
        overrides.provider_pool,
        Some(serde_json::json!(["anthropic", "openai"]))
    );

    let json = serde_json::to_string(&bundle).expect("serialize failed");
    assert!(
        json.contains("\"providerBindings\":{\"anthropic\":\"acct-1\"}"),
        "provider bindings must serialize as a nested object, not an escaped string: {json}"
    );

    let target = export_conn();
    target
        .execute_batch(
            "INSERT INTO workspaces (id, name, slug, created_at, updated_at) VALUES ('w', 'W', 'w', 1, 1);
             INSERT INTO provider_credentials (id, provider_id, label, created_at) VALUES ('acct-1', 'anthropic', 'Work', 1);",
        )
        .unwrap();
    apply_bundle(&target, bundle, &HashMap::new(), &HashMap::new(), false).expect("import failed");
    let stored: String = target
        .query_row(
            "SELECT provider_bindings FROM workspaces WHERE id = 'w'",
            [],
            |row| row.get(0),
        )
        .unwrap();
    assert_eq!(
        serde_json::from_str::<serde_json::Value>(&stored).unwrap(),
        serde_json::json!({"anthropic": "acct-1"})
    );
}

#[test]
fn a_provider_policy_travels_through_the_bundle_at_the_same_schema_version() {
    let source = export_conn();
    source
        .execute_batch(
            "INSERT INTO workspaces (id, name, slug, created_at, updated_at, provider_pool)
             VALUES ('w', 'W', 'w', 1, 1, '[{\"id\":\"codex\",\"state\":\"on\"},{\"id\":\"cursor\",\"state\":\"backup\",\"payAsYouGo\":true}]');",
        )
        .unwrap();
    let policy = serde_json::json!([
        { "id": "codex", "state": "on" },
        { "id": "cursor", "state": "backup", "payAsYouGo": true }
    ]);

    let bundle =
        build_bundle(&source, &ExportGroups::default(), &HashSet::new()).expect("export failed");
    assert_eq!(bundle.schema_version, SCHEMA_VERSION);
    assert_eq!(
        bundle.workspaces[0].overrides.provider_pool,
        Some(policy.clone())
    );

    let target = export_conn();
    target
        .execute_batch(
            "INSERT INTO workspaces (id, name, slug, created_at, updated_at) VALUES ('w', 'W', 'w', 1, 1);",
        )
        .unwrap();
    apply_bundle(&target, bundle, &HashMap::new(), &HashMap::new(), false).expect("import failed");
    let stored: String = target
        .query_row(
            "SELECT provider_pool FROM workspaces WHERE id = 'w'",
            [],
            |row| row.get(0),
        )
        .unwrap();
    assert_eq!(
        serde_json::from_str::<serde_json::Value>(&stored).unwrap(),
        policy
    );
}

#[test]
fn the_branch_template_travels_through_the_bundle_at_the_same_schema_version() {
    let source = export_conn();
    source
        .execute_batch(
            "INSERT INTO workspaces (id, name, slug, created_at, updated_at, default_branch_prefix, default_branch_template)
             VALUES ('w', 'W', 'w', 1, 1, 'team/hl', '{prefix}/{user}/{task-id}-{slug}');",
        )
        .unwrap();

    let bundle =
        build_bundle(&source, &ExportGroups::default(), &HashSet::new()).expect("export failed");
    assert_eq!(bundle.schema_version, SCHEMA_VERSION);
    assert_eq!(
        bundle.workspaces[0]
            .overrides
            .default_branch_template
            .as_deref(),
        Some("{prefix}/{user}/{task-id}-{slug}")
    );

    let target = export_conn();
    target
        .execute_batch(
            "INSERT INTO workspaces (id, name, slug, created_at, updated_at) VALUES ('w', 'W', 'w', 1, 1);",
        )
        .unwrap();
    apply_bundle(&target, bundle, &HashMap::new(), &HashMap::new(), false).expect("import failed");
    let stored: (String, String) = target
        .query_row(
            "SELECT default_branch_prefix, default_branch_template FROM workspaces WHERE id = 'w'",
            [],
            |row| Ok((row.get(0)?, row.get(1)?)),
        )
        .unwrap();
    assert_eq!(
        stored,
        (
            "team/hl".to_string(),
            "{prefix}/{user}/{task-id}-{slug}".to_string()
        )
    );
}

#[test]
fn a_bundle_from_before_the_branch_template_imports_without_one() {
    let overrides: WorkspaceOverridesBundle =
        serde_json::from_str(r#"{"defaultProviderId":null,"defaultBranchPrefix":"hl"}"#)
            .expect("an older bundle still parses");
    assert_eq!(overrides.default_branch_prefix.as_deref(), Some("hl"));
    assert_eq!(overrides.default_branch_template, None);
}

#[test]
fn the_workflow_rules_travel_through_the_bundle_and_restore() {
    let rules = r#"{"autonomy":"plan","spendLimitUsd":25,"spendLimitMode":"pause","spreadByHeadroom":false,"standingGuidance":"- Open the PR as a draft.","guidanceRoles":["implementer","docs"]}"#;
    let source = export_conn();
    source
        .execute(
            "INSERT INTO workspaces (id, name, slug, created_at, updated_at, workflow_rules)
             VALUES ('w', 'W', 'w', 1, 1, ?1)",
            rusqlite::params![rules],
        )
        .unwrap();

    let bundle =
        build_bundle(&source, &ExportGroups::default(), &HashSet::new()).expect("export failed");
    let exported = bundle.workspaces[0]
        .overrides
        .workflow_rules
        .clone()
        .expect("rules exported");
    assert_eq!(exported["autonomy"], "plan");
    assert_eq!(exported["spendLimitUsd"], 25);

    let target = export_conn();
    target
        .execute_batch(
            "INSERT INTO workspaces (id, name, slug, created_at, updated_at) VALUES ('w', 'W', 'w', 1, 1);",
        )
        .unwrap();
    apply_bundle(&target, bundle, &HashMap::new(), &HashMap::new(), false).expect("import failed");
    let stored: String = target
        .query_row(
            "SELECT workflow_rules FROM workspaces WHERE id = 'w'",
            [],
            |row| row.get(0),
        )
        .unwrap();
    let parsed: serde_json::Value = serde_json::from_str(&stored).unwrap();
    let original: serde_json::Value = serde_json::from_str(rules).unwrap();
    assert_eq!(parsed, original);
}

#[test]
fn a_bundle_from_before_the_workflow_rules_imports_without_them() {
    let overrides: WorkspaceOverridesBundle =
        serde_json::from_str(r#"{"defaultProviderId":null,"defaultBranchPrefix":"hl"}"#)
            .expect("an older bundle still parses");
    assert_eq!(overrides.workflow_rules, None);
}

#[test]
fn the_moved_model_weights_travel_through_the_bundle_and_restore() {
    let weights = r#"{"anthropic:opus-5.5":"standard","google:gemini-3.8-flash":"light"}"#;
    let source = export_conn();
    source
        .execute(
            "INSERT INTO workspaces (id, name, slug, created_at, updated_at, model_weights)
             VALUES ('w', 'W', 'w', 1, 1, ?1)",
            rusqlite::params![weights],
        )
        .unwrap();

    let bundle =
        build_bundle(&source, &ExportGroups::default(), &HashSet::new()).expect("export failed");
    let exported = bundle.workspaces[0]
        .overrides
        .model_weights
        .clone()
        .expect("weights exported");
    assert_eq!(exported["anthropic:opus-5.5"], "standard");
    assert_eq!(exported["google:gemini-3.8-flash"], "light");

    let target = export_conn();
    target
        .execute_batch(
            "INSERT INTO workspaces (id, name, slug, created_at, updated_at) VALUES ('w', 'W', 'w', 1, 1);",
        )
        .unwrap();
    apply_bundle(&target, bundle, &HashMap::new(), &HashMap::new(), false).expect("import failed");
    let stored: String = target
        .query_row(
            "SELECT model_weights FROM workspaces WHERE id = 'w'",
            [],
            |row| row.get(0),
        )
        .unwrap();
    let parsed: serde_json::Value = serde_json::from_str(&stored).unwrap();
    let original: serde_json::Value = serde_json::from_str(weights).unwrap();
    assert_eq!(parsed, original);
}

#[test]
fn a_bundle_from_before_the_model_weights_imports_without_them() {
    let overrides: WorkspaceOverridesBundle =
        serde_json::from_str(r#"{"defaultProviderId":null,"defaultBranchPrefix":"hl"}"#)
            .expect("an older bundle still parses");
    assert_eq!(overrides.model_weights, None);

    let target = export_conn();
    let json = r#"{"schemaVersion":3,"exportedAt":"2026-12-01T00:00:00Z","workspaces":[{"id":"w","name":"W","projects":[],"createdAt":"2026-12-01T00:00:00Z","updatedAt":"2026-12-01T00:00:00Z","overrides":{"defaultProviderId":null,"defaultBranchPrefix":"hl"}}],"skills":[],"phaseTemplates":[],"permissionRules":[],"budgetRules":[]}"#;
    let bundle: ConfigBundle = serde_json::from_str(json).expect("a 0.54.0 backup still parses");
    apply_bundle(&target, bundle, &HashMap::new(), &HashMap::new(), false).expect("import failed");
    let stored: Option<String> = target
        .query_row(
            "SELECT model_weights FROM workspaces WHERE id = 'w'",
            [],
            |row| row.get(0),
        )
        .unwrap();
    assert_eq!(stored, None);
}

#[test]
fn integration_binding_import_creates_a_credential_with_no_secret_when_none_exists() {
    let conn = export_conn();
    conn.execute_batch(
        "INSERT INTO workspaces (id, name, slug, created_at, updated_at) VALUES ('w', 'W', 'w', 1, 1);",
    )
    .unwrap();
    let bundle = ConfigBundle {
        schema_version: SCHEMA_VERSION,
        exported_at: "2026-01-01T00:00:00Z".to_string(),
        workspaces: vec![],
        skills: vec![],
        phase_templates: vec![],
        permission_rules: vec![],
        budget_rules: vec![],
        scripts: vec![],
        tool_bindings: vec![ToolBindingBundle {
            workspace_id: "w".to_string(),
            project_id: None,
            provider: "linear".to_string(),
            config_json: "{\"teamId\":\"team-1\"}".to_string(),
        }],
        app_preferences: AppPreferencesBundle::default(),
    };

    apply_bundle(&conn, bundle, &HashMap::new(), &HashMap::new(), false).expect("import failed");

    let (config, credential_id): (String, String) = conn
        .query_row(
            "SELECT config, credential_id FROM integration_bindings WHERE workspace_id = 'w' AND provider = 'linear'",
            [],
            |row| Ok((row.get(0)?, row.get(1)?)),
        )
        .expect("binding imported");
    assert_eq!(config, "{\"teamId\":\"team-1\"}");

    let account: String = conn
        .query_row(
            "SELECT account FROM integration_credentials WHERE id = ?1",
            [&credential_id],
            |row| row.get(0),
        )
        .expect("a credential row exists for the binding, with no secret written to it");
    assert_eq!(account, "", "import never writes a real account or token");
}

#[test]
fn integration_binding_import_keeps_the_existing_credential_on_merge() {
    let conn = export_conn();
    conn.execute_batch(
        "INSERT INTO workspaces (id, name, slug, created_at, updated_at) VALUES ('existing-ws', 'Existing', 'existing-ws', 1, 1);
         INSERT INTO integration_credentials (id, provider, label, account, created_at, updated_at)
         VALUES ('cred-existing', 'linear', 'Linear', 'someone@example.com', 1, 1);
         INSERT INTO integration_bindings (id, workspace_id, project_id, provider, credential_id, config, created_at, updated_at)
         VALUES ('binding-existing', 'existing-ws', NULL, 'linear', 'cred-existing', '{\"old\":true}', 1, 1);",
    )
    .unwrap();

    let bundle = ConfigBundle {
        schema_version: SCHEMA_VERSION,
        exported_at: "2026-01-01T00:00:00Z".to_string(),
        workspaces: vec![],
        skills: vec![],
        phase_templates: vec![],
        permission_rules: vec![],
        budget_rules: vec![],
        scripts: vec![],
        tool_bindings: vec![ToolBindingBundle {
            workspace_id: "from-other-mac".to_string(),
            project_id: None,
            provider: "linear".to_string(),
            config_json: "{\"new\":true}".to_string(),
        }],
        app_preferences: AppPreferencesBundle::default(),
    };
    let mut targets = HashMap::new();
    targets.insert(
        "from-other-mac".to_string(),
        Some("existing-ws".to_string()),
    );

    apply_bundle(&conn, bundle, &targets, &HashMap::new(), false).expect("import failed");

    let (config, credential_id): (String, String) = conn
        .query_row(
            "SELECT config, credential_id FROM integration_bindings WHERE workspace_id = 'existing-ws' AND provider = 'linear'",
            [],
            |row| Ok((row.get(0)?, row.get(1)?)),
        )
        .expect("binding still present");
    assert_eq!(
        config, "{\"new\":true}",
        "config is updated from the import"
    );
    assert_eq!(
        credential_id, "cred-existing",
        "merging an import must never replace a working sign-in with a placeholder"
    );

    let credential_count: i64 = conn
        .query_row("SELECT COUNT(*) FROM integration_credentials", [], |row| {
            row.get(0)
        })
        .unwrap();
    assert_eq!(
        credential_count, 1,
        "no placeholder credential is created when one already exists"
    );
}

fn sample_override_value(column: &str) -> Value {
    match column {
        "default_verbosity" => Value::Text("brief".to_string()),
        "reply_voice" => Value::Text("terse".to_string()),
        "resolve_commit_style" => Value::Text("fixup".to_string()),
        "after_merge" => Value::Text("local-and-origin".to_string()),
        "parallel_agents" | "attribution_footer" | "resolve_on_github" => Value::Integer(1),
        "provider_bindings" | "task_models" | "role_models" => {
            Value::Text(r#"{"reviewer":"codex"}"#.to_string())
        }
        "provider_pool" => Value::Text(r#"["codex","anthropic"]"#.to_string()),
        "workflow_rules" => Value::Text(r#"{"autonomy":"plan"}"#.to_string()),
        "model_weights" => Value::Text(r#"{"anthropic:opus-5.5":"standard"}"#.to_string()),
        other => Value::Text(format!("v_{other}")),
    }
}

fn read_override_columns(conn: &rusqlite::Connection, id: &str) -> Vec<Value> {
    conn.query_row(
        &format!(
            "SELECT {} FROM workspaces WHERE id = ?1",
            override_select_list()
        ),
        rusqlite::params![id],
        |row| {
            (0..OVERRIDE_COLUMNS.len())
                .map(|index| row.get::<_, Value>(index))
                .collect::<Result<Vec<_>, _>>()
        },
    )
    .unwrap()
}

#[test]
fn every_override_column_survives_export_and_import() {
    let source = export_conn();
    source
        .execute_batch(
            "INSERT INTO workspaces (id, name, slug, created_at, updated_at) VALUES ('w', 'W', 'w', 1, 1);",
        )
        .unwrap();
    let values: Vec<Value> = OVERRIDE_COLUMNS
        .iter()
        .map(|column| sample_override_value(column))
        .collect();
    source
        .execute(
            &format!(
                "UPDATE workspaces SET {} WHERE id = 'w'",
                OVERRIDE_COLUMNS
                    .iter()
                    .enumerate()
                    .map(|(index, column)| format!("{column} = ?{}", index + 1))
                    .collect::<Vec<_>>()
                    .join(", ")
            ),
            rusqlite::params_from_iter(values.iter()),
        )
        .unwrap();

    let bundle =
        build_bundle(&source, &ExportGroups::default(), &HashSet::new()).expect("export failed");
    let target = export_conn();
    target
        .execute_batch(
            "INSERT INTO workspaces (id, name, slug, created_at, updated_at) VALUES ('w', 'W', 'w', 1, 1);
             INSERT INTO provider_credentials (id, provider_id, label, created_at) VALUES ('codex', 'anthropic', 'Work', 1);",
        )
        .unwrap();
    apply_bundle(&target, bundle, &HashMap::new(), &HashMap::new(), false).expect("import failed");

    let restored = read_override_columns(&target, "w");
    for (index, column) in OVERRIDE_COLUMNS.iter().enumerate() {
        assert_eq!(restored[index], values[index], "{column} was lost");
    }
}

#[test]
fn the_after_merge_rule_travels_through_the_bundle_and_restores() {
    let source = export_conn();
    source
        .execute_batch(
            "INSERT INTO workspaces (id, name, slug, created_at, updated_at, after_merge)
             VALUES ('w', 'W', 'w', 1, 1, 'local');",
        )
        .unwrap();

    let bundle =
        build_bundle(&source, &ExportGroups::default(), &HashSet::new()).expect("export failed");
    assert_eq!(
        bundle.workspaces[0].overrides.after_merge.as_deref(),
        Some("local")
    );

    let target = export_conn();
    apply_bundle(&target, bundle, &HashMap::new(), &HashMap::new(), false).expect("import failed");
    let stored: Option<String> = target
        .query_row(
            "SELECT after_merge FROM workspaces WHERE id = 'w'",
            [],
            |row| row.get(0),
        )
        .unwrap();
    assert_eq!(stored.as_deref(), Some("local"));
}

#[test]
fn a_bundle_from_before_the_after_merge_rule_imports_without_one() {
    let overrides: WorkspaceOverridesBundle =
        serde_json::from_str(r#"{"defaultProviderId":null,"defaultBranchPrefix":"hl"}"#)
            .expect("an older bundle still parses");
    assert_eq!(overrides.after_merge, None);
}

#[test]
fn a_bundle_carrying_the_retired_classify_requests_key_imports_and_skips_it() {
    let conn = export_conn();
    let bundle: ConfigBundle = serde_json::from_value(serde_json::json!({
        "schemaVersion": SCHEMA_VERSION,
        "exportedAt": "2026-01-01T00:00:00Z",
        "workspaces": [],
        "skills": [],
        "phaseTemplates": [],
        "permissionRules": [],
        "budgetRules": [],
        "appPreferences": {
            "editorBinary": "zed",
            "classifyRequests": "true",
            "models.classifyRequests": "true",
        },
    }))
    .expect("a bundle with the retired key still parses");

    apply_bundle(&conn, bundle, &HashMap::new(), &HashMap::new(), false).expect("import failed");

    let editor: Option<String> = conn
        .query_row(
            "SELECT value FROM settings WHERE key = 'editor.binary'",
            [],
            |row| row.get(0),
        )
        .ok();
    assert_eq!(editor.as_deref(), Some("zed"));
    let retired: i64 = conn
        .query_row(
            "SELECT COUNT(*) FROM settings WHERE key = 'models.classifyRequests'",
            [],
            |row| row.get(0),
        )
        .unwrap();
    assert_eq!(retired, 0);
}

type GuideRow = (Option<String>, Option<String>, Option<String>, i64);

fn guide_of(conn: &rusqlite::Connection, id: &str) -> GuideRow {
    conn.query_row(
        "SELECT entry_check, stop_rule, then_suggest_id, is_order_kept FROM workflows WHERE id = ?1",
        [id],
        |row| Ok((row.get(0)?, row.get(1)?, row.get(2)?, row.get(3)?)),
    )
    .expect("workflow imported")
}

#[test]
fn workflow_check_stop_rule_and_suggestion_round_trip() {
    let source = export_conn();
    source
        .execute_batch(
            "INSERT INTO workspaces (id, name, slug, created_at, updated_at) VALUES ('w', 'W', 'w', 1, 1);
             INSERT INTO workflows
               (id, workspace_id, name, description, created_at, updated_at,
                entry_check, stop_rule, then_suggest_id, is_order_kept)
             VALUES ('wf-release', 'w', 'Harborline release', 'Cut a payments-api release', 1, 1,
               'Check that main is green.', 'A check fails on main.', 'wf-ship', 1);",
        )
        .unwrap();
    let bundle =
        build_bundle(&source, &ExportGroups::default(), &HashSet::new()).expect("export failed");
    assert_eq!(bundle.phase_templates[0].is_order_kept, Some(true));

    let target = export_conn();
    target
        .execute_batch(
            "INSERT INTO workspaces (id, name, slug, created_at, updated_at) VALUES ('w', 'W', 'w', 1, 1);",
        )
        .unwrap();
    apply_bundle(&target, bundle, &HashMap::new(), &HashMap::new(), false).expect("import failed");

    assert_eq!(
        guide_of(&target, "wf-release"),
        (
            Some("Check that main is green.".to_string()),
            Some("A check fails on main.".to_string()),
            Some("wf-ship".to_string()),
            1
        )
    );
}

#[test]
fn a_bundle_from_before_the_check_keeps_the_check_already_saved() {
    let conn = export_conn();
    conn.execute_batch(
        "INSERT INTO workspaces (id, name, slug, created_at, updated_at) VALUES ('w', 'W', 'w', 1, 1);
         INSERT INTO workflows
           (id, workspace_id, name, description, created_at, updated_at, entry_check, stop_rule)
         VALUES ('wf-fix', 'w', 'Fix a bug', 'A bug', 1, 1, 'Reproduce it.', 'It works as designed.');",
    )
    .unwrap();
    let mut bundle =
        build_bundle(&conn, &ExportGroups::default(), &HashSet::new()).expect("export failed");
    let template = &mut bundle.phase_templates[0];
    template.entry_check = None;
    template.stop_rule = None;
    template.is_order_kept = None;

    apply_bundle(&conn, bundle, &HashMap::new(), &HashMap::new(), false).expect("import failed");

    assert_eq!(
        guide_of(&conn, "wf-fix"),
        (
            Some("Reproduce it.".to_string()),
            Some("It works as designed.".to_string()),
            None,
            0
        )
    );
}
