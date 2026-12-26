use crate::config_export::bundle::{ConfigBundle, PhaseTemplateBundle};
use rusqlite::types::Value;
use rusqlite::{Connection, OptionalExtension};
use std::collections::HashSet;

type Column<'a> = (&'a str, Value);

fn differs(
    conn: &Connection,
    table: &str,
    id: &str,
    incoming: &[Column<'_>],
) -> Result<bool, rusqlite::Error> {
    let columns: Vec<&str> = incoming.iter().map(|(column, _)| *column).collect();
    let saved: Option<Vec<Value>> = conn
        .query_row(
            &format!("SELECT {} FROM {table} WHERE id = ?1", columns.join(", ")),
            [id],
            |row| (0..columns.len()).map(|index| row.get(index)).collect(),
        )
        .optional()?;
    Ok(saved.is_some_and(|saved| {
        saved
            .iter()
            .zip(incoming)
            .any(|(here, (_, next))| here != next)
    }))
}

fn text(value: &str) -> Value {
    Value::Text(value.to_string())
}

fn some(value: &Option<String>) -> Value {
    value.clone().map_or(Value::Null, Value::Text)
}

fn is_workflow_replaced(
    conn: &Connection,
    workflow: &PhaseTemplateBundle,
) -> Result<bool, rusqlite::Error> {
    let mut columns = vec![
        ("name", text(&workflow.name)),
        ("description", text(&workflow.description)),
        ("goal", some(&workflow.goal)),
        ("process_text", some(&workflow.process_text)),
    ];
    if let Some(is_order_kept) = workflow.is_order_kept {
        columns.extend([
            ("entry_check", some(&workflow.entry_check)),
            ("stop_rule", some(&workflow.stop_rule)),
            ("then_suggest_id", some(&workflow.then_suggest_id)),
            ("is_order_kept", Value::Integer(i64::from(is_order_kept))),
        ]);
    }
    if differs(conn, "workflows", &workflow.id, &columns)? {
        return Ok(true);
    }
    for step in &workflow.steps {
        let columns = [
            ("ordinal", Value::Integer(step.ordinal)),
            ("name", text(&step.name)),
            ("prompt_prefix", text(&step.prompt_prefix)),
            ("provider_override", some(&step.provider_override)),
            ("model_override", some(&step.model_override)),
            ("role", some(&step.role)),
            ("effort", some(&step.effort)),
            ("expected_output", some(&step.expected_output)),
        ];
        if differs(conn, "steps", &step.id, &columns)? {
            return Ok(true);
        }
    }
    Ok(false)
}

pub(super) fn replaced_names(
    conn: &Connection,
    bundle: &ConfigBundle,
    workspace_id: &str,
    folder_ids: &HashSet<&str>,
) -> Result<Vec<String>, rusqlite::Error> {
    let mut names = Vec::new();
    for skill in &bundle.skills {
        let columns = [
            ("name", text(&skill.name)),
            ("description", text(&skill.description)),
            ("body", text(&skill.body)),
        ];
        if skill.workspace_id == workspace_id && differs(conn, "skills", &skill.id, &columns)? {
            names.push(skill.name.clone());
        }
    }
    for workflow in &bundle.phase_templates {
        if workflow.workspace_id == workspace_id && is_workflow_replaced(conn, workflow)? {
            names.push(workflow.name.clone());
        }
    }
    for rule in &bundle.permission_rules {
        let columns = [
            ("pattern_tool", text(&rule.pattern_tool)),
            ("pattern_args_matcher", some(&rule.pattern_args_matcher)),
            ("decision", text(&rule.decision)),
            ("priority", Value::Integer(rule.priority)),
        ];
        let is_ours = rule.workspace_id.as_deref() == Some(workspace_id);
        if is_ours && differs(conn, "permission_rules", &rule.id, &columns)? {
            names.push(match &rule.pattern_args_matcher {
                Some(matcher) => format!("{}({matcher})", rule.pattern_tool),
                None => rule.pattern_tool.clone(),
            });
        }
    }
    for script in &bundle.scripts {
        let columns = [("name", text(&script.name)), ("body", text(&script.body))];
        if folder_ids.contains(script.project_id.as_str())
            && differs(conn, "project_scripts", &script.id, &columns)?
        {
            names.push(script.name.clone());
        }
    }
    Ok(names)
}
