use crate::config_export::bundle::ConfigBundle;
use crate::config_export::convert::workspace_projects;
use rusqlite::{Connection, OptionalExtension};
use std::collections::{HashMap, HashSet};

pub(super) type WorkspaceTargets = HashMap<String, Option<String>>;

pub(super) struct RetargetParams<'a> {
    pub conn: &'a Connection,
    pub targets: &'a WorkspaceTargets,
}

struct Ids<'a> {
    conn: &'a Connection,
}

impl Ids<'_> {
    fn is_taken(&self, table: &str, id: &str) -> Result<bool, rusqlite::Error> {
        self.conn
            .prepare(&format!("SELECT 1 FROM {table} WHERE id = ?1 LIMIT 1"))?
            .exists([id])
    }

    fn fresh(&self) -> Result<String, rusqlite::Error> {
        self.conn
            .query_row("SELECT lower(hex(randomblob(16)))", [], |row| row.get(0))
    }

    fn free(&self, table: &str, id: &str) -> Result<String, rusqlite::Error> {
        match self.is_taken(table, id)? {
            true => self.fresh(),
            false => Ok(id.to_string()),
        }
    }
}

struct Moves {
    workspaces: HashMap<String, String>,
    copied: HashSet<String>,
}

impl Moves {
    fn target_of(&self, workspace_id: &str) -> String {
        self.workspaces
            .get(workspace_id)
            .cloned()
            .unwrap_or_else(|| workspace_id.to_string())
    }
}

fn moves_of(
    ids: &Ids<'_>,
    bundle: &ConfigBundle,
    targets: &WorkspaceTargets,
) -> Result<Moves, rusqlite::Error> {
    let mut moves = Moves {
        workspaces: HashMap::new(),
        copied: HashSet::new(),
    };
    for (id, target) in targets {
        if let Some(target) = target {
            moves.workspaces.insert(id.clone(), target.clone());
            continue;
        }
        let is_bundled = bundle
            .workspaces
            .iter()
            .any(|workspace| workspace.id == *id);
        if is_bundled && ids.is_taken("workspaces", id)? {
            moves.workspaces.insert(id.clone(), ids.fresh()?);
            moves.copied.insert(id.clone());
        }
    }
    Ok(moves)
}

fn copy_owned_rows(
    ids: &Ids<'_>,
    bundle: &mut ConfigBundle,
    copied: &HashSet<String>,
) -> Result<(), rusqlite::Error> {
    for skill in &mut bundle.skills {
        if copied.contains(&skill.workspace_id) {
            skill.id = ids.free("skills", &skill.id)?;
        }
    }
    let mut workflows: HashMap<String, String> = HashMap::new();
    for workflow in &mut bundle.phase_templates {
        if !copied.contains(&workflow.workspace_id) {
            continue;
        }
        let id = ids.free("workflows", &workflow.id)?;
        workflows.insert(workflow.id.clone(), id.clone());
        workflow.id = id;
        for step in &mut workflow.steps {
            step.id = ids.free("steps", &step.id)?;
            step.workflow_id = workflow.id.clone();
        }
    }
    for workflow in &mut bundle.phase_templates {
        if copied.contains(&workflow.workspace_id) {
            rename(&mut workflow.then_suggest_id, &workflows);
        }
    }
    for rule in &mut bundle.permission_rules {
        if rule
            .workspace_id
            .as_ref()
            .is_some_and(|id| copied.contains(id))
        {
            rule.id = ids.free("permission_rules", &rule.id)?;
        }
    }
    let projects: HashSet<String> = bundle
        .workspaces
        .iter()
        .filter(|workspace| copied.contains(&workspace.id))
        .flat_map(workspace_projects)
        .map(|project| project.id)
        .collect();
    for script in &mut bundle.scripts {
        if projects.contains(&script.project_id) {
            script.id = ids.free("project_scripts", &script.id)?;
        }
    }
    Ok(())
}

fn rename(id: &mut Option<String>, renamed: &HashMap<String, String>) {
    let next = id.as_ref().and_then(|held| renamed.get(held)).cloned();
    if next.is_some() {
        *id = next;
    }
}

fn move_workspaces(bundle: &mut ConfigBundle, moves: &Moves) {
    for workspace in &mut bundle.workspaces {
        workspace.id = moves.target_of(&workspace.id);
    }
    for skill in &mut bundle.skills {
        skill.workspace_id = moves.target_of(&skill.workspace_id);
    }
    for workflow in &mut bundle.phase_templates {
        workflow.workspace_id = moves.target_of(&workflow.workspace_id);
    }
    for rule in &mut bundle.permission_rules {
        rename(&mut rule.workspace_id, &moves.workspaces);
    }
    for binding in &mut bundle.tool_bindings {
        binding.workspace_id = moves.target_of(&binding.workspace_id);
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

pub(super) fn retarget_bundle(
    bundle: &mut ConfigBundle,
    RetargetParams { conn, targets }: RetargetParams<'_>,
) -> Result<(), rusqlite::Error> {
    let ids = Ids { conn };
    let moves = moves_of(&ids, bundle, targets)?;
    if !moves.copied.is_empty() {
        copy_owned_rows(&ids, bundle, &moves.copied)?;
    }
    move_workspaces(bundle, &moves);
    leave_out_taken_names(conn, bundle)
}

#[cfg(test)]
mod tests;
