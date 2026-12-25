use super::place::Place;

pub const MAX_WHOLE: u64 = 999_999_999;
pub const MILLION: u64 = 1_000_000;
pub const THOUSAND: u64 = 1_000;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Gender {
    Masculine,
    Feminine,
    Neuter,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Form {
    pub gender: Option<Gender>,
    pub one: &'static str,
}

impl Form {
    pub const fn alone(one: &'static str) -> Self {
        Self { gender: None, one }
    }

    pub const fn with(gender: Gender, one: &'static str) -> Self {
        Self {
            gender: Some(gender),
            one,
        }
    }

    pub fn is_feminine(self) -> bool {
        self.gender == Some(Gender::Feminine)
    }
}

#[derive(Debug)]
pub struct Noun {
    pub one: &'static str,
    pub many: &'static str,
    pub gender: Gender,
}

pub const fn noun(one: &'static str, many: &'static str, gender: Gender) -> Noun {
    Noun { one, many, gender }
}

#[derive(Debug)]
pub struct Money {
    pub whole: Noun,
    pub part: Noun,
}

pub struct Words {
    pub dot: &'static str,
    pub point: &'static str,
    pub comma: &'static str,
    pub minus: &'static str,
    pub plus: &'static str,
    pub about: &'static str,
    pub and: &'static str,
    pub number: &'static str,
    pub version: &'static str,
    pub percent: &'static str,
    pub of: &'static str,
    pub by: &'static str,
    pub slash: &'static str,
    pub range_start: &'static str,
    pub range: &'static str,
    pub range_hours: &'static str,
    pub from: &'static [&'static str],
    pub between: &'static [&'static str],
    pub on_day: &'static [&'static str],
    pub each: [&'static str; 3],
    pub api: &'static str,
    pub months: [&'static str; 12],
    pub letters: [&'static str; 26],
    pub units: [Noun; 13],
    pub dollars: Money,
    pub euros: Money,
    pub pounds: Money,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Time {
    pub hour: u64,
    pub minute: u64,
    pub second: Option<u64>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Date {
    pub day: u64,
    pub month: usize,
    pub year: Option<u64>,
}

pub struct Said {
    pub words: String,
    pub used: usize,
    pub is_dot_spent: bool,
}

impl Said {
    pub fn one(words: String) -> Self {
        Self::through(words, 1)
    }

    pub fn through(words: String, used: usize) -> Self {
        Self {
            words,
            used,
            is_dot_spent: false,
        }
    }
}

pub trait Grammar: Sync {
    fn words(&self) -> &'static Words;

    fn alone(&self) -> Form;

    fn cardinal(&self, number: u64, form: Form) -> String;

    fn ordinal(&self, number: u64, gender: Gender, place: &Place) -> String;

    fn ordinal_ending(&self, ending: &str) -> Option<Gender>;

    fn form_of(&self, noun: &str, gender: Gender, place: &Place) -> Form;

    fn form(&self, place: &Place) -> Form;

    fn time(&self, time: Time, place: &Place) -> Said;

    fn date(&self, date: Date, place: &Place) -> String;

    fn named_day(&self, _day: u64, _place: &Place) -> Option<Said> {
        None
    }

    fn thousands_mark(&self) -> char {
        '.'
    }

    fn has_spaced_thousands(&self) -> bool {
        false
    }

    fn is_month_first(&self) -> bool {
        false
    }

    fn million_link(&self, _noun: &str) -> &'static str {
        " "
    }

    fn many_after(&self, noun: &Noun, _place: &Place) -> &'static str {
        noun.many
    }

    fn is_plural(&self, whole: u64, has_decimals: bool) -> bool {
        whole != 1 || has_decimals
    }

    fn decimals(&self, digits: &str, _is_name: bool) -> String {
        decimals_as_number(self, digits)
    }

    fn year(&self, year: u64) -> String {
        self.cardinal(year, self.alone())
    }
}

pub fn digit_words<G: Grammar + ?Sized>(grammar: &G, digits: &str) -> String {
    digits
        .chars()
        .filter_map(|letter| letter.to_digit(10))
        .map(|digit| grammar.cardinal(u64::from(digit), grammar.alone()))
        .collect::<Vec<_>>()
        .join(" ")
}

pub fn decimals_as_number<G: Grammar + ?Sized>(grammar: &G, digits: &str) -> String {
    let rest = digits.trim_start_matches('0');
    if rest.is_empty() || digits.len() > 3 || rest.len() > 2 {
        return digit_words(grammar, digits);
    }
    let zeros = digit_words(grammar, &digits[..digits.len() - rest.len()]);
    let rest = rest.parse().unwrap_or_default();
    joined(&[&zeros, &grammar.cardinal(rest, grammar.alone())])
}

pub fn joined(parts: &[&str]) -> String {
    let mut output = String::new();
    for part in parts.iter().filter(|part| !part.is_empty()) {
        if !output.is_empty() && !output.ends_with('\'') {
            output.push(' ');
        }
        output.push_str(part);
    }
    output
}

pub fn has_ending(word: &str, endings: &[&str]) -> bool {
    endings.iter().any(|ending| word.ends_with(ending))
}
