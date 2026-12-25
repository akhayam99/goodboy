mod http;
pub(crate) mod manager;
pub(crate) mod queue;

use std::path::{Path, PathBuf};
use std::sync::Arc;
use std::time::Duration;

use crate::meeting_recorder::download::{DownloadError, Fetched, ModelSource};
use manager::{DiskProbe, ModelEvents, ModelManager, ModelParams, Pause, Plan, Wording};

const MODELS_DIR: &str = "models";

struct StorageDisk;

impl DiskProbe for StorageDisk {
    fn free_bytes(&self, dir: &Path) -> Option<u64> {
        crate::storage::disk_free_blocking(dir).free_bytes
    }
}

struct Sleep;

impl Pause for Sleep {
    fn wait(&self, delay: Duration) {
        std::thread::sleep(delay);
    }
}

struct NoSource;

impl ModelSource for NoSource {
    fn fetch(&self, _url: &str, _from: u64) -> Result<Fetched, DownloadError> {
        Err(DownloadError::Network(
            "no model source is available".to_string(),
        ))
    }
}

struct Place {
    dir: PathBuf,
    source: Arc<dyn ModelSource>,
}

fn place_of(folder: &str) -> Result<Place, String> {
    let dir = crate::app_paths::data_dir()
        .map(|dir| dir.join(MODELS_DIR).join(folder))
        .map_err(|error| error.to_string())?;
    let source = http::HttpSource::new()?;
    Ok(Place {
        dir,
        source: Arc::new(source),
    })
}

fn unplaced(plan: Plan, message: String) -> Plan {
    let model = match plan {
        Plan::NotOffered { model, .. }
        | Plan::Unpublished { model }
        | Plan::Files { model, .. } => model,
    };
    Plan::NotOffered { model, message }
}

pub(crate) struct InstalledParams {
    pub folder: String,
    pub plan: Plan,
    pub wording: Wording,
    pub events: Arc<dyn ModelEvents>,
}

pub(crate) fn installed_manager(params: InstalledParams) -> ModelManager {
    let (place, plan) = match place_of(&params.folder) {
        Ok(place) => (place, params.plan),
        Err(message) => {
            log::warn!(
                "[local-model] unavailable folder={} reason={message}",
                params.folder
            );
            let place = Place {
                dir: PathBuf::new(),
                source: Arc::new(NoSource),
            };
            (place, unplaced(params.plan, message))
        }
    };
    ModelManager::new(ModelParams {
        dir: place.dir,
        plan,
        wording: params.wording,
        source: place.source,
        events: params.events,
        disk: Arc::new(StorageDisk),
        pause: Arc::new(Sleep),
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_plan_with_no_place_is_not_offered_and_keeps_its_model_name() {
        let plan = Plan::Files {
            model: "harborline".to_string(),
            specs: Vec::new(),
        };
        assert_eq!(
            unplaced(plan, "no data folder".to_string()),
            Plan::NotOffered {
                model: "harborline".to_string(),
                message: "no data folder".to_string()
            }
        );
    }
}
