use std::sync::atomic::{AtomicU64, AtomicUsize, Ordering};
use std::sync::{Arc, LazyLock};
use std::time::Duration;

use tokio::sync::{Mutex, OwnedMutexGuard};
use tokio::time::{sleep, timeout};

use crate::mail::error::MailError;

const PRESS_WAIT: Duration = Duration::from_secs(60);
const LET_BY: Duration = Duration::from_millis(50);

static TURN: LazyLock<Arc<Mutex<()>>> = LazyLock::new(Arc::default);
static PRESSED: AtomicUsize = AtomicUsize::new(0);

#[derive(Clone, Default)]
pub(crate) struct MacLine {
    is_press: bool,
    spent: Arc<AtomicU64>,
}

struct Pressed;

impl Pressed {
    fn new() -> Self {
        PRESSED.fetch_add(1, Ordering::SeqCst);
        Self
    }
}

impl Drop for Pressed {
    fn drop(&mut self) {
        PRESSED.fetch_sub(1, Ordering::SeqCst);
    }
}

impl MacLine {
    pub(crate) fn press() -> Self {
        Self {
            is_press: true,
            ..Self::default()
        }
    }

    pub(crate) fn add(&self, time: Duration) {
        let time = u64::try_from(time.as_millis()).unwrap_or(u64::MAX);
        self.spent.fetch_add(time, Ordering::SeqCst);
    }

    pub(crate) fn spent(&self) -> Duration {
        Duration::from_millis(self.spent.load(Ordering::SeqCst))
    }

    pub(crate) async fn turn(&self) -> Result<OwnedMutexGuard<()>, MailError> {
        if self.is_press {
            let _pressed = Pressed::new();
            return timeout(PRESS_WAIT, TURN.clone().lock_owned())
                .await
                .map_err(|_| MailError::Timeout("Mail".to_string()));
        }
        loop {
            if PRESSED.load(Ordering::SeqCst) == 0 {
                let turn = TURN.clone().lock_owned().await;
                if PRESSED.load(Ordering::SeqCst) == 0 {
                    return Ok(turn);
                }
            }
            sleep(LET_BY).await;
        }
    }
}
