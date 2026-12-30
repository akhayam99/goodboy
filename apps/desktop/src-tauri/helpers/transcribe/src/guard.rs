use std::collections::HashMap;

use crate::protocol::Channel;

pub const NO_SPEECH_LIMIT: f32 = 0.6;
const SHORT_WORDS: usize = 4;
const STOCK_PHRASES: [&str; 9] = [
    "thank you",
    "thanks for watching",
    "thank you for watching",
    "music",
    "musica",
    "grazie per la visione",
    "sottotitoli e revisione a cura di qtss",
    "sottotitoli creati dalla comunita di amara org",
    "sottotitoli a cura di qtss",
];
const STOCK_PREFIXES: [&str; 4] = [
    "subtitles by",
    "sottotitoli e revisione a cura",
    "sottotitoli creati dalla comunit",
    "sottotitoli a cura di",
];
const CREDITS: [&str; 6] = [
    "subtitles by the amara org",
    "sottotitoli e revisione a cura di qtss",
    "sottotitoli a cura di qtss",
    "sottotitoli creati dalla comunità amara org",
    "sottotitoli creati dalla comunità di amara org",
    "subtítulos realizados por la comunidad de amara org",
];
const CREDIT_WORDS: usize = 10;

pub fn is_stock_phrase(words: &str) -> bool {
    STOCK_PHRASES.contains(&words)
        || STOCK_PREFIXES
            .iter()
            .any(|prefix| words.starts_with(prefix))
}

fn is_credit(text: &str) -> bool {
    let words = normalized(text);
    words.split(' ').count() <= CREDIT_WORDS
        && CREDITS.iter().any(|credit| words.starts_with(credit))
}

pub fn without_credits(text: &str) -> String {
    let starts = std::iter::once(0).chain(
        text.char_indices()
            .filter(|(_, letter)| letter.is_whitespace())
            .map(|(at, letter)| at + letter.len_utf8()),
    );
    match starts.into_iter().find(|at| is_credit(&text[*at..])) {
        Some(at) => text[..at].trim_end().to_string(),
        None => text.to_string(),
    }
}

#[derive(Default)]
pub struct Guard {
    last: HashMap<Channel, String>,
}

fn without_markers(text: &str) -> String {
    let mut kept = String::new();
    let mut depth = 0_u32;
    for character in text.chars() {
        match character {
            '[' | '(' => depth += 1,
            ']' | ')' => depth = depth.saturating_sub(1),
            '*' | '♪' => {}
            _ if depth == 0 => kept.push(character),
            _ => {}
        }
    }
    kept
}

pub fn normalized(text: &str) -> String {
    without_markers(text)
        .to_lowercase()
        .split(|character: char| !character.is_alphanumeric())
        .filter(|word| !word.is_empty())
        .collect::<Vec<_>>()
        .join(" ")
}

impl Guard {
    pub fn reset(&mut self) {
        self.last.clear();
    }

    pub fn admit(&mut self, channel: Channel, text: &str, no_speech: f32) -> Option<String> {
        let words = normalized(text);
        if words.is_empty() {
            return None;
        }
        if is_stock_phrase(&words) {
            return None;
        }
        let is_short = words.split(' ').count() <= SHORT_WORDS;
        if is_short && no_speech > NO_SPEECH_LIMIT {
            return None;
        }
        if self.last.get(&channel).is_some_and(|last| *last == words) {
            return None;
        }
        self.last.insert(channel, words);
        Some(text.trim().to_string())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_noise_marker_is_dropped() {
        let mut guard = Guard::default();
        assert_eq!(guard.admit(Channel::Mic, "[BLANK_AUDIO]", 0.0), None);
        assert_eq!(guard.admit(Channel::Mic, " (musica) ", 0.0), None);
        assert_eq!(guard.admit(Channel::Mic, "* ♪ *", 0.0), None);
    }

    #[test]
    fn a_stock_whisper_phrase_alone_is_dropped_in_any_case() {
        let mut guard = Guard::default();
        for text in [
            "Thank you.",
            "THANK YOU",
            "Thanks for watching!",
            "*music*",
            "Musica",
            "Subtitles by the Amara.org community",
            "Sottotitoli e revisione a cura di QTSS",
        ] {
            assert_eq!(guard.admit(Channel::Mic, text, 0.0), None, "{text}");
        }
    }

    #[test]
    fn a_sentence_about_subtitles_is_kept() {
        let mut guard = Guard::default();
        for text in ["Sottotitoli da rifare per Harborline", "Sottotitoli?"] {
            assert!(guard.admit(Channel::Mic, text, 0.0).is_some(), "{text}");
        }
    }

    #[test]
    fn a_subtitle_credit_after_real_words_is_cut_and_real_words_never_are() {
        let cut = [
            "Sottotitoli e revisione a cura di QTSS",
            "Sottotitoli creati dalla comunità Amara.org",
            "Subtitles by the Amara.org community",
        ];
        for credit in cut {
            assert_eq!(without_credits(credit), "");
            assert_eq!(
                without_credits(&format!("Apri ledger-core. {credit}")),
                "Apri ledger-core."
            );
        }
        for text in [
            "Grazie a tutti.",
            "I sottotitoli a cura di Northwind sono pronti",
            "Subtitles by the design team are late",
        ] {
            assert_eq!(without_credits(text), text);
        }
    }

    #[test]
    fn a_stock_phrase_inside_a_real_sentence_is_kept() {
        let mut guard = Guard::default();
        let text = "thank you for the Harborline numbers";
        assert!(guard.admit(Channel::Mic, text, 0.0).is_some());
    }

    #[test]
    fn a_repeat_on_the_same_channel_is_dropped() {
        let mut guard = Guard::default();
        assert!(guard.admit(Channel::Mic, "Thanks all.", 0.0).is_some());
        assert_eq!(guard.admit(Channel::Mic, "thanks all", 0.0), None);
    }

    #[test]
    fn the_same_words_on_the_other_channel_are_kept() {
        let mut guard = Guard::default();
        assert!(guard.admit(Channel::Mic, "Okay then", 0.0).is_some());
        assert!(guard.admit(Channel::System, "Okay then", 0.0).is_some());
    }

    #[test]
    fn a_short_line_the_model_doubts_is_dropped() {
        let mut guard = Guard::default();
        assert_eq!(guard.admit(Channel::Mic, "Grazie.", 0.9), None);
    }

    #[test]
    fn a_long_line_the_model_doubts_is_kept() {
        let mut guard = Guard::default();
        let text = "we shipped the ledger-core migration to Harborline last night";
        assert!(guard.admit(Channel::Mic, text, 0.9).is_some());
    }

    #[test]
    fn a_new_line_after_a_repeat_is_kept() {
        let mut guard = Guard::default();
        assert!(guard.admit(Channel::Mic, "one", 0.0).is_some());
        assert_eq!(guard.admit(Channel::Mic, "one", 0.0), None);
        assert!(guard.admit(Channel::Mic, "two", 0.0).is_some());
        assert!(guard.admit(Channel::Mic, "one", 0.0).is_some());
    }

    #[test]
    fn a_reset_forgets_the_last_line() {
        let mut guard = Guard::default();
        assert!(guard.admit(Channel::Mic, "hello there", 0.0).is_some());
        guard.reset();
        assert!(guard.admit(Channel::Mic, "hello there", 0.0).is_some());
    }
}
