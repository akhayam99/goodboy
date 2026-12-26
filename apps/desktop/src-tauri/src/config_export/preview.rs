use crate::config_export::binding_host::{binding_plan, BindingPlan, BindingScope};
use crate::config_export::bundle::ConfigBundle;
use crate::config_export::convert::workspace_projects;
use crate::config_export::error::ConfigExportError;
use crate::config_export::folders::{
    follow_folders, plan_folders, FolderHolder, FolderPlan, PlannedFolder,
};
use crate::config_export::retarget::{retarget_bundle, RetargetParams, WorkspaceTargets};
use crate::config_export::validate::is_wildcard_allow;
use crate::repo::{
    find_moved_projects_blocking, FindMovedProjectsArgs, MovedProjectInput, MovedProjectVerdict,
};
use rusqlite::OptionalExtension;
use serde::Serialize;
use std::collections::HashMap;

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ImportManifest {
    pub schema_version: u32,
    pub exported_at: String,
    pub workspace_count: usize,
    pub project_count: usize,
    pub workflow_count: usize,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct WorkspaceMatch {
    pub bundle_id: String,
    pub name: String,
    pub existing_id: Option<String>,
    pub is_disconnected: bool,
    pub action: String,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ProjectMatch {
    pub bundle_project_id: String,
    pub name: String,
    pub has_path: bool,
    pub resolved_path: Option<String>,
    pub verdict: String,
    pub is_here: bool,
    pub held_by: Option<FolderHolder>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ImportGroupStat {
    pub group: String,
    pub adds: usize,
    pub updates: usize,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AllowRulePreview {
    pub id: String,
    pub scope: String,
    pub pattern_tool: String,
    pub pattern_args_matcher: Option<String>,
    pub is_wildcard: bool,
    pub replaces_decision: Option<String>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ScriptPreview {
    pub id: String,
    pub project_id: String,
    pub name: String,
    pub head: String,
    pub is_update: bool,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct KeptHostPreview {
    pub workspace_name: String,
    pub provider: String,
    pub kept_host: String,
    pub imported_host: String,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ImportPreview {
    pub sha256: String,
    pub manifest: ImportManifest,
    pub workspace_matches: Vec<WorkspaceMatch>,
    pub project_matches: Vec<ProjectMatch>,
    pub group_stats: Vec<ImportGroupStat>,
    pub allow_rules: Vec<AllowRulePreview>,
    pub scripts: Vec<ScriptPreview>,
    pub kept_hosts: Vec<KeptHostPreview>,
}

pub(super) struct PreviewRequest<'a> {
    pub sha256: &'a str,
    pub project_parent: Option<&'a str>,
    pub workspace_targets: &'a WorkspaceTargets,
}

const SCRIPT_HEAD_CHARS: usize = 120;

fn script_head(body: &str) -> String {
    let first = body
        .lines()
        .map(str::trim)
        .find(|line| !line.is_empty())
        .unwrap_or("");
    first.chars().take(SCRIPT_HEAD_CHARS).collect()
}

fn allow_rule_previews(
    conn: &rusqlite::Connection,
    bundle: &ConfigBundle,
) -> Result<Vec<AllowRulePreview>, rusqlite::Error> {
    let mut stmt = conn.prepare("SELECT decision FROM permission_rules WHERE id = ?1")?;
    let mut previews = Vec::new();
    for rule in bundle
        .permission_rules
        .iter()
        .filter(|r| r.decision == "allow")
    {
        let existing: Option<String> = stmt
            .query_row(rusqlite::params![rule.id], |row| row.get(0))
            .optional()?;
        previews.push(AllowRulePreview {
            id: rule.id.clone(),
            scope: rule.scope.clone(),
            pattern_tool: rule.pattern_tool.clone(),
            pattern_args_matcher: rule.pattern_args_matcher.clone(),
            is_wildcard: is_wildcard_allow(rule),
            replaces_decision: existing.filter(|decision| decision != "allow"),
        });
    }
    Ok(previews)
}

fn script_previews(
    conn: &rusqlite::Connection,
    bundle: &ConfigBundle,
) -> Result<Vec<ScriptPreview>, rusqlite::Error> {
    let mut stmt = conn.prepare("SELECT 1 FROM project_scripts WHERE id = ?1 LIMIT 1")?;
    let mut previews = Vec::new();
    for script in &bundle.scripts {
        previews.push(ScriptPreview {
            id: script.id.clone(),
            project_id: script.project_id.clone(),
            name: script.name.clone(),
            head: script_head(&script.body),
            is_update: stmt.exists(rusqlite::params![script.id])?,
        });
    }
    Ok(previews)
}

fn count_id_group<'a>(
    conn: &rusqlite::Connection,
    table: &str,
    group: &str,
    ids: impl Iterator<Item = &'a str>,
) -> Result<ImportGroupStat, rusqlite::Error> {
    let sql = format!("SELECT 1 FROM {table} WHERE id = ?1 LIMIT 1");
    let mut stmt = conn.prepare(&sql)?;
    let mut adds = 0usize;
    let mut updates = 0usize;
    for id in ids {
        let exists = stmt.exists(rusqlite::params![id])?;
        updates += usize::from(exists);
        adds += usize::from(!exists);
    }
    Ok(ImportGroupStat {
        group: group.to_string(),
        adds,
        updates,
    })
}

fn project_group_stat(folders: &[PlannedFolder]) -> ImportGroupStat {
    let count = |is_wanted: fn(&FolderPlan) -> bool| {
        folders
            .iter()
            .filter(|folder| is_wanted(&folder.plan))
            .count()
    };
    ImportGroupStat {
        group: "projects".to_string(),
        adds: count(|plan| matches!(plan, FolderPlan::Add { .. })),
        updates: count(|plan| matches!(plan, FolderPlan::Keep { .. } | FolderPlan::Repoint { .. })),
    }
}

fn tool_binding_preview(
    conn: &rusqlite::Connection,
    bundle: &ConfigBundle,
) -> Result<(ImportGroupStat, Vec<KeptHostPreview>), rusqlite::Error> {
    let mut stat = ImportGroupStat {
        group: "toolBindings".to_string(),
        adds: 0,
        updates: 0,
    };
    let mut kept_hosts = Vec::new();
    for binding in &bundle.tool_bindings {
        let scope = BindingScope {
            workspace_id: &binding.workspace_id,
            project_id: binding.project_id.as_deref(),
        };
        match binding_plan(conn, &scope, binding)? {
            BindingPlan::Create => stat.adds += 1,
            BindingPlan::Update { .. } => stat.updates += 1,
            BindingPlan::KeepHost(host) => kept_hosts.push(KeptHostPreview {
                workspace_name: bundle
                    .workspaces
                    .iter()
                    .find(|workspace| workspace.id == binding.workspace_id)
                    .map(|workspace| workspace.name.clone())
                    .unwrap_or_default(),
                provider: binding.provider.clone(),
                kept_host: host.kept,
                imported_host: host.imported,
            }),
        }
    }
    Ok((stat, kept_hosts))
}

fn verdict_label(verdict: &MovedProjectVerdict) -> String {
    match verdict {
        MovedProjectVerdict::SameRepository => "same_repository".to_string(),
        MovedProjectVerdict::SameNameUnconfirmed => "same_name_unconfirmed".to_string(),
        MovedProjectVerdict::DifferentRepository => "different_repository".to_string(),
        MovedProjectVerdict::NotFound => "not_found".to_string(),
    }
}

pub(super) fn build_import_preview(
    conn: &rusqlite::Connection,
    mut bundle: ConfigBundle,
    PreviewRequest {
        sha256,
        project_parent,
        workspace_targets,
    }: PreviewRequest<'_>,
) -> Result<ImportPreview, ConfigExportError> {
    let project_count: usize = bundle
        .workspaces
        .iter()
        .map(|w| workspace_projects(w).len())
        .sum();
    let manifest = ImportManifest {
        schema_version: bundle.schema_version,
        exported_at: bundle.exported_at.clone(),
        workspace_count: bundle.workspaces.len(),
        project_count,
        workflow_count: bundle.phase_templates.len(),
    };

    let mut workspace_matches = Vec::new();
    for w in &bundle.workspaces {
        let saved = |sql: &str, value: &str| {
            conn.query_row(sql, [value], |row| {
                Ok((row.get::<_, String>(0)?, row.get::<_, bool>(1)?))
            })
            .optional()
        };
        let found = match saved(
            "SELECT id, disconnected_at IS NOT NULL OR deleted_at IS NOT NULL
             FROM workspaces WHERE id = ?1",
            &w.id,
        )? {
            Some(found) => Some(found),
            None => saved(
                "SELECT id, 0 FROM workspaces
                 WHERE name = ?1 AND deleted_at IS NULL AND disconnected_at IS NULL",
                &w.name,
            )?,
        };
        let is_disconnected = found.as_ref().is_some_and(|(_, is_hidden)| *is_hidden);
        let existing_id = found.map(|(id, _)| id);
        let action = match existing_id {
            Some(_) => "merge",
            None => "add",
        };
        workspace_matches.push(WorkspaceMatch {
            bundle_id: w.id.clone(),
            name: w.name.clone(),
            existing_id,
            is_disconnected,
            action: action.to_string(),
        });
    }

    let mut project_matches = Vec::new();
    let mut path_less_inputs: Vec<MovedProjectInput> = Vec::new();
    for w in &bundle.workspaces {
        for p in workspace_projects(w) {
            if p.root_path.is_none() {
                path_less_inputs.push(MovedProjectInput {
                    id: p.id.clone(),
                    name: p.name.clone(),
                    root_commit: p.root_commit.clone(),
                    remote_url: p.remote_url.clone(),
                });
            }
        }
    }
    let found_matches = match project_parent {
        Some(parent) if !path_less_inputs.is_empty() => {
            find_moved_projects_blocking(FindMovedProjectsArgs {
                parent: parent.to_string(),
                projects: path_less_inputs,
            })
        }
        _ => Vec::new(),
    };
    for w in &bundle.workspaces {
        for p in workspace_projects(w) {
            if let Some(path) = &p.root_path {
                project_matches.push(ProjectMatch {
                    bundle_project_id: p.id.clone(),
                    name: p.name.clone(),
                    has_path: true,
                    resolved_path: Some(path.clone()),
                    verdict: "same_repository".to_string(),
                    is_here: false,
                    held_by: None,
                });
                continue;
            }
            let found = found_matches.iter().find(|m| m.project_id == p.id);
            project_matches.push(ProjectMatch {
                bundle_project_id: p.id.clone(),
                name: p.name.clone(),
                has_path: false,
                resolved_path: found
                    .filter(|m| m.verdict != MovedProjectVerdict::DifferentRepository)
                    .and_then(|m| m.path.clone()),
                verdict: found
                    .map(|m| verdict_label(&m.verdict))
                    .unwrap_or_else(|| "not_found".to_string()),
                is_here: false,
                held_by: None,
            });
        }
    }

    let resolved_paths: HashMap<String, String> = project_matches
        .iter()
        .filter_map(|m| Some((m.bundle_project_id.clone(), m.resolved_path.clone()?)))
        .collect();
    let mut targets: WorkspaceTargets = workspace_matches
        .iter()
        .filter_map(|m| Some((m.bundle_id.clone(), Some(m.existing_id.clone()?))))
        .collect();
    targets.extend(workspace_targets.clone());
    retarget_bundle(
        &mut bundle,
        RetargetParams {
            conn,
            targets: &targets,
        },
    )?;
    let folders = plan_folders(conn, &bundle, &resolved_paths)?;
    follow_folders(&mut bundle, &folders);
    for project in &mut project_matches {
        let planned = folders
            .iter()
            .find(|folder| folder.project.id == project.bundle_project_id);
        match planned.map(|folder| &folder.plan) {
            Some(FolderPlan::Keep { .. }) => project.is_here = true,
            Some(FolderPlan::Held(holder)) => project.held_by = Some(holder.clone()),
            _ => {}
        }
    }
    let bundle = &bundle;
    let (tool_bindings, kept_hosts) = tool_binding_preview(conn, bundle)?;
    let mut group_stats = vec![
        count_id_group(
            conn,
            "workspaces",
            "workspaces",
            bundle.workspaces.iter().map(|w| w.id.as_str()),
        )?,
        project_group_stat(&folders),
        count_id_group(
            conn,
            "skills",
            "skills",
            bundle.skills.iter().map(|s| s.id.as_str()),
        )?,
        count_id_group(
            conn,
            "workflows",
            "phaseTemplates",
            bundle.phase_templates.iter().map(|t| t.id.as_str()),
        )?,
        count_id_group(
            conn,
            "permission_rules",
            "permissionRules",
            bundle.permission_rules.iter().map(|r| r.id.as_str()),
        )?,
        count_id_group(
            conn,
            "budget_rules",
            "budgetRules",
            bundle.budget_rules.iter().map(|b| b.id.as_str()),
        )?,
        count_id_group(
            conn,
            "project_scripts",
            "scripts",
            bundle.scripts.iter().map(|s| s.id.as_str()),
        )?,
        tool_bindings,
    ];
    group_stats.retain(|stat| stat.adds > 0 || stat.updates > 0);

    Ok(ImportPreview {
        sha256: sha256.to_string(),
        manifest,
        workspace_matches,
        project_matches,
        group_stats,
        allow_rules: allow_rule_previews(conn, bundle)?,
        scripts: script_previews(conn, bundle)?,
        kept_hosts,
    })
}

#[cfg(test)]
mod allow_tests;
#[cfg(test)]
mod tests;
