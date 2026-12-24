use super::grammar::{
    has_ending, joined, noun, Date, Form, Gender, Grammar, Money, Said, Time, Words, MILLION,
    THOUSAND,
};
use super::place::Place;

const F: Gender = Gender::Feminine;
const M: Gender = Gender::Masculine;
const VOWELS: [char; 12] = [
    'a', 'e', 'i', 'o', 'u', 'y', '\u{e0}', '\u{e2}', '\u{e9}', '\u{e8}', '\u{ea}', '\u{ee}',
];
const BELOW_TWENTY: [&str; 20] = [
    "z\u{e9}ro",
    "un",
    "deux",
    "trois",
    "quatre",
    "cinq",
    "six",
    "sept",
    "huit",
    "neuf",
    "dix",
    "onze",
    "douze",
    "treize",
    "quatorze",
    "quinze",
    "seize",
    "dix-sept",
    "dix-huit",
    "dix-neuf",
];
const TENS: [&str; 10] = [
    "",
    "",
    "vingt",
    "trente",
    "quarante",
    "cinquante",
    "soixante",
    "soixante",
    "quatre-vingt",
    "quatre-vingt",
];
const FEMININE: [&str; 86] = [
    "pull",
    "pr",
    "issue",
    "release",
    "review",
    "t\u{e2}che",
    "ligne",
    "branche",
    "minute",
    "seconde",
    "heure",
    "semaine",
    "journ\u{e9}e",
    "ann\u{e9}e",
    "page",
    "revue",
    "demande",
    "erreur",
    "vue",
    "carte",
    "\u{e9}tape",
    "r\u{e8}gle",
    "variable",
    "cl\u{e9}",
    "base",
    "requ\u{ea}te",
    "\u{e9}quipe",
    "personne",
    "fois",
    "note",
    "r\u{e9}ponse",
    "alerte",
    "machine",
    "fen\u{ea}tre",
    "colonne",
    "table",
    "liste",
    "image",
    "commande",
    "copie",
    "d\u{e9}pendance",
    "tentative",
    "application",
    "app",
    "api",
    "url",
    "nouvelle",
    "seule",
    "grande",
    "petite",
    "ouverte",
    "derni\u{e8}re",
    "premi\u{e8}re",
    "autre",
    "place",
    "partie",
    "phrase",
    "voix",
    "langue",
    "r\u{e9}f\u{e9}rence",
    "m\u{e9}thode",
    "classe",
    "fonction",
    "file",
    "bo\u{ee}te",
    "source",
    "cible",
    "limite",
    "alarme",
    "attente",
    "bande",
    "s\u{e9}rie",
    "sortie",
    "entr\u{e9}e",
    "zone",
    "marque",
    "touche",
    "ressource",
    "livre",
    "relecture",
    "couche",
    "panne",
    "coupure",
    "faille",
    "piste",
    "sauvegarde",
];
const FEMININE_ENDINGS: [&str; 13] = [
    "tion",
    "sion",
    "xion",
    "it\u{e9}",
    "ette",
    "ance",
    "ence",
    "ure",
    "ude",
    "esse",
    "elle",
    "ille",
    "i\u{e8}re",
];

static WORDS: Words = Words {
    dot: "point",
    point: "point",
    comma: "virgule",
    minus: "moins",
    plus: "plus",
    about: "environ",
    and: "et",
    number: "num\u{e9}ro",
    version: "version",
    percent: "pour cent",
    of: "sur",
    by: "par",
    slash: "barre",
    range_start: "",
    range: "\u{e0}",
    range_hours: "\u{e0}",
    from: &["de"],
    between: &["entre"],
    on_day: &["le", "du", "au"],
    each: ["par seconde", "par minute", "par heure"],
    api: "a p\u{e9} i",
    months: [
        "janvier",
        "f\u{e9}vrier",
        "mars",
        "avril",
        "mai",
        "juin",
        "juillet",
        "ao\u{fb}t",
        "septembre",
        "octobre",
        "novembre",
        "d\u{e9}cembre",
    ],
    letters: [
        "a",
        "b\u{e9}",
        "c\u{e9}",
        "d\u{e9}",
        "eu",
        "effe",
        "g\u{e9}",
        "hache",
        "i",
        "ji",
        "ka",
        "elle",
        "emme",
        "enne",
        "o",
        "p\u{e9}",
        "cu",
        "erre",
        "esse",
        "t\u{e9}",
        "u",
        "v\u{e9}",
        "double v\u{e9}",
        "ixe",
        "i grec",
        "z\u{e8}de",
    ],
    units: [
        noun("milliseconde", "millisecondes", F),
        noun("seconde", "secondes", F),
        noun("minute", "minutes", F),
        noun("heure", "heures", F),
        noun("jour", "jours", M),
        noun("kilo-octet", "kilo-octets", M),
        noun("m\u{e9}gaoctet", "m\u{e9}gaoctets", M),
        noun("gigaoctet", "gigaoctets", M),
        noun("t\u{e9}raoctet", "t\u{e9}raoctets", M),
        noun("pixel", "pixels", M),
        noun("fois", "fois", F),
        noun("degr\u{e9}", "degr\u{e9}s", M),
        noun("octet", "octets", M),
    ],
    dollars: Money {
        whole: noun("dollar", "dollars", M),
        part: noun("centime", "centimes", M),
    },
    euros: Money {
        whole: noun("euro", "euros", M),
        part: noun("centime", "centimes", M),
    },
    pounds: Money {
        whole: noun("livre", "livres", F),
        part: noun("penny", "pence", M),
    },
};

pub struct French;

fn below_hundred(number: u64, one: &str) -> String {
    if number == 1 {
        return one.to_string();
    }
    if number < 20 {
        return BELOW_TWENTY[number as usize].to_string();
    }
    let tens = number / 10;
    let ten = TENS[tens as usize];
    let units = match tens {
        7 | 9 => number % 10 + 10,
        _ => number % 10,
    };
    match (tens, units) {
        (8, 0) => "quatre-vingts".to_string(),
        (_, 0) => ten.to_string(),
        (2..=6, 1) => format!("{ten} et {one}"),
        (7, 11) => format!("{ten} et onze"),
        (_, 1) => format!("{ten}-{one}"),
        _ => format!("{ten}-{}", BELOW_TWENTY[units as usize]),
    }
}

fn below_thousand(number: u64, one: &str) -> String {
    let rest = match number % 100 {
        0 => String::new(),
        rest => below_hundred(rest, one),
    };
    match (number / 100, number % 100) {
        (0, _) => below_hundred(number, one),
        (1, _) => joined(&["cent", &rest]),
        (count, 0) => format!("{} cents", BELOW_TWENTY[count as usize]),
        (count, _) => joined(&[BELOW_TWENTY[count as usize], "cent", &rest]),
    }
}

fn whole(number: u64, one: &str) -> String {
    if number < THOUSAND {
        return below_thousand(number, one);
    }
    let millions = match number / MILLION {
        0 => String::new(),
        1 => "un million".to_string(),
        count => format!("{} millions", below_thousand(count, "un")),
    };
    let thousands = match number % MILLION / THOUSAND {
        0 => String::new(),
        1 => "mille".to_string(),
        count => format!("{} mille", below_thousand(count, "un"))
            .replace("cents mille", "cent mille")
            .replace("vingts mille", "vingt mille"),
    };
    let rest = match number % THOUSAND {
        0 => String::new(),
        rest => below_thousand(rest, one),
    };
    joined(&[&millions, &thousands, &rest])
}

fn nth(number: u64) -> String {
    let words = whole(number, "un");
    if words.ends_with("vingts") || words.ends_with("cents") {
        return format!("{}i\u{e8}me", &words[..words.len() - 1]);
    }
    if let Some(stem) = words.strip_suffix("neuf") {
        return format!("{stem}neuvi\u{e8}me");
    }
    if words.ends_with("cinq") {
        return format!("{words}ui\u{e8}me");
    }
    format!("{}i\u{e8}me", words.strip_suffix('e').unwrap_or(&words))
}

fn gender_of(noun: &str) -> Gender {
    let single = noun.strip_suffix('s').unwrap_or(noun);
    let is_feminine = [noun, single]
        .iter()
        .any(|word| FEMININE.contains(word) || has_ending(word, &FEMININE_ENDINGS));
    match is_feminine {
        true => F,
        false => M,
    }
}

fn day_of(day: u64) -> String {
    match day {
        1 => "premier".to_string(),
        _ => whole(day, "un"),
    }
}

fn hours(hour: u64) -> String {
    let name = match hour {
        0 | 1 => "heure",
        _ => "heures",
    };
    format!("{} {name}", whole(hour, "une"))
}

impl Grammar for French {
    fn words(&self) -> &'static Words {
        &WORDS
    }

    fn alone(&self) -> Form {
        Form::alone("un")
    }

    fn cardinal(&self, number: u64, form: Form) -> String {
        whole(number, form.one)
    }

    fn ordinal(&self, number: u64, gender: Gender, _place: &Place) -> String {
        match (number, gender) {
            (1, Gender::Feminine) => "premi\u{e8}re".to_string(),
            (1, _) => "premier".to_string(),
            _ => nth(number),
        }
    }

    fn ordinal_ending(&self, ending: &str) -> Option<Gender> {
        match ending {
            "er" | "e" | "nd" | "\u{e8}me" | "eme" | "\u{e8}" | "\u{e8}mes" | "es" => Some(M),
            "re" | "\u{e8}re" | "nde" => Some(F),
            _ => None,
        }
    }

    fn form_of(&self, _noun: &str, gender: Gender, _place: &Place) -> Form {
        match gender {
            Gender::Feminine => Form::with(F, "une"),
            _ => Form::with(M, "un"),
        }
    }

    fn form(&self, place: &Place) -> Form {
        let next = place.after_word(1);
        match next.starts_with(char::is_alphabetic) && !["sur", "de", "\u{e0}"].contains(&next) {
            true => self.form_of(next, gender_of(next), place),
            false => self.alone(),
        }
    }

    fn time(&self, time: Time, _place: &Place) -> Said {
        let minute = match time.minute {
            0 => String::new(),
            minute => whole(minute, "une"),
        };
        let second = time.second.map_or(String::new(), |second| match second {
            0 | 1 => format!("et {} seconde", whole(second, "une")),
            _ => format!("et {} secondes", whole(second, "une")),
        });
        Said::one(joined(&[&hours(time.hour), &minute, &second]))
    }

    fn date(&self, date: Date, _place: &Place) -> String {
        let year = date.year.map_or(String::new(), |year| whole(year, "un"));
        joined(&[&day_of(date.day), WORDS.months[date.month - 1], &year])
    }

    fn named_day(&self, day: u64, place: &Place) -> Option<Said> {
        WORDS
            .months
            .contains(&place.after_word(1))
            .then(|| Said::one(day_of(day)))
    }

    fn thousands_mark(&self) -> char {
        ' '
    }

    fn has_spaced_thousands(&self) -> bool {
        true
    }

    fn million_link(&self, noun: &str) -> &'static str {
        match noun.starts_with(VOWELS) {
            true => " d'",
            false => " de ",
        }
    }

    fn is_plural(&self, whole: u64, _has_decimals: bool) -> bool {
        whole > 1
    }
}
