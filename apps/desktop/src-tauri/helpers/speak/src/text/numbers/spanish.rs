use super::grammar::{
    has_ending, joined, noun, Date, Form, Gender, Grammar, Money, Said, Time, Words, MILLION,
    THOUSAND,
};
use super::place::Place;

const F: Gender = Gender::Feminine;
const M: Gender = Gender::Masculine;
const BELOW_THIRTY: [&str; 30] = [
    "cero",
    "uno",
    "dos",
    "tres",
    "cuatro",
    "cinco",
    "seis",
    "siete",
    "ocho",
    "nueve",
    "diez",
    "once",
    "doce",
    "trece",
    "catorce",
    "quince",
    "diecis\u{e9}is",
    "diecisiete",
    "dieciocho",
    "diecinueve",
    "veinte",
    "veintiuno",
    "veintid\u{f3}s",
    "veintitr\u{e9}s",
    "veinticuatro",
    "veinticinco",
    "veintis\u{e9}is",
    "veintisiete",
    "veintiocho",
    "veintinueve",
];
const TENS: [&str; 10] = [
    "",
    "",
    "",
    "treinta",
    "cuarenta",
    "cincuenta",
    "sesenta",
    "setenta",
    "ochenta",
    "noventa",
];
const HUNDREDS: [&str; 10] = [
    "",
    "ciento",
    "doscientos",
    "trescientos",
    "cuatrocientos",
    "quinientos",
    "seiscientos",
    "setecientos",
    "ochocientos",
    "novecientos",
];
const ORDINALS: [&str; 13] = [
    "cero",
    "primero",
    "segundo",
    "tercero",
    "cuarto",
    "quinto",
    "sexto",
    "s\u{e9}ptimo",
    "octavo",
    "noveno",
    "d\u{e9}cimo",
    "und\u{e9}cimo",
    "duod\u{e9}cimo",
];
const TENTHS: [&str; 10] = [
    "",
    "decimo",
    "vig\u{e9}simo",
    "trig\u{e9}simo",
    "cuadrag\u{e9}simo",
    "quincuag\u{e9}simo",
    "sexag\u{e9}simo",
    "septuag\u{e9}simo",
    "octog\u{e9}simo",
    "nonag\u{e9}simo",
];
const FEMININE: [&str; 42] = [
    "pull",
    "pr",
    "prs",
    "issue",
    "issues",
    "build",
    "builds",
    "release",
    "releases",
    "review",
    "reviews",
    "clave",
    "claves",
    "parte",
    "partes",
    "noche",
    "noches",
    "clase",
    "clases",
    "vez",
    "veces",
    "red",
    "redes",
    "llave",
    "llaves",
    "fase",
    "fases",
    "serie",
    "series",
    "base",
    "bases",
    "imagen",
    "im\u{e1}genes",
    "api",
    "apis",
    "app",
    "apps",
    "url",
    "urls",
    "llamada",
    "tarde",
    "tardes",
];
const MASCULINE: [&str; 16] = [
    "problema",
    "problemas",
    "tema",
    "temas",
    "sistema",
    "sistemas",
    "programa",
    "programas",
    "esquema",
    "esquemas",
    "d\u{ed}a",
    "d\u{ed}as",
    "mapa",
    "mapas",
    "idioma",
    "idiomas",
];
const NOT_NOUNS: [&str; 46] = [
    "de",
    "a",
    "en",
    "con",
    "por",
    "para",
    "entre",
    "y",
    "e",
    "o",
    "u",
    "pero",
    "que",
    "no",
    "es",
    "est\u{e1}",
    "ha",
    "era",
    "son",
    "va",
    "queda",
    "falta",
    "falla",
    "pasa",
    "espera",
    "del",
    "al",
    "se",
    "fallido",
    "completado",
    "abierto",
    "cerrado",
    "terminado",
    "bloqueado",
    "listo",
    "verde",
    "rojo",
    "ahora",
    "hoy",
    "ya",
    "luego",
    "todav\u{ed}a",
    "sin",
    "sobre",
    "como",
    "si",
];

static WORDS: Words = Words {
    dot: "punto",
    point: "punto",
    comma: "coma",
    minus: "menos",
    plus: "m\u{e1}s",
    about: "aproximadamente",
    and: "y",
    number: "n\u{fa}mero",
    version: "versi\u{f3}n",
    percent: "por ciento",
    of: "de",
    by: "por",
    slash: "barra",
    range_start: "",
    range: "a",
    range_hours: "a",
    from: &["de", "desde"],
    between: &["entre"],
    on_day: &["el", "del", "al"],
    each: ["por segundo", "por minuto", "por hora"],
    api: "a pe i",
    months: [
        "enero",
        "febrero",
        "marzo",
        "abril",
        "mayo",
        "junio",
        "julio",
        "agosto",
        "septiembre",
        "octubre",
        "noviembre",
        "diciembre",
    ],
    letters: [
        "a",
        "be",
        "ce",
        "de",
        "e",
        "efe",
        "ge",
        "hache",
        "i",
        "jota",
        "ka",
        "ele",
        "eme",
        "ene",
        "o",
        "pe",
        "cu",
        "erre",
        "ese",
        "te",
        "u",
        "uve",
        "uve doble",
        "equis",
        "i griega",
        "zeta",
    ],
    units: [
        noun("milisegundo", "milisegundos", M),
        noun("segundo", "segundos", M),
        noun("minuto", "minutos", M),
        noun("hora", "horas", F),
        noun("d\u{ed}a", "d\u{ed}as", M),
        noun("kilobyte", "kilobytes", M),
        noun("megabyte", "megabytes", M),
        noun("gigabyte", "gigabytes", M),
        noun("terabyte", "terabytes", M),
        noun("p\u{ed}xel", "p\u{ed}xeles", M),
        noun("vez", "veces", F),
        noun("grado", "grados", M),
        noun("byte", "bytes", M),
    ],
    dollars: Money {
        whole: noun("d\u{f3}lar", "d\u{f3}lares", M),
        part: noun("centavo", "centavos", M),
    },
    euros: Money {
        whole: noun("euro", "euros", M),
        part: noun("c\u{e9}ntimo", "c\u{e9}ntimos", M),
    },
    pounds: Money {
        whole: noun("libra", "libras", F),
        part: noun("penique", "peniques", M),
    },
};

pub struct Spanish;

fn below_hundred(number: u64, form: Form) -> String {
    match (number, form.gender) {
        (21, Some(Gender::Feminine)) => return "veintiuna".to_string(),
        (21, Some(_)) => return "veinti\u{fa}n".to_string(),
        (0..30, _) => return BELOW_THIRTY[number as usize].to_string(),
        _ => {}
    }
    let ten = TENS[(number / 10) as usize];
    match (number % 10, form.gender) {
        (0, _) => ten.to_string(),
        (1, Some(Gender::Feminine)) => format!("{ten} y una"),
        (1, Some(_)) => format!("{ten} y un"),
        (units, _) => format!("{ten} y {}", BELOW_THIRTY[units as usize]),
    }
}

fn below_thousand(number: u64, form: Form) -> String {
    if number == 100 {
        return "cien".to_string();
    }
    let hundreds = match form.is_feminine() {
        true => HUNDREDS[(number / 100) as usize].replace("tos", "tas"),
        false => HUNDREDS[(number / 100) as usize].to_string(),
    };
    let rest = match (number / 100, number % 100, form.gender) {
        (0, rest, _) => return below_hundred(rest, form),
        (_, 0, _) => String::new(),
        (_, 1, Some(Gender::Feminine)) => "una".to_string(),
        (_, 1, Some(_)) => "un".to_string(),
        (_, rest, _) => below_hundred(rest, form),
    };
    joined(&[&hundreds, &rest])
}

fn whole(number: u64, form: Form) -> String {
    if number < THOUSAND {
        return below_thousand(number, form);
    }
    let before_noun = Form::with(M, "un");
    let millions = match number / MILLION {
        0 => String::new(),
        1 => "un mill\u{f3}n".to_string(),
        count => format!("{} millones", below_thousand(count, before_noun)),
    };
    let counted = match form.is_feminine() {
        true => form,
        false => before_noun,
    };
    let thousands = match number % MILLION / THOUSAND {
        0 => String::new(),
        1 => "mil".to_string(),
        count => format!("{} mil", below_thousand(count, counted)),
    };
    let rest = match (number % THOUSAND, form.gender) {
        (0, _) => String::new(),
        (1, Some(_)) => form.one.to_string(),
        (rest, _) => below_thousand(rest, form),
    };
    joined(&[&millions, &thousands, &rest])
}

fn nth(number: u64) -> String {
    if let Some(word) = ORDINALS.get(number as usize) {
        return (*word).to_string();
    }
    let ten = TENTHS[(number / 10) as usize];
    match number % 10 {
        0 => ten.to_string(),
        units if number < 20 => format!("{ten}{}", ORDINALS[units as usize]),
        units => format!("{ten} {}", ORDINALS[units as usize]),
    }
}

fn gender_of(noun: &str) -> Gender {
    if MASCULINE.contains(&noun) {
        return M;
    }
    let endings = [
        "a", "as", "i\u{f3}n", "iones", "dad", "dades", "tud", "tudes", "umbre",
    ];
    match FEMININE.contains(&noun) || has_ending(noun, &endings) {
        true => F,
        false => M,
    }
}

impl Grammar for Spanish {
    fn words(&self) -> &'static Words {
        &WORDS
    }

    fn alone(&self) -> Form {
        Form::alone("uno")
    }

    fn cardinal(&self, number: u64, form: Form) -> String {
        match number {
            1 => form.one.to_string(),
            _ => whole(number, form),
        }
    }

    fn ordinal(&self, number: u64, gender: Gender, place: &Place) -> String {
        if number > 99 {
            return whole(number, self.alone());
        }
        let word = nth(number);
        let is_before_noun = self.form(place).gender.is_some();
        match (gender, number % 10, is_before_noun) {
            (Gender::Feminine, _, _) => format!("{}a", &word[..word.len() - 1]),
            (_, 1 | 3, true) if word.ends_with("ro") => word[..word.len() - 1].to_string(),
            _ => word,
        }
    }

    fn ordinal_ending(&self, ending: &str) -> Option<Gender> {
        match ending {
            "\u{ba}" | "\u{b0}" | "er" | "ro" | "do" | "to" | "mo" | "vo" | "no" => Some(M),
            "\u{aa}" | "ra" | "da" | "ta" | "ma" | "va" | "na" => Some(F),
            _ => None,
        }
    }

    fn form_of(&self, _noun: &str, gender: Gender, _place: &Place) -> Form {
        match gender {
            Gender::Feminine => Form::with(F, "una"),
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

    fn time(&self, time: Time, place: &Place) -> Said {
        let feminine = Form::with(F, "una");
        let is_named = place.after_word(1) == "h";
        let hour = self.cardinal(time.hour, feminine);
        let minute = match time.minute {
            0 => String::new(),
            minute => format!("y {}", whole(minute, self.alone())),
        };
        let second = time.second.map_or(String::new(), |second| match second {
            1 => "y un segundo".to_string(),
            _ => format!("y {} segundos", whole(second, Form::with(M, "un"))),
        });
        let name = match (time.hour, time.minute, is_named) {
            (0, 0, _) | (_, 0, true) => "horas",
            _ => "",
        };
        let used = match is_named {
            true => 2,
            false => 1,
        };
        Said::through(joined(&[&hour, name, &minute, &second]), used)
    }

    fn date(&self, date: Date, _place: &Place) -> String {
        let day = whole(date.day, self.alone());
        let day = format!("{day} de {}", WORDS.months[date.month - 1]);
        match date.year {
            Some(year) => format!("{day} de {}", self.year(year)),
            None => day,
        }
    }

    fn has_spaced_thousands(&self) -> bool {
        true
    }

    fn million_link(&self, _noun: &str) -> &'static str {
        " de "
    }
}
