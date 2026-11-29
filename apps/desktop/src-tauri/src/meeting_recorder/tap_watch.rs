pub(crate) const SUSTAINED_ZERO_MS: i64 = 60_000;
pub(crate) const PROBE_WAIT_MS: i64 = 3_000;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(crate) enum Verdict {
    Waiting,
    Heard,
    Probe,
    Denied,
}

#[derive(Debug, Clone, Copy)]
pub(crate) struct Look {
    pub now_ms: i64,
    pub is_output_running: bool,
    pub has_signal: bool,
}

#[derive(Debug, Default)]
pub(crate) struct TapWatch {
    is_heard: bool,
    zero_since_ms: Option<i64>,
    probed_at_ms: Option<i64>,
}

impl TapWatch {
    pub(crate) fn new() -> Self {
        TapWatch::default()
    }

    pub(crate) fn forget_zeros(&mut self) {
        self.zero_since_ms = None;
    }

    pub(crate) fn look(&mut self, look: Look) -> Verdict {
        if look.has_signal {
            self.is_heard = true;
        }
        if self.is_heard {
            self.zero_since_ms = None;
            return Verdict::Heard;
        }
        if !look.is_output_running {
            self.zero_since_ms = None;
            return Verdict::Waiting;
        }
        let since = *self.zero_since_ms.get_or_insert(look.now_ms);
        if let Some(probed_at) = self.probed_at_ms {
            return match look.now_ms - probed_at >= PROBE_WAIT_MS {
                true => Verdict::Denied,
                false => Verdict::Waiting,
            };
        }
        if look.now_ms - since >= SUSTAINED_ZERO_MS {
            self.probed_at_ms = Some(look.now_ms);
            return Verdict::Probe;
        }
        Verdict::Waiting
    }
}

#[cfg(test)]
mod tests {
    use super::{Look, TapWatch, Verdict, PROBE_WAIT_MS, SUSTAINED_ZERO_MS};

    fn zeros(now_ms: i64, is_output_running: bool) -> Look {
        Look {
            now_ms,
            is_output_running,
            has_signal: false,
        }
    }

    fn signal(now_ms: i64) -> Look {
        Look {
            now_ms,
            is_output_running: true,
            has_signal: true,
        }
    }

    #[test]
    fn silence_while_nothing_plays_is_waiting_forever() {
        let mut watch = TapWatch::new();
        for minute in 0..30 {
            assert_eq!(watch.look(zeros(minute * 60_000, false)), Verdict::Waiting);
        }
    }

    #[test]
    fn zeros_while_output_runs_are_waiting_until_sixty_seconds() {
        let mut watch = TapWatch::new();
        assert_eq!(watch.look(zeros(0, true)), Verdict::Waiting);
        assert_eq!(
            watch.look(zeros(SUSTAINED_ZERO_MS - 1, true)),
            Verdict::Waiting
        );
    }

    #[test]
    fn sustained_zeros_with_output_running_ask_for_one_test_sound() {
        let mut watch = TapWatch::new();
        let _ = watch.look(zeros(0, true));
        assert_eq!(watch.look(zeros(SUSTAINED_ZERO_MS, true)), Verdict::Probe);
        assert_eq!(
            watch.look(zeros(SUSTAINED_ZERO_MS + 1_000, true)),
            Verdict::Waiting
        );
    }

    #[test]
    fn zeros_after_the_test_sound_mean_denied() {
        let mut watch = TapWatch::new();
        let _ = watch.look(zeros(0, true));
        let _ = watch.look(zeros(SUSTAINED_ZERO_MS, true));
        assert_eq!(
            watch.look(zeros(SUSTAINED_ZERO_MS + PROBE_WAIT_MS, true)),
            Verdict::Denied
        );
    }

    #[test]
    fn a_signal_after_the_test_sound_clears_the_doubt_for_good() {
        let mut watch = TapWatch::new();
        let _ = watch.look(zeros(0, true));
        let _ = watch.look(zeros(SUSTAINED_ZERO_MS, true));
        assert_eq!(watch.look(signal(SUSTAINED_ZERO_MS + 500)), Verdict::Heard);
        assert_eq!(
            watch.look(zeros(SUSTAINED_ZERO_MS + 10 * PROBE_WAIT_MS, true)),
            Verdict::Heard
        );
    }

    #[test]
    fn the_output_stopping_resets_the_zero_run() {
        let mut watch = TapWatch::new();
        let _ = watch.look(zeros(0, true));
        let _ = watch.look(zeros(50_000, false));
        assert_eq!(watch.look(zeros(70_000, true)), Verdict::Waiting);
        assert_eq!(
            watch.look(zeros(70_000 + SUSTAINED_ZERO_MS, true)),
            Verdict::Probe
        );
    }

    #[test]
    fn a_quiet_spell_after_speech_is_never_an_error() {
        let mut watch = TapWatch::new();
        assert_eq!(watch.look(signal(1_000)), Verdict::Heard);
        for step in 1..20 {
            assert_eq!(
                watch.look(zeros(1_000 + step * SUSTAINED_ZERO_MS, true)),
                Verdict::Heard
            );
        }
    }

    #[test]
    fn forgetting_zeros_restarts_the_sixty_seconds() {
        let mut watch = TapWatch::new();
        let _ = watch.look(zeros(0, true));
        watch.forget_zeros();
        assert_eq!(watch.look(zeros(SUSTAINED_ZERO_MS, true)), Verdict::Waiting);
    }
}
