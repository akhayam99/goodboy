use super::error::WorktreeError;
use crate::worktree_writer::{
    acquire_lease, cancel_lease, emit_lease_event, release_lease, RunLeaseGuard,
    WriterLeaseRegistry,
};
use serde::Serialize;
use tauri::AppHandle;

#[derive(Debug, PartialEq, Eq, Serialize)]
#[serde(tag = "kind", rename_all = "camelCase")]
pub enum PersonWrite<T> {
    Done { outcome: T },
    Busy { holder: Option<String> },
}

pub(super) fn write_alone<T>(
    registry: &WriterLeaseRegistry,
    path: &str,
    holder: &str,
    agent_in: impl FnOnce() -> Option<String>,
    run: impl FnOnce() -> Result<T, WorktreeError>,
) -> Result<PersonWrite<T>, WorktreeError> {
    let lease = acquire_lease(registry, path, holder, None);
    let Some(token) = lease.token.as_deref().filter(|_| lease.is_granted) else {
        cancel_lease(registry, path, holder);
        return Ok(PersonWrite::Busy {
            holder: lease.holder.or_else(|| lease.waiting.first().cloned()),
        });
    };
    let run_id = format!("{holder}-{}", crate::util::now_nanos());
    let guard = RunLeaseGuard::bind(registry, path, holder, token, &run_id, |_| {});
    if guard.is_none() {
        return Ok(PersonWrite::Busy { holder: None });
    }
    if let Some(agent) = agent_in() {
        release_lease(registry, path, holder, Some(token));
        return Ok(PersonWrite::Busy {
            holder: Some(agent),
        });
    }
    let outcome = run();
    release_lease(registry, path, holder, Some(token));
    Ok(PersonWrite::Done { outcome: outcome? })
}

pub(super) async fn write_in_background<T: Send + 'static>(
    app: AppHandle,
    registry: WriterLeaseRegistry,
    path: String,
    holder: &'static str,
    run: impl FnOnce() -> Result<T, WorktreeError> + Send + 'static,
) -> Result<PersonWrite<T>, WorktreeError> {
    tauri::async_runtime::spawn_blocking(move || {
        let agent_in = || crate::turn::folder_writer(&app, &path);
        let written = write_alone(&registry, &path, holder, agent_in, run);
        if !matches!(written, Ok(PersonWrite::Busy { .. })) {
            emit_lease_event(&app, &path, holder, "released");
        }
        written
    })
    .await
    .map_err(|error| WorktreeError::Io(std::io::Error::other(error.to_string())))?
}

#[cfg(test)]
mod tests;
