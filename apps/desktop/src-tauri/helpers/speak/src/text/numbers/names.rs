use std::sync::LazyLock;

use regex::Regex;

use super::grammar::{digit_words, joined, Said, MAX_WHOLE};
use super::place::Place;
use super::Reader;

const SPELLED: [&str; 4] = ["API", "PR", "CI", "GPT"];
const COMMIT_WORDS: [&str; 4] = ["commit", "commits", "hash", "sha"];
const HASH_LENGTHS: std::ops::RangeInclusive<usize> = 7..=40;
const LONG_NAME: usize = 12;
const LONG_NUMBER: usize = 13;
const LONG_PART: usize = 8;

fn pattern(source: &str) -> Regex {
    Regex::new(source).expect("a fixed pattern compiles")
}

static VERSION: LazyLock<Regex> = LazyLock::new(|| {
    pattern(r"^([vV]?)(\d{1,9}(?:\.\d{1,9})*)(?:[-+]([A-Za-z]{1,12})[.-]?(\d{1,9})?)?$")
});
static MARKED: LazyLock<Regex> = LazyLock::new(|| pattern(r"^#(\d+)$"));
static ISSUE: LazyLock<Regex> = LazyLock::new(|| pattern(r"^([A-Z][A-Z0-9]{0,9})-(\d+)$"));
static SIDES: LazyLock<Regex> = LazyLock::new(|| pattern(r"^(\d{1,6})[x\x{d7}](\d{1,6})$"));
static CHANGE: LazyLock<Regex> = LazyLock::new(|| pattern(r"^\+(\d{1,9})/[-\x{2212}](\d{1,9})$"));
static UUID: LazyLock<Regex> = LazyLock::new(|| {
    pattern(r"^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$")
});
static NAME: LazyLock<Regex> = LazyLock::new(|| pattern(r"^[#\p{L}\d._+-]*\p{L}[#\p{L}\d._+-]*$"));
static RUNS: LazyLock<Regex> = LazyLock::new(|| pattern(r"\d+(?:\.\d+)*|\p{L}+|[-_]"));

fn has_digit(text: &str) -> bool {
    text.bytes().any(|letter| letter.is_ascii_digit())
}

fn has_letter(text: &str) -> bool {
    text.contains(char::is_alphabetic)
}

fn is_hash(text: &str) -> bool {
    let is_hexadecimal = text
        .bytes()
        .all(|letter| matches!(letter, b'0'..=b'9' | b'a'..=b'f'));
    HASH_LENGTHS.contains(&text.len()) && is_hexadecimal && has_digit(text) && has_letter(text)
}

fn is_long_id(text: &str) -> bool {
    let digits = text.bytes().filter(u8::is_ascii_digit).count();
    let is_plain = text.bytes().all(|letter| letter.is_ascii_alphanumeric());
    let is_mixed = has_letter(text) && digits >= 3 && text.len() >= LONG_NAME;
    is_plain && (is_mixed || digits >= LONG_NUMBER)
}

impl Reader {
    pub(super) fn spelled(&self, word: &str) -> String {
        let words = self.grammar.words();
        let upper = word.to_uppercase();
        let is_api = upper == "API";
        if is_api {
            return words.api.to_string();
        }
        match SPELLED.contains(&word) {
            true => self.letters(word),
            false => word.to_string(),
        }
    }

    fn letters(&self, word: &str) -> String {
        let letters = &self.grammar.words().letters;
        word.bytes()
            .filter(u8::is_ascii_alphabetic)
            .map(|letter| letters[usize::from(letter.to_ascii_uppercase() - b'A')])
            .collect::<Vec<_>>()
            .join(" ")
    }

    fn prefix(&self, word: &str) -> String {
        let is_upper = word.bytes().all(|letter| letter.is_ascii_uppercase());
        let has_vowel = word.contains(['A', 'E', 'I', 'O', 'U']);
        if is_upper && (word.len() <= 3 && !has_vowel || word.len() <= 2) {
            return self.letters(word);
        }
        self.spelled(word)
    }

    pub(super) fn digits_or_number(&self, digits: &str) -> String {
        let is_padded = digits.len() > 1 && digits.starts_with('0');
        match digits.parse::<u64>() {
            Ok(number) if !is_padded && number <= MAX_WHOLE => {
                self.grammar.cardinal(number, self.grammar.alone())
            }
            _ => digit_words(self.grammar, digits),
        }
    }

    fn dotted(&self, parts: &str) -> String {
        let point = format!(" {} ", self.grammar.words().point);
        parts
            .split('.')
            .map(|part| self.digits_or_number(part))
            .collect::<Vec<_>>()
            .join(&point)
    }

    pub(super) fn marked(&self, core: &str, place: &Place) -> Option<Said> {
        let found = MARKED.captures(core)?;
        let number = self.digits_or_number(&found[1]);
        let name = self.grammar.words().number;
        let is_named = place.before_word() == name.to_lowercase();
        Some(Said::one(match is_named {
            true => number,
            false => joined(&[name, &number]),
        }))
    }

    pub(super) fn version(&self, core: &str, place: &Place) -> Option<Said> {
        let found = VERSION.captures(core)?;
        let is_marked = !found[1].is_empty();
        if !is_marked && found[2].matches('.').count() < 2 {
            return None;
        }
        let name = self.grammar.words().version;
        let is_named = ["version", "versione", "versi\u{f3}n"].contains(&place.before_word());
        let name = match is_marked && !is_named {
            true => name,
            false => "",
        };
        let label = found.get(3).map_or("", |label| label.as_str());
        let count = found
            .get(4)
            .map_or(String::new(), |count| self.digits_or_number(count.as_str()));
        Some(Said::one(joined(&[
            name,
            &self.dotted(&found[2]),
            label,
            &count,
        ])))
    }

    pub(super) fn issue(&self, core: &str) -> Option<Said> {
        let found = ISSUE.captures(core)?;
        if has_digit(&found[1]) {
            return None;
        }
        let number = self.digits_or_number(&found[2]);
        Some(Said::one(joined(&[&self.prefix(&found[1]), &number])))
    }

    pub(super) fn sides(&self, core: &str) -> Option<Said> {
        let found = SIDES.captures(core)?;
        Some(Said::one(joined(&[
            &self.digits_or_number(&found[1]),
            self.grammar.words().by,
            &self.digits_or_number(&found[2]),
        ])))
    }

    pub(super) fn change(&self, core: &str) -> Option<Said> {
        let found = CHANGE.captures(core)?;
        let words = self.grammar.words();
        let (added, removed) = (
            self.digits_or_number(&found[1]),
            self.digits_or_number(&found[2]),
        );
        Some(Said::one(format!(
            "{} {added}, {} {removed}",
            words.plus, words.minus
        )))
    }

    pub(super) fn identifier(&self, core: &str, place: &Place) -> Option<Said> {
        if UUID.is_match(core) || is_long_id(core) && !is_hash(core) {
            return Some(Said::one(String::new()));
        }
        if !is_hash(core) {
            return None;
        }
        let is_named = COMMIT_WORDS.contains(&place.before_word());
        Some(Said::one(match is_named {
            true => String::new(),
            false => "commit".to_string(),
        }))
    }

    pub(super) fn name(&self, core: &str) -> Option<Said> {
        if !NAME.is_match(core) {
            return None;
        }
        let words = core
            .split(['-', '_'])
            .filter(|part| !is_hash(part) && !is_long_id(part) && !is_long_number(part))
            .flat_map(|part| RUNS.find_iter(part))
            .map(|run| match has_digit(run.as_str()) {
                true => self.dotted(run.as_str()),
                false => self.prefix(run.as_str()),
            })
            .collect::<Vec<_>>();
        Some(Said::one(words.join(" ")))
    }

    pub(super) fn digit_by_digit(&self, core: &str) -> String {
        let words = self.grammar.words();
        let mut output = String::with_capacity(core.len() * 4);
        for letter in core.chars() {
            match letter {
                '0'..='9' => {
                    output.push(' ');
                    let digit = u64::from(letter as u32 - u32::from('0'));
                    output.push_str(&self.grammar.cardinal(digit, self.grammar.alone()));
                    output.push(' ');
                }
                ',' => output.push_str(", "),
                '.' => {
                    output.push(' ');
                    output.push_str(words.point);
                    output.push(' ');
                }
                '-' | ':' | '/' | '\u{2013}' => output.push_str(", "),
                '_' | '#' => output.push(' '),
                _ => output.push(letter),
            }
        }
        output
            .split_whitespace()
            .collect::<Vec<_>>()
            .join(" ")
            .replace(" ,", ",")
            .trim_matches([',', ' '])
            .to_string()
    }
}

fn is_long_number(text: &str) -> bool {
    text.len() >= LONG_PART && text.bytes().all(|letter| letter.is_ascii_digit())
}
