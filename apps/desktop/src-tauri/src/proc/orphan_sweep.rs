use std::sync::OnceLock;

use tauri::{AppHandle, Emitter};
use tokio::sync::watch;

struct Sweep {
    ended: watch::Sender<bool>,
}

impl Sweep {
    fn new() -> Self {
        Self {
            ended: watch::channel(false).0,
        }
    }

    fn end(&self) {
        self.ended.send_replace(true);
    }

    async fn wait(&self) {
        let mut ended = self.ended.subscribe();
        let _ = ended.wait_for(|has_ended| *has_ended).await;
    }
}

struct EndOnDrop<'a>(&'a Sweep);

impl Drop for EndOnDrop<'_> {
    fn drop(&mut self) {
        self.0.end();
    }
}

fn startup_sweep() -> &'static Sweep {
    static SWEEP: OnceLock<Sweep> = OnceLock::new();
    SWEEP.get_or_init(Sweep::new)
}

pub(crate) fn start(app: AppHandle) {
    std::thread::spawn(move || {
        let _end = EndOnDrop(startup_sweep());
        let count = super::reap::sweep_orphans();
        if count == 0 {
            return;
        }
        log::info!("[reap] startup sweep stopped {count} orphaned processes");
        let _ = app.emit("orphans-swept", serde_json::json!({ "count": count }));
    });
}

#[cfg(test)]
pub(crate) fn end_at_once() {
    startup_sweep().end();
}

pub(crate) async fn wait() {
    startup_sweep().wait().await;
}

#[tauri::command]
pub async fn orphans_sweep_wait() -> Result<(), String> {
    wait().await;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::time::Duration;
    use tokio::time::timeout;

    #[tokio::test]
    async fn the_wait_ends_with_the_sweep_and_is_over_for_good() {
        let sweep = Sweep::new();
        assert!(timeout(Duration::from_millis(20), sweep.wait())
            .await
            .is_err());

        sweep.end();

        let long = Duration::from_secs(5);
        assert!(timeout(long, sweep.wait()).await.is_ok());
        assert!(timeout(long, sweep.wait()).await.is_ok());
    }

    #[test]
    fn a_sweep_that_breaks_ends_too() {
        let sweep = Sweep::new();
        let broken = std::panic::catch_unwind(std::panic::AssertUnwindSafe(|| {
            let _end = EndOnDrop(&sweep);
            panic!("the sweep broke");
        }));

        assert!(broken.is_err());
        assert!(*sweep.ended.borrow());
    }
}
