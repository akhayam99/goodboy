use std::collections::BTreeMap;

use crate::guard::normalized;
use crate::pipeline::Guess;

pub const HOPELESS_LOG_PROBABILITY: f32 = -2.0;
pub const LOW_LOG_PROBABILITY: f32 = -1.5;
pub const DOUBTED_LOG_PROBABILITY: f32 = -0.7;
pub const FASTEST_LETTER_MS: u64 = 25;
pub const LITTLE_VOICE_MS: u64 = 1_000;
pub const SHORT_PHRASE_MS: u64 = 1_500;
const DETECTOR_WEIGHT: f32 = 0.5;
const DETECTOR_FLOOR: f32 = 0.01;
const SHORT_TRUST_FLOOR: f32 = 0.25;
const WORDS_WEIGHT: f32 = 1.0;
const HELD_WEIGHT: f32 = 0.2;
const TIE_MARGIN: f32 = 0.05;

pub type LanguageWords = BTreeMap<String, Vec<String>>;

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
    pub mass: f32,
    pub words: &'a LanguageWords,
    pub held: Option<&'a str>,
    pub voiced_ms: u64,
}

pub struct Measure {
    pub log_probability: f32,
    pub voiced_ms: u64,
    pub letters: usize,
}

pub fn is_invented(measure: &Measure) -> bool {
    if measure.log_probability < HOPELESS_LOG_PROBABILITY {
        return true;
    }
    let is_too_fast = measure.letters as u64 * FASTEST_LETTER_MS > measure.voiced_ms;
    if is_too_fast && measure.log_probability < DOUBTED_LOG_PROBABILITY {
        return true;
    }
    measure.voiced_ms < LITTLE_VOICE_MS && measure.log_probability < LOW_LOG_PROBABILITY
}

pub fn probability_of(ranked: &[Guess], language: &str) -> f32 {
    ranked
        .iter()
        .find(|guess| guess.language == language)
        .map_or(0.0, |guess| guess.probability)
}

fn detector_trust(voiced_ms: u64) -> f32 {
    (voiced_ms as f32 / SHORT_PHRASE_MS as f32).clamp(SHORT_TRUST_FLOOR, 1.0)
}

pub fn own_share(text: &str, own: &[String]) -> f32 {
    let heard = normalized(text);
    let words: Vec<&str> = heard.split(' ').filter(|word| !word.is_empty()).collect();
    if words.is_empty() {
        return 0.0;
    }
    let hits = words
        .iter()
        .filter(|word| own.iter().any(|entry| entry == *word))
        .count();
    hits as f32 / words.len() as f32
}

pub fn lean_of(text: &str, language: &str, words: &LanguageWords) -> f32 {
    let own = words
        .get(language)
        .map_or(0.0, |list| own_share(text, list));
    let other = words
        .iter()
        .filter(|(name, _)| name.as_str() != language)
        .map(|(_, list)| own_share(text, list))
        .fold(0.0, f32::max);
    own - other
}

pub fn evidence_of(candidate: &Candidate, scene: &Scene) -> f32 {
    if candidate.spoken.text.is_empty() {
        return f32::NEG_INFINITY;
    }
    let detected = probability_of(scene.ranked, &candidate.language).max(DETECTOR_FLOOR);
    let weight = DETECTOR_WEIGHT * detector_trust(scene.voiced_ms) * scene.mass.clamp(0.0, 1.0);
    let held = match scene.held == Some(candidate.language.as_str()) {
        true => HELD_WEIGHT,
        false => 0.0,
    };
    detected.ln() * weight
        + held
        + candidate.spoken.log_probability
        + lean_of(&candidate.spoken.text, &candidate.language, scene.words) * WORDS_WEIGHT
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

    fn measure(log_probability: f32, voiced_ms: u64) -> Measure {
        Measure {
            log_probability,
            voiced_ms,
            letters: 2,
        }
    }

    fn words() -> LanguageWords {
        let list = |entries: &[&str]| entries.iter().map(|word| word.to_string()).collect();
        LanguageWords::from([
            ("it".to_string(), list(&["apri", "la", "scheda", "mostra"])),
            ("en".to_string(), list(&["open", "the", "tab", "show"])),
        ])
    }

    fn scene<'a>(ranked: &'a [Guess], words: &'a LanguageWords, voiced_ms: u64) -> Scene<'a> {
        Scene {
            ranked,
            mass: 1.0,
            words,
            held: None,
            voiced_ms,
        }
    }

    #[test]
    fn a_short_sure_word_is_never_invented() {
        for voiced_ms in [120, 300, 600] {
            assert!(!is_invented(&measure(-0.2, voiced_ms)));
        }
        assert!(!is_invented(&measure(-1.0, 400)));
    }

    #[test]
    fn an_unlikely_decode_on_little_voice_is_invented() {
        assert!(is_invented(&measure(-1.7, 300)));
    }

    #[test]
    fn more_words_than_the_voice_had_time_to_say_are_invented_only_when_doubted() {
        let phrase = |log_probability: f32, voiced_ms: u64| Measure {
            letters: "andtheother".len(),
            ..measure(log_probability, voiced_ms)
        };
        assert!(is_invented(&phrase(-0.94, 80)));
        assert!(is_invented(&phrase(-1.26, 200)));
        assert!(!is_invented(&phrase(-0.94, 600)));
        assert!(!is_invented(&phrase(-0.3, 80)));
    }

    #[test]
    fn enough_voice_keeps_a_weak_decode_but_never_a_hopeless_one() {
        assert!(!is_invented(&measure(-1.7, LITTLE_VOICE_MS)));
        assert!(is_invented(&measure(-2.4, 2_500)));
    }

    #[test]
    fn a_tie_goes_to_the_first_candidate() {
        let ranked = [guess("en", 0.5), guess("it", 0.5)];
        let none = LanguageWords::new();
        let picked = strongest(
            vec![
                candidate("en", "open the calendar", -0.2),
                candidate("it", "apri il calendario", -0.2),
            ],
            &scene(&ranked, &none, 2_000),
        )
        .expect("a candidate");
        assert_eq!(picked.language, "en");
    }

    #[test]
    fn the_likelier_decode_beats_a_mild_detector_preference() {
        let ranked = [guess("en", 0.6), guess("it", 0.4)];
        let none = LanguageWords::new();
        let picked = strongest(
            vec![
                candidate("en", "a pretty calendar", -0.9),
                candidate("it", "apri il calendario", -0.2),
            ],
            &scene(&ranked, &none, 2_000),
        )
        .expect("a candidate");
        assert_eq!(picked.language, "it");
    }

    #[test]
    fn the_detector_weighs_less_on_a_short_phrase() {
        let ranked = [guess("en", 0.9), guess("it", 0.1)];
        let none = LanguageWords::new();
        let pair = || {
            vec![
                candidate("en", "cool day", -0.7),
                candidate("it", "chiudi", -0.2),
            ]
        };
        let short = strongest(pair(), &scene(&ranked, &none, 400)).expect("one");
        let long = strongest(pair(), &scene(&ranked, &none, 3_000)).expect("one");
        assert_eq!(short.language, "it");
        assert_eq!(long.language, "en");
    }

    #[test]
    fn a_detector_that_looked_at_other_languages_weighs_nothing() {
        let ranked = [guess("en", 0.9), guess("it", 0.1)];
        let none = LanguageWords::new();
        let pair = || {
            vec![
                candidate("en", "send a message", -0.5),
                candidate("it", "manda un messaggio", -0.3),
            ]
        };
        let heard = strongest(pair(), &scene(&ranked, &none, 3_000)).expect("one");
        assert_eq!(heard.language, "en");
        let elsewhere = Scene {
            mass: 0.002,
            ..scene(&ranked, &none, 3_000)
        };
        assert_eq!(strongest(pair(), &elsewhere).expect("one").language, "it");
    }

    #[test]
    fn the_words_of_the_app_in_a_language_speak_for_that_language() {
        let ranked = [guess("en", 0.5), guess("it", 0.5)];
        let words = words();
        let picked = strongest(
            vec![
                candidate("en", "Mostra mil diff", -0.4),
                candidate("it", "Mostra il diff", -0.5),
            ],
            &scene(&ranked, &words, 2_000),
        )
        .expect("a candidate");
        assert_eq!(picked.language, "it");
        assert_eq!(own_share("Apri la scheda.", &words["it"]), 1.0);
        assert_eq!(own_share("open ledger-core", &words["en"]), 1.0 / 3.0);
        assert_eq!(own_share("", &words["en"]), 0.0);
    }

    #[test]
    fn a_text_in_the_words_of_another_language_speaks_against_its_own() {
        let ranked = [guess("en", 0.8), guess("it", 0.2)];
        let words = words();
        let picked = strongest(
            vec![
                candidate("en", "Apri la pull request", -0.3),
                candidate("it", "apri la pull request", -0.3),
            ],
            &scene(&ranked, &words, 2_000),
        )
        .expect("a candidate");
        assert_eq!(picked.language, "it");
        assert_eq!(lean_of("Apri la tab", "en", &words), -1.0 / 3.0);
    }

    #[test]
    fn the_held_language_wins_a_close_call_and_nothing_more() {
        let ranked = [guess("en", 0.55), guess("it", 0.45)];
        let none = LanguageWords::new();
        let held = |english: f32| {
            let scene = Scene {
                held: Some("it"),
                ..scene(&ranked, &none, 1_500)
            };
            let pair = vec![
                candidate("en", "May", english),
                candidate("it", "main", -0.4),
            ];
            strongest(pair, &scene).expect("one").language
        };
        assert_eq!(held(-0.4), "it");
        assert_eq!(held(-0.1), "en");
    }

    #[test]
    fn the_words_never_beat_a_much_likelier_decode_and_an_empty_text_never_wins() {
        let ranked = [guess("en", 0.5), guess("it", 0.5)];
        let words = words();
        let by_likelihood = strongest(
            vec![
                candidate("en", "merge payments-api now please", -0.1),
                candidate("it", "apri la scheda", -1.4),
            ],
            &scene(&ranked, &words, 2_000),
        )
        .expect("a candidate");
        assert_eq!(by_likelihood.language, "en");
        let kept = strongest(
            vec![candidate("en", "", 0.0), candidate("it", "apri", -0.9)],
            &scene(&ranked, &words, 2_000),
        )
        .expect("a candidate");
        assert_eq!(kept.language, "it");
    }
}
