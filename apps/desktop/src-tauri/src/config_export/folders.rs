use crate::config_export::bundle::{ConfigBundle, ProjectBundle};
use crate::config_export::convert::{normalized_root_path, workspace_projects};
use crate::config_export::rows::{derived_id, fresh_id};
use rusqlite::Connection;
use serde::Serialize;
use std::collections::{HashMap, HashSet};
use std::path::Path;

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct FolderHolder {
    pub workspace_name: String,
    pub is_disconnected: bool,
    pub is_removed: bool,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub(super) enum FolderPlan {
    Add { id: String, root_path: String },
    Keep { id: String },
    Repoint { id: String, root_path: String },
    Held(FolderHolder),
    Missing { is_known: bool },
}

impl FolderPlan {
    pub(super) fn landed_id(&self) -> Option<&str> {
        match self {
            FolderPlan::Add { id, .. }
            | FolderPlan::Keep { id }
            | FolderPlan::Repoint { id, .. } => Some(id),
            FolderPlan::Held(_) | FolderPlan::Missing { .. } => None,
        }
    }

    fn is_left_out(&self) -> bool {
        matches!(
            self,
            FolderPlan::Held(_) | FolderPlan::Missing { is_known: false }
        )
    }
}

pub(super) struct PlannedFolder {
    pub workspace_id: String,
    pub project: ProjectBundle,
    pub plan: FolderPlan,
}

struct SavedFolder {
    id: String,
    root_path: String,
    workspace_id: String,
    holder: FolderHolder,
}

struct Claim {
    id: String,
    workspace_id: String,
    workspace_name: String,
}

struct Wanted<'a> {
    workspace_id: &'a str,
    project_id: &'a str,
    root_path: Option<&'a str>,
}

fn saved_folders(conn: &Connection) -> Result<Vec<SavedFolder>, rusqlite::Error> {
    conn.prepare(
        "SELECT p.id, p.root_path, p.workspace_id, w.name,
                w.disconnected_at IS NOT NULL OR w.deleted_at IS NOT NULL,
                p.disconnected_at IS NOT NULL
         FROM projects p JOIN workspaces w ON w.id = p.workspace_id",
    )?
    .query_map([], |row| {
        let is_disconnected = row.get(4)?;
        Ok(SavedFolder {
            id: row.get(0)?,
            root_path: row.get(1)?,
            workspace_id: row.get(2)?,
            holder: FolderHolder {
                workspace_name: row.get(3)?,
                is_disconnected,
                is_removed: !is_disconnected && row.get(5)?,
            },
        })
    })?
    .collect()
}

fn plan_of(
    conn: &Connection,
    saved: &[SavedFolder],
    wanted: &Wanted<'_>,
) -> Result<FolderPlan, rusqlite::Error> {
    let same_id = saved.iter().find(|folder| folder.id == wanted.project_id);
    let is_ours = |folder: &SavedFolder| folder.workspace_id == wanted.workspace_id;
    let Some(root_path) = wanted.root_path else {
        return Ok(match same_id {
            Some(folder) if !Path::new(&folder.root_path).is_dir() => FolderPlan::Missing {
                is_known: is_ours(folder),
            },
            Some(folder) if is_ours(folder) => FolderPlan::Keep {
                id: folder.id.clone(),
            },
            Some(folder) => FolderPlan::Held(folder.holder.clone()),
            None => FolderPlan::Missing { is_known: false },
        });
    };
    let target = normalized_root_path(root_path);
    let same_path = saved
        .iter()
        .find(|folder| normalized_root_path(&folder.root_path) == target);
    if let Some(folder) = same_path {
        return Ok(match is_ours(folder) {
            true => FolderPlan::Keep {
                id: folder.id.clone(),
            },
            false => FolderPlan::Held(folder.holder.clone()),
        });
    }
    Ok(match same_id {
        Some(folder) if is_ours(folder) && Path::new(&folder.root_path).is_dir() => {
            FolderPlan::Keep {
                id: folder.id.clone(),
            }
        }
        Some(folder) if is_ours(folder) => FolderPlan::Repoint {
            id: folder.id.clone(),
            root_path: root_path.to_string(),
        },
        Some(_) => {
            let derived = derived_id(wanted.project_id, wanted.workspace_id);
            let is_taken = saved.iter().any(|folder| folder.id == derived);
            FolderPlan::Add {
                id: match is_taken {
                    true => fresh_id(conn)?,
                    false => derived,
                },
                root_path: root_path.to_string(),
            }
        }
        None => FolderPlan::Add {
            id: wanted.project_id.to_string(),
            root_path: root_path.to_string(),
        },
    })
}

fn claimed_plan(claim: &Claim, workspace_id: &str) -> FolderPlan {
    if claim.workspace_id == workspace_id {
        return FolderPlan::Keep {
            id: claim.id.clone(),
        };
    }
    FolderPlan::Held(FolderHolder {
        workspace_name: claim.workspace_name.clone(),
        is_disconnected: false,
        is_removed: false,
    })
}

pub(super) fn plan_folders(
    conn: &Connection,
    bundle: &ConfigBundle,
    resolved_paths: &HashMap<String, String>,
) -> Result<Vec<PlannedFolder>, rusqlite::Error> {
    let saved = saved_folders(conn)?;
    let mut claims: HashMap<String, Claim> = HashMap::new();
    let mut planned = Vec::new();
    for workspace in &bundle.workspaces {
        for project in workspace_projects(workspace) {
            let root_path = project
                .root_path
                .clone()
                .or_else(|| resolved_paths.get(&project.id).cloned());
            let claim = root_path
                .as_deref()
                .and_then(|path| claims.get(&normalized_root_path(path)));
            let plan = match claim {
                Some(claim) => claimed_plan(claim, &workspace.id),
                None => plan_of(
                    conn,
                    &saved,
                    &Wanted {
                        workspace_id: &workspace.id,
                        project_id: &project.id,
                        root_path: root_path.as_deref(),
                    },
                )?,
            };
            if let (Some(id), Some(path)) = (plan.landed_id(), &root_path) {
                claims
                    .entry(normalized_root_path(path))
                    .or_insert_with(|| Claim {
                        id: id.to_string(),
                        workspace_id: workspace.id.clone(),
                        workspace_name: workspace.name.clone(),
                    });
            }
            planned.push(PlannedFolder {
                workspace_id: workspace.id.clone(),
                project,
                plan,
            });
        }
    }
    Ok(planned)
}

pub(super) fn follow_folders(
    bundle: &mut ConfigBundle,
    planned: &[PlannedFolder],
) -> HashSet<String> {
    let left_out: HashSet<&str> = planned
        .iter()
        .filter(|folder| folder.plan.is_left_out())
        .map(|folder| folder.project.id.as_str())
        .collect();
    let landed: HashMap<&str, &str> = planned
        .iter()
        .filter_map(|folder| Some((folder.project.id.as_str(), folder.plan.landed_id()?)))
        .collect();
    bundle
        .scripts
        .retain(|script| !left_out.contains(script.project_id.as_str()));
    for script in &mut bundle.scripts {
        if let Some(id) = landed.get(script.project_id.as_str()) {
            script.project_id = id.to_string();
        }
    }
    bundle.tool_bindings.retain(|binding| {
        binding
            .project_id
            .as_deref()
            .is_none_or(|id| !left_out.contains(id))
    });
    for binding in &mut bundle.tool_bindings {
        let next = binding.project_id.as_deref().and_then(|id| landed.get(id));
        if let Some(id) = next {
            binding.project_id = Some(id.to_string());
        }
    }
    landed.values().map(|id| id.to_string()).collect()
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct HeldFolder {
    pub name: String,
    pub holder: FolderHolder,
}

pub(super) fn held_folders(planned: &[PlannedFolder]) -> Vec<HeldFolder> {
    planned
        .iter()
        .filter_map(|folder| match &folder.plan {
            FolderPlan::Held(holder) => Some(HeldFolder {
                name: folder.project.name.clone(),
                holder: holder.clone(),
            }),
            _ => None,
        })
        .collect()
}

pub(super) fn missing_count(planned: &[PlannedFolder]) -> usize {
    planned
        .iter()
        .filter(|folder| folder.plan.landed_id().is_none())
        .count()
}

#[cfg(test)]
mod tests;
