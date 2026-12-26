use crate::config_export::binding_host::{binding_plan, BindingPlan, BindingScope};
use crate::config_export::bundle::{
    editor_binary_to_import, is_supported_schema_version, json_value_to_text, ConfigBundle,
    ProjectBundle, SCHEMA_VERSION,
};
use crate::config_export::convert::{iso_to_ms, workspace_slug};
use crate::config_export::error::ConfigExportError;
use crate::config_export::file::read_bundle_file;
use crate::config_export::folders::{
    follow_folders, held_folders, missing_count, plan_folders, FolderPlan, HeldFolder,
    PlannedFolder,
};
use crate::config_export::retarget::{retarget_bundle, RetargetParams, WorkspaceTargets};
use crate::config_export::validate::{validate_bundle, ValidationError};
use crate::settings_overrides::{
    override_excluded_assignments, override_placeholders, override_select_list,
};
use serde::Serialize;
use std::collections::HashMap;

#[derive(Debug, Serialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct ImportStats {
    pub workspaces: usize,
    pub skills: usize,
    pub phase_templates: usize,
    pub permission_rules: usize,
    pub budget_rules: usize,
    pub scripts: usize,
    pub tool_bindings: usize,
    pub unresolved_projects: usize,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ImportResult {
    pub ok: bool,
    pub errors: Vec<ValidationError>,
    pub stats: ImportStats,
    pub held_folders: Vec<HeldFolder>,
}

pub(super) struct ApplyFileRequest<'a> {
    pub path: &'a str,
    pub expected_sha256: &'a str,
    pub workspace_targets: &'a WorkspaceTargets,
    pub resolved_project_paths: &'a HashMap<String, String>,
    pub accept_wildcard_allow: bool,
}

pub(super) fn apply_backup_file(
    conn: &rusqlite::Connection,
    request: ApplyFileRequest<'_>,
) -> Result<ImportResult, ConfigExportError> {
    let file = read_bundle_file(request.path)?;
    if file.sha256 != request.expected_sha256 {
        return Err(ConfigExportError::FileChanged);
    }
    apply_bundle(
        conn,
        file.bundle,
        request.workspace_targets,
        request.resolved_project_paths,
        request.accept_wildcard_allow,
    )
}

fn workspace_upsert_sql() -> String {
    format!(
        "INSERT INTO workspaces (id, name, slug, created_at, updated_at, {columns})
         VALUES (?1, ?2, ?3, ?4, ?5, {placeholders})
         ON CONFLICT(id) DO UPDATE SET
           name = excluded.name,
           {excluded},
           deleted_at = NULL,
           disconnected_at = NULL,
           updated_at = excluded.updated_at",
        columns = override_select_list(),
        placeholders = override_placeholders(6),
        excluded = override_excluded_assignments(),
    )
}

fn folders_to_reconnect(
    conn: &rusqlite::Connection,
    workspace_id: &str,
) -> Result<Vec<String>, rusqlite::Error> {
    conn.prepare(
        "SELECT p.id FROM projects p JOIN workspaces w ON w.id = p.workspace_id
         WHERE w.id = ?1 AND (w.disconnected_at IS NOT NULL OR w.deleted_at IS NOT NULL)",
    )?
    .query_map([workspace_id], |row| row.get(0))?
    .collect()
}

fn fill_folder(
    conn: &rusqlite::Connection,
    id: &str,
    root_path: Option<&str>,
    project: Option<&ProjectBundle>,
) -> Result<(), rusqlite::Error> {
    conn.execute(
        "UPDATE projects SET
           disconnected_at = NULL,
           root_path   = COALESCE(?2, root_path),
           description = COALESCE(NULLIF(description, ''), ?3),
           starred_at  = COALESCE(starred_at, ?4),
           base_branch = COALESCE(base_branch, ?5),
           root_commit = COALESCE(root_commit, ?6),
           remote_url  = COALESCE(remote_url, ?7)
         WHERE id = ?1",
        rusqlite::params![
            id,
            root_path,
            project.and_then(|p| p.description.as_deref()),
            project
                .and_then(|p| p.starred_at.as_deref())
                .and_then(iso_to_ms),
            project.and_then(|p| p.base_branch.as_deref()),
            project.and_then(|p| p.root_commit.as_deref()),
            project.and_then(|p| p.remote_url.as_deref()),
        ],
    )?;
    Ok(())
}

fn write_folder(
    conn: &rusqlite::Connection,
    folder: &PlannedFolder,
    now_ms: i64,
) -> Result<(), rusqlite::Error> {
    let project = &folder.project;
    let (id, root_path) = match &folder.plan {
        FolderPlan::Held(_) | FolderPlan::Missing { .. } => return Ok(()),
        FolderPlan::Keep { id } => return fill_folder(conn, id, None, Some(project)),
        FolderPlan::Repoint { id, root_path } => {
            return fill_folder(conn, id, Some(root_path), Some(project))
        }
        FolderPlan::Add { id, root_path } => (id, root_path),
    };
    conn.execute(
        "INSERT INTO projects
           (id, workspace_id, name, root_path, kind, created_at, updated_at,
            description, starred_at, base_branch, root_commit, remote_url)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12)",
        rusqlite::params![
            id,
            folder.workspace_id,
            project.name,
            root_path,
            project.kind,
            iso_to_ms(&project.created_at).unwrap_or(now_ms),
            iso_to_ms(&project.updated_at).unwrap_or(now_ms),
            project.description,
            project.starred_at.as_deref().and_then(iso_to_ms),
            project.base_branch,
            project.root_commit,
            project.remote_url,
        ],
    )?;
    Ok(())
}

pub(super) fn apply_bundle(
    conn: &rusqlite::Connection,
    mut bundle: ConfigBundle,
    workspace_targets: &WorkspaceTargets,
    resolved_project_paths: &HashMap<String, String>,
    accept_wildcard_allow: bool,
) -> Result<ImportResult, ConfigExportError> {
    if !is_supported_schema_version(bundle.schema_version) {
        return Err(ConfigExportError::SchemaMismatch {
            got: bundle.schema_version,
            expected: SCHEMA_VERSION,
        });
    }

    retarget_bundle(
        &mut bundle,
        RetargetParams {
            conn,
            targets: workspace_targets,
        },
    )?;
    let folders = plan_folders(conn, &bundle, resolved_project_paths)?;
    follow_folders(&mut bundle, &folders);

    let errors = validate_bundle(&bundle, accept_wildcard_allow);
    if !errors.is_empty() {
        return Ok(ImportResult {
            ok: false,
            errors,
            stats: ImportStats::default(),
            held_folders: vec![],
        });
    }

    conn.execute_batch("BEGIN")?;

    let result = (|| -> Result<ImportStats, rusqlite::Error> {
        let now_ms = crate::util::now_ms();
        let workspace_upsert_sql = workspace_upsert_sql();

        for w in &bundle.workspaces {
            let created_ms = iso_to_ms(&w.created_at).unwrap_or(now_ms);
            let updated_ms = iso_to_ms(&w.updated_at).unwrap_or(now_ms);
            for id in &folders_to_reconnect(conn, &w.id)? {
                fill_folder(conn, id, None, None)?;
            }
            conn.execute(
                &workspace_upsert_sql,
                rusqlite::params![
                    w.id,
                    w.name,
                    workspace_slug(&w.name, &w.id),
                    created_ms,
                    updated_ms,
                    w.overrides.default_provider_id,
                    w.overrides.default_branch_prefix,
                    w.overrides.default_verbosity,
                    json_value_to_text(&w.overrides.provider_bindings),
                    json_value_to_text(&w.overrides.task_models),
                    json_value_to_text(&w.overrides.role_models),
                    w.overrides.parallel_agents.map(i64::from),
                    json_value_to_text(&w.overrides.provider_pool),
                    w.overrides.attribution_footer.map(i64::from),
                    w.overrides.reply_voice,
                    w.overrides.reply_style_note,
                    w.overrides.reply_template_fixed,
                    w.overrides.reply_template_no_change,
                    w.overrides.resolve_on_github.map(i64::from),
                    w.overrides.resolve_commit_style,
                    w.overrides.after_merge,
                    w.overrides.default_branch_template,
                    json_value_to_text(&w.overrides.workflow_rules),
                    json_value_to_text(&w.overrides.model_weights),
                ],
            )?;

            if let Some(profile) = &w.profile {
                conn.execute(
                    "INSERT INTO workspace_profiles
                       (workspace_id, roles_json, about_work, working_rules, explain_more_json, updated_at)
                     VALUES (?1, ?2, ?3, ?4, ?5, ?6)
                     ON CONFLICT(workspace_id) DO UPDATE SET
                       roles_json = excluded.roles_json,
                       about_work = excluded.about_work,
                       working_rules = excluded.working_rules,
                       explain_more_json = excluded.explain_more_json,
                       updated_at = excluded.updated_at",
                    rusqlite::params![
                        w.id,
                        profile.roles_json,
                        profile.about_work,
                        profile.working_rules,
                        profile.explain_more_json,
                        now_ms,
                    ],
                )?;
            }

            for folder in folders.iter().filter(|folder| folder.workspace_id == w.id) {
                write_folder(conn, folder, now_ms)?;
            }
        }

        for s in &bundle.skills {
            conn.execute(
                "INSERT INTO skills
                   (id, workspace_id, name, description, file_path, body, frontmatter_json, created_at, updated_at)
                 VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)
                 ON CONFLICT(id) DO UPDATE SET
                   name             = excluded.name,
                   description      = excluded.description,
                   file_path        = excluded.file_path,
                   body             = excluded.body,
                   frontmatter_json = excluded.frontmatter_json,
                   updated_at       = excluded.updated_at",
                rusqlite::params![
                    s.id, s.workspace_id, s.name, s.description,
                    s.file_path, s.body, s.frontmatter_json,
                    iso_to_ms(&s.created_at).unwrap_or(now_ms),
                    iso_to_ms(&s.updated_at).unwrap_or(now_ms),
                ],
            )?;
        }

        for t in &bundle.phase_templates {
            conn.execute(
                "INSERT INTO workflows
                   (id, workspace_id, name, description, created_at, updated_at,
                    is_preset, origin, goal, process_text, entry_check, stop_rule,
                    then_suggest_id, is_order_kept)
                 VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, COALESCE(?14, 0))
                 ON CONFLICT(id) DO UPDATE SET
                   name        = excluded.name,
                   description = excluded.description,
                   updated_at  = excluded.updated_at,
                   is_preset   = excluded.is_preset,
                   origin      = excluded.origin,
                   goal        = excluded.goal,
                   process_text = excluded.process_text,
                   entry_check = IIF(?14 IS NULL, workflows.entry_check, excluded.entry_check),
                   stop_rule   = IIF(?14 IS NULL, workflows.stop_rule, excluded.stop_rule),
                   then_suggest_id = IIF(?14 IS NULL, workflows.then_suggest_id,
                                         excluded.then_suggest_id),
                   is_order_kept  = IIF(?14 IS NULL, workflows.is_order_kept, excluded.is_order_kept)",
                rusqlite::params![
                    t.id,
                    t.workspace_id,
                    t.name,
                    t.description,
                    iso_to_ms(&t.created_at).unwrap_or(now_ms),
                    iso_to_ms(&t.updated_at).unwrap_or(now_ms),
                    i64::from(t.is_preset),
                    t.origin,
                    t.goal,
                    t.process_text,
                    t.entry_check,
                    t.stop_rule,
                    t.then_suggest_id,
                    t.is_order_kept.map(i64::from),
                ],
            )?;
            for d in &t.steps {
                conn.execute(
                    "INSERT INTO steps
                       (id, workflow_id, ordinal, name, prompt_prefix, provider_override, model_override,
                        role, effort, expected_output, orchestrator_reason)
                     VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11)
                     ON CONFLICT(id) DO UPDATE SET
                       ordinal          = excluded.ordinal,
                       name             = excluded.name,
                       prompt_prefix    = excluded.prompt_prefix,
                       provider_override = excluded.provider_override,
                       model_override   = excluded.model_override,
                       role             = excluded.role,
                       effort           = excluded.effort,
                       expected_output  = excluded.expected_output,
                       orchestrator_reason = excluded.orchestrator_reason",
                    rusqlite::params![
                        d.id, d.workflow_id, d.ordinal, d.name,
                        d.prompt_prefix, d.provider_override, d.model_override,
                        d.role, d.effort, d.expected_output, d.orchestrator_reason,
                    ],
                )?;
            }
        }

        for r in &bundle.permission_rules {
            conn.execute(
                "INSERT INTO permission_rules
                   (id, scope, workspace_id, session_id, pattern_tool, pattern_args_matcher,
                    decision, priority, created_at, updated_at)
                 VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10)
                 ON CONFLICT(id) DO UPDATE SET
                   scope                = excluded.scope,
                   workspace_id         = excluded.workspace_id,
                   pattern_tool         = excluded.pattern_tool,
                   pattern_args_matcher = excluded.pattern_args_matcher,
                   decision             = excluded.decision,
                   priority             = excluded.priority,
                   updated_at           = excluded.updated_at",
                rusqlite::params![
                    r.id,
                    r.scope,
                    r.workspace_id,
                    r.session_id,
                    r.pattern_tool,
                    r.pattern_args_matcher,
                    r.decision,
                    r.priority,
                    iso_to_ms(&r.created_at).unwrap_or(now_ms),
                    iso_to_ms(&r.updated_at).unwrap_or(now_ms),
                ],
            )?;
        }

        for b in &bundle.budget_rules {
            conn.execute(
                "INSERT INTO budget_rules (id, provider, period, cap_usd, alert_threshold_pct, created_at)
                 VALUES (?1, ?2, ?3, ?4, ?5, ?6)
                 ON CONFLICT(id) DO UPDATE SET
                   provider            = excluded.provider,
                   period              = excluded.period,
                   cap_usd             = excluded.cap_usd,
                   alert_threshold_pct = excluded.alert_threshold_pct",
                rusqlite::params![
                    b.id,
                    b.provider,
                    b.period,
                    b.cap_usd,
                    b.alert_threshold_pct,
                    iso_to_ms(&b.created_at).unwrap_or(now_ms),
                ],
            )?;
        }

        for s in &bundle.scripts {
            conn.execute(
                "INSERT INTO project_scripts (id, project_id, name, body, sort_order, created_at, updated_at, is_enabled)
                 VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, 0)
                 ON CONFLICT(id) DO UPDATE SET
                   project_id = excluded.project_id,
                   name       = excluded.name,
                   is_enabled = CASE
                     WHEN project_scripts.body = excluded.body THEN project_scripts.is_enabled
                     ELSE 0
                   END,
                   body       = excluded.body,
                   sort_order = excluded.sort_order,
                   updated_at = excluded.updated_at",
                rusqlite::params![
                    s.id,
                    s.project_id,
                    s.name,
                    s.body,
                    s.sort_order,
                    iso_to_ms(&s.created_at).unwrap_or(now_ms),
                    iso_to_ms(&s.updated_at).unwrap_or(now_ms),
                ],
            )?;
        }

        let mut credential_counter: u64 = 0;
        let mut written_bindings = 0usize;
        for t in &bundle.tool_bindings {
            let workspace_id = &t.workspace_id;
            let project_id = t.project_id.as_deref();

            let scope = BindingScope {
                workspace_id: &t.workspace_id,
                project_id,
            };
            let credential_id = match binding_plan(conn, &scope, t)? {
                BindingPlan::KeepHost(_) => continue,
                BindingPlan::Update { credential_id } => credential_id,
                BindingPlan::Create => {
                    credential_counter += 1;
                    let id = format!("integration-credential-import-{now_ms}-{credential_counter}");
                    conn.execute(
                        "INSERT INTO integration_credentials (id, provider, label, account, created_at, updated_at)
                         VALUES (?1, ?2, ?3, '', ?4, ?4)",
                        rusqlite::params![
                            id,
                            t.provider,
                            format!("Imported {}", t.provider),
                            now_ms,
                        ],
                    )?;
                    id
                }
            };
            conn.execute(
                "INSERT INTO integration_bindings (id, workspace_id, project_id, provider, credential_id, config, created_at, updated_at)
                 VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?7)
                 ON CONFLICT (workspace_id, COALESCE(project_id, ''), provider) DO UPDATE SET
                   config     = excluded.config,
                   updated_at = excluded.updated_at",
                rusqlite::params![
                    format!(
                        "integration-binding:{workspace_id}:{}:{}",
                        project_id.unwrap_or_default(),
                        t.provider
                    ),
                    workspace_id,
                    project_id,
                    t.provider,
                    credential_id,
                    t.config_json,
                    now_ms,
                ],
            )?;
            written_bindings += 1;
        }

        let setting_pairs: &[(&str, Option<&str>)] = &[
            (
                "editor.binary",
                editor_binary_to_import(&bundle.app_preferences),
            ),
            (
                "providers.hiddenModels",
                bundle.app_preferences.hidden_models_json.as_deref(),
            ),
        ];
        for (key, val) in setting_pairs {
            if let Some(v) = val {
                conn.execute(
                    "INSERT INTO settings (key, value, updated_at)
                     VALUES (?1, ?2, ?3)
                     ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at",
                    rusqlite::params![key, v, now_ms],
                )?;
            }
        }

        Ok(ImportStats {
            workspaces: bundle.workspaces.len(),
            skills: bundle.skills.len(),
            phase_templates: bundle.phase_templates.len(),
            permission_rules: bundle.permission_rules.len(),
            budget_rules: bundle.budget_rules.len(),
            scripts: bundle.scripts.len(),
            tool_bindings: written_bindings,
            unresolved_projects: missing_count(&folders),
        })
    })();

    match result {
        Ok(stats) => {
            conn.execute_batch("COMMIT")?;
            Ok(ImportResult {
                ok: true,
                errors: vec![],
                stats,
                held_folders: held_folders(&folders),
            })
        }
        Err(e) => {
            let _ = conn.execute_batch("ROLLBACK");
            Err(ConfigExportError::Db(e))
        }
    }
}

#[cfg(test)]
mod consent_tests;
#[cfg(test)]
mod tests;
