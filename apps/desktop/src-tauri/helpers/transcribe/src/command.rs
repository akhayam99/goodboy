use std::collections::{HashMap, HashSet};

use crate::evidence::{
    is_invented, lean_of, probability_of, strongest, Candidate, LanguageWords, Measure, Scene,
    Spoken,
};
use crate::guard::{is_stock_phrase, normalized, without_credits};
use crate::pipeline::{CommandDecode, Decoded, Decoder, Guess, AUTO_LANGUAGE};
use crate::prior::{vocabulary_hits, Prior};
use crate::vad::{has_voice, spoken_range, voiced_ms, SAMPLE_RATE};

pub const COMMAND_LANGUAGES: [&str; 5] = ["it", "en", "es", "fr", "de"];
const HEARD_ELSEWHERE_MASS: f32 = 0.25;
const LANGUAGE_FAMILIES: [&[&str]; 2] = [
    &["it", "es", "fr", "pt", "gl", "ca", "oc", "ro", "la"],
    &["en", "de", "nl", "af", "lb", "da", "sv", "no", "nn"],
];
pub const FIRST_PASS_LANGUAGE: &str = "en";
pub const MIN_CONFIDENCE: f32 = 0.6;
pub const SURE_DETECTION: f32 = 0.9;
pub const PROMPT_WORDS: usize = 12;
pub const PROMPT_WORD_LETTERS: usize = 4;
pub const PROMPT_TOKEN_CAP: usize = 300;
pub const BRIEF_MS: u64 = 2_500;
pub const ENCODER_FRAMES_PER_SECOND: usize = 50;
pub const FINAL_FLOOR_FRAMES: usize = 320;
pub const PARTIAL_FLOOR_FRAMES: usize = 192;
pub const WIDE_FRAMES: usize = 1_024;
pub const CLEAR_LOG_PROBABILITY: f32 = -0.12;
const WIDE_LOSS: f32 = 0.3;
pub const MAX_FRAMES: usize = 1_500;
const FRAME_STEP: usize = 32;
const MIN_LOOP_TAIL: usize = 2;
const TOKENS_PER_SECOND: usize = 7;
const TOKEN_SLACK: usize = 5;
const MIN_TOKENS: usize = 12;
const MAX_TOKENS: usize = 220;
const WINDOW_SAMPLES: usize = SAMPLE_RATE * 30;
const TAIL_SILENCE_MS: usize = 300;
const MIN_SAMPLES: usize = SAMPLE_RATE / 10;
const QUIET_RMS: f32 = 0.01;
const CHARS_PER_TOKEN: usize = 3;
const SOUND_MARKS: [(char, char); 4] =
    [('*', '*'), ('[', ']'), ('(', ')'), ('\u{266a}', '\u{266a}')];
const SOUND_NAME_WORDS: usize = 4;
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
    pub words: LanguageWords,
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
            continue;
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

fn is_sound_name(inside: &str) -> bool {
    inside.split_whitespace().count() <= SOUND_NAME_WORDS
}

pub fn without_sounds(text: &str) -> String {
    let mut kept = String::new();
    let mut rest = text;
    while let Some(at) = rest.find(|letter| SOUND_MARKS.iter().any(|(start, _)| *start == letter)) {
        let (before, marked) = rest.split_at(at);
        kept.push_str(before);
        let open = marked.chars().next().unwrap_or_default();
        let inside = &marked[open.len_utf8()..];
        let close = SOUND_MARKS
            .iter()
            .find(|(start, _)| *start == open)
            .map_or(open, |(_, end)| *end);
        let Some(end) = inside.find(close) else {
            let is_all_sound = normalized(&kept).is_empty();
            rest = if is_all_sound { "" } else { inside };
            continue;
        };
        kept.push(' ');
        let named = &inside[..end];
        if !is_sound_name(named) {
            kept.push_str(named);
            kept.push(' ');
        }
        rest = &inside[end + close.len_utf8()..];
    }
    kept.push_str(rest);
    kept.split_whitespace().collect::<Vec<_>>().join(" ")
}

fn mean_log_probability(decoded: &Decoded) -> f32 {
    let spoken: Vec<f32> = decoded
        .segments
        .iter()
        .filter(|segment| !normalized(&segment.text).is_empty())
        .map(|segment| segment.log_probability)
        .collect();
    if spoken.is_empty() {
        return 0.0;
    }
    spoken.iter().sum::<f32>() / spoken.len() as f32
}

fn spoken_of(decoded: &Decoded, pass: &Pass, is_placed: bool) -> Spoken {
    let text = decoded
        .segments
        .iter()
        .map(|segment| segment.text.trim())
        .filter(|text| !normalized(text).is_empty())
        .collect::<Vec<_>>()
        .join(" ");
    let text = without_loops(&without_credits(&without_sounds(&text)));
    let words = normalized(&text);
    let log_probability = mean_log_probability(decoded);
    let nothing = Spoken {
        text: String::new(),
        log_probability,
    };
    if words.is_empty() {
        return nothing;
    }
    if (pass.is_quiet || !is_placed) && is_hallucination(&words) {
        return nothing;
    }
    let measure = Measure {
        log_probability,
        voiced_ms: pass.voiced_ms,
        letters: words.chars().filter(|letter| *letter != ' ').count(),
    };
    if is_invented(&measure) {
        return nothing;
    }
    Spoken {
        text,
        log_probability,
    }
}

fn is_offered(language: &str, offered: &[String]) -> bool {
    COMMAND_LANGUAGES.contains(&language)
        && (offered.is_empty() || offered.iter().any(|entry| entry == language))
}

struct Ranked {
    guesses: Vec<Guess>,
    mass: f32,
}

impl Ranked {
    fn heard(&self) -> f32 {
        self.guesses
            .first()
            .map_or(0.0, |top| top.probability * self.mass)
    }

    fn is_sure(&self) -> bool {
        self.heard() >= SURE_DETECTION
    }

    fn is_likely(&self) -> bool {
        self.heard() >= MIN_CONFIDENCE
    }
}

fn closest_offered<'a>(language: &str, kept: &'a mut [Guess]) -> Option<&'a mut Guess> {
    let family = LANGUAGE_FAMILIES
        .iter()
        .find(|family| family.contains(&language))?;
    kept.iter_mut()
        .filter(|guess| family.contains(&guess.language.as_str()))
        .max_by(|a, b| a.probability.total_cmp(&b.probability))
}

fn ranked_offered(guesses: Vec<Guess>, offered: &[String]) -> Option<Ranked> {
    let (mut kept, others): (Vec<Guess>, Vec<Guess>) = guesses
        .into_iter()
        .partition(|guess| is_offered(&guess.language, offered));
    let heard: f32 = kept.iter().map(|guess| guess.probability).sum();
    let borrowed = others.into_iter().filter(|_| heard < HEARD_ELSEWHERE_MASS);
    for other in borrowed {
        if let Some(near) = closest_offered(&other.language, &mut kept) {
            near.probability += other.probability;
        }
    }
    let mass: f32 = kept.iter().map(|guess| guess.probability).sum();
    if mass <= 0.0 {
        return None;
    }
    let mut guesses: Vec<Guess> = kept
        .into_iter()
        .map(|guess| Guess {
            probability: guess.probability / mass,
            language: guess.language,
        })
        .collect();
    guesses.sort_by(|a, b| b.probability.total_cmp(&a.probability));
    Some(Ranked { guesses, mass })
}

fn padded(samples: &[f32]) -> Vec<f32> {
    let length = samples.len() + SAMPLE_RATE * TAIL_SILENCE_MS / 1_000;
    let mut audio = samples.to_vec();
    audio.resize(length.min(WINDOW_SAMPLES), 0.0);
    audio
}

struct Pass<'a> {
    audio: &'a [f32],
    vocabulary: &'a [String],
    words: &'a LanguageWords,
    audio_ctx: i32,
    max_tokens: i32,
    is_quiet: bool,
    is_partial: bool,
    voiced_ms: u64,
}

struct Take<'a> {
    language: &'a str,
    is_placed: bool,
}

fn prompt_for(pass: &Pass, language: &str) -> String {
    let own = pass.words.get(language).map_or(&[][..], Vec::as_slice);
    let listed: Vec<String> = own
        .iter()
        .filter(|word| word.chars().count() >= PROMPT_WORD_LETTERS)
        .take(PROMPT_WORDS)
        .chain(pass.vocabulary)
        .cloned()
        .collect();
    prompt_of(&listed)
}

fn decode_with(
    decoder: &mut impl Decoder,
    pass: &Pass,
    prompt: &str,
    take: &Take,
) -> Result<Spoken, String> {
    let decoded = decoder.decode_command(&CommandDecode {
        samples: pass.audio,
        language: take.language,
        prompt,
        audio_ctx: pass.audio_ctx,
        max_tokens: pass.max_tokens,
    })?;
    Ok(spoken_of(&decoded, pass, take.is_placed))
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

fn decode_in(decoder: &mut impl Decoder, pass: &Pass, take: &Take) -> Result<Spoken, String> {
    let prompt = prompt_for(pass, take.language);
    let mut spoken = decode_with(decoder, pass, &prompt, take)?;
    if !is_repeating(&spoken.text, pass.max_tokens) {
        return Ok(spoken);
    }
    let is_short = pass.audio_ctx <= FINAL_FLOOR_FRAMES as i32;
    let is_whole = pass.audio_ctx >= MAX_FRAMES as i32;
    if !pass.is_partial && !is_short && !is_whole {
        let whole = Pass {
            audio_ctx: MAX_FRAMES as i32,
            ..*pass
        };
        spoken = decode_with(decoder, &whole, &prompt, take)?;
        if !is_repeating(&spoken.text, pass.max_tokens) {
            return Ok(spoken);
        }
    }
    if prompt.is_empty() {
        return Ok(spoken);
    }
    let plain = decode_with(decoder, pass, "", take)?;
    let hits = |candidate: &Spoken| vocabulary_hits(&candidate.text, pass.vocabulary);
    let is_plain_clean = !is_repeating(&plain.text, pass.max_tokens);
    Ok(match is_plain_clean || hits(&plain) > hits(&spoken) {
        true => plain,
        false => spoken,
    })
}

fn has_only_known_words(pass: &Pass, language: &str, text: &str) -> bool {
    let own = pass.words.get(language).map_or(&[][..], Vec::as_slice);
    let names = normalized(&pass.vocabulary.join(" "));
    normalized(text).split(' ').all(|word| {
        own.iter().any(|entry| entry == word) || names.split(' ').any(|name| name == word)
    })
}

fn look_again(
    decoder: &mut impl Decoder,
    pass: &Pass,
    language: &str,
    spoken: Spoken,
) -> Result<Spoken, String> {
    let is_wide = pass.audio_ctx >= WIDE_FRAMES as i32;
    if spoken.text.is_empty()
        || is_wide
        || spoken.log_probability > CLEAR_LOG_PROBABILITY
        || pass.words.is_empty()
        || has_only_known_words(pass, language, &spoken.text)
    {
        return Ok(spoken);
    }
    let wide = Pass {
        audio_ctx: WIDE_FRAMES as i32,
        ..*pass
    };
    let again = decode_in(decoder, &wide, &placed(language))?;
    let is_worse = again.text.is_empty()
        || is_repeating(&again.text, pass.max_tokens)
        || again.log_probability < spoken.log_probability - WIDE_LOSS;
    Ok(match is_worse {
        true => spoken,
        false => again,
    })
}

fn rivals_of(held: Option<&str>, ranked: &Ranked) -> Vec<String> {
    let top = ranked.guesses[0].language.clone();
    let second = ranked.guesses.get(1).map(|guess| guess.language.clone());
    match held {
        Some(held) if held != top => vec![top, held.to_string()],
        _ => std::iter::once(top).chain(second).collect(),
    }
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
    let audio = padded(&job.samples[spoken_range(&job.samples)]);
    let pass = Pass {
        audio: &audio,
        vocabulary: &job.vocabulary,
        words: &job.words,
        audio_ctx: audio_ctx_for(audio.len(), job.is_partial),
        max_tokens: max_tokens_for(audio.len()),
        is_quiet: root_mean_square(&job.samples) < QUIET_RMS,
        is_partial: job.is_partial,
        voiced_ms: voiced_ms(&job.samples),
    };
    if job.language != AUTO_LANGUAGE {
        let mut spoken = decode_in(decoder, &pass, &placed(&job.language))?;
        if !job.is_partial {
            spoken = look_again(decoder, &pass, &job.language, spoken)?;
        }
        return Ok(answer(spoken.text, job.language.clone(), 1.0));
    }
    let held = prior
        .language()
        .filter(|language| is_offered(language, &job.offered))
        .map(str::to_string);
    if job.is_partial {
        let Some(language) = held else {
            return Ok(CommandAnswer::empty());
        };
        let spoken = decode_in(decoder, &pass, &placed(&language))?;
        return Ok(answer(spoken.text, language, 0.0));
    }
    let ranked = decoder
        .command_guesses(&audio)
        .and_then(|guesses| ranked_offered(guesses, &job.offered));
    let Some(ranked) = ranked else {
        let language = held.unwrap_or_else(|| FIRST_PASS_LANGUAGE.to_string());
        let spoken = decode_in(decoder, &pass, &placed(&language))?;
        return Ok(answer(spoken.text, language, 0.0));
    };
    let top = &ranked.guesses[0];
    let is_turn = held
        .as_deref()
        .is_some_and(|language| language != top.language);
    if ranked.is_sure() && !(is_turn && pass.voiced_ms < BRIEF_MS) {
        let first = decode_in(decoder, &pass, &placed(&top.language))?;
        let is_other = is_turn && lean_of(&first.text, &top.language, &job.words) < 0.0;
        if !is_other {
            let spoken = look_again(decoder, &pass, &top.language, first)?;
            if !spoken.text.is_empty() {
                prior.settle(&top.language, true);
            }
            return Ok(answer(spoken.text, top.language.clone(), top.probability));
        }
    }
    let gate = decode_with(decoder, &pass, "", &doubted(&top.language))?;
    if gate.text.is_empty() {
        return Ok(CommandAnswer::empty());
    }
    let mut candidates = Vec::new();
    for language in rivals_of(held.as_deref(), &ranked) {
        let spoken = decode_in(decoder, &pass, &doubted(&language))?;
        candidates.push(Candidate { language, spoken });
    }
    let scene = Scene {
        ranked: &ranked.guesses,
        mass: ranked.mass,
        words: &job.words,
        held: held.as_deref(),
        voiced_ms: pass.voiced_ms,
    };
    let first = strongest(candidates, &scene).expect("a candidate");
    let winner = Candidate {
        spoken: look_again(decoder, &pass, &first.language, first.spoken)?,
        language: first.language,
    };
    let is_confident = winner.language == top.language && ranked.is_likely();
    if !winner.spoken.text.is_empty() {
        prior.settle(&winner.language, is_confident);
    }
    let probability = probability_of(&ranked.guesses, &winner.language);
    Ok(answer(winner.spoken.text, winner.language, probability))
}

fn placed(language: &str) -> Take<'_> {
    Take {
        language,
        is_placed: true,
    }
}

fn doubted(language: &str) -> Take<'_> {
    Take {
        language,
        is_placed: false,
    }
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
        likelihoods: Vec<(&'static str, f32)>,
        loop_with_prompt: Option<&'static str>,
        wide_says: Option<&'static str>,
        whole_says: Option<&'static str>,
        wide_likelihood: Option<f32>,
    }

    impl Fake {
        fn new(says: Vec<(&'static str, &'static str)>, guesses: Option<Vec<Guess>>) -> Self {
            Fake {
                calls: Vec::new(),
                says,
                guesses,
                likelihoods: Vec::new(),
                loop_with_prompt: None,
                wide_says: None,
                whole_says: None,
                wide_likelihood: None,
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
            let is_wide = job.audio_ctx == WIDE_FRAMES as i32;
            let is_whole = job.audio_ctx == MAX_FRAMES as i32;
            let text = match (self.loop_with_prompt, job.prompt.is_empty()) {
                _ if is_whole && self.whole_says.is_some() => self.whole_says.unwrap_or(said),
                (Some(looped), false) => looped,
                _ if is_wide => self.wide_says.unwrap_or(said),
                _ => said,
            };
            Ok(Decoded {
                segments: vec![DecodedSegment {
                    start_ms: 0,
                    end_ms: 500,
                    text: text.to_string(),
                    no_speech: 0.0,
                    log_probability: self.wide_likelihood.filter(|_| is_wide).unwrap_or_else(
                        || {
                            self.likelihoods
                                .iter()
                                .find(|(language, _)| *language == job.language)
                                .map_or(0.0, |(_, value)| *value)
                        },
                    ),
                }],
            })
        }

        fn command_guesses(&mut self, _: &[f32]) -> Option<Vec<Guess>> {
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
            words: LanguageWords::new(),
            offered: Vec::new(),
            settled: None,
            is_partial: false,
            samples,
        }
    }

    fn words_of(lists: &[(&str, &[&str])]) -> LanguageWords {
        lists
            .iter()
            .map(|(language, words)| {
                (
                    language.to_string(),
                    words.iter().map(|word| word.to_string()).collect(),
                )
            })
            .collect()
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
    fn a_stock_phrase_the_detector_cannot_place_is_dropped_but_a_placed_one_is_kept() {
        let says = vec![("en", "Thank you."), ("it", "Grazie a tutti.")];
        let unplaced = Some(vec![guess("en", 0.7), guess("it", 0.01), guess("ja", 0.29)]);
        let mut doubtful = Fake::new(says.clone(), unplaced);
        let dropped = answer_command(
            &mut doubtful,
            &mut Prior::default(),
            &job("auto", voice(1.0)),
        )
        .expect("answer");
        assert_eq!(dropped, CommandAnswer::empty());
        assert_eq!(languages(&doubtful), ["en"]);
        let mut clear = Fake::new(says, Some(vec![guess("en", 0.99), guess("it", 0.01)]));
        let kept = answer_command(&mut clear, &mut Prior::default(), &job("auto", voice(1.0)))
            .expect("answer");
        assert_eq!(kept.text, "Thank you.");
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

    fn auto(decoder: &mut Fake, prior: &mut Prior, words: &[(&str, &[&str])]) -> CommandAnswer {
        let mut request = job("auto", voice(1.5));
        request.words = words_of(words);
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
    fn an_unsure_detector_checks_the_plain_decode_then_the_two_best_languages() {
        let mut decoder = Fake::new(
            vec![("en", "apple a calendar"), ("it", "apri il calendario")],
            Some(vec![guess("it", 0.8), guess("en", 0.15), guess("es", 0.05)]),
        );
        let mut prior = Prior::default();
        let answer = auto(&mut decoder, &mut prior, &[]);
        assert_eq!(languages(&decoder), ["it", "it", "en"]);
        assert_eq!(decoder.calls[0].prompt, "");
        assert_eq!(answer.language.as_deref(), Some("it"));
        assert_eq!(answer.text, "apri il calendario");
        assert_eq!(prior.language(), Some("it"));
    }

    #[test]
    fn between_two_unsure_languages_the_words_of_the_app_win() {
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
            &[("it", &["mergia", "la", "di"]), ("en", &["open", "show"])],
        );
        assert_eq!(languages(&decoder), ["en", "en", "it"]);
        assert_eq!(answer.language.as_deref(), Some("it"));
        assert!(answer.text.starts_with("Mergia"));
    }

    #[test]
    fn a_phrase_with_an_unknown_word_is_read_again_in_a_wider_window() {
        let mut decoder = Fake::new(
            vec![("it", "Atri il calendario")],
            Some(vec![guess("it", 0.99)]),
        );
        decoder.likelihoods = vec![("it", -0.5)];
        decoder.wide_says = Some("Apri il calendario");
        let answer = auto(
            &mut decoder,
            &mut Prior::default(),
            &[("it", &["apri", "il", "calendario"])],
        );
        assert_eq!(answer.text, "Apri il calendario");
        assert_eq!(decoder.calls.len(), 2);
        assert_eq!(decoder.calls[1].audio_ctx, WIDE_FRAMES as i32);
    }

    #[test]
    fn a_clear_phrase_is_read_once_even_with_an_unknown_word() {
        let mut decoder = Fake::new(
            vec![("it", "Apri il quaderno")],
            Some(vec![guess("it", 0.99)]),
        );
        decoder.likelihoods = vec![("it", -0.05)];
        let answer = auto(&mut decoder, &mut Prior::default(), &[("it", &["apri"])]);
        assert_eq!(answer.text, "Apri il quaderno");
        assert_eq!(decoder.calls.len(), 1);
    }

    #[test]
    fn a_wider_read_that_is_much_less_likely_is_dropped() {
        let mut decoder = Fake::new(
            vec![("it", "Passa la scheda")],
            Some(vec![guess("it", 0.99)]),
        );
        decoder.likelihoods = vec![("it", -0.4)];
        decoder.wide_says = Some("passale a scada");
        decoder.wide_likelihood = Some(-1.0);
        let answer = auto(&mut decoder, &mut Prior::default(), &[("it", &["apri"])]);
        assert_eq!(answer.text, "Passa la scheda");
        assert_eq!(decoder.calls.len(), 2);
    }

    #[test]
    fn a_phrase_of_known_words_and_names_is_read_once() {
        let mut decoder = Fake::new(
            vec![("it", "Apri payments-api")],
            Some(vec![guess("it", 0.99)]),
        );
        decoder.likelihoods = vec![("it", -0.5)];
        let answer = answer_command(
            &mut decoder,
            &mut Prior::default(),
            &CommandJob {
                vocabulary: vec!["payments-api".to_string()],
                words: words_of(&[("it", &["apri"])]),
                ..job(AUTO_LANGUAGE, voice(1.0))
            },
        )
        .expect("answer");
        assert_eq!(answer.text, "Apri payments-api");
        assert_eq!(decoder.calls.len(), 1);
    }

    #[test]
    fn a_wider_read_that_hears_nothing_keeps_the_first_words() {
        let mut decoder = Fake::new(
            vec![("it", "Atri il calendario")],
            Some(vec![guess("it", 0.99)]),
        );
        decoder.likelihoods = vec![("it", -0.5)];
        decoder.wide_says = Some("");
        let answer = auto(&mut decoder, &mut Prior::default(), &[("it", &["apri"])]);
        assert_eq!(answer.text, "Atri il calendario");
    }

    #[test]
    fn live_words_never_wait_for_a_wider_read() {
        let mut decoder = Fake::new(vec![("it", "Atri il")], None);
        answer_command(
            &mut decoder,
            &mut Prior::default(),
            &CommandJob {
                words: words_of(&[("it", &["apri"])]),
                is_partial: true,
                ..job("it", voice(1.0))
            },
        )
        .expect("answer");
        assert_eq!(decoder.calls.len(), 1);
    }

    #[test]
    fn each_language_is_decoded_with_its_own_words_and_the_names() {
        let mut decoder = Fake::new(
            vec![("en", "open ledger-core"), ("it", "apri ledger-core")],
            Some(vec![guess("en", 0.5), guess("it", 0.5)]),
        );
        let mut request = job("auto", voice(1.5));
        request.vocabulary = vec!["ledger-core".to_string()];
        request.words = words_of(&[("it", &["apri", "la"]), ("en", &["open", "the"])]);
        answer_command(&mut decoder, &mut Prior::default(), &request).expect("answer");
        let prompts: Vec<&str> = decoder
            .calls
            .iter()
            .map(|call| call.prompt.as_str())
            .collect();
        assert_eq!(prompts, ["", "open, ledger-core", "apri, ledger-core"]);
    }

    #[test]
    fn the_prompt_takes_only_the_first_words_of_a_long_list() {
        let many: Vec<String> = (0..PROMPT_WORDS + 20)
            .map(|index| format!("word{index}"))
            .collect();
        let mut decoder = Fake::new(vec![("it", "apri")], None);
        let mut request = job("it", voice(1.5));
        request.words = LanguageWords::from([("it".to_string(), many)]);
        answer_command(&mut decoder, &mut Prior::default(), &request).expect("answer");
        assert_eq!(decoder.calls[0].prompt.split(", ").count(), PROMPT_WORDS);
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
            Some(vec![guess("es", 0.3), guess("it", 0.65), guess("en", 0.05)]),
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
    fn a_tie_goes_to_the_detected_language_not_the_held_one() {
        let mut decoder = Fake::new(
            vec![("it", "apri il calendario"), ("en", "open the calendar")],
            Some(vec![guess("en", 0.7), guess("it", 0.3)]),
        );
        let mut prior = settled("it");
        let answer = auto(&mut decoder, &mut prior, &[]);
        assert_eq!(languages(&decoder), ["en", "en", "it"]);
        assert_eq!(answer.language.as_deref(), Some("en"));
        assert_eq!(answer.text, "open the calendar");
    }

    fn short_auto(decoder: &mut Fake, prior: &mut Prior) -> CommandAnswer {
        answer_command(decoder, prior, &job("auto", voice(0.4))).expect("answer")
    }

    #[test]
    fn a_short_italian_phrase_after_english_ones_is_written_in_italian() {
        let mut decoder = Fake::new(
            vec![("en", "cool dinner do"), ("it", "chiudine due")],
            Some(vec![guess("en", 0.55), guess("it", 0.45)]),
        );
        decoder.likelihoods = vec![("en", -0.9), ("it", -0.2)];
        let mut prior = settled("en");
        let answer = short_auto(&mut decoder, &mut prior);
        assert_eq!(languages(&decoder), ["en", "en", "it"]);
        assert_eq!(answer.language.as_deref(), Some("it"));
        assert_eq!(answer.text, "chiudine due");
    }

    #[test]
    fn a_doubtful_decode_in_the_held_language_is_checked_in_the_next_one() {
        let mut decoder = Fake::new(
            vec![
                ("en", "my street layman difficulty"),
                ("it", "mostrami le modifiche di oggi"),
            ],
            Some(vec![guess("en", 0.7), guess("it", 0.3)]),
        );
        decoder.likelihoods = vec![("en", -1.1), ("it", -0.15)];
        let mut prior = settled("en");
        let answer = auto(&mut decoder, &mut prior, &[]);
        assert_eq!(answer.language.as_deref(), Some("it"));
        assert_eq!(prior.language(), Some("en"));
    }

    #[test]
    fn the_words_alone_never_beat_a_much_likelier_decode() {
        let mut decoder = Fake::new(
            vec![
                ("en", "open the calendar for tomorrow"),
                ("it", "open ledger-core"),
            ],
            Some(vec![guess("en", 0.7), guess("it", 0.3)]),
        );
        decoder.likelihoods = vec![("en", -0.1), ("it", -1.3)];
        let mut prior = settled("it");
        let answer = auto(&mut decoder, &mut prior, &[("it", &["open"])]);
        assert_eq!(answer.language.as_deref(), Some("en"));
    }

    #[test]
    fn a_held_language_that_is_no_longer_offered_never_wins() {
        let mut decoder = Fake::new(
            vec![("de", "öffne den kalender"), ("it", "apri il calendario")],
            Some(vec![guess("de", 0.6), guess("it", 0.3), guess("en", 0.1)]),
        );
        let mut prior = settled("de");
        let answer = answer_command(&mut decoder, &mut prior, &spoken_only(&["it", "en"], None))
            .expect("answer");
        assert!(!languages(&decoder).contains(&"de"));
        assert_eq!(answer.language.as_deref(), Some("it"));
    }

    #[test]
    fn coming_back_to_the_first_language_is_as_quick_as_leaving_it() {
        let mut decoder = Fake::new(
            vec![("it", "apri il calendario"), ("en", "open the calendar")],
            Some(vec![guess("en", 0.9), guess("it", 0.1)]),
        );
        let mut prior = settled("it");
        auto(&mut decoder, &mut prior, &[]);
        assert_eq!(prior.language(), Some("it"));
        auto(&mut decoder, &mut prior, &[]);
        assert_eq!(prior.language(), Some("en"));
        decoder.guesses = Some(vec![guess("it", 0.9), guess("en", 0.1)]);
        let back = auto(&mut decoder, &mut prior, &[]);
        assert_eq!(back.text, "apri il calendario");
        assert_eq!(prior.language(), Some("en"));
        auto(&mut decoder, &mut prior, &[]);
        assert_eq!(prior.language(), Some("it"));
    }

    #[test]
    fn words_invented_on_a_burst_of_noise_are_dropped_and_settle_nothing() {
        let mut unlikely = Fake::new(vec![("en", "Harbor.")], Some(vec![guess("en", 0.9)]));
        unlikely.likelihoods = vec![("en", -1.7)];
        let mut prior = Prior::default();
        let dropped = short_auto(&mut unlikely, &mut prior);
        assert_eq!(dropped, CommandAnswer::empty());
        assert_eq!(prior.language(), None);
    }

    #[test]
    fn a_real_short_command_survives_the_noise_measure() {
        for (language, word) in [("it", "sì"), ("en", "stop"), ("en", "undo"), ("it", "apri")] {
            let mut decoder = Fake::new(vec![(language, word)], None);
            decoder.likelihoods = vec![(language, -0.4)];
            let answer = answer_command(
                &mut decoder,
                &mut Prior::default(),
                &job(language, voice(0.4)),
            )
            .expect("answer");
            assert_eq!(answer.text, word);
        }
    }

    #[test]
    fn an_empty_plain_decode_on_unsure_audio_ends_the_phrase() {
        let mut decoder = Fake::new(
            vec![("en", "[typing]"), ("it", "una cosa")],
            Some(vec![guess("en", 0.55), guess("it", 0.45)]),
        );
        let mut prior = settled("en");
        let answer = short_auto(&mut decoder, &mut prior);
        assert_eq!(languages(&decoder), ["en"]);
        assert_eq!(
            answer,
            CommandAnswer {
                settled: Some("en".to_string()),
                ..CommandAnswer::empty()
            }
        );
    }

    #[test]
    fn a_sure_detector_spares_the_second_decode_of_a_long_phrase() {
        let mut decoder = Fake::new(
            vec![("it", "apri la sessione di ledger-core"), ("en", "x")],
            Some(vec![guess("it", 0.97), guess("en", 0.03)]),
        );
        decoder.likelihoods = vec![("it", -0.8)];
        let mut prior = settled("it");
        auto(&mut decoder, &mut prior, &[]);
        assert_eq!(languages(&decoder), ["it"]);
    }

    #[test]
    fn a_hopeless_decode_is_dropped_whatever_the_voice() {
        let mut decoder = Fake::new(vec![("it", "in una stazione")], None);
        decoder.likelihoods = vec![("it", -2.4)];
        let answer = answer_command(&mut decoder, &mut Prior::default(), &job("it", voice(2.0)))
            .expect("answer");
        assert_eq!(answer.text, "");
    }

    #[test]
    fn an_unlikely_decode_of_a_long_phrase_is_kept() {
        let mut decoder = Fake::new(vec![("it", "apri la sessione di ledger-core")], None);
        decoder.likelihoods = vec![("it", -1.4)];
        let answer = answer_command(&mut decoder, &mut Prior::default(), &job("it", voice(2.0)))
            .expect("answer");
        assert_eq!(answer.text, "apri la sessione di ledger-core");
    }

    #[test]
    fn a_brief_italian_phrase_the_detector_calls_english_stays_italian() {
        let words: &[(&str, &[&str])] = &[("it", &["apri", "il"]), ("en", &["open", "the"])];
        let mut decoder = Fake::new(
            vec![("en", "April browser"), ("it", "apri il browser")],
            Some(vec![guess("en", 0.95), guess("it", 0.05)]),
        );
        decoder.likelihoods = vec![("en", -0.3), ("it", -0.35)];
        let mut request = job("auto", voice(0.7));
        request.words = words_of(words);
        let answer = answer_command(&mut decoder, &mut settled("it"), &request).expect("answer");
        assert_eq!(answer.text, "apri il browser");
        assert_eq!(answer.language.as_deref(), Some("it"));
    }

    #[test]
    fn a_long_sure_phrase_is_checked_only_when_its_words_are_of_the_held_language() {
        let words: &[(&str, &[&str])] = &[("it", &["apri", "la", "di"]), ("en", &["open", "the"])];
        let long = |decoder: &mut Fake| {
            let mut request = job("auto", voice(4.0));
            request.words = words_of(words);
            answer_command(decoder, &mut settled("it"), &request).expect("answer")
        };
        let ranked = Some(vec![guess("en", 0.92), guess("it", 0.08)]);
        let mut wrong = Fake::new(
            vec![
                ("en", "Apri la pull request di payment api"),
                ("it", "apri la pull request di payments-api"),
            ],
            ranked.clone(),
        );
        wrong.likelihoods = vec![("en", -0.6), ("it", -0.2)];
        assert_eq!(long(&mut wrong).language.as_deref(), Some("it"));
        let mut right = Fake::new(
            vec![("en", "open the board"), ("it", "apri la board")],
            ranked,
        );
        assert_eq!(long(&mut right).text, "open the board");
        assert_eq!(languages(&right), ["en"]);
    }

    #[test]
    fn a_brief_clear_phrase_in_another_language_is_checked_and_kept_but_does_not_move_the_prior() {
        let mut decoder = Fake::new(
            vec![("it", "garbled"), ("en", "open the calendar")],
            Some(vec![guess("en", 0.98), guess("it", 0.02)]),
        );
        let mut prior = settled("it");
        let answer = auto(&mut decoder, &mut prior, &[]);
        assert_eq!(languages(&decoder), ["en", "en", "it"]);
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
    fn italian_heard_as_a_near_language_is_written_in_italian_and_not_put_into_english() {
        let mut decoder = Fake::new(
            vec![
                ("en", "send a message to the lead"),
                ("it", "manda un messaggio al lead"),
            ],
            Some(vec![
                guess("pt", 0.97),
                guess("en", 0.02),
                guess("it", 0.005),
            ]),
        );
        let answer = answer_command(
            &mut decoder,
            &mut Prior::default(),
            &spoken_only(&["it", "en"], None),
        )
        .expect("answer");
        assert_eq!(answer.text, "manda un messaggio al lead");
        assert_eq!(answer.settled.as_deref(), Some("it"));
    }

    #[test]
    fn a_near_language_that_is_offered_keeps_its_own_weight() {
        let mut decoder = Fake::new(
            vec![("it", "apri il calendario"), ("es", "abre el calendario")],
            Some(vec![guess("es", 0.95), guess("it", 0.04)]),
        );
        let request = spoken_only(&["it", "en", "es"], None);
        let answer = answer_command(&mut decoder, &mut Prior::default(), &request).expect("answer");
        assert_eq!(answer.language.as_deref(), Some("es"));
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
    fn a_mark_that_never_closes_and_a_long_aside_keep_the_words() {
        assert_eq!(
            without_sounds("Apri ledger-core (e poi mostra il diff"),
            "Apri ledger-core e poi mostra il diff"
        );
        assert_eq!(
            without_sounds("Il deploy (quello di notify-relay di ieri) è fallito"),
            "Il deploy quello di notify-relay di ieri è fallito"
        );
        assert_eq!(without_sounds("ciao \u{266a}"), "ciao");
    }

    const SAID_ONCE: &str = "Vuoi che faccia il push? Il deploy di notify-relay è fallito.";
    const HEARD_TWICE: &str = "Vuoi che faccia il push? Il deploy di notify-relay è fallito. \
         Il deploy di notify-relay è fallito.";

    fn long_answer(whole: &'static str, is_partial: bool) -> (String, Vec<i32>) {
        let mut decoder = Fake::new(vec![("it", HEARD_TWICE)], None);
        decoder.whole_says = Some(whole);
        let request = CommandJob {
            is_partial,
            ..job("it", voice(12.0))
        };
        let answer = answer_command(&mut decoder, &mut Prior::default(), &request).unwrap();
        let windows = decoder.calls.iter().map(|call| call.audio_ctx).collect();
        (answer.text, windows)
    }

    #[test]
    fn a_sentence_the_model_repeats_is_heard_again_over_the_whole_window() {
        let (text, windows) = long_answer(SAID_ONCE, false);
        assert_eq!(text, SAID_ONCE);
        assert_eq!(windows.len(), 2);
        assert_eq!(windows[1], MAX_FRAMES as i32);
    }

    #[test]
    fn a_sentence_really_said_twice_stays_twice_and_a_partial_never_waits() {
        assert_eq!(long_answer(HEARD_TWICE, false).0, HEARD_TWICE);
        assert_eq!(long_answer(SAID_ONCE, true).1.len(), 1);
    }

    #[test]
    fn a_long_phrase_the_names_make_loop_is_read_again_without_them() {
        let mut decoder = Fake::new(vec![("it", SAID_ONCE)], None);
        decoder.loop_with_prompt = Some(HEARD_TWICE);
        let request = CommandJob {
            vocabulary: vec!["notify-relay".to_string()],
            ..job("it", voice(12.0))
        };
        let answer = answer_command(&mut decoder, &mut Prior::default(), &request).unwrap();
        assert_eq!(answer.text, SAID_ONCE);
        assert_eq!(decoder.calls.len(), 3);
        assert_eq!(decoder.calls[2].prompt, "");
    }

    #[test]
    fn thirty_seconds_of_voice_never_open_a_second_window() {
        let mut decoder = Fake::new(vec![("it", "va bene")], None);
        let request = job("it", tone(30.0, 0.3));
        answer_command(&mut decoder, &mut Prior::default(), &request).unwrap();
        assert_eq!(decoder.calls[0].samples, WINDOW_SAMPLES);
    }

    #[test]
    fn a_long_silence_around_the_words_is_not_given_to_the_model() {
        let mut decoder = Fake::new(vec![("it", "va bene")], None);
        let samples = [silence(3.0), tone(2.0, 0.3), silence(5.0)].concat();
        answer_command(&mut decoder, &mut Prior::default(), &job("it", samples)).unwrap();
        let heard = decoder.calls[0].samples;
        assert!(heard > SAMPLE_RATE * 5 / 2 && heard < SAMPLE_RATE * 7 / 2);
    }

    #[test]
    fn a_credit_nobody_said_is_cut_from_the_end_and_a_said_thanks_stays() {
        for (heard, written) in [
            (
                "Apri ledger-core. Sottotitoli e revisione a cura di QTSS",
                "Apri ledger-core.",
            ),
            (
                "Apri ledger-core. Grazie a tutti.",
                "Apri ledger-core. Grazie a tutti.",
            ),
            ("Grazie.", "Grazie."),
        ] {
            let mut decoder = Fake::new(vec![("it", heard)], None);
            let answer =
                answer_command(&mut decoder, &mut Prior::default(), &job("it", voice(1.0)))
                    .unwrap();
            assert_eq!(answer.text, written);
        }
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
        assert!(max_tokens_for(SAMPLE_RATE * 30) >= 200);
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
