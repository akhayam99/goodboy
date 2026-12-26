use crate::config_export::apply::apply_bundle;
use crate::config_export::bundle::ConfigBundle;
use crate::config_export::export::build_bundle;
use crate::config_export::fixtures::export_conn;
use crate::config_export::groups::ExportGroups;
use rusqlite::types::Value;
use rusqlite::Connection;
use std::collections::{BTreeMap, BTreeSet, HashMap, HashSet};
use std::path::PathBuf;

const HERE: &str = "northwind";
const OTHER: &str = "cascadia";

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
        std::env::temp_dir().join(format!("goodboy-untouched-{name}-{}", std::process::id()));
    let _ = std::fs::remove_dir_all(&root);
    std::fs::create_dir_all(&root).unwrap();
    let mac = Mac {
        root,
        conn: export_conn(),
    };
    mac.has_rich_workspace(HERE, "Northwind");
    mac.has_rich_workspace(OTHER, "Cascadia");
    mac
}

impl Mac {
    fn folder(&self, name: &str) -> String {
        let path = self.root.join(name);
        std::fs::create_dir_all(&path).unwrap();
        path.to_string_lossy().into_owned()
    }

    fn has_rich_workspace(&self, id: &str, name: &str) {
        let path = self.folder(&format!("{id}-api"));
        self.conn
            .execute_batch(&format!(
                r#"INSERT INTO workspaces (id, name, slug, created_at, updated_at, default_branch_prefix,
                     reply_voice, after_merge, workflow_rules, description)
                   VALUES ('{id}', '{name}', '{id}', 1, 1, '{id}', 'formal', 'ask', '{{"of":"{id}"}}', 'About {name}');
                   INSERT INTO workspace_profiles (workspace_id, about_work, working_rules, updated_at)
                   VALUES ('{id}', 'Work of {name}', 'Rules of {name}', 1);
                   INSERT INTO projects (id, workspace_id, name, root_path, kind, created_at, updated_at, base_branch, root_commit)
                   VALUES ('{id}-api', '{id}', '{id}-api', '{path}', 'repo', 1, 1, 'main', 'root-{id}');
                   INSERT INTO project_scripts (id, project_id, name, body, created_at, updated_at)
                   VALUES ('{id}-deploy', '{id}-api', 'deploy', 'echo {id}', 1, 1);
                   INSERT INTO skills (id, workspace_id, name, description, file_path, body, frontmatter_json, created_at, updated_at)
                   VALUES ('{id}-skill', '{id}', 'release {id}', '', '', 'body {id}', '{{}}', 1, 1);
                   INSERT INTO workflows (id, workspace_id, name, description, created_at, updated_at)
                   VALUES ('{id}-check', '{id}', 'Check {id}', 'from {id}', 1, 1);
                   INSERT INTO workflows (id, workspace_id, name, description, created_at, updated_at, then_suggest_id)
                   VALUES ('{id}-ship', '{id}', 'Ship {id}', 'from {id}', 1, 1, '{id}-check');
                   INSERT INTO steps (id, workflow_id, ordinal, name, prompt_prefix)
                   VALUES ('{id}-step', '{id}-ship', 0, 'Build', 'prompt {id}');
                   INSERT INTO permission_rules (id, scope, workspace_id, pattern_tool, pattern_args_matcher, decision, created_at, updated_at)
                   VALUES ('{id}-rule', 'workspace', '{id}', 'Bash', 'git push', 'deny', 1, 1);
                   INSERT INTO integration_credentials (id, provider, label, account, created_at, updated_at)
                   VALUES ('{id}-key', 'linear', 'Linear', '{id}', 1, 1);
                   INSERT INTO integration_bindings (id, workspace_id, project_id, provider, credential_id, config, created_at, updated_at)
                   VALUES ('integration-binding:{id}::linear', '{id}', NULL, 'linear', '{id}-key', '{{"team":"{id}"}}', 1, 1),
                          ('integration-binding:{id}:{id}-api:linear', '{id}', '{id}-api', 'linear', '{id}-key', '{{"team":"{id}"}}', 1, 1);
                   INSERT INTO sessions (id, workspace_id, goal, state_kind, created_at, updated_at)
                   VALUES ('{id}-session', '{id}', 'Work of {id}', 'draft', 1, 1);"#
            ))
            .unwrap();
    }

    fn columns(&self, table: &str) -> Vec<String> {
        self.conn
            .prepare(&format!("PRAGMA table_info({table})"))
            .unwrap()
            .query_map([], |row| row.get(1))
            .unwrap()
            .map(Result::unwrap)
            .collect()
    }

    fn owned_rows(&self, workspace_id: &str) -> BTreeMap<String, Vec<Vec<Value>>> {
        let tables: Vec<String> = self
            .conn
            .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND sql NOT LIKE 'CREATE VIRTUAL%' ORDER BY name")
            .unwrap()
            .query_map([], |row| row.get(0))
            .unwrap()
            .map(Result::unwrap)
            .collect();
        let mut owned = BTreeMap::new();
        for table in tables {
            let columns = self.columns(&table);
            let has = |column: &str| columns.iter().any(|name| name == column);
            let filter = match table.as_str() {
                "workspaces" => "id = ?1",
                "integration_credentials" => {
                    "id IN (SELECT credential_id FROM integration_bindings WHERE workspace_id = ?1)"
                }
                _ if has("workspace_id") => "workspace_id = ?1",
                _ if has("project_id") => {
                    "project_id IN (SELECT id FROM projects WHERE workspace_id = ?1)"
                }
                _ if has("workflow_id") => {
                    "workflow_id IN (SELECT id FROM workflows WHERE workspace_id = ?1)"
                }
                _ => continue,
            };
            let rows: Vec<Vec<Value>> = self
                .conn
                .prepare(&format!(
                    "SELECT * FROM {table} WHERE {filter} ORDER BY rowid"
                ))
                .unwrap()
                .query_map([workspace_id], |row| {
                    (0..columns.len()).map(|index| row.get(index)).collect()
                })
                .unwrap()
                .map(Result::unwrap)
                .collect();
            if !rows.is_empty() {
                owned.insert(table, rows);
            }
        }
        owned
    }

    fn backup(&self) -> ConfigBundle {
        let mut backup = build_bundle(
            &self.conn,
            &ExportGroups {
                folder_paths: true,
                ..ExportGroups::default()
            },
            &HashSet::new(),
        )
        .expect("the export runs");
        let into_here = |id: &mut String| *id = HERE.to_string();
        for skill in &mut backup.skills {
            into_here(&mut skill.workspace_id);
            skill.body = "from the backup".to_string();
        }
        for workflow in &mut backup.phase_templates {
            into_here(&mut workflow.workspace_id);
            workflow.description = "from the backup".to_string();
            for step in &mut workflow.steps {
                step.prompt_prefix = "from the backup".to_string();
            }
        }
        for rule in &mut backup.permission_rules {
            rule.workspace_id = Some(HERE.to_string());
            rule.decision = "ask".to_string();
        }
        for script in &mut backup.scripts {
            script.body = "from the backup".to_string();
        }
        for binding in &mut backup.tool_bindings {
            into_here(&mut binding.workspace_id);
            binding.config_json = r#"{"team":"from the backup"}"#.to_string();
        }
        let folders = backup
            .workspaces
            .iter_mut()
            .flat_map(|workspace| std::mem::take(&mut workspace.projects))
            .collect();
        backup.workspaces.retain(|workspace| workspace.id == HERE);
        let workspace = &mut backup.workspaces[0];
        workspace.projects = folders;
        workspace.overrides.default_branch_prefix = Some("from the backup".to_string());
        if let Some(profile) = &mut workspace.profile {
            profile.working_rules = Some("From the backup".to_string());
        }
        backup
    }

    fn import(&self, backup: ConfigBundle, target: Option<&str>) {
        let targets = backup
            .workspaces
            .iter()
            .map(|workspace| (workspace.id.clone(), target.map(str::to_string)))
            .collect();
        let result = apply_bundle(&self.conn, backup, &targets, &HashMap::new(), false)
            .expect("the import runs");
        assert!(result.ok);
    }

    fn leaves_alone(&self, untouched: &[&str], import: impl Fn(&Mac)) {
        let before: Vec<_> = untouched.iter().map(|id| self.owned_rows(id)).collect();
        assert!(before.iter().all(|owned| owned.len() >= 10));
        let all = self.count();
        import(self);
        for (id, before) in untouched.iter().zip(before) {
            let after = self.owned_rows(id);
            for (table, rows) in &before {
                assert_eq!(after.get(table), Some(rows), "{table} of {id} changed");
            }
            assert_eq!(after.len(), before.len(), "{id} gained rows");
        }
        assert!(self.count() >= all);
    }

    fn count(&self) -> i64 {
        self.conn
            .query_row(
                "SELECT (SELECT COUNT(*) FROM skills) + (SELECT COUNT(*) FROM workflows)
                      + (SELECT COUNT(*) FROM permission_rules) + (SELECT COUNT(*) FROM projects)",
                [],
                |row| row.get(0),
            )
            .unwrap()
    }

    fn disconnects(&self, id: &str) {
        self.conn
            .execute_batch(&format!(
                "UPDATE workspaces SET disconnected_at = 5 WHERE id = '{id}';
                 UPDATE projects SET disconnected_at = 5 WHERE workspace_id = '{id}';"
            ))
            .unwrap();
    }
}

fn tables_the_import_writes() -> BTreeSet<String> {
    let source = include_str!("apply.rs");
    ["INSERT INTO ", "UPDATE "]
        .iter()
        .flat_map(|verb| source.split(verb).skip(1))
        .filter_map(|rest| {
            rest.split(|ch: char| !ch.is_ascii_lowercase() && ch != '_')
                .next()
        })
        .filter(|table| !table.is_empty())
        .map(str::to_string)
        .collect()
}

#[test]
fn every_table_the_import_writes_has_a_row_the_guard_compares() {
    const OF_THE_APP: [&str; 2] = ["budget_rules", "settings"];
    let mac = mac("tables");
    let compared = mac.owned_rows(OTHER);
    let unseen: Vec<String> = tables_the_import_writes()
        .into_iter()
        .filter(|table| !OF_THE_APP.contains(&table.as_str()))
        .filter(|table| !compared.contains_key(table))
        .collect();
    assert!(tables_the_import_writes().len() >= 12);
    assert_eq!(
        unseen,
        Vec::<String>::new(),
        "give these tables a row in has_rich_workspace"
    );
}

#[test]
fn a_merge_by_id_leaves_the_other_workspace_as_it_was() {
    let mac = mac("by-id");
    let backup = mac.backup();
    assert_eq!(backup.skills.len(), 2, "the backup has the ids of both");
    drop(backup);
    mac.leaves_alone(&[OTHER], |mac| mac.import(mac.backup(), Some(HERE)));
}

#[test]
fn a_merge_by_name_leaves_the_other_workspace_as_it_was() {
    let mac = mac("by-name");
    mac.leaves_alone(&[HERE], |mac| mac.import(mac.backup(), Some(OTHER)));
}

#[test]
fn add_as_new_leaves_every_workspace_as_it_was_the_second_time_too() {
    let mac = mac("as-new");
    mac.leaves_alone(&[HERE, OTHER], |mac| {
        let first = mac.backup();
        let second = mac.backup();
        mac.import(first, None);
        mac.import(second, None);
    });
}

#[test]
fn a_reconnect_leaves_the_other_workspace_as_it_was() {
    let mac = mac("reconnect");
    let backup = mac.backup();
    mac.disconnects(HERE);
    let once = std::cell::RefCell::new(Some(backup));
    mac.leaves_alone(&[OTHER], |mac| {
        mac.import(once.take().expect("one import"), Some(HERE));
    });
    assert!(mac.owned_rows(HERE).contains_key("projects"));
}

#[test]
fn add_as_new_leaves_a_disconnected_workspace_as_it_was() {
    let mac = mac("beside-disconnected");
    let backup = mac.backup();
    mac.disconnects(HERE);
    let once = std::cell::RefCell::new(Some(backup));
    mac.leaves_alone(&[HERE, OTHER], |mac| {
        mac.import(once.take().expect("one import"), None);
    });
}

#[test]
fn another_copy_of_a_folder_leaves_every_workspace_as_it_was() {
    let mac = mac("copy");
    mac.leaves_alone(&[HERE, OTHER], |mac| {
        let mut backup = mac.backup();
        for project in &mut backup.workspaces[0].projects {
            project.root_path = Some(mac.folder(&format!("{}-copy", project.id)));
        }
        mac.import(backup, None);
    });
    let copies: i64 = mac
        .conn
        .query_row(
            "SELECT COUNT(*) FROM project_scripts s JOIN projects p ON p.id = s.project_id
             WHERE p.root_path LIKE '%-copy' AND s.body = 'from the backup'",
            [],
            |row| row.get(0),
        )
        .unwrap();
    assert_eq!(copies, 2, "each copy has the script of the backup");
}
