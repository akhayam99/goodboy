use crate::config_export::binding_host::{binding_plan, BindingPlan, BindingScope};
use crate::config_export::bundle::{
    editor_binary_to_import, is_supported_schema_version, json_value_to_text, ConfigBundle,
    SCHEMA_VERSION,
};
use crate::config_export::convert::{
    iso_to_ms, normalized_root_path, workspace_projects, workspace_slug,
};
use crate::config_export::error::ConfigExportError;
use crate::config_export::file::read_bundle_file;
use crate::config_export::retarget::{retarget_bundle, RetargetParams, WorkspaceTargets};
use crate::config_export::validate::{validate_bundle, ValidationError};
use crate::settings_overrides::{
    override_excluded_assignments, override_placeholders, override_select_list,
};
use serde::Serialize;
use std::collections::{HashMap, HashSet};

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
pub struct ImportResult {
    pub ok: bool,
    pub errors: Vec<ValidationError>,
    pub stats: ImportStats,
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
           updated_at = excluded.updated_at",
        columns = override_select_list(),
        placeholders = override_placeholders(6),
        excluded = override_excluded_assignments(),
    )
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
            resolved_project_paths,
        },
    )?;

    let errors = validate_bundle(&bundle, accept_wildcard_allow);
    if !errors.is_empty() {
        return Ok(ImportResult {
            ok: false,
            errors,
            stats: ImportStats::default(),
        });
    }

    conn.execute_batch("BEGIN")?;

    let result = (|| -> Result<ImportStats, rusqlite::Error> {
        let now_ms = crate::util::now_ms();
        let mut unresolved_projects = 0usize;
        let mut project_id_remap: HashMap<String, String> = HashMap::new();
        let mut skipped_projects: HashSet<String> = HashSet::new();
        let workspace_upsert_sql = workspace_upsert_sql();

        for w in &bundle.workspaces {
            let created_ms = iso_to_ms(&w.created_at).unwrap_or(now_ms);
            let updated_ms = iso_to_ms(&w.updated_at).unwrap_or(now_ms);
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

            for p in workspace_projects(w) {
                let updated_at_ms = iso_to_ms(&p.updated_at).unwrap_or(updated_ms);
                let root_path = match &p.root_path {
                    Some(path) => Some(path.clone()),
                    None => resolved_project_paths.get(&p.id).cloned(),
                };
                let Some(root_path) = root_path else {
                    unresolved_projects += 1;
                    let is_here = conn
                        .prepare_cached("SELECT 1 FROM projects WHERE id = ?1")?
                        .exists([&p.id])?;
                    if !is_here {
                        skipped_projects.insert(p.id);
                    }
                    continue;
                };
                let target_root_path = normalized_root_path(&root_path);
                let existing_id: Option<String> = {
                    let mut stmt = conn.prepare("SELECT id, root_path FROM projects")?;
                    let mut rows = stmt.query([])?;
                    let mut found = None;
                    while let Some(row) = rows.next()? {
                        let id: String = row.get(0)?;
                        let existing_root_path: String = row.get(1)?;
                        if normalized_root_path(&existing_root_path) == target_root_path {
                            found = Some(id);
                            break;
                        }
                    }
                    found
                };
                match existing_id {
                    Some(existing) if existing != p.id => {
                        conn.execute(
                            "UPDATE projects SET workspace_id = ?1, name = ?2, kind = ?3, updated_at = ?4,
                               description = ?5, starred_at = ?6, base_branch = ?7,
                               root_commit = ?8, remote_url = ?9
                             WHERE id = ?10",
                            rusqlite::params![
                                w.id, p.name, p.kind, updated_at_ms,
                                p.description, p.starred_at.as_deref().and_then(iso_to_ms),
                                p.base_branch, p.root_commit, p.remote_url,
                                existing,
                            ],
                        )?;
                        project_id_remap.insert(p.id.clone(), existing);
                    }
                    _ => {
                        conn.execute(
                            "INSERT INTO projects
                               (id, workspace_id, name, root_path, kind, created_at, updated_at,
                                description, starred_at, base_branch, root_commit, remote_url)
                             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12)
                             ON CONFLICT(id) DO UPDATE SET
                               name         = excluded.name,
                               root_path    = excluded.root_path,
                               kind         = excluded.kind,
                               updated_at   = excluded.updated_at,
                               description  = excluded.description,
                               starred_at   = excluded.starred_at,
                               base_branch  = excluded.base_branch,
                               root_commit  = excluded.root_commit,
                               remote_url   = excluded.remote_url",
                            rusqlite::params![
                                p.id,
                                w.id,
                                p.name,
                                root_path,
                                p.kind,
                                iso_to_ms(&p.created_at).unwrap_or(created_ms),
                                updated_at_ms,
                                p.description,
                                p.starred_at.as_deref().and_then(iso_to_ms),
                                p.base_branch,
                                p.root_commit,
                                p.remote_url,
                            ],
                        )?;
                    }
                }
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

        let scripts: Vec<_> = bundle
            .scripts
            .iter()
            .filter(|s| !skipped_projects.contains(&s.project_id))
            .collect();
        for s in &scripts {
            let project_id = project_id_remap
                .get(&s.project_id)
                .cloned()
                .unwrap_or_else(|| s.project_id.clone());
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
                    project_id,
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
        let has_folder = |id: &Option<String>| match id {
            Some(id) => !skipped_projects.contains(id),
            None => true,
        };
        for t in bundle
            .tool_bindings
            .iter()
            .filter(|t| has_folder(&t.project_id))
        {
            let workspace_id = &t.workspace_id;
            let project_id = t.project_id.as_ref().map(|id| {
                project_id_remap
                    .get(id)
                    .cloned()
                    .unwrap_or_else(|| id.clone())
            });

            let scope = BindingScope {
                workspace_id: &t.workspace_id,
                project_id: project_id.as_deref(),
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
                        project_id.clone().unwrap_or_default(),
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
            scripts: scripts.len(),
            tool_bindings: written_bindings,
            unresolved_projects,
        })
    })();

    match result {
        Ok(stats) => {
            conn.execute_batch("COMMIT")?;
            Ok(ImportResult {
                ok: true,
                errors: vec![],
                stats,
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
