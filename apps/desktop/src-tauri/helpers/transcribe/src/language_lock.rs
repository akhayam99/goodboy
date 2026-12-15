pub const SURE_PROBABILITY: f32 = 0.8;
pub const AGREE_PROBABILITY: f32 = 0.5;
pub const AGREEING_WINDOWS: usize = 2;
pub const SWITCHING_WINDOWS: usize = 2;
pub const LOCK_SPEECH_MS: u64 = 6_000;

#[derive(Debug, Clone, PartialEq)]
pub struct Observation {
    pub language: Option<String>,
    pub probability: f32,
    pub speech_ms: u64,
    pub is_speech: bool,
}

#[derive(Debug, Default, Clone, PartialEq)]
pub struct LanguageLock {
    locked: Option<String>,
    streak: Option<(String, usize)>,
}

fn counts(observation: &Observation) -> Option<&str> {
    if !observation.is_speech || observation.speech_ms < LOCK_SPEECH_MS {
        return None;
    }
    observation.language.as_deref()
}

impl LanguageLock {
    pub fn language(&self) -> Option<&str> {
        self.locked.as_deref()
    }

    pub fn reset(&mut self) {
        self.locked = None;
        self.streak = None;
    }

    fn streak_of(&self, language: &str) -> usize {
        match &self.streak {
            Some((last, count)) if last == language => count + 1,
            _ => 1,
        }
    }

    pub fn observe(&mut self, observation: &Observation) {
        let Some(language) = counts(observation) else {
            return;
        };
        if self.locked.is_some() {
            self.observe_locked(language, observation.probability);
            return;
        }
        if observation.probability >= SURE_PROBABILITY {
            self.locked = Some(language.to_string());
            self.streak = None;
            return;
        }
        if observation.probability < AGREE_PROBABILITY {
            self.streak = None;
            return;
        }
        let count = self.streak_of(language);
        if count >= AGREEING_WINDOWS {
            self.locked = Some(language.to_string());
            self.streak = None;
            return;
        }
        self.streak = Some((language.to_string(), count));
    }

    fn observe_locked(&mut self, language: &str, probability: f32) {
        if self.locked.as_deref() == Some(language) || probability < SURE_PROBABILITY {
            self.streak = None;
            return;
        }
        let count = self.streak_of(language);
        if count >= SWITCHING_WINDOWS {
            self.locked = Some(language.to_string());
            self.streak = None;
            return;
        }
        self.streak = Some((language.to_string(), count));
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn heard(language: &str, probability: f32) -> Observation {
        Observation {
            language: Some(language.to_string()),
            probability,
            speech_ms: 20_000,
            is_speech: true,
        }
    }

    fn brief(language: &str, probability: f32) -> Observation {
        Observation {
            speech_ms: 600,
            ..heard(language, probability)
        }
    }

    fn noise(language: &str, probability: f32) -> Observation {
        Observation {
            is_speech: false,
            ..heard(language, probability)
        }
    }

    fn lock_of(seen: &[Observation]) -> Option<String> {
        let mut lock = LanguageLock::default();
        for observation in seen {
            lock.observe(observation);
        }
        lock.language().map(str::to_string)
    }

    #[test]
    fn nothing_observed_locks_nothing() {
        assert_eq!(lock_of(&[]), None);
    }

    #[test]
    fn a_confident_english_guess_on_silence_does_not_lock() {
        assert_eq!(lock_of(&[noise("en", 0.99)]), None);
    }

    #[test]
    fn a_short_english_reply_does_not_lock_however_sure() {
        assert_eq!(lock_of(&[brief("en", 0.99)]), None);
    }

    #[test]
    fn a_short_english_reply_then_italian_locks_italian() {
        let seen = [brief("en", 0.99), heard("it", 0.95)];
        assert_eq!(lock_of(&seen), Some("it".to_string()));
    }

    #[test]
    fn a_low_confidence_speech_window_does_not_lock() {
        assert_eq!(lock_of(&[heard("en", 0.4)]), None);
        assert_eq!(lock_of(&[heard("en", 0.6)]), None);
    }

    #[test]
    fn one_confident_window_with_enough_speech_locks() {
        assert_eq!(lock_of(&[heard("it", 0.93)]), Some("it".to_string()));
    }

    #[test]
    fn two_agreeing_middling_windows_lock() {
        let seen = [heard("it", 0.6), heard("it", 0.55)];
        assert_eq!(lock_of(&seen), Some("it".to_string()));
    }

    #[test]
    fn two_disagreeing_middling_windows_do_not_lock() {
        let seen = [heard("en", 0.6), heard("it", 0.55), heard("en", 0.6)];
        assert_eq!(lock_of(&seen), None);
    }

    #[test]
    fn a_noise_window_between_agreeing_windows_does_not_break_them() {
        let seen = [heard("it", 0.6), noise("en", 0.9), heard("it", 0.6)];
        assert_eq!(lock_of(&seen), Some("it".to_string()));
    }

    #[test]
    fn a_window_with_no_language_is_ignored() {
        let seen = [Observation {
            language: None,
            probability: 0.0,
            speech_ms: 20_000,
            is_speech: true,
        }];
        assert_eq!(lock_of(&seen), None);
    }

    #[test]
    fn one_sure_window_in_another_language_does_not_switch() {
        let seen = [heard("it", 0.95), heard("en", 0.95), heard("it", 0.9)];
        assert_eq!(lock_of(&seen), Some("it".to_string()));
    }

    #[test]
    fn two_sure_windows_in_a_row_in_another_language_switch() {
        let seen = [heard("en", 0.95), heard("it", 0.9), heard("it", 0.92)];
        assert_eq!(lock_of(&seen), Some("it".to_string()));
    }

    #[test]
    fn doubtful_windows_never_switch_a_lock() {
        let seen = [heard("it", 0.95), heard("en", 0.6), heard("en", 0.7)];
        assert_eq!(lock_of(&seen), Some("it".to_string()));
    }

    #[test]
    fn a_reset_forgets_the_lock() {
        let mut lock = LanguageLock::default();
        lock.observe(&heard("it", 0.95));
        lock.reset();
        assert_eq!(lock.language(), None);
    }
}
