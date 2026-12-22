use std::collections::{HashMap, HashSet};

use crate::guard::{is_stock_phrase, normalized, NO_SPEECH_LIMIT};
use crate::pipeline::{CommandDecode, Decoded, Decoder, Guess, AUTO_LANGUAGE};
use crate::prior::{vocabulary_hits, Prior};
use crate::vad::{has_voice, SAMPLE_RATE};

pub const COMMAND_LANGUAGES: [&str; 5] = ["it", "en", "es", "fr", "de"];
pub const FIRST_PASS_LANGUAGE: &str = "en";
pub const MIN_CONFIDENCE: f32 = 0.6;
pub const LEAVE_CONFIDENCE: f32 = 0.95;
pub const PROMPT_TOKEN_CAP: usize = 200;
pub const ENCODER_FRAMES_PER_SECOND: usize = 50;
pub const FINAL_FLOOR_FRAMES: usize = 320;
pub const PARTIAL_FLOOR_FRAMES: usize = 192;
pub const MAX_FRAMES: usize = 1_500;
const FRAME_STEP: usize = 32;
const MIN_LOOP_TAIL: usize = 2;
const TOKENS_PER_SECOND: usize = 6;
const TOKEN_SLACK: usize = 6;
const MIN_TOKENS: usize = 12;
const MAX_TOKENS: usize = 120;
const TAIL_SILENCE_MS: usize = 300;
const MIN_SAMPLES: usize = SAMPLE_RATE / 10;
const QUIET_RMS: f32 = 0.01;
const CHARS_PER_TOKEN: usize = 3;
const SOUND_MARKS: [(char, char); 4] =
    [('*', '*'), ('[', ']'), ('(', ')'), ('\u{266a}', '\u{266a}')];
const SILENCE_HALLUCINATIONS: [&str; 12] = [
    "you",
    "bye",
    "bye bye",
    "thank you very much",
    "thanks",
    "grazie",
    "grazie a tutti",
    "gracias",
    "merci",
    "danke",
    "the",
    "so",
];

#[derive(Debug, Clone, PartialEq)]
pub struct CommandJob {
    pub language: String,
    pub vocabulary: Vec<String>,
    pub offered: Vec<String>,
    pub settled: Option<String>,
    pub is_partial: bool,
    pub samples: Vec<f32>,
}

#[derive(Debug, Clone, PartialEq)]
pub struct CommandAnswer {
    pub text: String,
    pub language: Option<String>,
    pub probability: f32,
    pub settled: Option<String>,
}

impl CommandAnswer {
    fn empty() -> Self {
        CommandAnswer {
            text: String::new(),
            language: None,
            probability: 0.0,
            settled: None,
        }
    }
}

pub fn audio_ctx_for(sample_count: usize, is_partial: bool) -> i32 {
    let floor = match is_partial {
        true => PARTIAL_FLOOR_FRAMES,
        false => FINAL_FLOOR_FRAMES,
    };
    let needed = sample_count * ENCODER_FRAMES_PER_SECOND / SAMPLE_RATE + ENCODER_FRAMES_PER_SECOND;
    let rounded = needed.div_ceil(FRAME_STEP) * FRAME_STEP;
    rounded.clamp(floor, MAX_FRAMES) as i32
}

pub fn max_tokens_for(sample_count: usize) -> i32 {
    let seconds = sample_count.div_ceil(SAMPLE_RATE);
    (seconds * TOKENS_PER_SECOND + TOKEN_SLACK).clamp(MIN_TOKENS, MAX_TOKENS) as i32
}

pub fn prompt_of(vocabulary: &[String]) -> String {
    let mut kept: Vec<&str> = Vec::new();
    let mut tokens = 0;
    for entry in vocabulary {
        let word = entry.trim();
        if word.is_empty() || kept.contains(&word) {
            continue;
        }
        let cost = word.chars().count().div_ceil(CHARS_PER_TOKEN) + 1;
        if tokens + cost > PROMPT_TOKEN_CAP {
            break;
        }
        tokens += cost;
        kept.push(word);
    }
    kept.join(", ")
}

fn root_mean_square(samples: &[f32]) -> f32 {
    if samples.is_empty() {
        return 0.0;
    }
    let energy: f32 = samples.iter().map(|sample| sample * sample).sum();
    (energy / samples.len() as f32).sqrt()
}

fn is_hallucination(words: &str) -> bool {
    is_stock_phrase(words) || SILENCE_HALLUCINATIONS.contains(&words)
}

fn is_cycle(words: &[&str], period: usize) -> bool {
    let last = words.len() - 1;
    words.iter().enumerate().all(|(index, word)| {
        let expected = normalized(words[index % period]);
        let heard = normalized(word);
        heard == expected || (index == last && expected.starts_with(&heard))
    })
}

pub fn without_loops(text: &str) -> String {
    let words: Vec<&str> = text.split_whitespace().collect();
    let period = (1..words.len())
        .filter(|period| words.len() - period >= MIN_LOOP_TAIL.max(period.div_ceil(2)))
        .find(|period| is_cycle(&words, *period));
    match period {
        Some(period) => words[..period].join(" "),
        None => text.to_string(),
    }
}

pub fn without_sounds(text: &str) -> String {
    let mut kept = String::new();
    let mut closing: Option<char> = None;
    for letter in text.chars() {
        if let Some(end) = closing {
            if letter == end {
                closing = None;
                kept.push(' ');
            }
            continue;
        }
        closing = SOUND_MARKS
            .iter()
            .find(|(start, _)| *start == letter)
            .map(|(_, end)| *end);
        if closing.is_none() {
            kept.push(letter);
        }
    }
    kept.split_whitespace().collect::<Vec<_>>().join(" ")
}

fn text_of(decoded: &Decoded, is_quiet: bool) -> String {
    let is_clear = decoded
        .segments
        .iter()
        .any(|segment| segment.no_speech <= NO_SPEECH_LIMIT);
    let text = decoded
        .segments
        .iter()
        .map(|segment| segment.text.trim())
        .filter(|text| !normalized(text).is_empty())
        .collect::<Vec<_>>()
        .join(" ");
    let text = without_loops(&without_sounds(&text));
    let words = normalized(&text);
    if words.is_empty() {
        return String::new();
    }
    if (is_quiet || !is_clear) && is_hallucination(&words) {
        return String::new();
    }
    text
}

fn is_offered(language: &str, offered: &[String]) -> bool {
    COMMAND_LANGUAGES.contains(&language)
        && (offered.is_empty() || offered.iter().any(|entry| entry == language))
}

fn ranked_offered(guesses: Vec<Guess>, offered: &[String]) -> Vec<Guess> {
    let kept: Vec<Guess> = guesses
        .into_iter()
        .filter(|guess| is_offered(&guess.language, offered))
        .collect();
    let total: f32 = kept.iter().map(|guess| guess.probability).sum();
    if total <= 0.0 {
        return Vec::new();
    }
    let mut ranked: Vec<Guess> = kept
        .into_iter()
        .map(|guess| Guess {
            probability: guess.probability / total,
            language: guess.language,
        })
        .collect();
    ranked.sort_by(|a, b| b.probability.total_cmp(&a.probability));
    ranked
}

fn padded(samples: &[f32]) -> Vec<f32> {
    let mut audio = samples.to_vec();
    audio.resize(audio.len() + SAMPLE_RATE * TAIL_SILENCE_MS / 1_000, 0.0);
    audio
}

struct Pass<'a> {
    audio: &'a [f32],
    prompt: &'a str,
    vocabulary: &'a [String],
    audio_ctx: i32,
    max_tokens: i32,
    is_quiet: bool,
}

fn decode_with(
    decoder: &mut impl Decoder,
    pass: &Pass,
    prompt: &str,
    language: &str,
) -> Result<String, String> {
    let decoded = decoder.decode_command(&CommandDecode {
        samples: pass.audio,
        language,
        prompt,
        audio_ctx: pass.audio_ctx,
        max_tokens: pass.max_tokens,
    })?;
    Ok(text_of(&decoded, pass.is_quiet))
}

pub fn is_repeating(text: &str, max_tokens: i32) -> bool {
    let normalized_text = normalized(text);
    let words: Vec<&str> = normalized_text
        .split(' ')
        .filter(|word| !word.is_empty())
        .collect();
    if words.len() > max_tokens.max(0) as usize {
        return true;
    }
    let mut trigrams: HashSet<&[&str]> = HashSet::new();
    let mut bigrams: HashMap<&[&str], usize> = HashMap::new();
    let has_repeated_trigram = words.windows(3).any(|gram| !trigrams.insert(gram));
    let has_repeated_bigram = words.windows(2).any(|gram| {
        let count = bigrams.entry(gram).or_insert(0);
        *count += 1;
        *count >= 3
    });
    has_repeated_trigram || has_repeated_bigram
}

fn decode_in(decoder: &mut impl Decoder, pass: &Pass, language: &str) -> Result<String, String> {
    let text = decode_with(decoder, pass, pass.prompt, language)?;
    if pass.prompt.is_empty() || !is_repeating(&text, pass.max_tokens) {
        return Ok(text);
    }
    let plain = decode_with(decoder, pass, "", language)?;
    let hits = |candidate: &str| vocabulary_hits(candidate, pass.vocabulary);
    let is_plain_clean = !is_repeating(&plain, pass.max_tokens);
    Ok(match is_plain_clean || hits(&plain) > hits(&text) {
        true => plain,
        false => text,
    })
}

struct Candidate {
    language: String,
    text: String,
}

fn probability_of(ranked: &[Guess], language: &str) -> f32 {
    ranked
        .iter()
        .find(|guess| guess.language == language)
        .map_or(0.0, |guess| guess.probability)
}

fn richest(candidates: Vec<Candidate>, vocabulary: &[String]) -> Option<Candidate> {
    let mut best: Option<(usize, Candidate)> = None;
    for candidate in candidates {
        let hits = vocabulary_hits(&candidate.text, vocabulary);
        let is_better = best.as_ref().is_none_or(|(held, _)| hits > *held);
        if is_better {
            best = Some((hits, candidate));
        }
    }
    best.map(|(_, candidate)| candidate)
}

fn decode_both(
    decoder: &mut impl Decoder,
    pass: &Pass,
    first: Candidate,
    other: &str,
    vocabulary: &[String],
) -> Result<Candidate, String> {
    let again = Candidate {
        language: other.to_string(),
        text: decode_in(decoder, pass, other)?,
    };
    Ok(richest(vec![first, again], vocabulary).expect("two candidates"))
}

pub fn answer_command(
    decoder: &mut impl Decoder,
    prior: &mut Prior,
    job: &CommandJob,
) -> Result<CommandAnswer, String> {
    if let Some(settled) = job
        .settled
        .as_deref()
        .filter(|language| is_offered(language, &job.offered))
    {
        prior.seed(settled);
    }
    let answer = heard_command(decoder, prior, job)?;
    Ok(CommandAnswer {
        settled: prior.language().map(str::to_string),
        ..answer
    })
}

fn heard_command(
    decoder: &mut impl Decoder,
    prior: &mut Prior,
    job: &CommandJob,
) -> Result<CommandAnswer, String> {
    if job.samples.len() < MIN_SAMPLES || !has_voice(&job.samples) {
        return Ok(CommandAnswer::empty());
    }
    let audio = padded(&job.samples);
    let prompt = prompt_of(&job.vocabulary);
    let pass = Pass {
        audio: &audio,
        prompt: &prompt,
        vocabulary: &job.vocabulary,
        audio_ctx: audio_ctx_for(audio.len(), job.is_partial),
        max_tokens: max_tokens_for(audio.len()),
        is_quiet: root_mean_square(&job.samples) < QUIET_RMS,
    };
    if job.language != AUTO_LANGUAGE {
        let text = decode_in(decoder, &pass, &job.language)?;
        return Ok(answer(text, job.language.clone(), 1.0));
    }
    if job.is_partial {
        let Some(language) = prior.language().map(str::to_string) else {
            return Ok(CommandAnswer::empty());
        };
        let text = decode_in(decoder, &pass, &language)?;
        return Ok(answer(text, language, 0.0));
    }
    let known = prior.language().map(str::to_string);
    let first_language = known
        .clone()
        .unwrap_or_else(|| FIRST_PASS_LANGUAGE.to_string());
    let first = Candidate {
        text: decode_in(decoder, &pass, &first_language)?,
        language: first_language,
    };
    let ranked = decoder
        .command_guesses()
        .map(|guesses| ranked_offered(guesses, &job.offered))
        .unwrap_or_default();
    let Some(top) = ranked.first() else {
        return Ok(answer(first.text, first.language, 0.0));
    };
    let is_confident = top.probability >= MIN_CONFIDENCE;
    let top_language = top.language.clone();
    let winner = match known {
        Some(held) if top_language == held => first,
        Some(_) if top.probability >= LEAVE_CONFIDENCE => Candidate {
            text: decode_in(decoder, &pass, &top_language)?,
            language: top_language.clone(),
        },
        Some(_) => decode_both(decoder, &pass, first, &top_language, &job.vocabulary)?,
        None => {
            let mut reusable = Some(first);
            let mut candidates = Vec::new();
            for guess in ranked.iter().take(2) {
                let reused = reusable.take_if(|held| held.language == guess.language);
                candidates.push(match reused {
                    Some(held) => held,
                    None => Candidate {
                        text: decode_in(decoder, &pass, &guess.language)?,
                        language: guess.language.clone(),
                    },
                });
            }
            richest(candidates, &job.vocabulary).expect("a candidate")
        }
    };
    let is_sure = is_confident && winner.language == top_language;
    if !winner.text.is_empty() {
        prior.settle(&winner.language, is_sure);
    }
    let probability = probability_of(&ranked, &winner.language);
    Ok(answer(winner.text, winner.language, probability))
}

fn answer(text: String, language: String, probability: f32) -> CommandAnswer {
    if text.is_empty() {
        return CommandAnswer::empty();
    }
    CommandAnswer {
        text,
        language: Some(language),
        probability,
        settled: None,
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::pipeline::DecodedSegment;
    use crate::vad::test_support::{hiss, silence, tone};

    struct Heard {
        language: String,
        audio_ctx: i32,
        prompt: String,
        samples: usize,
    }

    struct Fake {
        calls: Vec<Heard>,
        says: Vec<(&'static str, &'static str)>,
        guesses: Option<Vec<Guess>>,
        no_speech: f32,
        loop_with_prompt: Option<&'static str>,
    }

    impl Fake {
        fn new(says: Vec<(&'static str, &'static str)>, guesses: Option<Vec<Guess>>) -> Self {
            Fake {
                calls: Vec::new(),
                says,
                guesses,
                no_speech: 0.0,
                loop_with_prompt: None,
            }
        }
    }

    impl Decoder for Fake {
        fn decode(&mut self, _: &[f32], _: &str) -> Result<Decoded, String> {
            Err("meeting decode is not used by commands".to_string())
        }

        fn decode_command(&mut self, job: &CommandDecode) -> Result<Decoded, String> {
            self.calls.push(Heard {
                language: job.language.to_string(),
                audio_ctx: job.audio_ctx,
                prompt: job.prompt.to_string(),
                samples: job.samples.len(),
            });
            let said = self
                .says
                .iter()
                .find(|(language, _)| *language == job.language)
                .map_or("", |(_, text)| *text);
            let text = match (self.loop_with_prompt, job.prompt.is_empty()) {
                (Some(looped), false) => looped,
                _ => said,
            };
            Ok(Decoded {
                segments: vec![DecodedSegment {
                    start_ms: 0,
                    end_ms: 500,
                    text: text.to_string(),
                    no_speech: self.no_speech,
                }],
            })
        }

        fn command_guesses(&mut self) -> Option<Vec<Guess>> {
            self.guesses.clone()
        }
    }

    fn guess(language: &str, probability: f32) -> Guess {
        Guess {
            language: language.to_string(),
            probability,
        }
    }

    fn voice(seconds: f32) -> Vec<f32> {
        [silence(0.2), tone(seconds, 0.3), silence(0.2)]
            .into_iter()
            .flatten()
            .collect()
    }

    fn job(language: &str, samples: Vec<f32>) -> CommandJob {
        CommandJob {
            language: language.to_string(),
            vocabulary: Vec::new(),
            offered: Vec::new(),
            settled: None,
            is_partial: false,
            samples,
        }
    }

    #[test]
    fn short_commands_that_a_meeting_would_drop_are_kept() {
        for word in ["stop", "sì", "yes", "annulla"] {
            let mut decoder = Fake::new(vec![("it", word)], None);
            let answer =
                answer_command(&mut decoder, &mut Prior::default(), &job("it", voice(0.5)))
                    .expect("answer");
            assert_eq!(answer.text, word);
        }
    }

    #[test]
    fn the_same_short_command_twice_in_a_row_is_kept() {
        let mut decoder = Fake::new(vec![("en", "stop")], None);
        for _ in 0..2 {
            let answer =
                answer_command(&mut decoder, &mut Prior::default(), &job("en", voice(0.5)))
                    .expect("answer");
            assert_eq!(answer.text, "stop");
        }
    }

    #[test]
    fn silence_and_pure_noise_return_empty_text_without_decoding() {
        let mut decoder = Fake::new(vec![("en", "thank you")], None);
        for samples in [silence(2.0), hiss(2.0, 0.003), hiss(2.0, 0.3), Vec::new()] {
            let answer = answer_command(&mut decoder, &mut Prior::default(), &job("en", samples))
                .expect("answer");
            assert_eq!(answer, CommandAnswer::empty());
        }
        assert!(decoder.calls.is_empty());
    }

    #[test]
    fn a_silence_hallucination_on_quiet_audio_is_dropped() {
        let quiet: Vec<f32> = voice(1.0).into_iter().map(|value| value * 0.02).collect();
        let mut decoder = Fake::new(vec![("en", "Thank you.")], None);
        let answer =
            answer_command(&mut decoder, &mut Prior::default(), &job("en", quiet)).expect("answer");
        assert_eq!(answer, CommandAnswer::empty());
    }

    #[test]
    fn a_hallucination_the_model_doubts_is_dropped_but_clear_speech_is_kept() {
        let mut doubtful = Fake::new(vec![("en", "you")], None);
        doubtful.no_speech = 0.9;
        let dropped = answer_command(&mut doubtful, &mut Prior::default(), &job("en", voice(1.0)))
            .expect("answer");
        assert_eq!(dropped.text, "");
        let mut clear = Fake::new(vec![("en", "you")], None);
        let kept = answer_command(&mut clear, &mut Prior::default(), &job("en", voice(1.0)))
            .expect("answer");
        assert_eq!(kept.text, "you");
    }

    #[test]
    fn an_explicit_language_decodes_once_and_never_detects() {
        let mut decoder = Fake::new(
            vec![("it", "apri il calendario")],
            Some(vec![guess("en", 1.0)]),
        );
        let answer = answer_command(&mut decoder, &mut Prior::default(), &job("it", voice(1.5)))
            .expect("answer");
        assert_eq!(decoder.calls.len(), 1);
        assert_eq!(decoder.calls[0].language, "it");
        assert_eq!(answer.language.as_deref(), Some("it"));
        assert_eq!(answer.probability, 1.0);
    }

    fn settled(language: &str) -> Prior {
        let mut prior = Prior::default();
        prior.settle(language, true);
        prior
    }

    fn languages(decoder: &Fake) -> Vec<&str> {
        decoder
            .calls
            .iter()
            .map(|call| call.language.as_str())
            .collect()
    }

    fn auto(decoder: &mut Fake, prior: &mut Prior, vocabulary: &[&str]) -> CommandAnswer {
        let mut request = job("auto", voice(1.5));
        request.vocabulary = vocabulary.iter().map(|word| word.to_string()).collect();
        answer_command(decoder, prior, &request).expect("answer")
    }

    #[test]
    fn auto_agreeing_with_the_prior_decodes_once() {
        let mut decoder = Fake::new(
            vec![("it", "apri il calendario")],
            Some(vec![guess("it", 0.9), guess("en", 0.1)]),
        );
        let mut prior = settled("it");
        let answer = auto(&mut decoder, &mut prior, &[]);
        assert_eq!(languages(&decoder), ["it"]);
        assert_eq!(answer.text, "apri il calendario");
        assert_eq!(answer.language.as_deref(), Some("it"));
    }

    #[test]
    fn auto_never_starts_in_english_when_the_phrase_is_italian() {
        let mut decoder = Fake::new(
            vec![("en", "apple a calendar"), ("it", "apri il calendario")],
            Some(vec![guess("it", 0.8), guess("en", 0.15), guess("es", 0.05)]),
        );
        let mut prior = Prior::default();
        let answer = auto(&mut decoder, &mut prior, &[]);
        assert_eq!(answer.language.as_deref(), Some("it"));
        assert_eq!(answer.text, "apri il calendario");
        assert_eq!(prior.language(), Some("it"));
    }

    #[test]
    fn with_no_prior_the_phrase_is_decoded_in_the_two_best_languages_and_the_vocabulary_wins() {
        let mut decoder = Fake::new(
            vec![
                ("en", "Merge the payments API"),
                ("it", "Mergia la pull request di payments-api"),
            ],
            Some(vec![guess("en", 0.5), guess("it", 0.45), guess("es", 0.05)]),
        );
        let answer = auto(
            &mut decoder,
            &mut Prior::default(),
            &["mergia", "pull request", "payments-api"],
        );
        assert_eq!(languages(&decoder), ["en", "it"]);
        assert_eq!(answer.language.as_deref(), Some("it"));
        assert!(answer.text.starts_with("Mergia"));
    }

    fn spoken_only(offered: &[&str], settled: Option<&str>) -> CommandJob {
        let mut request = job("auto", voice(1.5));
        request.offered = offered.iter().map(|value| value.to_string()).collect();
        request.settled = settled.map(str::to_string);
        request
    }

    #[test]
    fn a_language_nobody_offered_never_wins_and_never_sets_the_prior() {
        let mut decoder = Fake::new(
            vec![("en", "apple a calendar"), ("it", "apri il calendario")],
            Some(vec![guess("es", 0.7), guess("it", 0.25), guess("en", 0.05)]),
        );
        let mut prior = Prior::default();
        let answer = answer_command(&mut decoder, &mut prior, &spoken_only(&["it", "en"], None))
            .expect("answer");
        assert!(!languages(&decoder).contains(&"es"));
        assert_eq!(answer.language.as_deref(), Some("it"));
        assert_eq!(answer.settled.as_deref(), Some("it"));
    }

    #[test]
    fn a_spoken_third_language_is_offered_again() {
        let mut decoder = Fake::new(
            vec![("en", "aber"), ("de", "öffne den kalender")],
            Some(vec![guess("de", 0.9), guess("en", 0.1)]),
        );
        let request = spoken_only(&["it", "en", "de"], None);
        let answer = answer_command(&mut decoder, &mut Prior::default(), &request).expect("answer");
        assert_eq!(answer.language.as_deref(), Some("de"));
    }

    #[test]
    fn the_language_saved_before_a_restart_seeds_the_first_phrase_and_its_live_words() {
        let mut decoder = Fake::new(vec![("it", "apri il calendario")], None);
        let mut request = spoken_only(&["it", "en"], Some("it"));
        request.is_partial = true;
        let answer = answer_command(&mut decoder, &mut Prior::default(), &request).expect("answer");
        assert_eq!(languages(&decoder), ["it"]);
        assert_eq!(answer.text, "apri il calendario");
        assert_eq!(answer.settled.as_deref(), Some("it"));
    }

    #[test]
    fn a_saved_language_that_is_not_offered_is_ignored() {
        let mut decoder = Fake::new(vec![("es", "abre")], None);
        let mut request = spoken_only(&["it", "en"], Some("es"));
        request.is_partial = true;
        let answer = answer_command(&mut decoder, &mut Prior::default(), &request).expect("answer");
        assert!(decoder.calls.is_empty());
        assert_eq!(answer.settled, None);
    }

    #[test]
    fn a_chosen_language_never_moves_the_settled_one() {
        let mut decoder = Fake::new(vec![("de", "öffne den kalender")], None);
        let answer = answer_command(&mut decoder, &mut settled("it"), &job("de", voice(1.5)))
            .expect("answer");
        assert_eq!(answer.language.as_deref(), Some("de"));
        assert_eq!(answer.settled.as_deref(), Some("it"));
    }

    #[test]
    fn a_tie_on_vocabulary_keeps_the_prior_language() {
        let mut decoder = Fake::new(
            vec![("it", "apri il calendario"), ("en", "open the calendar")],
            Some(vec![guess("en", 0.7), guess("it", 0.3)]),
        );
        let mut prior = settled("it");
        let answer = auto(&mut decoder, &mut prior, &[]);
        assert_eq!(languages(&decoder), ["it", "en"]);
        assert_eq!(answer.language.as_deref(), Some("it"));
    }

    #[test]
    fn a_very_confident_other_language_is_used_for_the_phrase_but_does_not_move_the_prior() {
        let mut decoder = Fake::new(
            vec![("it", "garbled"), ("en", "open the calendar")],
            Some(vec![guess("en", 0.98), guess("it", 0.02)]),
        );
        let mut prior = settled("it");
        let answer = auto(&mut decoder, &mut prior, &[]);
        assert_eq!(languages(&decoder), ["it", "en"]);
        assert_eq!(answer.text, "open the calendar");
        assert_eq!(prior.language(), Some("it"));
        auto(&mut decoder, &mut prior, &[]);
        assert_eq!(prior.language(), Some("en"));
    }

    #[test]
    fn detection_is_restricted_to_the_offered_languages() {
        let mut decoder = Fake::new(
            vec![("en", "x"), ("de", "öffne den kalender")],
            Some(vec![guess("ja", 0.7), guess("de", 0.2), guess("en", 0.1)]),
        );
        let answer = auto(&mut decoder, &mut Prior::default(), &[]);
        assert_eq!(answer.language.as_deref(), Some("de"));
        assert!(answer.probability > 0.6);
    }

    #[test]
    fn without_guesses_the_first_pass_text_is_kept() {
        let mut decoder = Fake::new(vec![("en", "stop")], None);
        let answer = auto(&mut decoder, &mut Prior::default(), &[]);
        assert_eq!(languages(&decoder), ["en"]);
        assert_eq!(answer.text, "stop");
    }

    #[test]
    fn a_partial_in_auto_uses_the_prior_never_detects_and_keeps_it() {
        let mut decoder = Fake::new(vec![("it", "apri il")], Some(vec![guess("en", 1.0)]));
        let mut prior = settled("it");
        let mut request = job("auto", voice(1.0));
        request.is_partial = true;
        let answer = answer_command(&mut decoder, &mut prior, &request).expect("answer");
        assert_eq!(languages(&decoder), ["it"]);
        assert_eq!(answer.text, "apri il");
        assert_eq!(prior.language(), Some("it"));
    }

    #[test]
    fn a_partial_in_auto_with_no_prior_decodes_nothing() {
        let mut decoder = Fake::new(vec![("en", "open")], None);
        let mut request = job("auto", voice(1.0));
        request.is_partial = true;
        let answer = answer_command(&mut decoder, &mut Prior::default(), &request).expect("answer");
        assert_eq!(answer, CommandAnswer::empty());
        assert!(decoder.calls.is_empty());
    }

    #[test]
    fn the_encoder_window_follows_the_phrase_with_a_floor_and_a_ceiling() {
        let short = audio_ctx_for(SAMPLE_RATE, false);
        let long = audio_ctx_for(SAMPLE_RATE * 6, false);
        assert_eq!(short, FINAL_FLOOR_FRAMES as i32);
        assert!(long > short);
        assert_eq!(long % FRAME_STEP as i32, 0);
        assert_eq!(audio_ctx_for(SAMPLE_RATE * 60, false), MAX_FRAMES as i32);
        assert!(audio_ctx_for(SAMPLE_RATE / 2, true) < audio_ctx_for(SAMPLE_RATE / 2, false));
    }

    #[test]
    fn the_decoder_gets_a_padded_window_sized_for_it_and_the_prompt() {
        let mut decoder = Fake::new(vec![("en", "open ledger-core")], None);
        let mut request = job("en", voice(2.0));
        request.vocabulary = vec![
            "ledger-core".to_string(),
            " ".to_string(),
            "ledger-core".to_string(),
        ];
        answer_command(&mut decoder, &mut Prior::default(), &request).expect("answer");
        let heard = &decoder.calls[0];
        assert_eq!(heard.prompt, "ledger-core");
        assert_eq!(heard.samples, request.samples.len() + SAMPLE_RATE * 3 / 10);
        assert_eq!(heard.audio_ctx, audio_ctx_for(heard.samples, false));
    }

    #[test]
    fn the_names_of_sounds_are_not_words() {
        assert_eq!(without_sounds("*tip, click, click,"), "");
        assert_eq!(without_sounds("[BLANK_AUDIO]"), "");
        assert_eq!(
            without_sounds("*click* open ledger-core (typing)"),
            "open ledger-core"
        );
        assert_eq!(without_sounds("merge 318"), "merge 318");
    }

    #[test]
    fn typing_heard_as_a_sound_says_nothing_and_settles_no_language() {
        let mut decoder = Fake::new(
            vec![("en", "*tip, click, click, click,")],
            Some(vec![guess("en", 0.99)]),
        );
        let mut prior = Prior::default();
        let answered = answer_command(&mut decoder, &mut prior, &job("auto", voice(2.0))).unwrap();
        assert_eq!(answered.text, "");
        assert_eq!(answered.settled, None);
    }

    #[test]
    fn a_phrase_the_model_loops_is_cut_back_to_one_pass() {
        assert_eq!(
            without_loops("Open the calendar. Open the calendar."),
            "Open the calendar."
        );
        assert_eq!(
            without_loops("Apri il calendario. Apri il calendario. Apri il calend"),
            "Apri il calendario."
        );
        assert_eq!(without_loops("stop"), "stop");
        assert_eq!(without_loops("no no"), "no no");
        assert_eq!(without_loops("the the the the"), "the");
        assert_eq!(
            without_loops("Apri la sessione Core e mostra. Apri la sessione Core e"),
            "Apri la sessione Core e mostra."
        );
        assert_eq!(without_loops("stop the stop"), "stop the stop");
        assert_eq!(
            without_loops("open ledger-core then open notify-relay"),
            "open ledger-core then open notify-relay"
        );
    }

    #[test]
    fn a_repeated_phrase_is_detected_and_a_plain_command_is_not() {
        assert!(is_repeating(
            "archivia questa sessione archivi a questa sessione archivi a questa sessione arch",
            18
        ));
        assert!(is_repeating("no no no no", 18));
        assert!(is_repeating("one two three four five six", 5));
        assert!(!is_repeating("archivia questa sessione", 12));
        assert!(!is_repeating("deploy notify-relay to staging", 12));
        assert!(!is_repeating("open ledger-core then open notify-relay", 18));
    }

    #[test]
    fn a_looping_decode_is_redone_without_the_vocabulary_prompt() {
        let mut decoder = Fake::new(vec![("it", "archivia questa sessione")], None);
        decoder.loop_with_prompt =
            Some("archivia questa sessione archivi a questa sessione archivi a questa sessione");
        let mut request = job("it", voice(1.5));
        request.vocabulary = vec!["archivia".to_string(), "ledger-core".to_string()];
        let answer = answer_command(&mut decoder, &mut Prior::default(), &request).unwrap();

        assert_eq!(answer.text, "archivia questa sessione");
        assert_eq!(decoder.calls.len(), 2);
        assert!(!decoder.calls[0].prompt.is_empty());
        assert_eq!(decoder.calls[1].prompt, "");
    }

    #[test]
    fn a_clean_decode_is_never_redone() {
        let mut decoder = Fake::new(vec![("it", "archivia questa sessione")], None);
        let mut request = job("it", voice(1.5));
        request.vocabulary = vec!["archivia".to_string()];
        answer_command(&mut decoder, &mut Prior::default(), &request).unwrap();

        assert_eq!(decoder.calls.len(), 1);
    }

    #[test]
    fn the_token_cap_follows_the_phrase_length() {
        assert_eq!(max_tokens_for(SAMPLE_RATE), 12);
        assert!(max_tokens_for(SAMPLE_RATE * 6) > max_tokens_for(SAMPLE_RATE * 2));
        assert_eq!(max_tokens_for(SAMPLE_RATE * 600), MAX_TOKENS as i32);
    }

    #[test]
    fn the_prompt_is_capped_near_two_hundred_tokens_and_keeps_order() {
        let names: Vec<String> = (0..400).map(|index| format!("project-{index}")).collect();
        let prompt = prompt_of(&names);
        assert!(prompt.starts_with("project-0, project-1"));
        assert!(prompt.chars().count() <= PROMPT_TOKEN_CAP * CHARS_PER_TOKEN);
        assert!(prompt.split(", ").count() < names.len());
    }
}
