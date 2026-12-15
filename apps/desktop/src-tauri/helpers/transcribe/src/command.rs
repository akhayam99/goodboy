use crate::guard::{is_stock_phrase, normalized, NO_SPEECH_LIMIT};
use crate::pipeline::{CommandDecode, Decoded, Decoder, Guess, AUTO_LANGUAGE};
use crate::vad::{has_voice, SAMPLE_RATE};

pub const COMMAND_LANGUAGES: [&str; 5] = ["it", "en", "es", "fr", "de"];
pub const DEFAULT_LANGUAGE: &str = "en";
pub const MIN_CONFIDENCE: f32 = 0.6;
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
    pub is_partial: bool,
    pub samples: Vec<f32>,
}

#[derive(Debug, Clone, PartialEq)]
pub struct CommandAnswer {
    pub text: String,
    pub language: Option<String>,
    pub probability: f32,
}

impl CommandAnswer {
    fn empty() -> Self {
        CommandAnswer {
            text: String::new(),
            language: None,
            probability: 0.0,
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
    let text = without_loops(&text);
    let words = normalized(&text);
    if words.is_empty() {
        return String::new();
    }
    if (is_quiet || !is_clear) && is_hallucination(&words) {
        return String::new();
    }
    text
}

fn is_offered(language: &str) -> bool {
    COMMAND_LANGUAGES.contains(&language)
}

fn best_offered(guesses: Vec<Guess>) -> Option<Guess> {
    let offered: Vec<Guess> = guesses
        .into_iter()
        .filter(|guess| is_offered(&guess.language))
        .collect();
    let total: f32 = offered.iter().map(|guess| guess.probability).sum();
    if total <= 0.0 {
        return None;
    }
    offered
        .into_iter()
        .map(|guess| Guess {
            probability: guess.probability / total,
            language: guess.language,
        })
        .max_by(|a, b| a.probability.total_cmp(&b.probability))
}

fn padded(samples: &[f32]) -> Vec<f32> {
    let mut audio = samples.to_vec();
    audio.resize(audio.len() + SAMPLE_RATE * TAIL_SILENCE_MS / 1_000, 0.0);
    audio
}

struct Pass<'a> {
    audio: &'a [f32],
    prompt: &'a str,
    audio_ctx: i32,
    max_tokens: i32,
    is_quiet: bool,
}

fn decode_in(decoder: &mut impl Decoder, pass: &Pass, language: &str) -> Result<String, String> {
    let decoded = decoder.decode_command(&CommandDecode {
        samples: pass.audio,
        language,
        prompt: pass.prompt,
        audio_ctx: pass.audio_ctx,
        max_tokens: pass.max_tokens,
    })?;
    Ok(text_of(&decoded, pass.is_quiet))
}

struct Chosen {
    language: String,
    probability: f32,
    is_confident: bool,
}

fn choose(best: Option<Guess>, hint: Option<&String>, first: &str) -> Chosen {
    let Some(best) = best else {
        return Chosen {
            language: first.to_string(),
            probability: 0.0,
            is_confident: false,
        };
    };
    if best.probability >= MIN_CONFIDENCE {
        return Chosen {
            language: best.language,
            probability: best.probability,
            is_confident: true,
        };
    }
    Chosen {
        language: hint.cloned().unwrap_or(best.language),
        probability: best.probability,
        is_confident: false,
    }
}

pub fn answer_command(
    decoder: &mut impl Decoder,
    hint: &mut Option<String>,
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
        audio_ctx: audio_ctx_for(audio.len(), job.is_partial),
        max_tokens: max_tokens_for(audio.len()),
        is_quiet: root_mean_square(&job.samples) < QUIET_RMS,
    };
    let is_explicit = job.language != AUTO_LANGUAGE;
    let first = match is_explicit {
        true => job.language.clone(),
        false => hint.clone().unwrap_or_else(|| DEFAULT_LANGUAGE.to_string()),
    };
    let text = decode_in(decoder, &pass, &first)?;
    if is_explicit || job.is_partial {
        let probability = match is_explicit {
            true => 1.0,
            false => 0.0,
        };
        return Ok(answer(text, first, probability));
    }
    let chosen = choose(
        decoder.command_guesses().and_then(best_offered),
        hint.as_ref(),
        &first,
    );
    if chosen.is_confident {
        *hint = Some(chosen.language.clone());
    }
    if chosen.language == first {
        return Ok(answer(text, first, chosen.probability));
    }
    let again = decode_in(decoder, &pass, &chosen.language)?;
    Ok(answer(again, chosen.language, chosen.probability))
}

fn answer(text: String, language: String, probability: f32) -> CommandAnswer {
    if text.is_empty() {
        return CommandAnswer::empty();
    }
    CommandAnswer {
        text,
        language: Some(language),
        probability,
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
    }

    impl Fake {
        fn new(says: Vec<(&'static str, &'static str)>, guesses: Option<Vec<Guess>>) -> Self {
            Fake {
                calls: Vec::new(),
                says,
                guesses,
                no_speech: 0.0,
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
            let text = self
                .says
                .iter()
                .find(|(language, _)| *language == job.language)
                .map_or("", |(_, text)| *text);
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
            is_partial: false,
            samples,
        }
    }

    #[test]
    fn short_commands_that_a_meeting_would_drop_are_kept() {
        for word in ["stop", "sì", "yes", "annulla"] {
            let mut decoder = Fake::new(vec![("it", word)], None);
            let answer =
                answer_command(&mut decoder, &mut None, &job("it", voice(0.5))).expect("answer");
            assert_eq!(answer.text, word);
        }
    }

    #[test]
    fn the_same_short_command_twice_in_a_row_is_kept() {
        let mut decoder = Fake::new(vec![("en", "stop")], None);
        for _ in 0..2 {
            let answer =
                answer_command(&mut decoder, &mut None, &job("en", voice(0.5))).expect("answer");
            assert_eq!(answer.text, "stop");
        }
    }

    #[test]
    fn silence_and_pure_noise_return_empty_text_without_decoding() {
        let mut decoder = Fake::new(vec![("en", "thank you")], None);
        for samples in [silence(2.0), hiss(2.0, 0.003), hiss(2.0, 0.3), Vec::new()] {
            let answer =
                answer_command(&mut decoder, &mut None, &job("en", samples)).expect("answer");
            assert_eq!(answer, CommandAnswer::empty());
        }
        assert!(decoder.calls.is_empty());
    }

    #[test]
    fn a_silence_hallucination_on_quiet_audio_is_dropped() {
        let quiet: Vec<f32> = voice(1.0).into_iter().map(|value| value * 0.02).collect();
        let mut decoder = Fake::new(vec![("en", "Thank you.")], None);
        let answer = answer_command(&mut decoder, &mut None, &job("en", quiet)).expect("answer");
        assert_eq!(answer, CommandAnswer::empty());
    }

    #[test]
    fn a_hallucination_the_model_doubts_is_dropped_but_clear_speech_is_kept() {
        let mut doubtful = Fake::new(vec![("en", "you")], None);
        doubtful.no_speech = 0.9;
        let dropped =
            answer_command(&mut doubtful, &mut None, &job("en", voice(1.0))).expect("answer");
        assert_eq!(dropped.text, "");
        let mut clear = Fake::new(vec![("en", "you")], None);
        let kept = answer_command(&mut clear, &mut None, &job("en", voice(1.0))).expect("answer");
        assert_eq!(kept.text, "you");
    }

    #[test]
    fn an_explicit_language_decodes_once_and_never_detects() {
        let mut decoder = Fake::new(
            vec![("it", "apri il calendario")],
            Some(vec![guess("en", 1.0)]),
        );
        let answer =
            answer_command(&mut decoder, &mut None, &job("it", voice(1.5))).expect("answer");
        assert_eq!(decoder.calls.len(), 1);
        assert_eq!(decoder.calls[0].language, "it");
        assert_eq!(answer.language.as_deref(), Some("it"));
        assert_eq!(answer.probability, 1.0);
    }

    #[test]
    fn auto_with_a_confident_match_of_the_first_pass_decodes_once() {
        let mut decoder = Fake::new(
            vec![("en", "open the calendar")],
            Some(vec![guess("en", 0.9), guess("it", 0.05), guess("ja", 0.05)]),
        );
        let answer =
            answer_command(&mut decoder, &mut None, &job("auto", voice(1.5))).expect("answer");
        assert_eq!(decoder.calls.len(), 1);
        assert_eq!(answer.text, "open the calendar");
        assert_eq!(answer.language.as_deref(), Some("en"));
    }

    #[test]
    fn auto_redecodes_once_in_the_detected_language_and_remembers_it() {
        let mut decoder = Fake::new(
            vec![("en", "garbled"), ("it", "apri il calendario")],
            Some(vec![guess("it", 0.9), guess("en", 0.1)]),
        );
        let mut hint = None;
        let answer =
            answer_command(&mut decoder, &mut hint, &job("auto", voice(1.5))).expect("answer");
        let languages: Vec<&str> = decoder
            .calls
            .iter()
            .map(|call| call.language.as_str())
            .collect();
        assert_eq!(languages, ["en", "it"]);
        assert_eq!(answer.text, "apri il calendario");
        assert_eq!(hint.as_deref(), Some("it"));
        decoder.calls.clear();
        answer_command(&mut decoder, &mut hint, &job("auto", voice(1.5))).expect("answer");
        assert_eq!(decoder.calls[0].language, "it");
        assert_eq!(decoder.calls.len(), 1);
    }

    #[test]
    fn detection_is_restricted_to_the_offered_languages() {
        let mut decoder = Fake::new(
            vec![("en", "x"), ("de", "öffne den kalender")],
            Some(vec![guess("ja", 0.7), guess("de", 0.2), guess("en", 0.1)]),
        );
        let answer =
            answer_command(&mut decoder, &mut None, &job("auto", voice(1.5))).expect("answer");
        assert_eq!(answer.language.as_deref(), Some("de"));
        assert!(answer.probability > 0.6);
    }

    #[test]
    fn a_low_score_falls_back_to_the_last_detected_language() {
        let mut decoder = Fake::new(
            vec![("fr", "ouvre le calendrier"), ("es", "abre")],
            Some(vec![guess("es", 0.4), guess("fr", 0.3), guess("en", 0.3)]),
        );
        let mut hint = Some("fr".to_string());
        let answer =
            answer_command(&mut decoder, &mut hint, &job("auto", voice(1.5))).expect("answer");
        assert_eq!(decoder.calls.len(), 1);
        assert_eq!(answer.language.as_deref(), Some("fr"));
        assert_eq!(hint.as_deref(), Some("fr"));
    }

    #[test]
    fn a_low_score_without_a_hint_takes_the_best_offered_language() {
        let mut decoder = Fake::new(
            vec![("en", "x"), ("es", "abre el calendario")],
            Some(vec![guess("es", 0.4), guess("fr", 0.3), guess("en", 0.3)]),
        );
        let mut hint = None;
        let answer =
            answer_command(&mut decoder, &mut hint, &job("auto", voice(1.5))).expect("answer");
        assert_eq!(answer.language.as_deref(), Some("es"));
        assert_eq!(hint, None);
    }

    #[test]
    fn a_partial_uses_the_fixed_language_never_detects_and_keeps_the_hint() {
        let mut decoder = Fake::new(vec![("it", "apri il")], Some(vec![guess("en", 1.0)]));
        let mut hint = Some("it".to_string());
        let mut request = job("auto", voice(1.0));
        request.is_partial = true;
        let answer = answer_command(&mut decoder, &mut hint, &request).expect("answer");
        assert_eq!(decoder.calls.len(), 1);
        assert_eq!(answer.text, "apri il");
        assert_eq!(hint.as_deref(), Some("it"));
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
        answer_command(&mut decoder, &mut None, &request).expect("answer");
        let heard = &decoder.calls[0];
        assert_eq!(heard.prompt, "ledger-core");
        assert_eq!(heard.samples, request.samples.len() + SAMPLE_RATE * 3 / 10);
        assert_eq!(heard.audio_ctx, audio_ctx_for(heard.samples, false));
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
