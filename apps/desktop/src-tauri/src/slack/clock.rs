use std::future::Future;
use std::pin::Pin;
use std::sync::OnceLock;
use std::time::{Duration, Instant};

pub(crate) type Rest<'a> = Pin<Box<dyn Future<Output = ()> + Send + 'a>>;

pub(crate) trait Clock: Send + Sync {
    fn steady_ms(&self) -> i64;
    fn wall_ms(&self) -> i64;
    fn rest(&self, ms: u64) -> Rest<'_>;
}

pub(crate) struct MacClock;

fn first_look() -> Instant {
    static FIRST: OnceLock<Instant> = OnceLock::new();
    *FIRST.get_or_init(Instant::now)
}

impl Clock for MacClock {
    fn steady_ms(&self) -> i64 {
        i64::try_from(first_look().elapsed().as_millis()).unwrap_or(i64::MAX)
    }

    fn wall_ms(&self) -> i64 {
        crate::util::now_ms()
    }

    fn rest(&self, ms: u64) -> Rest<'_> {
        Box::pin(tokio::time::sleep(Duration::from_millis(ms)))
    }
}
