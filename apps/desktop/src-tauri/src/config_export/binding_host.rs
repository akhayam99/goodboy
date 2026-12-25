use crate::config_export::bundle::ToolBindingBundle;
use crate::integration_credentials::is_same_bound_value;
use rusqlite::{Connection, OptionalExtension};

#[derive(Debug, Clone, PartialEq, Eq)]
pub(super) struct HeldHost {
    pub kept: String,
    pub imported: String,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub(super) enum BindingPlan {
    Create,
    Update { credential_id: String },
    KeepHost(HeldHost),
}

pub(super) struct BindingScope<'a> {
    pub workspace_id: &'a str,
    pub project_id: Option<&'a str>,
}

fn host_field(provider: &str) -> Option<&'static str> {
    match provider {
        "gitlab" => Some("host"),
        "jira" => Some("siteUrl"),
        _ => None,
    }
}

fn host_in(config: &str, field: &str) -> String {
    serde_json::from_str::<serde_json::Value>(config)
        .ok()
        .and_then(|config| config.get(field)?.as_str().map(str::to_string))
        .unwrap_or_default()
}

pub(super) fn binding_plan(
    conn: &Connection,
    scope: &BindingScope<'_>,
    binding: &ToolBindingBundle,
) -> Result<BindingPlan, rusqlite::Error> {
    let present: Option<(String, Option<String>)> = conn
        .query_row(
            "SELECT credential_id, config FROM integration_bindings
             WHERE workspace_id = ?1 AND COALESCE(project_id, '') = COALESCE(?2, '') AND provider = ?3",
            rusqlite::params![scope.workspace_id, scope.project_id, binding.provider],
            |row| Ok((row.get(0)?, row.get(1)?)),
        )
        .optional()?;
    let Some((credential_id, config)) = present else {
        return Ok(BindingPlan::Create);
    };
    let Some(field) = host_field(&binding.provider) else {
        return Ok(BindingPlan::Update { credential_id });
    };
    let kept = host_in(config.as_deref().unwrap_or_default(), field);
    let imported = host_in(&binding.config_json, field);
    if is_same_bound_value(&kept, &imported) {
        return Ok(BindingPlan::Update { credential_id });
    }
    Ok(BindingPlan::KeepHost(HeldHost { kept, imported }))
}
