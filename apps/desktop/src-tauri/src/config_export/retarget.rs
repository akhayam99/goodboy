use crate::config_export::bundle::ConfigBundle;
use crate::config_export::folders::{follow_folders, plan_folders, PlannedFolder};
use crate::config_export::rows::{fresh_id, settle_rows};
use rusqlite::Connection;
use std::collections::HashMap;

pub(super) type WorkspaceTargets = HashMap<String, Option<String>>;

pub(super) struct FitRequest<'a> {
    pub conn: &'a Connection,
    pub targets: &'a WorkspaceTargets,
    pub resolved_project_paths: &'a HashMap<String, String>,
}

fn moves_of(
    conn: &Connection,
    bundle: &ConfigBundle,
    targets: &WorkspaceTargets,
) -> Result<HashMap<String, String>, rusqlite::Error> {
    let mut moves = HashMap::new();
    let mut taken = conn.prepare("SELECT 1 FROM workspaces WHERE id = ?1")?;
    for (id, target) in targets {
        if let Some(target) = target {
            moves.insert(id.clone(), target.clone());
            continue;
        }
        let is_bundled = bundle
            .workspaces
            .iter()
            .any(|workspace| workspace.id == *id);
        if is_bundled && taken.exists([id])? {
            moves.insert(id.clone(), fresh_id(conn)?);
        }
    }
    Ok(moves)
}

fn move_workspaces(bundle: &mut ConfigBundle, moves: &HashMap<String, String>) {
    let follow = |id: &mut String| {
        if let Some(target) = moves.get(id) {
            *id = target.clone();
        }
    };
    for workspace in &mut bundle.workspaces {
        follow(&mut workspace.id);
    }
    for skill in &mut bundle.skills {
        follow(&mut skill.workspace_id);
    }
    for workflow in &mut bundle.phase_templates {
        follow(&mut workflow.workspace_id);
    }
    for id in bundle
        .permission_rules
        .iter_mut()
        .filter_map(|rule| rule.workspace_id.as_mut())
    {
        follow(id);
    }
    for binding in &mut bundle.tool_bindings {
        follow(&mut binding.workspace_id);
    }
}

pub(super) fn fit_bundle(
    bundle: &mut ConfigBundle,
    FitRequest {
        conn,
        targets,
        resolved_project_paths,
    }: FitRequest<'_>,
) -> Result<Vec<PlannedFolder>, rusqlite::Error> {
    let moves = moves_of(conn, bundle, targets)?;
    move_workspaces(bundle, &moves);
    let folders = plan_folders(conn, bundle, resolved_project_paths)?;
    let landed = follow_folders(bundle, &folders);
    settle_rows(conn, bundle, &landed)?;
    Ok(folders)
}

#[cfg(test)]
mod tests;
