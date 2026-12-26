use std::collections::HashMap;
use std::path::{Path, PathBuf};
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};

use crate::util::lock_or_recover;
use crate::worktree_writer::{lease_status, WriterLeaseRegistry};

const PERSON_HOLDERS: [&str; 2] = ["person-", "accept:"];
const POLL: Duration = Duration::from_millis(50);

#[derive(Debug, Clone)]
struct FolderRun {
    agent_id: Option<String>,
    folders: Vec<PathBuf>,
}

#[derive(Default, Clone)]
pub struct FolderRuns(Arc<Mutex<HashMap<String, FolderRun>>>);

pub fn folder_root(path: &str) -> PathBuf {
    let own = std::fs::canonicalize(path).unwrap_or_else(|_| PathBuf::from(path));
    let root = own
        .ancestors()
        .find(|folder| folder.join(".git").exists())
        .map(Path::to_path_buf);
    root.unwrap_or(own)
}

impl FolderRuns {
    pub fn hold(&self, run_id: &str, agent_id: Option<&str>, folders: &[&str]) {
        lock_or_recover(&self.0).insert(
            run_id.to_string(),
            FolderRun {
                agent_id: agent_id.map(str::to_string),
                folders: folders.iter().map(|folder| folder_root(folder)).collect(),
            },
        );
    }

    pub fn writer_in(&self, folder: &str, is_live: impl Fn(&str) -> bool) -> Option<String> {
        let root = folder_root(folder);
        let mut runs = lock_or_recover(&self.0);
        runs.retain(|run_id, _| is_live(run_id));
        runs.iter()
            .find(|(_, run)| run.folders.contains(&root))
            .map(|(run_id, run)| run.agent_id.clone().unwrap_or_else(|| run_id.clone()))
    }
}

fn is_person_at_work(leases: &WriterLeaseRegistry, folder: &str) -> bool {
    let status = lease_status(leases, folder);
    !status.has_exited
        && status
            .holder
            .is_some_and(|holder| PERSON_HOLDERS.iter().any(|kind| holder.starts_with(kind)))
}

pub fn wait_for_person(leases: &WriterLeaseRegistry, folders: &[&str], limit: Duration) -> bool {
    let started = Instant::now();
    while folders
        .iter()
        .any(|folder| is_person_at_work(leases, folder))
    {
        if started.elapsed() >= limit {
            return false;
        }
        std::thread::sleep(POLL);
    }
    true
}

#[cfg(test)]
mod tests;
