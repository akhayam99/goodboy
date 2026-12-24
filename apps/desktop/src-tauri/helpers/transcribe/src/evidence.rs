use crate::guard::NO_SPEECH_LIMIT;
use crate::pipeline::Guess;
use crate::prior::vocabulary_hits;

pub const HOPELESS_LOG_PROBABILITY: f32 = -2.0;
pub const LOW_LOG_PROBABILITY: f32 = -1.5;
pub const DOUBT_LOG_PROBABILITY: f32 = -0.5;
pub const LITTLE_VOICE_MS: u64 = 1_000;
pub const SHORT_PHRASE_MS: u64 = 1_500;
const DETECTOR_WEIGHT: f32 = 0.5;
const DETECTOR_FLOOR: f32 = 0.01;
const SHORT_TRUST_FLOOR: f32 = 0.25;
const VOCABULARY_WEIGHT: f32 = 0.3;
const TIE_MARGIN: f32 = 0.05;

#[derive(Debug, Clone, PartialEq)]
pub struct Spoken {
    pub text: String,
    pub log_probability: f32,
}

#[derive(Debug, Clone, PartialEq)]
pub struct Candidate {
    pub language: String,
    pub spoken: Spoken,
}

pub struct Scene<'a> {
    pub ranked: &'a [Guess],
    pub vocabulary: &'a [String],
    pub voiced_ms: u64,
}

pub struct Measure {
    pub log_probability: f32,
    pub no_speech: f32,
    pub voiced_ms: u64,
}

pub fn is_invented(measure: &Measure) -> bool {
    if measure.log_probability < HOPELESS_LOG_PROBABILITY {
        return true;
    }
    if measure.voiced_ms >= LITTLE_VOICE_MS {
        return false;
    }
    let is_unlikely = measure.log_probability < LOW_LOG_PROBABILITY;
    let is_doubted =
        measure.no_speech > NO_SPEECH_LIMIT && measure.log_probability < DOUBT_LOG_PROBABILITY;
    is_unlikely || is_doubted
}

pub fn probability_of(ranked: &[Guess], language: &str) -> f32 {
    ranked
        .iter()
        .find(|guess| guess.language == language)
        .map_or(0.0, |guess| guess.probability)
}

pub fn is_short(voiced_ms: u64) -> bool {
    voiced_ms < SHORT_PHRASE_MS
}

fn detector_trust(voiced_ms: u64) -> f32 {
    (voiced_ms as f32 / SHORT_PHRASE_MS as f32).clamp(SHORT_TRUST_FLOOR, 1.0)
}

pub fn evidence_of(candidate: &Candidate, scene: &Scene) -> f32 {
    if candidate.spoken.text.is_empty() {
        return f32::NEG_INFINITY;
    }
    let detected = probability_of(scene.ranked, &candidate.language).max(DETECTOR_FLOOR);
    let hits = vocabulary_hits(&candidate.spoken.text, scene.vocabulary);
    detected.ln() * DETECTOR_WEIGHT * detector_trust(scene.voiced_ms)
        + candidate.spoken.log_probability
        + hits as f32 * VOCABULARY_WEIGHT
}

pub fn strongest(candidates: Vec<Candidate>, scene: &Scene) -> Option<Candidate> {
    let mut best: Option<(f32, Candidate)> = None;
    for candidate in candidates {
        let evidence = evidence_of(&candidate, scene);
        let is_better = best
            .as_ref()
            .is_none_or(|(held, _)| evidence > *held + TIE_MARGIN);
        if is_better {
            best = Some((evidence, candidate));
        }
    }
    best.map(|(_, candidate)| candidate)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn guess(language: &str, probability: f32) -> Guess {
        Guess {
            language: language.to_string(),
            probability,
        }
    }

    fn candidate(language: &str, text: &str, log_probability: f32) -> Candidate {
        Candidate {
            language: language.to_string(),
            spoken: Spoken {
                text: text.to_string(),
                log_probability,
            },
        }
    }

    fn measure(log_probability: f32, no_speech: f32, voiced_ms: u64) -> Measure {
        Measure {
            log_probability,
            no_speech,
            voiced_ms,
        }
    }

    #[test]
    fn a_short_sure_word_is_never_invented() {
        for voiced_ms in [120, 300, 600] {
            assert!(!is_invented(&measure(-0.2, 0.1, voiced_ms)));
        }
        assert!(!is_invented(&measure(-0.3, 0.8, 300)));
        assert!(!is_invented(&measure(-1.0, 0.2, 400)));
    }

    #[test]
    fn an_unlikely_decode_on_little_voice_is_invented() {
        assert!(is_invented(&measure(-1.7, 0.1, 300)));
        assert!(is_invented(&measure(-0.7, 0.8, 300)));
    }

    #[test]
    fn enough_voice_keeps_a_weak_decode_but_never_a_hopeless_one() {
        assert!(!is_invented(&measure(-1.7, 0.9, LITTLE_VOICE_MS)));
        assert!(is_invented(&measure(-2.4, 0.0, 2_500)));
    }

    #[test]
    fn a_tie_goes_to_the_first_candidate() {
        let ranked = [guess("en", 0.5), guess("it", 0.5)];
        let scene = Scene {
            ranked: &ranked,
            vocabulary: &[],
            voiced_ms: 2_000,
        };
        let picked = strongest(
            vec![
                candidate("en", "open the calendar", -0.2),
                candidate("it", "apri il calendario", -0.2),
            ],
            &scene,
        )
        .expect("a candidate");
        assert_eq!(picked.language, "en");
    }

    #[test]
    fn the_likelier_decode_beats_a_mild_detector_preference() {
        let ranked = [guess("en", 0.6), guess("it", 0.4)];
        let scene = Scene {
            ranked: &ranked,
            vocabulary: &[],
            voiced_ms: 2_000,
        };
        let picked = strongest(
            vec![
                candidate("en", "a pretty calendar", -0.9),
                candidate("it", "apri il calendario", -0.2),
            ],
            &scene,
        )
        .expect("a candidate");
        assert_eq!(picked.language, "it");
    }

    #[test]
    fn the_detector_weighs_less_on_a_short_phrase() {
        let ranked = [guess("en", 0.9), guess("it", 0.1)];
        let pair = || {
            vec![
                candidate("en", "cool day", -0.7),
                candidate("it", "chiudi", -0.2),
            ]
        };
        let short = Scene {
            ranked: &ranked,
            vocabulary: &[],
            voiced_ms: 400,
        };
        let long = Scene {
            ranked: &ranked,
            vocabulary: &[],
            voiced_ms: 3_000,
        };
        assert_eq!(strongest(pair(), &short).expect("one").language, "it");
        assert_eq!(strongest(pair(), &long).expect("one").language, "en");
    }

    #[test]
    fn the_vocabulary_is_one_signal_and_an_empty_text_never_wins() {
        let ranked = [guess("en", 0.5), guess("it", 0.5)];
        let vocabulary = vec!["mergia".to_string(), "payments-api".to_string()];
        let scene = Scene {
            ranked: &ranked,
            vocabulary: &vocabulary,
            voiced_ms: 2_000,
        };
        let by_names = strongest(
            vec![
                candidate("en", "merge the payments", -0.3),
                candidate("it", "mergia payments-api", -0.3),
            ],
            &scene,
        )
        .expect("a candidate");
        assert_eq!(by_names.language, "it");
        let by_likelihood = strongest(
            vec![
                candidate("en", "merge the payments API now", -0.1),
                candidate("it", "mergia payments-api", -1.2),
            ],
            &scene,
        )
        .expect("a candidate");
        assert_eq!(by_likelihood.language, "en");
        let kept = strongest(
            vec![candidate("en", "", 0.0), candidate("it", "apri", -0.9)],
            &scene,
        )
        .expect("a candidate");
        assert_eq!(kept.language, "it");
    }
}
