use super::{build_import_preview, PreviewRequest};
use crate::config_export::bundle::{
    AppPreferencesBundle, ConfigBundle, SkillBundle, ToolBindingBundle, WorkspaceBundle,
    WorkspaceOverridesBundle, SCHEMA_VERSION,
};
use crate::config_export::fixtures::{bundled_project, export_conn};
use std::collections::HashMap;

#[test]
fn import_preview_group_stats_split_adds_from_updates() {
    let conn = export_conn();
    conn.execute_batch(
        "INSERT INTO workspaces (id, name, slug, created_at, updated_at) VALUES ('existing-ws', 'Existing', 'existing-ws', 1, 1);
         INSERT INTO projects (id, workspace_id, name, root_path, kind, created_at, updated_at)
         VALUES ('existing-project', 'existing-ws', 'ledger-core', '/repo/existing', 'repo', 1, 1);
         INSERT INTO skills (id, workspace_id, name, description, file_path, body, frontmatter_json, created_at, updated_at)
         VALUES ('existing-skill', 'existing-ws', 'a', 'd', 'f', 'b', '{}', 1, 1);",
    )
    .unwrap();

    let bundle = ConfigBundle {
        schema_version: SCHEMA_VERSION,
        exported_at: "2026-01-01T00:00:00Z".to_string(),
        workspaces: vec![
            WorkspaceBundle {
                id: "existing-ws".to_string(),
                name: "Existing".to_string(),
                root_path: None,
                projects: vec![bundled_project(
                    "imported-project-1",
                    "/repo/existing",
                    "repo",
                )],
                created_at: "2026-01-01T00:00:00Z".to_string(),
                updated_at: "2026-01-01T00:00:00Z".to_string(),
                overrides: WorkspaceOverridesBundle::default(),
                profile: None,
            },
            WorkspaceBundle {
                id: "new-ws".to_string(),
                name: "New".to_string(),
                root_path: None,
                projects: vec![bundled_project("imported-project-2", "/repo/new", "repo")],
                created_at: "2026-01-01T00:00:00Z".to_string(),
                updated_at: "2026-01-01T00:00:00Z".to_string(),
                overrides: WorkspaceOverridesBundle::default(),
                profile: None,
            },
        ],
        skills: vec![
            SkillBundle {
                id: "existing-skill".to_string(),
                workspace_id: "existing-ws".to_string(),
                name: "a".to_string(),
                description: "d".to_string(),
                file_path: "f".to_string(),
                body: "b".to_string(),
                frontmatter_json: "{}".to_string(),
                created_at: "2026-01-01T00:00:00Z".to_string(),
                updated_at: "2026-01-01T00:00:00Z".to_string(),
            },
            SkillBundle {
                id: "new-skill".to_string(),
                workspace_id: "new-ws".to_string(),
                name: "b".to_string(),
                description: "d".to_string(),
                file_path: "f".to_string(),
                body: "b".to_string(),
                frontmatter_json: "{}".to_string(),
                created_at: "2026-01-01T00:00:00Z".to_string(),
                updated_at: "2026-01-01T00:00:00Z".to_string(),
            },
        ],
        phase_templates: vec![],
        permission_rules: vec![],
        budget_rules: vec![],
        scripts: vec![],
        tool_bindings: vec![ToolBindingBundle {
            workspace_id: "existing-ws".to_string(),
            project_id: None,
            provider: "linear".to_string(),
            config_json: "{}".to_string(),
        }],
        app_preferences: AppPreferencesBundle::default(),
    };

    let preview = build_import_preview(
        &conn,
        bundle,
        PreviewRequest {
            sha256: "sha",
            project_parent: None,
            workspace_targets: &HashMap::new(),
        },
    )
    .expect("preview failed");
    let stat = |group: &str| {
        preview
            .group_stats
            .iter()
            .find(|s| s.group == group)
            .unwrap_or_else(|| panic!("missing group_stats entry for {group}"))
    };

    let workspaces = stat("workspaces");
    assert_eq!((workspaces.adds, workspaces.updates), (1, 1));
    let projects = stat("projects");
    assert_eq!((projects.adds, projects.updates), (1, 1));
    let skills = stat("skills");
    assert_eq!((skills.adds, skills.updates), (1, 1));
    let tool_bindings = stat("toolBindings");
    assert_eq!((tool_bindings.adds, tool_bindings.updates), (1, 0));

    for empty_group in [
        "phaseTemplates",
        "permissionRules",
        "budgetRules",
        "scripts",
    ] {
        assert!(
            preview.group_stats.iter().all(|s| s.group != empty_group),
            "empty group {empty_group} should be left out of the preview"
        );
    }
}

#[test]
fn another_repository_with_the_same_name_is_not_taken_for_the_folder() {
    let parent = std::env::temp_dir().join(format!("goodboy-same-name-{}", std::process::id()));
    let _ = std::fs::remove_dir_all(&parent);
    let folder = parent.join("desktop");
    std::fs::create_dir_all(&folder).unwrap();
    crate::repo::init_repo_at(folder.to_str().unwrap()).expect("init failed");
    let preview_of = |root_commit: Option<&str>| {
        let mut project = bundled_project("imported-project", "/gone", "repo");
        project.root_path = None;
        project.root_commit = root_commit.map(str::to_string);
        project.remote_url = root_commit.map(|_| "github.com/harborline/desktop".to_string());
        let bundle = ConfigBundle {
            schema_version: SCHEMA_VERSION,
            exported_at: "2026-01-01T00:00:00Z".to_string(),
            workspaces: vec![WorkspaceBundle {
                id: "harborline".to_string(),
                name: "Harborline".to_string(),
                root_path: None,
                projects: vec![project],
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
        build_import_preview(
            &export_conn(),
            bundle,
            PreviewRequest {
                sha256: "sha",
                project_parent: parent.to_str(),
                workspace_targets: &HashMap::new(),
            },
        )
        .expect("preview failed")
        .project_matches
        .remove(0)
    };

    let unconfirmed = preview_of(None);
    let other = preview_of(Some("0000000000000000000000000000000000000000"));
    std::fs::remove_dir_all(&parent).unwrap();

    assert_eq!(unconfirmed.verdict, "same_name_unconfirmed");
    assert_eq!(unconfirmed.resolved_path.as_deref(), folder.to_str());
    assert_eq!(other.verdict, "different_repository");
    assert_eq!(other.resolved_path, None);
}
