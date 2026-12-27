use crate::config_export::bundle::{json_value_to_text, ProfileBundle, WorkspaceBundle};
use crate::config_export::instructions::{instructions_here, instructions_in, without_guidance};
use crate::settings_overrides::{override_select_list, EMPTY_VALUES, OVERRIDE_COLUMNS};
use rusqlite::types::Value;
use rusqlite::{Connection, OptionalExtension};

#[derive(Debug, Default, PartialEq, Eq)]
pub(super) struct Replaced {
    pub has_settings: bool,
    pub has_rules: bool,
}

fn text(value: &Option<String>) -> Value {
    value.clone().map_or(Value::Null, Value::Text)
}

fn json(value: &Option<serde_json::Value>) -> Value {
    json_value_to_text(value).map_or(Value::Null, Value::Text)
}

fn flag(value: Option<bool>) -> Value {
    value.map_or(Value::Null, |is_on| Value::Integer(i64::from(is_on)))
}

pub(super) fn override_values(workspace: &WorkspaceBundle) -> [Value; 19] {
    let overrides = &workspace.overrides;
    [
        text(&overrides.default_provider_id),
        text(&overrides.default_branch_prefix),
        text(&overrides.default_verbosity),
        json(&overrides.provider_bindings),
        json(&overrides.task_models),
        json(&overrides.role_models),
        flag(overrides.parallel_agents),
        json(&overrides.provider_pool),
        flag(overrides.attribution_footer),
        text(&overrides.reply_voice),
        text(&overrides.reply_style_note),
        text(&overrides.reply_template_fixed),
        text(&overrides.reply_template_no_change),
        flag(overrides.resolve_on_github),
        text(&overrides.resolve_commit_style),
        text(&overrides.after_merge),
        text(&overrides.default_branch_template),
        json(&overrides.workflow_rules),
        json(&overrides.model_weights),
    ]
}

fn profile_values(profile: &ProfileBundle) -> [Value; 3] {
    [
        text(&profile.roles_json),
        text(&profile.about_work),
        text(&profile.explain_more_json),
    ]
}

fn is_empty(value: &Value) -> bool {
    match value {
        Value::Null => true,
        Value::Text(text) => EMPTY_VALUES.contains(&text.as_str()),
        _ => false,
    }
}

fn is_same(one: &Value, other: &Value) -> bool {
    let (Value::Text(one_text), Value::Text(other_text)) = (one, other) else {
        return one == other;
    };
    let parsed = |text: &str| serde_json::from_str::<serde_json::Value>(text).ok();
    one_text == other_text
        || parsed(one_text).is_some_and(|value| Some(value) == parsed(other_text))
}

fn is_any_replaced(here: &[Value], incoming: &[Value]) -> bool {
    here.iter()
        .zip(incoming)
        .any(|(here, next)| !is_empty(here) && !is_empty(next) && !is_same(here, next))
}

fn saved_values(
    conn: &Connection,
    sql: &str,
    id: &str,
) -> Result<Option<Vec<Value>>, rusqlite::Error> {
    conn.query_row(sql, [id], |row| {
        (0..row.as_ref().column_count())
            .map(|index| row.get(index))
            .collect()
    })
    .optional()
}

fn settings_only(mut values: Vec<Value>) -> Vec<Value> {
    for (value, column) in values.iter_mut().zip(OVERRIDE_COLUMNS) {
        if column != "workflow_rules" {
            continue;
        }
        if let Value::Text(rules) = value {
            *value = without_guidance(rules).map_or(Value::Null, Value::Text);
        }
    }
    values
}

pub(super) fn replaced_in(
    conn: &Connection,
    workspace: &WorkspaceBundle,
) -> Result<Replaced, rusqlite::Error> {
    let settings = saved_values(
        conn,
        &format!(
            "SELECT {}, name FROM workspaces WHERE id = ?1",
            override_select_list()
        ),
        &workspace.id,
    )?;
    let about = saved_values(
        conn,
        "SELECT roles_json, about_work, explain_more_json
         FROM workspace_profiles WHERE workspace_id = ?1",
        &workspace.id,
    )?;
    let mut incoming = settings_only(override_values(workspace).to_vec());
    incoming.push(Value::Text(workspace.name.clone()));
    let is_about_replaced = match (&about, &workspace.profile) {
        (Some(here), Some(profile)) => is_any_replaced(here, &profile_values(profile)),
        _ => false,
    };
    let here = instructions_here(conn, &workspace.id)?.text();
    let next = instructions_in(workspace);
    Ok(Replaced {
        has_settings: is_about_replaced
            || settings.is_some_and(|saved| is_any_replaced(&settings_only(saved), &incoming)),
        has_rules: !here.is_empty() && !next.is_empty() && here != next,
    })
}
