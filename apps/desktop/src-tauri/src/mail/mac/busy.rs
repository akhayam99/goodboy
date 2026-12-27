use std::time::{Duration, Instant};

const RESTS: [Duration; 4] = [
    Duration::from_secs(30),
    Duration::from_secs(60),
    Duration::from_secs(2 * 60),
    Duration::from_secs(5 * 60),
];
const CALM: Duration = Duration::from_secs(10 * 60);

#[derive(Default)]
pub(crate) struct Busy {
    times: usize,
    last: Option<Instant>,
    until: Option<Instant>,
}

impl Busy {
    pub(crate) fn ran_out(&mut self, now: Instant) {
        let is_calm = self
            .last
            .is_some_and(|last| now.saturating_duration_since(last) >= CALM);
        if is_calm {
            self.times = 0;
        }
        self.until = Some(now + RESTS[self.times.min(RESTS.len() - 1)]);
        self.last = Some(now);
        self.times += 1;
    }

    pub(crate) fn answered(&mut self) {
        self.until = None;
    }

    pub(crate) fn is_set(&self) -> bool {
        self.until.is_some()
    }

    pub(crate) fn wait(&self, now: Instant) -> Option<Duration> {
        self.until.map(|until| until.saturating_duration_since(now))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn each_time_out_asks_for_a_longer_rest_until_mail_is_calm() {
        let mut busy = Busy::default();
        let mut now = Instant::now();
        assert_eq!(busy.wait(now), None);
        for seconds in [30, 60, 120, 300, 300] {
            busy.ran_out(now);
            assert_eq!(busy.wait(now), Some(Duration::from_secs(seconds)));
            now += Duration::from_secs(seconds);
            assert_eq!(busy.wait(now), Some(Duration::ZERO));
            busy.answered();
            assert_eq!(busy.wait(now), None);
        }
        busy.ran_out(now + CALM);
        assert_eq!(busy.wait(now + CALM), Some(RESTS[0]));
    }
}
