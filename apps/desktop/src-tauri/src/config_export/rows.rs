use crate::config_export::bundle::ConfigBundle;
use rusqlite::{Connection, OptionalExtension};
use sha2::{Digest, Sha256};
use std::collections::{HashMap, HashSet};

const DERIVED_ID_CHARS: usize = 32;

const SKILL_OWNER: &str = "SELECT workspace_id FROM skills WHERE id = ?1";
const WORKFLOW_OWNER: &str = "SELECT workspace_id FROM workflows WHERE id = ?1";
const STEP_OWNER: &str = "SELECT workflow_id FROM steps WHERE id = ?1";
const RULE_OWNER: &str = "SELECT COALESCE(workspace_id, project_id, session_id, '') \
                          FROM permission_rules WHERE id = ?1";
const SCRIPT_OWNER: &str = "SELECT project_id FROM project_scripts WHERE id = ?1";
const PROJECT_OWNER: &str = "SELECT workspace_id FROM projects WHERE id = ?1";
const WORKSPACE_ITSELF: &str = "SELECT id FROM workspaces WHERE id = ?1";

fn owner_of(conn: &Connection, sql: &str, id: &str) -> Result<Option<String>, rusqlite::Error> {
    conn.prepare_cached(sql)?
        .query_row([id], |row| row.get(0))
        .optional()
}

pub(super) fn fresh_id(conn: &Connection) -> Result<String, rusqlite::Error> {
    conn.query_row("SELECT lower(hex(randomblob(16)))", [], |row| row.get(0))
}

pub(super) fn derived_id(id: &str, owner: &str) -> String {
    let digest = format!("{:x}", Sha256::digest(format!("{owner}\n{id}")));
    digest.chars().take(DERIVED_ID_CHARS).collect()
}

fn id_for(conn: &Connection, sql: &str, id: &str, owner: &str) -> Result<String, rusqlite::Error> {
    let derived = derived_id(id, owner);
    if owner_of(conn, sql, &derived)?.is_some_and(|held| held == owner) {
        return Ok(derived);
    }
    match owner_of(conn, sql, id)? {
        Some(held) if held != owner => Ok(derived),
        _ => Ok(id.to_string()),
    }
}

struct Reach {
    workspaces: HashSet<String>,
}

impl Reach {
    fn has_workspace(&self, conn: &Connection, id: &str) -> Result<bool, rusqlite::Error> {
        if self.workspaces.is_empty() {
            return Ok(owner_of(conn, WORKSPACE_ITSELF, id)?.is_some());
        }
        Ok(self.workspaces.contains(id))
    }

    fn has_saved_folder(&self, conn: &Connection, id: &str) -> Result<bool, rusqlite::Error> {
        match owner_of(conn, PROJECT_OWNER, id)? {
            Some(workspace_id) => self.has_workspace(conn, &workspace_id),
            None => Ok(false),
        }
    }
}

fn keep_reached<T>(
    rows: &mut Vec<T>,
    is_reached: impl Fn(&T) -> Result<bool, rusqlite::Error>,
) -> Result<(), rusqlite::Error> {
    let mut kept = Vec::with_capacity(rows.len());
    for row in std::mem::take(rows) {
        if is_reached(&row)? {
            kept.push(row);
        }
    }
    *rows = kept;
    Ok(())
}

fn leave_out_unreached(
    conn: &Connection,
    bundle: &mut ConfigBundle,
    landed: &HashSet<String>,
) -> Result<(), rusqlite::Error> {
    let reach = Reach {
        workspaces: bundle
            .workspaces
            .iter()
            .map(|workspace| workspace.id.clone())
            .collect(),
    };
    let has_folder = |id: &str| -> Result<bool, rusqlite::Error> {
        Ok(landed.contains(id) || reach.has_saved_folder(conn, id)?)
    };
    keep_reached(&mut bundle.skills, |skill| {
        reach.has_workspace(conn, &skill.workspace_id)
    })?;
    keep_reached(&mut bundle.phase_templates, |workflow| {
        reach.has_workspace(conn, &workflow.workspace_id)
    })?;
    keep_reached(&mut bundle.permission_rules, |rule| {
        match &rule.workspace_id {
            Some(id) => reach.has_workspace(conn, id),
            None => Ok(true),
        }
    })?;
    keep_reached(&mut bundle.scripts, |script| has_folder(&script.project_id))?;
    keep_reached(&mut bundle.tool_bindings, |binding| {
        let is_folder_there = match &binding.project_id {
            Some(id) => has_folder(id)?,
            None => true,
        };
        Ok(is_folder_there && reach.has_workspace(conn, &binding.workspace_id)?)
    })
}

fn give_own_ids(conn: &Connection, bundle: &mut ConfigBundle) -> Result<(), rusqlite::Error> {
    for skill in &mut bundle.skills {
        skill.id = id_for(conn, SKILL_OWNER, &skill.id, &skill.workspace_id)?;
    }
    let mut workflows: HashMap<String, String> = HashMap::new();
    for workflow in &mut bundle.phase_templates {
        let id = id_for(conn, WORKFLOW_OWNER, &workflow.id, &workflow.workspace_id)?;
        workflows.insert(std::mem::replace(&mut workflow.id, id.clone()), id);
        for step in &mut workflow.steps {
            step.workflow_id = workflow.id.clone();
            step.id = id_for(conn, STEP_OWNER, &step.id, &workflow.id)?;
        }
    }
    for workflow in &mut bundle.phase_templates {
        let Some(next) = workflow.then_suggest_id.take() else {
            continue;
        };
        workflow.then_suggest_id = match workflows.get(&next) {
            Some(id) => Some(id.clone()),
            None => {
                let owner = owner_of(conn, WORKFLOW_OWNER, &next)?;
                owner
                    .is_none_or(|owner| owner == workflow.workspace_id)
                    .then_some(next)
            }
        };
    }
    for rule in &mut bundle.permission_rules {
        let owner = rule.workspace_id.as_deref().unwrap_or_default();
        rule.id = id_for(conn, RULE_OWNER, &rule.id, owner)?;
    }
    for script in &mut bundle.scripts {
        script.id = id_for(conn, SCRIPT_OWNER, &script.id, &script.project_id)?;
    }
    Ok(())
}

fn rename(id: &mut Option<String>, renamed: &HashMap<String, String>) {
    let next = id.as_ref().and_then(|held| renamed.get(held)).cloned();
    if next.is_some() {
        *id = next;
    }
}

fn leave_out_taken_names(
    conn: &Connection,
    bundle: &mut ConfigBundle,
) -> Result<(), rusqlite::Error> {
    let mut skill_of = conn.prepare(
        "SELECT id FROM skills WHERE workspace_id = ?1 AND name = ?2 AND id <> ?3 LIMIT 1",
    )?;
    let mut skills = Vec::new();
    for skill in std::mem::take(&mut bundle.skills) {
        if !skill_of.exists([&skill.workspace_id, &skill.name, &skill.id])? {
            skills.push(skill);
        }
    }
    bundle.skills = skills;

    let mut preset_of = conn.prepare(
        "SELECT id FROM workflows
         WHERE workspace_id = ?1 AND name = ?2 AND id <> ?3
           AND deleted_at IS NULL AND is_preset = 1
         LIMIT 1",
    )?;
    let mut present: HashMap<String, String> = HashMap::new();
    let mut workflows = Vec::new();
    for workflow in std::mem::take(&mut bundle.phase_templates) {
        let taken: Option<String> = match workflow.is_preset {
            true => preset_of
                .query_row(
                    [&workflow.workspace_id, &workflow.name, &workflow.id],
                    |row| row.get(0),
                )
                .optional()?,
            false => None,
        };
        match taken {
            Some(id) => {
                present.insert(workflow.id, id);
            }
            None => workflows.push(workflow),
        }
    }
    for workflow in &mut workflows {
        rename(&mut workflow.then_suggest_id, &present);
    }
    bundle.phase_templates = workflows;
    Ok(())
}

pub(super) fn settle_rows(
    conn: &Connection,
    bundle: &mut ConfigBundle,
    landed: &HashSet<String>,
) -> Result<(), rusqlite::Error> {
    leave_out_unreached(conn, bundle, landed)?;
    give_own_ids(conn, bundle)?;
    leave_out_taken_names(conn, bundle)
}

#[cfg(test)]
mod tests;
