use std::time::Duration;

use tokio::time::{sleep, Instant};

use super::account::Deps;

const A_SLEEP: Duration = Duration::from_secs(30);

pub(crate) struct Sleeper {
    since: Instant,
    wall: i64,
}

impl Sleeper {
    pub(crate) fn new(wall: i64) -> Self {
        Self {
            since: Instant::now(),
            wall,
        }
    }

    fn has_slept(&self, wall: i64) -> bool {
        let passed = u64::try_from(wall.saturating_sub(self.wall)).unwrap_or_default();
        Duration::from_millis(passed).saturating_sub(self.since.elapsed()) >= A_SLEEP
    }

    pub(crate) async fn woken(&self, deps: &Deps, every: Duration) {
        while !self.has_slept((deps.wall)()) {
            sleep(every).await;
        }
    }
}
