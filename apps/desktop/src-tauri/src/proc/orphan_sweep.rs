use tauri::{AppHandle, Emitter};

pub(crate) fn start(app: AppHandle) {
    std::thread::spawn(move || {
        let count = super::reap::sweep_orphans();
        if count == 0 {
            return;
        }
        log::info!("[reap] startup sweep stopped {count} orphaned processes");
        let _ = app.emit("orphans-swept", serde_json::json!({ "count": count }));
    });
}

#[tauri::command]
pub async fn orphans_sweep_wait() -> Result<(), String> {
    Err("not built yet".to_string())
}
