use crate::config_export::bundle::{ConfigBundle, ProjectBundle};
use crate::config_export::convert::{normalized_root_path, workspace_projects};
use rusqlite::{Connection, OptionalExtension};
use std::collections::{HashMap, HashSet};

pub(super) type WorkspaceTargets = HashMap<String, Option<String>>;

pub(super) struct RetargetParams<'a> {
    pub conn: &'a Connection,
    pub targets: &'a WorkspaceTargets,
    pub resolved_project_paths: &'a HashMap<String, String>,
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

fn known_folders(conn: &Connection) -> Result<HashSet<String>, rusqlite::Error> {
    conn.prepare("SELECT root_path FROM projects")?
        .query_map([], |row| row.get::<_, String>(0))?
        .map(|path| path.map(|path| normalized_root_path(&path)))
        .collect()
}

#[derive(Default)]
struct ProjectMoves {
    renamed: HashMap<String, String>,
    left_out: HashSet<String>,
}

fn copy_projects(
    ids: &Ids<'_>,
    bundle: &mut ConfigBundle,
    copied: &HashSet<String>,
    resolved_project_paths: &HashMap<String, String>,
) -> Result<ProjectMoves, rusqlite::Error> {
    let folders = known_folders(ids.conn)?;
    let mut moves = ProjectMoves::default();
    for workspace in &mut bundle.workspaces {
        if !copied.contains(&workspace.id) {
            continue;
        }
        let mut kept: Vec<ProjectBundle> = Vec::new();
        for mut project in workspace_projects(workspace) {
            project.root_path = project
                .root_path
                .or_else(|| resolved_project_paths.get(&project.id).cloned());
            let is_known = project
                .root_path
                .as_deref()
                .is_some_and(|path| folders.contains(&normalized_root_path(path)));
            if is_known {
                moves.left_out.insert(project.id);
                continue;
            }
            let id = ids.free("projects", &project.id)?;
            moves.renamed.insert(project.id, id.clone());
            project.id = id;
            kept.push(project);
        }
        workspace.projects = kept;
        workspace.root_path = None;
    }
    Ok(moves)
}

fn copy_owned_rows(
    ids: &Ids<'_>,
    bundle: &mut ConfigBundle,
    copied: &HashSet<String>,
    projects: &ProjectMoves,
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
    bundle
        .scripts
        .retain(|script| !projects.left_out.contains(&script.project_id));
    for script in &mut bundle.scripts {
        if let Some(project_id) = projects.renamed.get(&script.project_id) {
            script.project_id = project_id.clone();
            script.id = ids.free("project_scripts", &script.id)?;
        }
    }
    bundle.tool_bindings.retain(|binding| {
        binding
            .project_id
            .as_ref()
            .is_none_or(|id| !projects.left_out.contains(id))
    });
    for binding in &mut bundle.tool_bindings {
        rename(&mut binding.project_id, &projects.renamed);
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
    RetargetParams {
        conn,
        targets,
        resolved_project_paths,
    }: RetargetParams<'_>,
) -> Result<(), rusqlite::Error> {
    let ids = Ids { conn };
    let moves = moves_of(&ids, bundle, targets)?;
    if !moves.copied.is_empty() {
        let projects = copy_projects(&ids, bundle, &moves.copied, resolved_project_paths)?;
        copy_owned_rows(&ids, bundle, &moves.copied, &projects)?;
    }
    move_workspaces(bundle, &moves);
    leave_out_taken_names(conn, bundle)
}

#[cfg(test)]
mod tests;
