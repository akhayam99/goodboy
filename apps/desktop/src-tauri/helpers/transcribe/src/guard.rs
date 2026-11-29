use std::collections::HashMap;

use crate::protocol::Channel;

const NO_SPEECH_LIMIT: f32 = 0.6;
const SHORT_WORDS: usize = 4;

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
