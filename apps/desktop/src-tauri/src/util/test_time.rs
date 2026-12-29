use std::time::Duration;

const SLOWER_ON_THE_RUNNER: u32 = 4;

pub(crate) fn at_most(here: Duration) -> Duration {
    if cfg!(windows) && std::env::var_os("CI").is_some() {
        return here * SLOWER_ON_THE_RUNNER;
    }
    here
}
