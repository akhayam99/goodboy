use super::grammar::{
    decimals_as_number, digit_words, has_ending, joined, noun, Date, Form, Gender, Grammar, Money,
    Noun, Said, Time, Words, MILLION, THOUSAND,
};
use super::place::Place;

const F: Gender = Gender::Feminine;
const M: Gender = Gender::Masculine;
const N: Gender = Gender::Neuter;
const BELOW_TWENTY: [&str; 20] = [
    "null",
    "eins",
    "zwei",
    "drei",
    "vier",
    "f\u{fc}nf",
    "sechs",
    "sieben",
    "acht",
    "neun",
    "zehn",
    "elf",
    "zw\u{f6}lf",
    "dreizehn",
    "vierzehn",
    "f\u{fc}nfzehn",
    "sechzehn",
    "siebzehn",
    "achtzehn",
    "neunzehn",
];
const TENS: [&str; 10] = [
    "",
    "",
    "zwanzig",
    "drei\u{df}ig",
    "vierzig",
    "f\u{fc}nfzig",
    "sechzig",
    "siebzig",
    "achtzig",
    "neunzig",
];
const DATIVE: [&str; 14] = [
    "in", "auf", "an", "bei", "nach", "vor", "mit", "von", "zu", "seit", "aus", "unter", "hinter",
    "neben",
];
const ACCUSATIVE: [&str; 13] = [
    "gibt", "gab", "habe", "hast", "hat", "haben", "hatte", "f\u{fc}r", "ohne", "durch", "um",
    "sehe", "finde",
];
const DETERMINERS: [&str; 23] = [
    "der", "die", "das", "dem", "den", "des", "am", "im", "vom", "zum", "zur", "beim", "ein",
    "eine", "einen", "einem", "einer", "jeder", "jede", "jedes", "mein", "dein", "seit",
];
const DAY_WORDS: [&str; 8] = ["am", "vom", "zum", "der", "dem", "den", "bis", "ab"];
const FEMININE: [&str; 15] = [
    "nachricht",
    "antwort",
    "zahl",
    "nacht",
    "app",
    "api",
    "mail",
    "e-mail",
    "url",
    "karte",
    "uhrzeit",
    "ansicht",
    "pr",
    "verbindung",
    "stimme",
];
const NEUTER: [&str; 28] = [
    "projekt",
    "repository",
    "repo",
    "jahr",
    "issue",
    "release",
    "update",
    "problem",
    "ticket",
    "team",
    "feature",
    "fenster",
    "tool",
    "modell",
    "thema",
    "paket",
    "skript",
    "dokument",
    "bild",
    "review",
    "terminal",
    "ende",
    "interface",
    "wort",
    "mal",
    "uhr",
    "limit",
    "meeting",
];
const MASCULINE: [&str; 8] = [
    "name", "merge", "code", "cache", "schritte", "tage", "branche", "eintrag",
];
const NOT_ENDINGS: [&str; 25] = [
    "offen",
    "aber",
    "oder",
    "\u{fc}ber",
    "unter",
    "weiter",
    "wurde",
    "wurden",
    "hatte",
    "habe",
    "haben",
    "werden",
    "warten",
    "fehlen",
    "laufen",
    "hinter",
    "wieder",
    "immer",
    "heute",
    "bitte",
    "gegen",
    "neben",
    "zwischen",
    "einer",
    "jeder",
];

static WORDS: Words = Words {
    dot: "Punkt",
    point: "Punkt",
    comma: "Komma",
    minus: "minus",
    plus: "plus",
    about: "etwa",
    and: "und",
    number: "Nummer",
    version: "Version",
    percent: "Prozent",
    of: "von",
    by: "mal",
    slash: "Schr\u{e4}gstrich",
    range_start: "",
    range: "bis",
    range_hours: "bis",
    from: &["von"],
    between: &["zwischen"],
    on_day: &["am", "vom", "zum", "der", "dem", "den", "bis", "ab"],
    each: ["pro Sekunde", "pro Minute", "pro Stunde"],
    api: "a pe i",
    months: [
        "Januar",
        "Februar",
        "M\u{e4}rz",
        "April",
        "Mai",
        "Juni",
        "Juli",
        "August",
        "September",
        "Oktober",
        "November",
        "Dezember",
    ],
    letters: [
        "a", "be", "ce", "de", "e", "eff", "ge", "ha", "i", "jot", "ka", "ell", "emm", "enn", "o",
        "pe", "ku", "err", "ess", "te", "u", "vau", "we", "ix", "ypsilon", "zett",
    ],
    units: [
        noun("Millisekunde", "Millisekunden", F),
        noun("Sekunde", "Sekunden", F),
        noun("Minute", "Minuten", F),
        noun("Stunde", "Stunden", F),
        noun("Tag", "Tage", M),
        noun("Kilobyte", "Kilobyte", N),
        noun("Megabyte", "Megabyte", N),
        noun("Gigabyte", "Gigabyte", N),
        noun("Terabyte", "Terabyte", N),
        noun("Pixel", "Pixel", N),
        noun("Mal", "Mal", N),
        noun("Grad", "Grad", N),
        noun("Byte", "Byte", N),
    ],
    dollars: Money {
        whole: noun("Dollar", "Dollar", M),
        part: noun("Cent", "Cent", M),
    },
    euros: Money {
        whole: noun("Euro", "Euro", M),
        part: noun("Cent", "Cent", M),
    },
    pounds: Money {
        whole: noun("Pfund", "Pfund", N),
        part: noun("Penny", "Pence", M),
    },
};

pub struct German;

fn joining(number: u64) -> &'static str {
    match number {
        1 => "ein",
        _ => BELOW_TWENTY[number as usize],
    }
}

fn below_hundred(number: u64) -> String {
    if number < 20 {
        return BELOW_TWENTY[number as usize].to_string();
    }
    let ten = TENS[(number / 10) as usize];
    match number % 10 {
        0 => ten.to_string(),
        units => format!("{}und{ten}", joining(units)),
    }
}

fn below_thousand(number: u64) -> String {
    let rest = match number % 100 {
        0 => String::new(),
        rest => below_hundred(rest),
    };
    match number / 100 {
        0 => below_hundred(number),
        hundreds => format!("{}hundert{rest}", joining(hundreds)),
    }
}

fn before_a_scale(number: u64) -> String {
    let words = below_thousand(number);
    match words.strip_suffix("eins") {
        Some(stem) => format!("{stem}ein"),
        None => words,
    }
}

fn whole(number: u64) -> String {
    if number < THOUSAND {
        return below_thousand(number);
    }
    let millions = match number / MILLION {
        0 => String::new(),
        1 => "eine Million".to_string(),
        count => format!("{} Millionen", below_thousand(count)),
    };
    let thousands = match number % MILLION / THOUSAND {
        0 => String::new(),
        count => format!("{}tausend", before_a_scale(count)),
    };
    let rest = match number % THOUSAND {
        0 => String::new(),
        rest => below_thousand(rest),
    };
    joined(&[&millions, &thousands, &rest])
}

fn stem_of(number: u64) -> String {
    let rest = number % 100;
    let irregular = match rest {
        1 => "erst",
        3 => "dritt",
        7 => "siebt",
        8 => "acht",
        _ => "",
    };
    let words = whole(number);
    if !irregular.is_empty() {
        let head = &words[..words.len() - BELOW_TWENTY[rest as usize].len()];
        return format!("{head}{irregular}");
    }
    match rest {
        2..=19 => format!("{words}t"),
        _ => format!("{words}st"),
    }
}

fn ending_at(place: &Place) -> &'static str {
    let is_dative = DATIVE.contains(&place.word_before(2));
    match place.before_word() {
        "die" | "das" | "eine" | "jede" => "e",
        "der" | "einer" if is_dative => "en",
        "der" | "einer" => "e",
        "" | "ein" | "mein" | "dein" | "jeder" => "er",
        "jedes" => "e",
        _ => "en",
    }
}

fn nth(number: u64, place: &Place) -> String {
    format!("{}{}", stem_of(number), ending_at(place))
}

fn gender_of(noun: &str) -> Gender {
    if FEMININE.contains(&noun) {
        return F;
    }
    if NEUTER.contains(&noun) || has_ending(noun, &["chen", "ment", "nis", "um"]) {
        return N;
    }
    let endings = [
        "ung", "heit", "keit", "ion", "t\u{e4}t", "schaft", "tei", "e", "ik",
    ];
    match !MASCULINE.contains(&noun) && has_ending(noun, &endings) {
        true => F,
        false => M,
    }
}

fn article_of(gender: Gender, place: &Place) -> &'static str {
    let is_dative = DATIVE.contains(&place.before_word());
    let is_accusative = place.is_any_before(4, &ACCUSATIVE);
    match (gender, is_dative, is_accusative) {
        (Gender::Feminine, true, _) => "einer",
        (Gender::Feminine, false, _) => "eine",
        (_, true, _) => "einem",
        (Gender::Masculine, false, true) => "einen",
        _ => "ein",
    }
}

fn adjective_form(word: &str) -> Option<Form> {
    if NOT_ENDINGS.contains(&word) {
        return None;
    }
    let endings = [
        ("em", N, "einem"),
        ("en", M, "einen"),
        ("er", M, "ein"),
        ("es", N, "ein"),
        ("e", F, "eine"),
    ];
    endings
        .iter()
        .find(|(ending, _, _)| word.ends_with(ending))
        .map(|(_, gender, one)| Form::with(*gender, one))
}

fn month_after<'text>(place: &Place<'text>) -> Option<&'text str> {
    place
        .next()
        .map(|piece| piece.core.as_str())
        .filter(|word| WORDS.months.contains(word))
}

impl Grammar for German {
    fn words(&self) -> &'static Words {
        &WORDS
    }

    fn alone(&self) -> Form {
        Form::alone("eins")
    }

    fn cardinal(&self, number: u64, form: Form) -> String {
        match number {
            1 => form.one.to_string(),
            _ => whole(number),
        }
    }

    fn ordinal(&self, number: u64, _gender: Gender, place: &Place) -> String {
        nth(number, place)
    }

    fn ordinal_ending(&self, ending: &str) -> Option<Gender> {
        ["te", "ten", "ter", "tes", "ste", "sten", "ster", "stes"]
            .contains(&ending)
            .then_some(N)
    }

    fn form_of(&self, _noun: &str, gender: Gender, place: &Place) -> Form {
        Form::with(gender, article_of(gender, place))
    }

    fn form(&self, place: &Place) -> Form {
        let Some(next) = place.after(1) else {
            return self.alone();
        };
        if next.lower == "uhr" {
            return Form::with(N, "ein");
        }
        if next.core.starts_with(char::is_uppercase) {
            return self.form_of(&next.lower, gender_of(&next.lower), place);
        }
        adjective_form(&next.lower).unwrap_or(self.alone())
    }

    fn time(&self, time: Time, place: &Place) -> Said {
        let hour = match time.hour {
            1 => "ein".to_string(),
            hour => whole(hour),
        };
        let minute = match time.minute {
            0 => String::new(),
            minute => whole(minute),
        };
        let second = time.second.map_or(String::new(), |second| match second {
            1 => "und eine Sekunde".to_string(),
            _ => format!("und {} Sekunden", whole(second)),
        });
        let used = match place.after_word(1) {
            "uhr" => 2,
            _ => 1,
        };
        Said::through(joined(&[&hour, "Uhr", &minute, &second]), used)
    }

    fn date(&self, date: Date, place: &Place) -> String {
        let year = date.year.map_or(String::new(), |year| self.year(year));
        joined(&[&nth(date.day, place), WORDS.months[date.month - 1], &year])
    }

    fn named_day(&self, day: u64, place: &Place) -> Option<Said> {
        let is_dotted = place.here().trail == ".";
        let before = place.before_word();
        let is_last = place.next().is_none();
        let is_before_word = place.next().is_some_and(|piece| {
            piece.lead.is_empty() && piece.core.starts_with(char::is_alphabetic)
        });
        let is_ordinal = month_after(place).is_some()
            || (is_before_word && DETERMINERS.contains(&before))
            || (is_last && DAY_WORDS.contains(&before));
        (is_dotted && is_ordinal).then(|| Said {
            words: nth(day, place),
            used: 1,
            is_dot_spent: !is_last,
        })
    }

    fn many_after(&self, noun: &Noun, place: &Place) -> &'static str {
        let is_dative = DATIVE.contains(&place.before_word());
        match (noun.many, is_dative) {
            ("Tage", true) => "Tagen",
            (many, _) => many,
        }
    }

    fn decimals(&self, digits: &str, is_name: bool) -> String {
        match is_name {
            true => decimals_as_number(self, digits),
            false => digit_words(self, digits),
        }
    }

    fn year(&self, year: u64) -> String {
        match (year / 100, year % 100) {
            (century @ 11..=19, 0) => format!("{}hundert", whole(century)),
            (century @ 11..=19, rest) => format!("{}hundert{}", whole(century), whole(rest)),
            _ => whole(year),
        }
    }
}
