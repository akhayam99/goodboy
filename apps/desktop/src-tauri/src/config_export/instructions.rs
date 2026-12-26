use crate::config_export::bundle::WorkspaceBundle;
use rusqlite::{Connection, OptionalExtension};
use std::collections::HashSet;

const GUIDANCE_KEY: &str = "standingGuidance";

fn missing_lines(text: &str, held: &str) -> String {
    let known: HashSet<&str> = held
        .lines()
        .map(str::trim)
        .filter(|line| !line.is_empty())
        .collect();
    let trimmed = text.trim();
    if !trimmed.lines().any(|line| known.contains(line.trim())) {
        return trimmed.to_string();
    }
    let mut rest = trimmed
        .lines()
        .filter(|line| !known.contains(line.trim()))
        .collect::<Vec<_>>()
        .join("\n");
    while rest.contains("\n\n\n") {
        rest = rest.replace("\n\n\n", "\n\n");
    }
    rest.trim().to_string()
}

fn joined(guidance: &str, working_rules: &str) -> String {
    let first = guidance.trim();
    let second = missing_lines(working_rules, first);
    if first.is_empty() || second.is_empty() {
        return format!("{first}{second}");
    }
    format!("{first}\n\n{second}")
}

fn guidance_in(rules: Option<&serde_json::Value>) -> &str {
    rules
        .and_then(|rules| rules.get(GUIDANCE_KEY))
        .and_then(serde_json::Value::as_str)
        .unwrap_or_default()
}

pub(super) fn without_guidance(rules: &str) -> Option<String> {
    let mut value: serde_json::Value = serde_json::from_str(rules).ok()?;
    value.as_object_mut()?.remove(GUIDANCE_KEY);
    Some(value.to_string())
}

pub(super) fn instructions_in(workspace: &WorkspaceBundle) -> String {
    let working_rules = workspace
        .profile
        .as_ref()
        .and_then(|profile| profile.working_rules.as_deref())
        .unwrap_or_default();
    joined(
        guidance_in(workspace.overrides.workflow_rules.as_ref()),
        working_rules,
    )
}

#[derive(Default)]
pub(super) struct SavedInstructions {
    guidance: String,
    working_rules: String,
}

impl SavedInstructions {
    pub(super) fn text(&self) -> String {
        joined(&self.guidance, &self.working_rules)
    }
}

pub(super) fn instructions_here(
    conn: &Connection,
    workspace_id: &str,
) -> Result<SavedInstructions, rusqlite::Error> {
    let saved: Option<(Option<String>, Option<String>)> = conn
        .query_row(
            "SELECT w.workflow_rules, p.working_rules FROM workspaces w
             LEFT JOIN workspace_profiles p ON p.workspace_id = w.id
             WHERE w.id = ?1",
            [workspace_id],
            |row| Ok((row.get(0)?, row.get(1)?)),
        )
        .optional()?;
    let Some((rules, working_rules)) = saved else {
        return Ok(SavedInstructions::default());
    };
    let rules = rules.and_then(|text| serde_json::from_str(&text).ok());
    Ok(SavedInstructions {
        guidance: guidance_in(rules.as_ref()).to_string(),
        working_rules: working_rules.unwrap_or_default(),
    })
}

fn write_guidance(
    conn: &Connection,
    workspace_id: &str,
    text: &str,
) -> Result<bool, rusqlite::Error> {
    let changed = conn.execute(
        "UPDATE workspaces SET workflow_rules = json_set(workflow_rules, '$.standingGuidance', ?2)
         WHERE id = ?1
           AND CASE WHEN json_valid(workflow_rules)
                    THEN json_type(workflow_rules) = 'object' ELSE 0 END",
        rusqlite::params![workspace_id, text],
    )?;
    Ok(changed > 0)
}

pub(super) fn land_instructions(
    conn: &Connection,
    workspace: &WorkspaceBundle,
    before: &SavedInstructions,
) -> Result<(), rusqlite::Error> {
    let text = instructions_in(workspace);
    if text.is_empty() {
        if !before.guidance.is_empty() {
            write_guidance(conn, &workspace.id, &before.guidance)?;
        }
        return Ok(());
    }
    let is_in_guidance = write_guidance(conn, &workspace.id, &text)?;
    let working_rules = Some(text).filter(|_| !is_in_guidance);
    conn.execute(
        "UPDATE workspace_profiles SET working_rules = ?2 WHERE workspace_id = ?1",
        rusqlite::params![workspace.id, working_rules],
    )?;
    Ok(())
}

#[cfg(test)]
mod tests;
