use std::sync::LazyLock;

use regex::Regex;

use super::grammar::{joined, Form, Money, Noun, Said, MILLION, THOUSAND};
use super::numeral::Numeral;
use super::place::Place;
use super::Reader;
use crate::text::tongue::Tongue;

const MINUTE: usize = 2;
const SYMBOLS: [(&str, usize); 19] = [
    ("ms", 0),
    ("s", 1),
    ("sec", 1),
    ("secs", 1),
    ("min", MINUTE),
    ("mins", MINUTE),
    ("h", 3),
    ("hr", 3),
    ("hrs", 3),
    ("KB", 5),
    ("kB", 5),
    ("KiB", 5),
    ("MB", 6),
    ("MiB", 6),
    ("GB", 7),
    ("GiB", 7),
    ("TB", 8),
    ("px", 9),
    ("\u{b0}C", 11),
];
const GLUED_SYMBOLS: [(&str, usize); 5] = [
    ("m", MINUTE),
    ("d", 4),
    ("x", 10),
    ("\u{d7}", 10),
    ("\u{b0}", 11),
];
const FRENCH_SYMBOLS: [(&str, usize); 6] = [
    ("Ko", 5),
    ("ko", 5),
    ("Mo", 6),
    ("Go", 7),
    ("To", 8),
    ("j", 4),
];
const EACH: [(&str, usize); 6] = [
    ("/s", 0),
    ("/sec", 0),
    ("/m", 1),
    ("/min", 1),
    ("/h", 2),
    ("/hr", 2),
];
const LABELS: [&str; 34] = [
    "fase",
    "passo",
    "step",
    "parte",
    "pagina",
    "punto",
    "livello",
    "numero",
    "opzione",
    "\u{e9}tape",
    "phase",
    "partie",
    "page",
    "num\u{e9}ro",
    "niveau",
    "point",
    "option",
    "paso",
    "p\u{e1}gina",
    "n\u{fa}mero",
    "nivel",
    "opci\u{f3}n",
    "schritt",
    "teil",
    "seite",
    "nummer",
    "stufe",
    "pr",
    "issue",
    "ticket",
    "versione",
    "version",
    "versi\u{f3}n",
    "sprint",
];

static AMOUNT: LazyLock<Regex> = LazyLock::new(|| {
    Regex::new(r"^([$\x{20ac}\x{a3}]?)(\d(?:[\d.,]*\d)?)(\D*)$").expect("a fixed pattern compiles")
});
static DURATION: LazyLock<Regex> = LazyLock::new(|| {
    Regex::new(r"^(?:(\d{1,4})h)?(?:(\d{1,4})m(?:in)?)?(?:(\d{1,4})s)?$")
        .expect("a fixed pattern compiles")
});

enum Kind {
    Plain,
    Percent,
    Money(&'static Money),
    Unit(&'static Noun),
}

struct Suffix {
    kind: Kind,
    each: Option<usize>,
}

fn each_of(text: &str) -> (&str, Option<usize>) {
    let Some(at) = text.find('/') else {
        return (text, None);
    };
    match EACH.iter().find(|(written, _)| *written == &text[at..]) {
        Some((_, each)) => (&text[..at], Some(*each)),
        None => (text, None),
    }
}

impl Reader {
    fn money(&self, symbol: &str) -> Option<&'static Money> {
        let words = self.grammar.words();
        match symbol {
            "$" | "USD" => Some(&words.dollars),
            "\u{20ac}" | "EUR" => Some(&words.euros),
            "\u{a3}" | "GBP" => Some(&words.pounds),
            _ => None,
        }
    }

    fn unit(&self, symbol: &str, is_glued: bool) -> Option<&'static Noun> {
        let find = |table: &[(&str, usize)]| {
            table
                .iter()
                .find(|(written, _)| *written == symbol)
                .map(|(_, unit)| *unit)
        };
        let unit = find(&SYMBOLS)
            .or_else(|| find(&GLUED_SYMBOLS).filter(|_| is_glued))
            .or_else(|| find(&FRENCH_SYMBOLS).filter(|_| self.tongue == Tongue::French))?;
        Some(&self.grammar.words().units[unit])
    }

    fn suffix(&self, text: &str, is_glued: bool) -> Option<Suffix> {
        let (symbol, each) = each_of(text);
        let kind = match symbol {
            "" if is_glued => Kind::Plain,
            "%" => Kind::Percent,
            _ => match (self.money(symbol), self.unit(symbol, is_glued)) {
                (Some(money), _) => Kind::Money(money),
                (None, Some(unit)) => Kind::Unit(unit),
                _ => return None,
            },
        };
        Some(Suffix { kind, each })
    }

    fn value(&self, numeral: &Numeral, form: Form, is_measured: bool, is_name: bool) -> String {
        let words = self.grammar.words();
        if !numeral.has_decimals() {
            return self.grammar.cardinal(numeral.whole, form);
        }
        let mark = match is_measured || numeral.mark == ',' {
            true => words.comma,
            false => words.point,
        };
        joined(&[
            &self.grammar.cardinal(numeral.whole, self.grammar.alone()),
            mark,
            &self.grammar.decimals(&numeral.decimals, is_name),
        ])
    }

    fn counted(&self, numeral: &Numeral, noun: &Noun, place: &Place) -> String {
        let form = self.grammar.form_of(noun.one, noun.gender, place);
        let number = self.value(numeral, form, true, false);
        let name = match self
            .grammar
            .is_plural(numeral.whole, numeral.has_decimals())
        {
            true => self.grammar.many_after(noun, place),
            false => noun.one,
        };
        if is_exact_millions(numeral) {
            return format!("{number}{}{name}", self.grammar.million_link(name));
        }
        joined(&[&number, name])
    }

    fn priced(&self, numeral: &Numeral, money: &Money, place: &Place) -> String {
        let Some(cents) = numeral
            .times(100, 2)
            .filter(|_| numeral.has_decimals())
            .map(|cents| cents.whole % 100)
        else {
            return self.counted(numeral, &money.whole, place);
        };
        let whole = |count: u64| Numeral {
            whole: count,
            decimals: String::new(),
            mark: ' ',
        };
        let euros = self.counted(&whole(numeral.whole), &money.whole, place);
        if cents == 0 {
            return euros;
        }
        let cents = self.counted(&whole(cents), &money.part, place);
        match numeral.whole {
            0 => cents,
            _ => joined(&[&euros, self.grammar.words().and, &cents]),
        }
    }

    fn plain(&self, numeral: &Numeral, place: &Place) -> String {
        let is_name = place.is_after_a_name();
        let is_label = LABELS.contains(&place.before_word());
        let form = match is_label || numeral.has_decimals() {
            true => self.grammar.alone(),
            false => self.grammar.form(place),
        };
        let words = self.value(numeral, form, false, is_name);
        let is_linked = is_exact_millions(numeral) && form.gender.is_some();
        match is_linked {
            true => {
                let link = self.grammar.million_link(place.after_word(1));
                format!("{words}{}", link.trim_end())
            }
            false => words,
        }
    }

    pub(super) fn amount(&self, core: &str, place: &Place) -> Option<Said> {
        let found = AMOUNT.captures(core)?;
        let (before, mut after) = (&found[1], found.get(3)?.as_str());
        let mut numeral = Numeral::read(&found[2], self.grammar)?;
        let scale = match after.chars().next() {
            Some('k') if !after.starts_with("kB") && !after.starts_with("ko") => 3,
            Some('K') if !after.starts_with("KB") && !after.starts_with("Ki") => 3,
            Some('M')
                if !["MB", "Mi", "Mo"]
                    .iter()
                    .any(|unit| after.starts_with(unit)) =>
            {
                6
            }
            _ => 0,
        };
        let is_kilo_octet = self.tongue == Tongue::French && after.starts_with("Ko");
        if scale > 0 && !is_kilo_octet {
            let factor = match scale {
                3 => THOUSAND,
                _ => MILLION,
            };
            numeral = numeral.times(factor, scale)?;
            after = &after[1..];
        }
        let glued = self.suffix(after, true)?;
        let is_open = matches!(glued.kind, Kind::Plain) && glued.each.is_none();
        let next = place
            .after(1)
            .filter(|_| is_open && before.is_empty())
            .and_then(|piece| self.spaced(&piece.core, place));
        let used = match next {
            Some(_) => 2,
            None => 1,
        };
        let Suffix { kind, each } = next.unwrap_or(glued);
        let words = match (self.money(before), kind) {
            (Some(money), Kind::Plain) => self.priced(&numeral, money, place),
            (Some(_), _) => return None,
            (None, Kind::Money(money)) => self.priced(&numeral, money, place),
            (None, Kind::Unit(unit)) => self.counted(&numeral, unit, place),
            (None, Kind::Percent) => {
                let form = match self.tongue {
                    Tongue::German => Form::alone("ein"),
                    _ => self.grammar.alone(),
                };
                let number = self.value(&numeral, form, true, false);
                joined(&[&number, self.grammar.words().percent])
            }
            (None, Kind::Plain) => self.plain(&numeral, place),
        };
        let each = each.map_or("", |each| self.grammar.words().each[each]);
        Some(Said::through(joined(&[&words, each]), used))
    }

    fn spaced(&self, symbol: &str, place: &Place) -> Option<Suffix> {
        let is_minute = symbol == "m"
            && place.after(2).is_some_and(|piece| {
                piece
                    .core
                    .starts_with(|letter: char| letter.is_ascii_digit())
            })
            && (place.after_word(2).ends_with('s') || place.after_word(3) == "s");
        self.suffix(symbol, is_minute)
    }

    pub(super) fn duration(&self, core: &str, place: &Place) -> Option<Said> {
        let found = DURATION.captures(core)?;
        let parts = (1..=3)
            .filter_map(|group| {
                let numeral = Numeral::read(found.get(group)?.as_str(), self.grammar)?;
                let unit = &self.grammar.words().units[4 - group];
                Some(self.counted(&numeral, unit, place))
            })
            .collect::<Vec<_>>();
        let is_whole = parts.len() == (1..=3).filter(|group| found.get(*group).is_some()).count();
        let (last, first) = parts.split_last()?;
        if first.is_empty() || !is_whole {
            return None;
        }
        let and = self.grammar.words().and;
        Some(Said::one(joined(&[&first.join(" "), and, last])))
    }
}

fn is_exact_millions(numeral: &Numeral) -> bool {
    !numeral.has_decimals() && numeral.whole > 0 && numeral.whole.is_multiple_of(MILLION)
}
