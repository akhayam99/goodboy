use crate::config_export::apply::{apply_bundle, ImportResult};
use crate::config_export::bundle::ConfigBundle;
use crate::config_export::fixtures::export_conn;
use crate::config_export::folders::FolderHolder;
use crate::config_export::preview::{build_import_preview, ImportPreview, PreviewRequest};
use rusqlite::Connection;
use std::collections::HashMap;
use std::path::PathBuf;

const AT: &str = "2026-01-01T00:00:00Z";

struct Mac {
    root: PathBuf,
    conn: Connection,
}

impl Drop for Mac {
    fn drop(&mut self) {
        let _ = std::fs::remove_dir_all(&self.root);
    }
}

fn mac(name: &str) -> Mac {
    let root =
        std::env::temp_dir().join(format!("goodboy-import-case-{name}-{}", std::process::id()));
    let _ = std::fs::remove_dir_all(&root);
    std::fs::create_dir_all(&root).unwrap();
    Mac {
        root,
        conn: export_conn(),
    }
}

impl Mac {
    fn folder(&self, name: &str) -> String {
        let path = self.root.join(name);
        std::fs::create_dir_all(&path).unwrap();
        path.to_string_lossy().into_owned()
    }

    fn has_workspace(&self, id: &str, name: &str) {
        self.conn
            .execute(
                "INSERT INTO workspaces (id, name, slug, created_at, updated_at, default_branch_prefix)
                 VALUES (?1, ?2, ?1, 1, 1, 'mine')",
                [id, name],
            )
            .unwrap();
    }

    fn has_folder(&self, id: &str, workspace_id: &str, path: &str) {
        self.conn
            .execute(
                "INSERT INTO projects (id, workspace_id, name, root_path, kind, created_at, updated_at, base_branch, root_commit)
                 VALUES (?1, ?2, 'my name', ?3, 'repo', 1, 1, 'mine', 'my-root')",
                [id, workspace_id, path],
            )
            .unwrap();
    }

    fn disconnects(&self, workspace_id: &str) {
        self.conn
            .execute(
                "UPDATE workspaces SET disconnected_at = 5 WHERE id = ?1",
                [workspace_id],
            )
            .unwrap();
        self.conn
            .execute(
                "UPDATE projects SET disconnected_at = 5 WHERE workspace_id = ?1",
                [workspace_id],
            )
            .unwrap();
    }

    fn preview(&self, target: Option<&str>, path: Option<&str>) -> ImportPreview {
        build_import_preview(
            &self.conn,
            backup(path),
            PreviewRequest {
                sha256: "sha",
                project_parent: None,
                workspace_targets: &targets(target),
            },
        )
        .expect("the preview builds")
    }

    fn import(&self, target: Option<&str>, path: Option<&str>) -> ImportResult {
        let result = apply_bundle(
            &self.conn,
            backup(path),
            &targets(target),
            &HashMap::new(),
            false,
        )
        .expect("the import runs");
        assert!(result.ok);
        result
    }

    fn shown_workspaces(&self) -> Vec<String> {
        self.rows(
            "SELECT name || ' ' || COALESCE(default_branch_prefix, '') FROM workspaces
             WHERE disconnected_at IS NULL AND deleted_at IS NULL ORDER BY created_at, name",
        )
    }

    fn shown_folders(&self) -> Vec<String> {
        self.rows(
            "SELECT p.root_path || ' in ' || w.name || ' as ' || p.name || ' on ' || COALESCE(p.base_branch, '')
             FROM projects p JOIN workspaces w ON w.id = p.workspace_id
             WHERE p.disconnected_at IS NULL ORDER BY p.root_path",
        )
    }

    fn scripts(&self) -> Vec<String> {
        self.rows("SELECT name FROM project_scripts")
    }

    fn rows(&self, sql: &str) -> Vec<String> {
        self.conn
            .prepare(sql)
            .unwrap()
            .query_map([], |row| row.get(0))
            .unwrap()
            .map(Result::unwrap)
            .collect()
    }
}

fn targets(target: Option<&str>) -> HashMap<String, Option<String>> {
    HashMap::from([("northwind".to_string(), target.map(str::to_string))])
}

fn backup(path: Option<&str>) -> ConfigBundle {
    serde_json::from_value(serde_json::json!({
        "schemaVersion": 3,
        "exportedAt": AT,
        "workspaces": [{
            "id": "northwind",
            "name": "Northwind",
            "projects": [{
                "id": "payments", "name": "payments-api", "rootPath": path, "kind": "repo",
                "baseBranch": "backup", "description": "Takes payments",
                "createdAt": AT, "updatedAt": AT
            }],
            "createdAt": AT,
            "updatedAt": AT,
            "overrides": {"defaultProviderId": null, "defaultBranchPrefix": "backup"}
        }],
        "skills": [],
        "phaseTemplates": [],
        "permissionRules": [],
        "budgetRules": [],
        "scripts": [{"id": "deploy", "projectId": "payments", "name": "deploy", "body": "echo hi", "createdAt": AT, "updatedAt": AT}],
        "toolBindings": []
    }))
    .expect("a backup")
}

fn holder(workspace_name: &str, is_disconnected: bool) -> FolderHolder {
    FolderHolder {
        workspace_name: workspace_name.to_string(),
        is_disconnected,
        is_removed: false,
    }
}

fn adds_and_updates(preview: &ImportPreview, group: &str) -> (usize, usize) {
    preview
        .group_stats
        .iter()
        .find(|stat| stat.group == group)
        .map_or((0, 0), |stat| (stat.adds, stat.updates))
}

#[test]
fn a_new_workspace_with_a_new_folder_is_added() {
    let mac = mac("new");
    let path = mac.folder("payments-api");

    let shown = mac.preview(None, Some(&path));
    assert_eq!(shown.workspace_matches[0].existing_id, None);
    assert_eq!(adds_and_updates(&shown, "projects"), (1, 0));

    let result = mac.import(None, Some(&path));
    assert_eq!(mac.shown_workspaces(), ["Northwind backup"]);
    assert_eq!(
        mac.shown_folders(),
        [format!("{path} in Northwind as payments-api on backup")]
    );
    assert_eq!(mac.scripts(), ["deploy"]);
    assert_eq!(result.stats.unresolved_projects, 0);
}

#[test]
fn the_same_workspace_takes_the_settings_and_its_folder_stays_as_it_is() {
    let mac = mac("same");
    let path = mac.folder("payments-api");
    mac.has_workspace("northwind", "Northwind");
    mac.has_folder("own", "northwind", &path);

    let shown = mac.preview(Some("northwind"), Some(&path));
    assert!(!shown.workspace_matches[0].is_disconnected);
    assert!(shown.project_matches[0].is_here);
    assert_eq!(adds_and_updates(&shown, "projects"), (0, 1));

    mac.import(Some("northwind"), Some(&path));
    assert_eq!(mac.shown_workspaces(), ["Northwind backup"]);
    assert_eq!(
        mac.shown_folders(),
        [format!("{path} in Northwind as my name on mine")]
    );
    assert_eq!(
        mac.rows("SELECT description FROM projects"),
        ["Takes payments"]
    );
    assert_eq!(
        mac.rows("SELECT project_id FROM project_scripts"),
        ["own"],
        "the script follows the folder that is here"
    );
}

#[test]
fn a_folder_already_in_the_workspace_is_not_missing_without_a_path() {
    let mac = mac("same-no-path");
    let path = mac.folder("payments-api");
    mac.has_workspace("northwind", "Northwind");
    mac.has_folder("payments", "northwind", &path);

    assert!(mac.preview(Some("northwind"), None).project_matches[0].is_here);
    let result = mac.import(Some("northwind"), None);
    assert_eq!(result.stats.unresolved_projects, 0);
    assert_eq!(mac.shown_folders().len(), 1);
}

#[test]
fn a_folder_whose_old_place_is_gone_points_to_the_one_found() {
    let mac = mac("moved");
    let path = mac.folder("payments-api");
    mac.has_workspace("northwind", "Northwind");
    mac.has_folder("payments", "northwind", "/goodboy-gone/payments-api");

    mac.import(Some("northwind"), Some(&path));
    assert_eq!(
        mac.shown_folders(),
        [format!("{path} in Northwind as my name on mine")]
    );
}

#[test]
fn a_folder_with_a_place_of_its_own_is_never_pointed_elsewhere() {
    let mac = mac("two-copies");
    let first = mac.folder("payments-api");
    let second = mac.folder("payments-api-copy");
    mac.has_workspace("northwind", "Northwind");
    mac.has_folder("payments", "northwind", &first);

    mac.import(Some("northwind"), Some(&second));
    assert_eq!(
        mac.shown_folders(),
        [format!("{first} in Northwind as my name on mine")]
    );
}

#[test]
fn add_as_a_new_workspace_leaves_the_same_one_and_its_folder_alone() {
    let mac = mac("same-as-new");
    let path = mac.folder("payments-api");
    mac.has_workspace("northwind", "Northwind");
    mac.has_folder("payments", "northwind", &path);

    let result = mac.import(None, Some(&path));
    assert_eq!(
        mac.shown_workspaces(),
        ["Northwind mine", "Northwind backup"]
    );
    assert_eq!(
        mac.shown_folders(),
        [format!("{path} in Northwind as my name on mine")]
    );
    assert_eq!(result.held_folders[0].holder, holder("Northwind", false));
    assert_eq!(result.stats.unresolved_projects, 1);
}

#[test]
fn a_disconnected_workspace_is_connected_again_with_its_folders() {
    let mac = mac("disconnected");
    let path = mac.folder("payments-api");
    let other = mac.folder("ledger-core");
    mac.has_workspace("northwind", "Northwind");
    mac.has_folder("payments", "northwind", &path);
    mac.has_folder("ledger", "northwind", &other);
    mac.disconnects("northwind");

    let shown = mac.preview(Some("northwind"), None);
    assert_eq!(
        shown.workspace_matches[0].existing_id.as_deref(),
        Some("northwind")
    );
    assert!(shown.workspace_matches[0].is_disconnected);

    let result = mac.import(Some("northwind"), None);
    assert_eq!(mac.shown_workspaces(), ["Northwind backup"]);
    assert_eq!(
        mac.shown_folders(),
        [
            format!("{other} in Northwind as my name on mine"),
            format!("{path} in Northwind as my name on mine"),
        ]
    );
    assert_eq!(result.stats.unresolved_projects, 0);
}

#[test]
fn a_disconnected_workspace_with_only_the_same_name_is_not_offered() {
    let mac = mac("disconnected-name");
    mac.has_workspace("another", "Northwind");
    mac.disconnects("another");

    let shown = mac.preview(None, None);
    assert_eq!(shown.workspace_matches[0].existing_id, None);
}

#[test]
fn add_as_new_beside_a_disconnected_workspace_says_who_has_the_folder() {
    let mac = mac("disconnected-as-new");
    let path = mac.folder("payments-api");
    mac.has_workspace("northwind", "Northwind");
    mac.has_folder("payments", "northwind", &path);
    mac.disconnects("northwind");

    let shown = mac.preview(None, Some(&path));
    assert_eq!(
        shown.project_matches[0].held_by,
        Some(holder("Northwind", true))
    );

    let result = mac.import(None, Some(&path));
    assert_eq!(mac.shown_workspaces(), ["Northwind backup"]);
    assert!(mac.shown_folders().is_empty());
    assert_eq!(result.held_folders[0].holder, holder("Northwind", true));
    assert_eq!(result.stats.unresolved_projects, 1);
}

#[test]
fn a_folder_of_another_workspace_stays_there_untouched() {
    let mac = mac("held");
    let path = mac.folder("payments-api");
    mac.has_workspace("mine", "Mine");
    mac.has_folder("own", "mine", &path);

    let shown = mac.preview(None, Some(&path));
    assert_eq!(
        shown.project_matches[0].held_by,
        Some(holder("Mine", false))
    );
    assert_eq!(adds_and_updates(&shown, "projects"), (0, 0));
    assert_eq!(adds_and_updates(&shown, "scripts"), (0, 0));

    let result = mac.import(None, Some(&path));
    assert_eq!(
        mac.shown_folders(),
        [format!("{path} in Mine as my name on mine")]
    );
    assert_eq!(result.held_folders[0].name, "payments-api");
    assert_eq!(result.held_folders[0].holder, holder("Mine", false));
    assert_eq!(result.stats.unresolved_projects, 1);
    assert!(mac.scripts().is_empty());
}

#[test]
fn a_missing_folder_is_left_out_with_its_scripts_and_counted() {
    let mac = mac("missing");

    let result = mac.import(None, None);
    assert_eq!(mac.shown_workspaces(), ["Northwind backup"]);
    assert!(mac.shown_folders().is_empty());
    assert!(result.held_folders.is_empty());
    assert_eq!(result.stats.unresolved_projects, 1);
    assert!(mac.scripts().is_empty());
}

#[test]
fn one_folder_in_two_workspaces_of_the_backup_goes_to_the_first() {
    let mac = mac("twice");
    let path = mac.folder("payments-api");
    let twice = || {
        let mut bundle = backup(Some(&path));
        let mut second = backup(Some(&path)).workspaces.remove(0);
        second.id = "cascadia".to_string();
        second.name = "Cascadia".to_string();
        second.projects[0].id = "payments-again".to_string();
        bundle.workspaces.push(second);
        bundle
    };

    let shown = build_import_preview(
        &mac.conn,
        twice(),
        PreviewRequest {
            sha256: "sha",
            project_parent: None,
            workspace_targets: &HashMap::new(),
        },
    )
    .expect("the preview builds");
    assert_eq!(
        shown.project_matches[1].held_by,
        Some(holder("Northwind", false))
    );

    let result = apply_bundle(&mac.conn, twice(), &HashMap::new(), &HashMap::new(), false)
        .expect("the import runs");
    assert_eq!(mac.shown_folders().len(), 1);
    assert_eq!(result.held_folders[0].holder, holder("Northwind", false));
}
