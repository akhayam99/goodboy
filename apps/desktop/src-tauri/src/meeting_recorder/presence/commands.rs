use tauri::State;

use super::{PresenceService, PresenceSnapshot};

#[tauri::command(async)]
pub(crate) fn call_presence_snapshot(service: State<'_, PresenceService>) -> PresenceSnapshot {
    service.snapshot()
}

#[tauri::command(async)]
pub(crate) fn call_presence_watch(
    service: State<'_, PresenceService>,
    is_watching: bool,
) -> PresenceSnapshot {
    service.watch(is_watching)
}

#[tauri::command(async)]
pub(crate) fn call_presence_expect(service: State<'_, PresenceService>, apps: Option<Vec<String>>) {
    service.expect(apps);
}
