use crate::config_export::binding_host::{binding_plan, BindingPlan, BindingScope};
use crate::config_export::bundle::{preferences_to_import, AppPreferencesBundle, ConfigBundle};
use crate::config_export::convert::workspace_projects;
use crate::config_export::error::ConfigExportError;
use crate::config_export::folders::{FolderHolder, FolderPlan, PlannedFolder};
use crate::config_export::replaced_rows::replaced_names;
use crate::config_export::retarget::{fit_bundle, FitRequest, WorkspaceTargets};
use crate::config_export::validate::is_wildcard_allow;
use crate::config_export::workspace_values::replaced_in;
use crate::repo::{
    find_moved_projects_blocking, FindMovedProjectsArgs, MovedProjectInput, MovedProjectVerdict,
};
use rusqlite::OptionalExtension;
use serde::Serialize;
use std::collections::{HashMap, HashSet};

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
    pub is_name_only: bool,
    pub has_replaced_settings: bool,
    pub has_replaced_rules: bool,
    pub replaced_names: Vec<String>,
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

fn preference_stat(
    conn: &rusqlite::Connection,
    preferences: &AppPreferencesBundle,
) -> Result<ImportGroupStat, rusqlite::Error> {
    let mut stat = ImportGroupStat {
        group: "appPreferences".to_string(),
        adds: 0,
        updates: 0,
    };
    for (key, value) in preferences_to_import(preferences) {
        let here: Option<String> = conn
            .query_row("SELECT value FROM settings WHERE key = ?1", [key], |row| {
                row.get(0)
            })
            .optional()?;
        stat.adds += usize::from(here.is_none());
        stat.updates += usize::from(here.is_some_and(|here| here != value));
    }
    Ok(stat)
}

struct FoundWorkspace {
    id: String,
    is_disconnected: bool,
    is_name_only: bool,
}

fn match_workspaces(
    conn: &rusqlite::Connection,
    bundle: &ConfigBundle,
) -> Result<Vec<WorkspaceMatch>, rusqlite::Error> {
    let mut by_id = conn.prepare(
        "SELECT disconnected_at IS NOT NULL OR deleted_at IS NOT NULL
         FROM workspaces WHERE id = ?1",
    )?;
    let mut by_name = conn.prepare(
        "SELECT id FROM workspaces
         WHERE name = ?1 AND deleted_at IS NULL AND disconnected_at IS NULL
         ORDER BY created_at, id",
    )?;
    let mut offered: HashSet<String> = HashSet::new();
    let mut found: Vec<Option<FoundWorkspace>> = Vec::new();
    for w in &bundle.workspaces {
        let is_disconnected: Option<bool> =
            by_id.query_row([&w.id], |row| row.get(0)).optional()?;
        found.push(is_disconnected.map(|is_disconnected| FoundWorkspace {
            id: w.id.clone(),
            is_disconnected,
            is_name_only: false,
        }));
        if is_disconnected.is_some() {
            offered.insert(w.id.clone());
        }
    }
    for (w, slot) in bundle.workspaces.iter().zip(&mut found) {
        if slot.is_some() {
            continue;
        }
        let namesakes = by_name
            .query_map([&w.name], |row| row.get::<_, String>(0))?
            .collect::<Result<Vec<_>, _>>()?;
        let Some(id) = namesakes.into_iter().find(|id| !offered.contains(id)) else {
            continue;
        };
        offered.insert(id.clone());
        *slot = Some(FoundWorkspace {
            id,
            is_disconnected: false,
            is_name_only: true,
        });
    }
    Ok(bundle
        .workspaces
        .iter()
        .zip(found)
        .map(|(w, found)| {
            let is_name_only = found.as_ref().is_some_and(|found| found.is_name_only);
            let is_merged = found.is_some() && !is_name_only;
            WorkspaceMatch {
                bundle_id: w.id.clone(),
                name: w.name.clone(),
                is_disconnected: found.as_ref().is_some_and(|found| found.is_disconnected),
                existing_id: found.map(|found| found.id),
                is_name_only,
                has_replaced_settings: false,
                has_replaced_rules: false,
                replaced_names: vec![],
                action: match is_merged {
                    true => "merge".to_string(),
                    false => "add".to_string(),
                },
            }
        })
        .collect())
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

    let mut workspace_matches = match_workspaces(conn, &bundle)?;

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
        .map(|m| {
            let target = m.existing_id.clone().filter(|_| !m.is_name_only);
            (m.bundle_id.clone(), target)
        })
        .collect();
    targets.extend(workspace_targets.clone());
    let folders = fit_bundle(
        &mut bundle,
        FitRequest {
            conn,
            targets: &targets,
            resolved_project_paths: &resolved_paths,
        },
    )?;
    for (found, workspace) in workspace_matches.iter_mut().zip(&bundle.workspaces) {
        let replaced = replaced_in(conn, workspace)?;
        found.has_replaced_settings = replaced.has_settings;
        found.has_replaced_rules = replaced.has_rules;
        let folder_ids = folders
            .iter()
            .filter(|folder| folder.workspace_id == workspace.id)
            .filter_map(|folder| folder.plan.landed_id())
            .collect();
        found.replaced_names = replaced_names(conn, &bundle, &workspace.id, &folder_ids)?;
    }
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
        preference_stat(conn, &bundle.app_preferences)?,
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
