use std::sync::LazyLock;

use regex::Regex;

use super::grammar::{joined, Date, Said, Time};
use super::place::Place;
use super::Reader;
use crate::text::tongue::Tongue;

const TIME_WORDS: [&str; 5] = ["alle", "dalle", "ore", "las", "entro"];

fn pattern(source: &str) -> Regex {
    Regex::new(source).expect("a fixed pattern compiles")
}

static CLOCK: LazyLock<Regex> =
    LazyLock::new(|| pattern(r"^(\d{1,2}):(\d{2})(?::(\d{2}))?([aApP][mM])?$"));
static HALF_DAY: LazyLock<Regex> = LazyLock::new(|| pattern(r"^(\d{1,2})([aApP][mM])$"));
static DOTTED_TIME: LazyLock<Regex> = LazyLock::new(|| pattern(r"^(\d{1,2})\.(\d{2})$"));
static FRENCH_TIME: LazyLock<Regex> = LazyLock::new(|| pattern(r"^(\d{1,2})[hH](\d{2})$"));
static ISO_DATE: LazyLock<Regex> = LazyLock::new(|| {
    pattern(
        r"^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2})(?::\d{2}(?:\.\d{1,9})?)?(?:Z|[+-]\d{2}:?\d{2})?)?$",
    )
});
static YEAR_MONTH: LazyLock<Regex> = LazyLock::new(|| pattern(r"^((?:19|20)\d{2})-(\d{2})$"));
static DOTTED_DATE: LazyLock<Regex> =
    LazyLock::new(|| pattern(r"^(\d{1,2})\.(\d{1,2})\.((?:19|20)\d{2})$"));
static DAY_AND_MONTH: LazyLock<Regex> = LazyLock::new(|| pattern(r"^(\d{1,2})\.(\d{1,2})$"));
static SLASHED: LazyLock<Regex> =
    LazyLock::new(|| pattern(r"^(\d{1,6})/(\d{1,6})(?:/(\d{4}|\d{2}))?$"));

fn number(text: &str) -> u64 {
    text.parse().unwrap_or(u64::MAX)
}

fn date_of(day: u64, month: u64, year: Option<u64>) -> Option<Date> {
    let days = match month {
        2 => 29,
        4 | 6 | 9 | 11 => 30,
        _ => 31,
    };
    let is_real = (1..=12).contains(&month) && (1..=days).contains(&day);
    is_real.then_some(Date {
        day,
        month: month as usize,
        year,
    })
}

fn time_of(hour: &str, minute: &str, second: Option<&str>) -> Option<Time> {
    let time = Time {
        hour: number(hour),
        minute: number(minute),
        second: second.map(number),
    };
    let is_real = time.hour < 24 && time.minute < 60 && time.second.unwrap_or(0) < 60;
    is_real.then_some(time)
}

impl Reader {
    fn half_day(&self, time: Time, half: &str, place: &Place) -> Option<Said> {
        if !(1..=12).contains(&time.hour) {
            return None;
        }
        let is_late = half.eq_ignore_ascii_case("pm");
        let hour = time.hour % 12 + if_late(is_late);
        let said = self.grammar.time(Time { hour, ..time }, place);
        let is_named = self.tongue == Tongue::English && !is_late && hour > 0;
        Some(match is_named {
            true => Said::one(format!("{} A M", said.words.replace(" o'clock", ""))),
            false => said,
        })
    }

    pub(super) fn time(&self, core: &str, place: &Place) -> Option<Said> {
        if let Some(found) = CLOCK.captures(core) {
            let second = found.get(3).map(|part| part.as_str());
            let time = time_of(&found[1], &found[2], second)?;
            return match found.get(4) {
                Some(half) => self.half_day(time, half.as_str(), place),
                None => Some(self.grammar.time(time, place)),
            };
        }
        if let Some(found) = HALF_DAY.captures(core) {
            return self.half_day(time_of(&found[1], "0", None)?, &found[2], place);
        }
        if let Some(found) = DOTTED_TIME.captures(core) {
            let is_time = TIME_WORDS.contains(&place.before_word()) || place.after_word(1) == "uhr";
            let time = time_of(&found[1], &found[2], None).filter(|_| is_time)?;
            return Some(self.grammar.time(time, place));
        }
        self.french_time(core, place)
    }

    fn french_time(&self, core: &str, place: &Place) -> Option<Said> {
        if self.tongue != Tongue::French {
            return None;
        }
        if let Some(found) = FRENCH_TIME.captures(core) {
            let time = time_of(&found[1], &found[2], None)?;
            return Some(self.grammar.time(time, place));
        }
        let minute = place.after(2).map(|piece| piece.core.as_str())?;
        let is_time = core.len() <= 2
            && core.bytes().all(|letter| letter.is_ascii_digit())
            && place.after_word(1) == "h"
            && minute.len() == 2
            && minute.bytes().all(|letter| letter.is_ascii_digit());
        let time = time_of(core, minute, None).filter(|_| is_time)?;
        let used = match place.after_word(3) {
            "min" => 4,
            _ => 3,
        };
        Some(Said::through(self.grammar.time(time, place).words, used))
    }

    pub(super) fn date(&self, core: &str, place: &Place) -> Option<Said> {
        if let Some(found) = ISO_DATE.captures(core) {
            let date = date_of(
                number(&found[3]),
                number(&found[2]),
                Some(number(&found[1])),
            )?;
            let day = self.grammar.date(date, place);
            let Some(hour) = found.get(4) else {
                return Some(Said::one(day));
            };
            let time = time_of(hour.as_str(), &found[5], None)?;
            let time = self.grammar.time(time, place).words;
            return Some(Said::one(format!("{day}, {time}")));
        }
        if let Some(found) = YEAR_MONTH.captures(core) {
            let month = number(&found[2]) as usize;
            let name = self.grammar.words().months.get(month.checked_sub(1)?)?;
            let year = self.grammar.year(number(&found[1]));
            return Some(Said::one(format!("{name} {year}")));
        }
        if let Some(found) = DOTTED_DATE.captures(core) {
            let date = date_of(
                number(&found[1]),
                number(&found[2]),
                Some(number(&found[3])),
            )?;
            return Some(Said::one(self.grammar.date(date, place)));
        }
        if self.tongue == Tongue::German && place.here().trail.starts_with('.') {
            let words = self.grammar.words();
            let found = DAY_AND_MONTH.captures(core)?;
            let date = date_of(number(&found[1]), number(&found[2]), None)
                .filter(|_| words.on_day.contains(&place.before_word()))?;
            return Some(Said {
                words: self.grammar.date(date, place),
                used: 1,
                is_dot_spent: place.next().is_some(),
            });
        }
        None
    }

    pub(super) fn slashed(&self, core: &str, place: &Place) -> Option<Said> {
        let found = SLASHED.captures(core)?;
        let (left, right) = (number(&found[1]), number(&found[2]));
        let year = found.get(3).map(|year| match year.as_str().len() {
            2 => 2000 + number(year.as_str()),
            _ => number(year.as_str()),
        });
        let words = self.grammar.words();
        let alone = |value: u64| self.grammar.cardinal(value, self.grammar.alone());
        let is_padded = [&found[1], &found[2]]
            .iter()
            .any(|part| part.len() > 1 && part.starts_with('0'));
        let is_on_a_day = is_padded
            || year.is_some()
            || words.on_day.contains(&place.before_word())
            || place.here().lead.ends_with(['\'', '\u{2019}']);
        if (left, right) == (24, 7) && !is_on_a_day {
            let of = match self.tongue {
                Tongue::Italian | Tongue::French => words.of,
                _ => "",
            };
            return Some(Said::one(joined(&[&alone(left), of, &alone(right)])));
        }
        let day_first = date_of(left, right, year);
        let month_first = date_of(right, left, year);
        let is_unclear = self.grammar.is_month_first() && left <= 12 && right <= 12;
        let date = match self.grammar.is_month_first() {
            true if left > 12 => day_first,
            true => month_first.filter(|_| is_on_a_day && !is_unclear),
            false => day_first.filter(|_| is_on_a_day || left > right),
        };
        if let Some(date) = date {
            return Some(Said::one(self.grammar.date(date, place)));
        }
        if year.is_some() && !is_unclear {
            return None;
        }
        if let Some(year) = year {
            let year = self.grammar.year(year);
            return Some(Said::one(joined(&[
                &alone(left),
                words.slash,
                &alone(right),
                words.slash,
                &year,
            ])));
        }
        let between = match left <= right && !(is_unclear && is_on_a_day) {
            true => words.of,
            false => words.slash,
        };
        Some(Said::one(joined(&[&alone(left), between, &alone(right)])))
    }
}

fn if_late(is_late: bool) -> u64 {
    match is_late {
        true => 12,
        false => 0,
    }
}
