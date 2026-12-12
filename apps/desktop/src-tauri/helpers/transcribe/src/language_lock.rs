pub const SURE_PROBABILITY: f32 = 0.8;
pub const AGREE_PROBABILITY: f32 = 0.5;
pub const AGREEING_WINDOWS: usize = 2;
pub const KEPT_OBSERVATIONS: usize = 8;

#[derive(Debug, Clone, PartialEq)]
pub struct Observation {
    pub language: Option<String>,
    pub probability: f32,
    pub is_speech: bool,
}

pub fn locked_language(observations: &[Observation]) -> Option<String> {
    let mut streak: Option<(&str, usize)> = None;
    for observation in observations {
        let Some(language) = observation.language.as_deref() else {
            continue;
        };
        if !observation.is_speech {
            continue;
        }
        if observation.probability >= SURE_PROBABILITY {
            return Some(language.to_string());
        }
        if observation.probability < AGREE_PROBABILITY {
            streak = None;
            continue;
        }
        let count = match streak {
            Some((last, count)) if last == language => count + 1,
            _ => 1,
        };
        if count >= AGREEING_WINDOWS {
            return Some(language.to_string());
        }
        streak = Some((language, count));
    }
    None
}

#[cfg(test)]
mod tests {
    use super::*;

    fn heard(language: &str, probability: f32) -> Observation {
        Observation {
            language: Some(language.to_string()),
            probability,
            is_speech: true,
        }
    }

    fn noise(language: &str, probability: f32) -> Observation {
        Observation {
            language: Some(language.to_string()),
            probability,
            is_speech: false,
        }
    }

    #[test]
    fn nothing_observed_locks_nothing() {
        assert_eq!(locked_language(&[]), None);
    }

    #[test]
    fn a_confident_english_guess_on_silence_does_not_lock() {
        assert_eq!(locked_language(&[noise("en", 0.99)]), None);
    }

    #[test]
    fn a_low_confidence_speech_span_does_not_lock() {
        assert_eq!(locked_language(&[heard("en", 0.4)]), None);
        assert_eq!(locked_language(&[heard("en", 0.6)]), None);
    }

    #[test]
    fn one_confident_speech_span_locks() {
        assert_eq!(
            locked_language(&[heard("it", 0.93)]),
            Some("it".to_string())
        );
    }

    #[test]
    fn two_agreeing_middling_spans_lock() {
        let seen = [heard("it", 0.6), heard("it", 0.55)];
        assert_eq!(locked_language(&seen), Some("it".to_string()));
    }

    #[test]
    fn two_disagreeing_middling_spans_do_not_lock() {
        let seen = [heard("en", 0.6), heard("it", 0.55), heard("en", 0.6)];
        assert_eq!(locked_language(&seen), None);
    }

    #[test]
    fn a_noise_span_between_agreeing_spans_does_not_break_them() {
        let seen = [heard("it", 0.6), noise("en", 0.9), heard("it", 0.6)];
        assert_eq!(locked_language(&seen), Some("it".to_string()));
    }

    #[test]
    fn italian_after_an_english_looking_noise_burst_ends_italian() {
        let seen = [noise("en", 0.97), heard("en", 0.45), heard("it", 0.9)];
        assert_eq!(locked_language(&seen), Some("it".to_string()));
    }

    #[test]
    fn a_window_with_no_language_is_ignored() {
        let seen = [Observation {
            language: None,
            probability: 0.0,
            is_speech: true,
        }];
        assert_eq!(locked_language(&seen), None);
    }
}
