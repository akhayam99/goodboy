type Replacements = [(char, Option<char>)];

const APOSTROPHES: [(char, Option<char>); 2] = [('\u{2019}', Some('\'')), ('\u{2018}', Some('\''))];
const LATIN_QUOTES: [(char, Option<char>); 9] = [
    ('"', None),
    ('\u{201c}', None),
    ('\u{201d}', None),
    ('\u{201e}', None),
    ('\u{ab}', None),
    ('\u{bb}', None),
    ('(', None),
    (')', None),
    ('[', None),
];
const CLOSING_BRACKET: (char, Option<char>) = (']', None);
const EN_DASH: (char, Option<char>) = ('\u{2013}', Some(','));
const EM_DASH: (char, Option<char>) = ('\u{2014}', Some(','));
const COLON: (char, Option<char>) = (':', Some(','));
const INVERTED_BANG: (char, Option<char>) = ('\u{a1}', None);
const INVERTED_QUESTION: (char, Option<char>) = ('\u{bf}', None);

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum Tongue {
    English,
    Italian,
    Spanish,
    French,
    German,
}

impl Tongue {
    fn of(language: &str) -> Self {
        let code = language
            .split(['-', '_'])
            .next()
            .unwrap_or_default()
            .to_ascii_lowercase();
        match code.as_str() {
            "it" => Tongue::Italian,
            "es" => Tongue::Spanish,
            "fr" => Tongue::French,
            "de" => Tongue::German,
            _ => Tongue::English,
        }
    }

    fn replacements(self) -> Vec<(char, Option<char>)> {
        let mut table = APOSTROPHES.to_vec();
        if self == Tongue::English {
            return table;
        }
        table.extend(LATIN_QUOTES);
        table.push(CLOSING_BRACKET);
        match self {
            Tongue::Spanish => table.extend([EN_DASH, INVERTED_BANG, INVERTED_QUESTION]),
            Tongue::French => table.extend([EN_DASH, COLON]),
            Tongue::German => table.extend([EN_DASH, EM_DASH]),
            _ => table.push(EN_DASH),
        }
        table
    }
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Rules {
    replaced: Vec<(char, Option<char>)>,
    is_semicolon_a_comma: bool,
}

impl Rules {
    pub fn of(language: &str) -> Self {
        let tongue = Tongue::of(language);
        Self {
            replaced: tongue.replacements(),
            is_semicolon_a_comma: matches!(tongue, Tongue::French | Tongue::German),
        }
    }
}

const ENDINGS: [char; 4] = ['.', '!', '?', '\u{2026}'];
const WEAK_ENDINGS: [char; 6] = [',', ';', ':', '-', '\u{2013}', '\u{2014}'];
const CLOSERS: [char; 7] = ['"', '\'', '\u{201d}', '\u{2019}', ')', ']', '\u{bb}'];
const SHORT_LINE_WORDS: usize = 4;
const SHORT_LINE_TAIL: usize = 3;
const LONG_LINE_TAIL: usize = 1;
const EXTRA_TAIL: usize = 2;

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Prepared {
    pub text: String,
    pub tail_pieces: usize,
}

fn replaced(text: &str, table: &Replacements) -> String {
    let mut output = String::with_capacity(text.len());
    for letter in text.chars() {
        match table.iter().find(|(from, _)| *from == letter) {
            Some((_, Some(to))) => output.push(*to),
            Some((_, None)) => {}
            None => output.push(letter),
        }
    }
    output.split_whitespace().collect::<Vec<_>>().join(" ")
}

fn without_marks_after_an_ending(text: &str) -> String {
    let mut output = String::with_capacity(text.len());
    let mut held = String::new();
    let mut is_after_ending = false;
    for letter in text.chars() {
        if is_after_ending && letter.is_whitespace() {
            held.push(letter);
            continue;
        }
        if is_after_ending && [',', ';', ':'].contains(&letter) {
            held.clear();
            is_after_ending = false;
            continue;
        }
        output.push_str(&held);
        held.clear();
        output.push(letter);
        is_after_ending = ENDINGS.contains(&letter);
    }
    output.push_str(&held);
    output
}

fn capitalized(text: &str) -> String {
    let mut letters = text.chars();
    match letters.next() {
        Some(first) if !first.is_uppercase() => first.to_uppercase().chain(letters).collect(),
        _ => text.to_string(),
    }
}

fn with_an_ending(text: &str) -> String {
    let core = text.trim_end_matches(|letter| CLOSERS.contains(&letter) || letter == ' ');
    let closers = text[core.len()..].trim();
    match core.chars().last() {
        None => text.to_string(),
        Some(last) if ENDINGS.contains(&last) => text.to_string(),
        Some(last) if WEAK_ENDINGS.contains(&last) => {
            let bare =
                core.trim_end_matches(|letter| WEAK_ENDINGS.contains(&letter) || letter == ' ');
            format!("{bare}.{closers}")
        }
        Some(_) => format!("{text}."),
    }
}

pub fn prepare(text: &str, rules: &Rules) -> Option<Prepared> {
    let text = without_marks_after_an_ending(&replaced(text.trim(), &rules.replaced));
    if text.is_empty() {
        return None;
    }
    let text = match rules.is_semicolon_a_comma {
        true => text.replace(';', ","),
        false => text,
    };
    let tail = match text.split_whitespace().count() <= SHORT_LINE_WORDS {
        true => SHORT_LINE_TAIL,
        false => LONG_LINE_TAIL,
    };
    Some(Prepared {
        text: with_an_ending(&capitalized(&text)),
        tail_pieces: tail + EXTRA_TAIL,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    fn text_of(input: &str) -> String {
        prepare(input, &Rules::of("it")).expect("some text").text
    }

    #[test]
    fn a_line_starts_with_a_capital_and_ends_with_a_period() {
        assert_eq!(text_of("  ho fatto il rebase "), "Ho fatto il rebase.");
        assert_eq!(
            text_of("Vuoi che faccia il push?"),
            "Vuoi che faccia il push?"
        );
    }

    #[test]
    fn a_weak_ending_becomes_a_period() {
        assert_eq!(text_of("Ci sono tre commenti,"), "Ci sono tre commenti.");
        assert_eq!(text_of("Ecco il piano: -"), "Ecco il piano.");
    }

    #[test]
    fn quotes_and_brackets_are_dropped_and_the_dash_becomes_a_comma() {
        assert_eq!(
            text_of("\u{ab}Fatto\u{bb} (quasi) \u{2013} manca il test"),
            "Fatto quasi , manca il test."
        );
        assert_eq!(text_of("l\u{2019}ultimo"), "L'ultimo.");
    }

    #[test]
    fn a_comma_left_after_a_dropped_quote_goes_away() {
        assert_eq!(text_of("\"Ci sei?\", ha chiesto"), "Ci sei? ha chiesto.");
    }

    #[test]
    fn a_short_line_keeps_a_longer_tail() {
        assert_eq!(
            prepare("Fatto.", &Rules::of("it"))
                .expect("text")
                .tail_pieces,
            5
        );
        assert_eq!(
            prepare("Ho fatto il rebase su main.", &Rules::of("it"))
                .expect("text")
                .tail_pieces,
            3
        );
    }

    #[test]
    fn nothing_to_say_is_nothing() {
        assert_eq!(prepare("  \"\" ", &Rules::of("it")), None);
    }

    fn text_in(language: &str, input: &str) -> String {
        prepare(input, &Rules::of(language))
            .expect("some text")
            .text
    }

    #[test]
    fn english_keeps_its_quotes_and_brackets() {
        assert_eq!(
            text_in("en", "He said \"push it\" (twice)"),
            "He said \"push it\" (twice)."
        );
        assert_eq!(text_in("en", "it\u{2019}s done"), "It's done.");
    }

    #[test]
    fn spanish_drops_the_inverted_marks() {
        assert_eq!(
            text_in("es", "\u{bf}Quieres hacer el push?"),
            "Quieres hacer el push?"
        );
        assert_eq!(text_in("es", "\u{a1}Listo!"), "Listo!");
    }

    #[test]
    fn french_turns_a_colon_and_a_semicolon_into_commas() {
        assert_eq!(
            text_in("fr", "Voici le plan: un rebase; puis le push"),
            "Voici le plan, un rebase, puis le push."
        );
    }

    #[test]
    fn german_turns_a_semicolon_and_an_em_dash_into_commas() {
        assert_eq!(
            text_in("de", "Fertig; der Merge \u{2014} bitte pr\u{fc}fen"),
            "Fertig, der Merge , bitte pr\u{fc}fen."
        );
    }

    #[test]
    fn italian_keeps_its_semicolon_and_colon() {
        assert_eq!(text_in("it", "Ecco: uno; due"), "Ecco: uno; due.");
    }

    #[test]
    fn an_unknown_language_reads_like_english() {
        assert_eq!(Rules::of("xx"), Rules::of("en"));
        assert_eq!(Rules::of("fr-FR"), Rules::of("fr"));
    }
}
