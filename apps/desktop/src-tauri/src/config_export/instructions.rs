use crate::config_export::bundle::WorkspaceBundle;
use rusqlite::{Connection, OptionalExtension};

const GUIDANCE_KEY: &str = "standingGuidance";

fn paragraphs_of(text: &str) -> Vec<String> {
    text.lines()
        .map(str::trim)
        .collect::<Vec<_>>()
        .join("\n")
        .split("\n\n")
        .map(|paragraph| paragraph.trim().to_string())
        .filter(|paragraph| !paragraph.is_empty())
        .collect()
}

fn holds_whole_text(text: &str, part: &str) -> bool {
    let wanted = paragraphs_of(part);
    wanted.is_empty()
        || paragraphs_of(text)
            .windows(wanted.len())
            .any(|run| run == wanted)
}

fn joined(guidance: &str, working_rules: &str) -> String {
    let first = guidance.trim();
    let second = working_rules.trim();
    if holds_whole_text(first, second) {
        return first.to_string();
    }
    if holds_whole_text(second, first) {
        return second.to_string();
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
    rules: Option<serde_json::Value>,
    working_rules: Option<String>,
}

impl SavedInstructions {
    pub(super) fn text(&self) -> String {
        joined(
            guidance_in(self.rules.as_ref()),
            self.working_rules.as_deref().unwrap_or_default(),
        )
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
    Ok(SavedInstructions {
        rules: rules.and_then(|text| serde_json::from_str(&text).ok()),
        working_rules,
    })
}

fn filled_rules(rules: Option<serde_json::Value>) -> Option<serde_json::Value> {
    rules.filter(|rules| rules.as_object().is_some_and(|keys| !keys.is_empty()))
}

pub(super) fn fit_instructions(
    conn: &Connection,
    workspace: &mut WorkspaceBundle,
) -> Result<(), rusqlite::Error> {
    let here = instructions_here(conn, &workspace.id)?;
    let text = instructions_in(workspace);
    let incoming = filled_rules(workspace.overrides.workflow_rules.take());
    let kept = guidance_in(here.rules.as_ref()).to_string();
    let (rules, guidance, working_rules) = match (text.is_empty(), incoming) {
        (true, incoming) => (incoming, kept, here.working_rules),
        (false, Some(incoming)) => (Some(incoming), text, None),
        (false, None) => match filled_rules(here.rules) {
            Some(rules) => (Some(rules), text, None),
            None => (None, String::new(), Some(text)),
        },
    };
    workspace.overrides.workflow_rules = rules.map(|mut rules| {
        if !guidance.is_empty() {
            rules[GUIDANCE_KEY] = guidance.into();
        }
        rules
    });
    workspace
        .profile
        .get_or_insert_with(Default::default)
        .working_rules = working_rules;
    Ok(())
}

#[cfg(test)]
mod tests;
