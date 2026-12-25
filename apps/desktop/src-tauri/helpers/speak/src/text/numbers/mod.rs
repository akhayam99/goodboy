mod amount;
mod calendar;
mod english;
mod french;
mod german;
mod grammar;
mod italian;
mod names;
mod numeral;
mod place;
mod spanish;
#[cfg(test)]
mod tests;

use std::sync::LazyLock;

use regex::{Captures, Regex};

use self::grammar::{joined, Grammar, Said};
use self::place::{Piece, Place};
use super::tongue::Tongue;

const SIGNS: [char; 3] = ['-', '\u{2212}', '+'];
const DASHES: [char; 2] = ['-', '\u{2013}'];
const ABOUT: [char; 2] = ['~', '\u{2248}'];

fn pattern(source: &str) -> Regex {
    Regex::new(source).expect("a fixed pattern compiles")
}

static TIGHT_THOUSANDS: LazyLock<Regex> =
    LazyLock::new(|| pattern(r"(^|[^\w.,#])([1-9]\d{0,2}(?:[\x{a0}\x{202f}\x{2009}]\d{3})+)\b"));
static SPACED_THOUSANDS: LazyLock<Regex> =
    LazyLock::new(|| pattern(r"(^|[^\w.,#])([1-9]\d{0,2}(?: \d{3})+)\b"));
static HALVES: LazyLock<Regex> = LazyLock::new(|| pattern(r"(\d*)([\x{bc}\x{bd}\x{be}])"));
static DASHED: LazyLock<Regex> = LazyLock::new(|| pattern(r"[\p{L}\p{N}]+(?:-[\p{L}\p{N}]+)+"));

pub(super) struct Reader {
    grammar: &'static dyn Grammar,
    tongue: Tongue,
}

fn grammar_of(tongue: Tongue) -> &'static dyn Grammar {
    match tongue {
        Tongue::English => &english::English,
        Tongue::Italian => &italian::Italian,
        Tongue::Spanish => &spanish::Spanish,
        Tongue::French => &french::French,
        Tongue::German => &german::German,
    }
}

fn plain_digit(letter: char) -> char {
    match letter {
        '\u{b2}' => '2',
        '\u{b3}' => '3',
        '\u{b9}' => '1',
        '\u{2070}' => '0',
        '\u{2074}'..='\u{2079}' => shifted(letter, '\u{2074}', '4'),
        '\u{2080}'..='\u{2089}' => shifted(letter, '\u{2080}', '0'),
        '\u{ff10}'..='\u{ff19}' => shifted(letter, '\u{ff10}', '0'),
        '\u{660}'..='\u{669}' => shifted(letter, '\u{660}', '0'),
        '\u{6f0}'..='\u{6f9}' => shifted(letter, '\u{6f0}', '0'),
        '\u{966}'..='\u{96f}' => shifted(letter, '\u{966}', '0'),
        _ => letter,
    }
}

fn shifted(letter: char, from: char, to: char) -> char {
    char::from_u32(letter as u32 - from as u32 + to as u32).unwrap_or(' ')
}

impl Reader {
    fn plain_text(&self, text: &str) -> String {
        let text = text.chars().map(plain_digit).collect::<String>();
        let mark = match self.tongue {
            Tongue::English => '.',
            _ => ',',
        };
        let text = HALVES.replace_all(&text, |found: &Captures| {
            let whole = match &found[1] {
                "" => "0",
                whole => whole,
            };
            let part = match &found[2] {
                "\u{bc}" => "25",
                "\u{bd}" => "5",
                _ => "75",
            };
            format!("{whole}{mark}{part}")
        });
        let close = |found: &Captures| {
            let digits = found[2].chars().filter(char::is_ascii_digit);
            format!("{}{}", &found[1], digits.collect::<String>())
        };
        let text = TIGHT_THOUSANDS.replace_all(&text, close);
        match self.grammar.has_spaced_thousands() {
            true => SPACED_THOUSANDS.replace_all(&text, close).into_owned(),
            false => text.into_owned(),
        }
    }

    fn word(&self, core: &str) -> String {
        if DASHED.is_match(core) {
            return DASHED
                .replace_all(core, |found: &Captures| {
                    found[0]
                        .split('-')
                        .map(|part| self.spelled(part))
                        .collect::<Vec<_>>()
                        .join(" ")
                })
                .into_owned();
        }
        match core.rfind(['\'', '\u{2019}']) {
            Some(at) => {
                let mark = core[at..].chars().next().map_or(1, char::len_utf8);
                let (head, tail) = core.split_at(at + mark);
                format!("{head}{}", self.spelled(tail))
            }
            None => self.spelled(core),
        }
    }

    fn bare(&self, core: &str, place: &Place) -> Option<String> {
        let alone = [Piece {
            lead: String::new(),
            core: core.to_string(),
            trail: String::new(),
            lower: core.to_lowercase(),
        }];
        let own = Place::new(&alone, 0);
        if self.tongue == Tongue::German && core.ends_with('.') {
            let day = core.trim_end_matches('.').parse().ok()?;
            let is_day = (1..=31).contains(&day);
            return is_day.then(|| self.grammar.ordinal(day, grammar::Gender::Masculine, place));
        }
        self.time(core, &own)
            .or_else(|| self.amount(core, &own))
            .map(|said| said.words)
    }

    fn range(&self, core: &str, place: &Place) -> Option<Said> {
        let at = core.find(DASHES)?;
        let dash = core[at..].chars().next()?.len_utf8();
        let (left, right) = (&core[..at], &core[at + dash..]);
        let is_time = left.contains(':') && right.contains(':');
        let first = self.bare(left, place)?;
        let last = self
            .time(right, place)
            .or_else(|| self.named(right, place))
            .or_else(|| self.amount(right, place))?;
        let words = self.grammar.words();
        let sizes = [left, right].map(|side| {
            side.chars()
                .filter(char::is_ascii_digit)
                .take(9)
                .fold(0_u64, |size, letter| {
                    size * 10 + u64::from(letter as u32 - u32::from('0'))
                })
        });
        let is_rising = is_time || sizes[0] < sizes[1] || !is_whole(left) || !is_whole(right);
        if !is_rising {
            return Some(Said {
                words: format!("{first}, {}", last.words),
                ..last
            });
        }
        let before = place.before_word();
        let (start, joint) = match (words.between.contains(&before), is_time) {
            (true, _) => ("", words.and),
            (false, true) => ("", words.range_hours),
            _ if words.from.contains(&before) => ("", words.range),
            _ => (words.range_start, words.range),
        };
        Some(Said {
            words: joined(&[start, &first, joint, &last.words]),
            ..last
        })
    }

    fn named(&self, core: &str, place: &Place) -> Option<Said> {
        let day = core
            .parse::<u64>()
            .ok()
            .filter(|day| (1..=999).contains(day) && !core.starts_with('0'))?;
        self.grammar.named_day(day, place)
    }

    fn ordinal(&self, core: &str, place: &Place) -> Option<Said> {
        let at = core.find(|letter: char| !letter.is_ascii_digit())?;
        let number = core[..at].parse::<u64>().ok()?;
        let ending = core[at..].trim_start_matches('.');
        let gender = self.grammar.ordinal_ending(ending)?;
        let is_nth = (1..=9_999).contains(&number) && !core.starts_with('0');
        is_nth.then(|| Said::one(self.grammar.ordinal(number, gender, place)))
    }

    fn understood(&self, core: &str, place: &Place) -> Option<Said> {
        self.time(core, place)
            .or_else(|| self.date(core, place))
            .or_else(|| self.slashed(core, place))
            .or_else(|| self.named(core, place))
            .or_else(|| self.marked(core, place))
            .or_else(|| self.ordinal(core, place))
            .or_else(|| self.amount(core, place))
            .or_else(|| self.duration(core, place))
            .or_else(|| self.version(core, place))
            .or_else(|| self.issue(core))
            .or_else(|| self.sides(core))
            .or_else(|| self.identifier(core, place))
            .or_else(|| self.range(core, place))
            .or_else(|| self.name(core))
    }

    fn read(&self, place: &Place) -> Said {
        let core = place.here().core.as_str();
        if let Some(change) = self.change(core) {
            return change;
        }
        let words = self.grammar.words();
        let unsigned = core.trim_start_matches(SIGNS);
        let sign = match core.chars().next() {
            Some('+') => words.plus,
            _ => words.minus,
        };
        let is_signed = core.len() > unsigned.len()
            && core
                .chars()
                .take_while(|letter| SIGNS.contains(letter))
                .count()
                == 1
            && unsigned.starts_with(|letter: char| {
                letter.is_ascii_digit() || "$\u{20ac}\u{a3}".contains(letter)
            });
        if !is_signed {
            return self
                .understood(core, place)
                .unwrap_or_else(|| Said::one(self.digit_by_digit(core)));
        }
        let said = self
            .amount(unsigned, place)
            .or_else(|| self.duration(unsigned, place))
            .unwrap_or_else(|| Said::one(self.digit_by_digit(unsigned)));
        Said {
            words: joined(&[sign, &said.words]),
            ..said
        }
    }

    fn lead(&self, lead: &str) -> String {
        match lead.contains(ABOUT) {
            true => format!("{}{} ", lead.replace(ABOUT, ""), self.grammar.words().about),
            false => lead.to_string(),
        }
    }

    fn text(&self, text: &str) -> String {
        let text = self.plain_text(text);
        let pieces = text.split_whitespace().map(Piece::of).collect::<Vec<_>>();
        let mut output = String::with_capacity(text.len() * 2);
        let mut at = 0;
        let mut is_glued = true;
        while at < pieces.len() {
            let place = Place::new(&pieces, at);
            let piece = place.here();
            let said = match piece.has_digit() {
                true => self.read(&place),
                false => Said::one(self.word(&piece.core)),
            };
            let last = &pieces[at + said.used - 1];
            let trail = match said.is_dot_spent {
                true => last.trail.replacen('.', "", 1),
                false => last.trail.clone(),
            };
            let lead = self.lead(&piece.lead);
            at += said.used;
            if said.words.is_empty() && lead.is_empty() {
                output.push_str(&trail);
                continue;
            }
            if !is_glued {
                output.push(' ');
            }
            is_glued = piece.has_digit() && trail.is_empty() && said.words.ends_with('\'');
            output.push_str(&lead);
            output.push_str(&said.words);
            output.push_str(&trail);
        }
        output.retain(|letter| !letter.is_numeric());
        output
    }
}

fn is_whole(text: &str) -> bool {
    text.bytes().all(|letter| letter.is_ascii_digit())
}

pub fn dot_of(tongue: Tongue) -> &'static str {
    grammar_of(tongue).words().dot
}

pub fn worded(text: &str, tongue: Tongue) -> String {
    let reader = Reader {
        grammar: grammar_of(tongue),
        tongue,
    };
    reader.text(text)
}
