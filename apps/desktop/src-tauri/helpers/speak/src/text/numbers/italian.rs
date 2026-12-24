use super::grammar::{
    has_ending, joined, noun, Date, Form, Gender, Grammar, Money, Said, Time, Words, MILLION,
    THOUSAND,
};
use super::place::Place;

const F: Gender = Gender::Feminine;
const M: Gender = Gender::Masculine;
const VOWELS: [char; 11] = [
    'a', 'e', 'i', 'o', 'u', '\u{e0}', '\u{e8}', '\u{e9}', '\u{ec}', '\u{f2}', '\u{f9}',
];
const BELOW_TWENTY: [&str; 20] = [
    "zero",
    "uno",
    "due",
    "tre",
    "quattro",
    "cinque",
    "sei",
    "sette",
    "otto",
    "nove",
    "dieci",
    "undici",
    "dodici",
    "tredici",
    "quattordici",
    "quindici",
    "sedici",
    "diciassette",
    "diciotto",
    "diciannove",
];
const TENS: [&str; 10] = [
    "",
    "",
    "venti",
    "trenta",
    "quaranta",
    "cinquanta",
    "sessanta",
    "settanta",
    "ottanta",
    "novanta",
];
const ORDINALS: [&str; 11] = [
    "zeresimo", "primo", "secondo", "terzo", "quarto", "quinto", "sesto", "settimo", "ottavo",
    "nono", "decimo",
];
const FEMININE: [&str; 34] = [
    "pull",
    "pr",
    "issue",
    "build",
    "release",
    "review",
    "call",
    "card",
    "feature",
    "pipeline",
    "patch",
    "query",
    "mail",
    "email",
    "chat",
    "directory",
    "parte",
    "chiave",
    "classe",
    "rete",
    "notte",
    "volta",
    "api",
    "app",
    "url",
    "voce",
    "fase",
    "base",
    "fonte",
    "immagine",
    "chiamata",
    "serie",
    "frase",
    "key",
];
const MASCULINE: [&str; 10] = [
    "problema",
    "tema",
    "schema",
    "sistema",
    "programma",
    "diagramma",
    "panorama",
    "clima",
    "delta",
    "beta",
];
const NOT_NOUNS: [&str; 62] = [
    "di",
    "a",
    "da",
    "in",
    "con",
    "su",
    "per",
    "tra",
    "fra",
    "e",
    "ed",
    "o",
    "od",
    "ma",
    "che",
    "non",
    "\u{e8}",
    "ha",
    "era",
    "sono",
    "va",
    "resta",
    "rimane",
    "manca",
    "fallisce",
    "passa",
    "aspetta",
    "attende",
    "del",
    "della",
    "dei",
    "delle",
    "al",
    "alla",
    "ai",
    "alle",
    "nel",
    "nella",
    "sul",
    "sulla",
    "dal",
    "dalla",
    "si",
    "fallito",
    "completato",
    "aperto",
    "chiuso",
    "finito",
    "passato",
    "bloccato",
    "riuscito",
    "pronto",
    "verde",
    "rosso",
    "oppure",
    "invece",
    "adesso",
    "ora",
    "oggi",
    "poi",
    "gi\u{e0}",
    "ancora",
];

static WORDS: Words = Words {
    dot: "punto",
    point: "punto",
    comma: "virgola",
    minus: "meno",
    plus: "pi\u{f9}",
    about: "circa",
    and: "e",
    number: "numero",
    version: "versione",
    percent: "per cento",
    of: "su",
    by: "per",
    slash: "barra",
    range_start: "da",
    range: "a",
    range_hours: "alle",
    from: &["da", "dai", "dal", "dalle", "dalla"],
    between: &["tra", "fra"],
    on_day: &["il", "del", "dal", "al", "entro", "l'"],
    each: ["al secondo", "al minuto", "all'ora"],
    api: "ei pi ai",
    months: [
        "gennaio",
        "febbraio",
        "marzo",
        "aprile",
        "maggio",
        "giugno",
        "luglio",
        "agosto",
        "settembre",
        "ottobre",
        "novembre",
        "dicembre",
    ],
    letters: [
        "a",
        "bi",
        "ci",
        "di",
        "e",
        "effe",
        "gi",
        "acca",
        "i",
        "gei",
        "cappa",
        "elle",
        "emme",
        "enne",
        "o",
        "pi",
        "cu",
        "erre",
        "esse",
        "ti",
        "u",
        "vu",
        "vu doppia",
        "ics",
        "ipsilon",
        "zeta",
    ],
    units: [
        noun("millisecondo", "millisecondi", M),
        noun("secondo", "secondi", M),
        noun("minuto", "minuti", M),
        noun("ora", "ore", F),
        noun("giorno", "giorni", M),
        noun("chilobyte", "chilobyte", M),
        noun("megabyte", "megabyte", M),
        noun("gigabyte", "gigabyte", M),
        noun("terabyte", "terabyte", M),
        noun("pixel", "pixel", M),
        noun("volta", "volte", F),
        noun("grado", "gradi", M),
        noun("byte", "byte", M),
    ],
    dollars: Money {
        whole: noun("dollaro", "dollari", M),
        part: noun("centesimo", "centesimi", M),
    },
    euros: Money {
        whole: noun("euro", "euro", M),
        part: noun("centesimo", "centesimi", M),
    },
    pounds: Money {
        whole: noun("sterlina", "sterline", F),
        part: noun("penny", "penny", M),
    },
};

pub struct Italian;

fn below_hundred(number: u64) -> String {
    let (tens, units) = ((number / 10) as usize, (number % 10) as usize);
    if number < 20 {
        return BELOW_TWENTY[number as usize].to_string();
    }
    let ten = TENS[tens];
    match units {
        0 => ten.to_string(),
        1 | 8 => format!("{}{}", &ten[..ten.len() - 1], BELOW_TWENTY[units]),
        3 => format!("{ten}tr\u{e9}"),
        _ => format!("{ten}{}", BELOW_TWENTY[units]),
    }
}

fn below_thousand(number: u64) -> String {
    let hundreds = match number / 100 {
        0 => return below_hundred(number),
        1 => "cento".to_string(),
        count => format!("{}cento", BELOW_TWENTY[count as usize]),
    };
    match number % 100 {
        0 => hundreds,
        3 => format!("{hundreds}tr\u{e9}"),
        rest @ (8 | 80..=89) => {
            format!("{}{}", &hundreds[..hundreds.len() - 1], below_hundred(rest))
        }
        rest => format!("{hundreds}{}", below_hundred(rest)),
    }
}

fn whole(number: u64) -> String {
    if number < THOUSAND {
        return below_thousand(number);
    }
    let millions = match number / MILLION {
        0 => String::new(),
        1 => "un milione".to_string(),
        count => format!("{} milioni", below_thousand(count)),
    };
    let thousands = match number % MILLION / THOUSAND {
        0 => String::new(),
        1 => "mille".to_string(),
        count => format!("{}mila", below_thousand(count).replace('\u{e9}', "e")),
    };
    let rest = match number % THOUSAND {
        0 => String::new(),
        rest => below_thousand(rest),
    };
    joined(&[&millions, &thousands, &rest])
}

fn nth(number: u64) -> String {
    if let Some(word) = ORDINALS.get(number as usize) {
        return (*word).to_string();
    }
    let words = whole(number).replace('\u{e9}', "e");
    let stem = match (number % 100, number % 10) {
        (tens, 3 | 6) if !(10..=20).contains(&tens) => words.as_str(),
        _ => &words[..words.len() - 1],
    };
    format!("{stem}esimo")
}

fn needs_uno(noun: &str) -> bool {
    let mut letters = noun.chars();
    let (first, second) = (letters.next(), letters.next());
    let is_hard_s = first == Some('s') && second.is_some_and(|letter| !VOWELS.contains(&letter));
    is_hard_s || has_start(noun, &["z", "gn", "ps", "pn", "x", "y"])
}

fn has_start(noun: &str, starts: &[&str]) -> bool {
    starts.iter().any(|start| noun.starts_with(start))
}

fn gender_of(noun: &str) -> Gender {
    if MASCULINE.contains(&noun) {
        return M;
    }
    let is_feminine = FEMININE.contains(&noun)
        || has_ending(
            noun,
            &["a", "ione", "ioni", "t\u{e0}", "t\u{f9}", "trice", "udine"],
        );
    match is_feminine {
        true => F,
        false => M,
    }
}

fn is_month(word: &str) -> bool {
    WORDS.months.contains(&word)
}

fn day_of(day: u64) -> String {
    match day {
        1 => "primo".to_string(),
        _ => whole(day),
    }
}

impl Grammar for Italian {
    fn words(&self) -> &'static Words {
        &WORDS
    }

    fn alone(&self) -> Form {
        Form::alone("uno")
    }

    fn cardinal(&self, number: u64, form: Form) -> String {
        match number {
            1 => form.one.to_string(),
            _ => whole(number),
        }
    }

    fn ordinal(&self, number: u64, gender: Gender, _place: &Place) -> String {
        let word = nth(number);
        match gender {
            Gender::Feminine => format!("{}a", &word[..word.len() - 1]),
            _ => word,
        }
    }

    fn ordinal_ending(&self, ending: &str) -> Option<Gender> {
        match ending {
            "\u{ba}" | "\u{b0}" | "o" => Some(M),
            "\u{aa}" | "a" => Some(F),
            _ => None,
        }
    }

    fn form_of(&self, noun: &str, gender: Gender, _place: &Place) -> Form {
        let has_vowel = noun.starts_with(VOWELS);
        match (gender, has_vowel) {
            (Gender::Feminine, true) => Form::with(F, "un'"),
            (Gender::Feminine, false) => Form::with(F, "una"),
            _ if needs_uno(noun) => Form::with(M, "uno"),
            _ => Form::with(M, "un"),
        }
    }

    fn form(&self, place: &Place) -> Form {
        let next = place.after_word(1);
        let is_noun = next.starts_with(char::is_alphabetic) && !NOT_NOUNS.contains(&next);
        match is_noun {
            true => self.form_of(next, gender_of(next), place),
            false => self.alone(),
        }
    }

    fn time(&self, time: Time, _place: &Place) -> Said {
        let hour = match time.hour {
            1 => "una".to_string(),
            hour => whole(hour),
        };
        let minute = match (time.hour, time.minute) {
            (0, 0) => "zero".to_string(),
            (_, 0) => String::new(),
            (_, minute) => format!("e {}", whole(minute)),
        };
        let second = time.second.map_or(String::new(), |second| match second {
            1 => "e un secondo".to_string(),
            _ => format!("e {} secondi", whole(second)),
        });
        Said::one(joined(&[&hour, &minute, &second]))
    }

    fn date(&self, date: Date, _place: &Place) -> String {
        let year = date.year.map_or(String::new(), whole);
        joined(&[&day_of(date.day), WORDS.months[date.month - 1], &year])
    }

    fn named_day(&self, day: u64, place: &Place) -> Option<Said> {
        is_month(place.after_word(1)).then(|| Said::one(day_of(day)))
    }

    fn million_link(&self, _noun: &str) -> &'static str {
        " di "
    }
}
