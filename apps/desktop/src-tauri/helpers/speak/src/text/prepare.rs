const REPLACED: [(char, Option<char>); 13] = [
    ('"', None),
    ('\u{201c}', None),
    ('\u{201d}', None),
    ('\u{201e}', None),
    ('\u{ab}', None),
    ('\u{bb}', None),
    ('\u{2019}', Some('\'')),
    ('\u{2018}', Some('\'')),
    ('(', None),
    (')', None),
    ('[', None),
    (']', None),
    ('\u{2013}', Some(',')),
];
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

fn replaced(text: &str) -> String {
    let mut output = String::with_capacity(text.len());
    for letter in text.chars() {
        match REPLACED.iter().find(|(from, _)| *from == letter) {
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

pub fn prepare(text: &str) -> Option<Prepared> {
    let text = without_marks_after_an_ending(&replaced(text.trim()));
    if text.is_empty() {
        return None;
    }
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
        prepare(input).expect("some text").text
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
        assert_eq!(prepare("Fatto.").expect("text").tail_pieces, 5);
        assert_eq!(
            prepare("Ho fatto il rebase su main.")
                .expect("text")
                .tail_pieces,
            3
        );
    }

    #[test]
    fn nothing_to_say_is_nothing() {
        assert_eq!(prepare("  \"\" "), None);
    }
}
