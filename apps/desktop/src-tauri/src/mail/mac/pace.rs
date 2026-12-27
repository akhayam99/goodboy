use std::time::{Duration, Instant};

const MOST: usize = 25;
const ONE_SCRIPT: Duration = Duration::from_millis(1_200);
const EASY: Duration = Duration::from_millis(300);
const FIRST_REST: Duration = Duration::from_secs(10);
const LONGEST_REST: Duration = Duration::from_secs(60);

pub(crate) struct Taken {
    pub mails: usize,
    pub time: Duration,
    pub is_slow: bool,
}

pub(crate) struct Pace {
    most: usize,
    rest: Duration,
    until: Option<Instant>,
}

impl Default for Pace {
    fn default() -> Self {
        Self {
            most: MOST,
            rest: Duration::ZERO,
            until: None,
        }
    }
}

impl Pace {
    pub(crate) fn most(&self) -> usize {
        self.most
    }

    pub(crate) fn wait(&self, now: Instant) -> Duration {
        self.until
            .map_or(Duration::ZERO, |until| until.saturating_duration_since(now))
    }

    pub(crate) fn follow(&mut self, taken: &Taken, now: Instant) {
        if taken.is_slow {
            self.most = 1;
            self.rest = (self.rest * 2).clamp(FIRST_REST, LONGEST_REST);
            self.until = Some(now + self.rest);
            return;
        }
        let count = u32::try_from(taken.mails.max(1)).unwrap_or(u32::MAX);
        let each = (taken.time / count).max(Duration::from_millis(1));
        let fitting = usize::try_from(ONE_SCRIPT.as_millis() / each.as_millis()).unwrap_or(MOST);
        self.most = fitting.min(self.most * 2).clamp(1, MOST);
        self.rest = Duration::ZERO;
        self.until = (each > EASY).then(|| now + (taken.time * 2).min(FIRST_REST));
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn taken(mails: usize, millis: u64, is_slow: bool) -> Taken {
        Taken {
            mails,
            time: Duration::from_millis(millis),
            is_slow,
        }
    }

    #[test]
    fn quick_mails_keep_the_pace_and_ask_for_no_rest() {
        let mut pace = Pace::default();
        let now = Instant::now();
        pace.follow(&taken(25, 1_150, false), now);
        assert_eq!((pace.most(), pace.wait(now)), (25, Duration::ZERO));
        pace.follow(&taken(10, 1_000, false), now);
        assert_eq!((pace.most(), pace.wait(now)), (12, Duration::ZERO));
        pace.follow(&taken(2, 1_600, false), now);
        assert_eq!(
            (pace.most(), pace.wait(now)),
            (1, Duration::from_millis(3_200))
        );
    }

    #[test]
    fn a_slow_mail_brings_one_mail_at_a_time_and_a_growing_rest() {
        let mut pace = Pace::default();
        let now = Instant::now();
        for seconds in [10, 20, 40, 60, 60] {
            pace.follow(&taken(3, 4_000, true), now);
            assert_eq!(
                (pace.most(), pace.wait(now)),
                (1, Duration::from_secs(seconds))
            );
        }
        for most in [2, 4, 8, 16, 25] {
            pace.follow(&taken(1, 10, false), now);
            assert_eq!((pace.most(), pace.wait(now)), (most, Duration::ZERO));
        }
    }
}
