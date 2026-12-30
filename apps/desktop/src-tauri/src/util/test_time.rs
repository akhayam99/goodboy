use std::time::Duration;

const SLOWER_ON_THE_RUNNER: u32 = 4;
const SLOWER_TO_REFUSE_ON_WINDOWS: u32 = 12;

pub(crate) fn at_most(here: Duration) -> Duration {
    if cfg!(windows) && std::env::var_os("CI").is_some() {
        return here * SLOWER_ON_THE_RUNNER;
    }
    here
}

pub(crate) const fn on_a_socket(here: Duration) -> Duration {
    if cfg!(windows) {
        return here.saturating_mul(SLOWER_TO_REFUSE_ON_WINDOWS);
    }
    here
}
