use crate::util::redact::{redact_text, MASK};

pub(crate) const MAX_LINE_CHARS: usize = 200;
pub(crate) const MAX_BLOCK_CHARS: usize = 5_000;
pub(crate) const MAX_WHOLE_CHARS: usize = 60_000;
const MAX_COVERED_LINE_CHARS: usize = 2_000;
pub(crate) const AT_END: &str = "end";
pub(crate) const IN_PLACE_OF_ALL: &str = "all";

#[derive(Debug, PartialEq, Eq)]
pub(crate) enum TextRefusal {
    TooLong,
    Secret,
    NotOneLine,
}

pub(crate) struct TypedText<'a> {
    pub(crate) text: &'a str,
    pub(crate) is_multiline: bool,
    pub(crate) is_covered: bool,
}

pub(crate) fn checked_text(
    TypedText {
        text,
        is_multiline,
        is_covered,
    }: TypedText<'_>,
) -> Result<String, TextRefusal> {
    let cap = match (is_multiline, is_covered) {
        (true, true) => MAX_WHOLE_CHARS,
        (true, false) => MAX_BLOCK_CHARS,
        (false, true) => MAX_COVERED_LINE_CHARS,
        (false, false) => MAX_LINE_CHARS,
    };
    if text.chars().count() > cap {
        return Err(TextRefusal::TooLong);
    }
    if !is_multiline && text.contains(['\n', '\r']) {
        return Err(TextRefusal::NotOneLine);
    }
    if is_masked(text) {
        return Err(TextRefusal::Secret);
    }
    Ok(text.to_string())
}

pub(crate) fn shown(text: &str, cap: usize) -> String {
    redact_text(&seen_text(text))
        .split_whitespace()
        .collect::<Vec<_>>()
        .join(" ")
        .chars()
        .take(cap)
        .collect()
}

pub(crate) fn shown_in_middle(text: &str) -> String {
    let whole: Vec<char> = shown(text, usize::MAX).chars().collect();
    if whole.len() <= MAX_LINE_CHARS {
        return whole.into_iter().collect();
    }
    let kept = (MAX_LINE_CHARS - 1) / 2;
    let start = whole.iter().take(kept);
    let end = whole.iter().skip(whole.len() - kept);
    start
        .chain(std::iter::once(&'\u{2026}'))
        .chain(end)
        .collect()
}

pub(crate) fn shown_block(text: &str) -> String {
    redact_text(&seen_text(text))
        .chars()
        .take(MAX_BLOCK_CHARS)
        .collect()
}

pub(crate) fn whole(text: &str) -> String {
    redact_text(text).chars().take(MAX_WHOLE_CHARS).collect()
}

fn is_unseen_mark(letter: char) -> bool {
    (letter.is_control() && !letter.is_whitespace())
        || matches!(
            letter,
            '\u{ad}'
                | '\u{61c}'
                | '\u{180e}'
                | '\u{200b}'..='\u{200f}'
                | '\u{202a}'..='\u{202e}'
                | '\u{2060}'..='\u{206f}'
                | '\u{2800}'
                | '\u{3164}'
                | '\u{feff}'
        )
}

fn is_unseen(letter: char) -> bool {
    letter.is_whitespace() || is_unseen_mark(letter)
}

pub(crate) fn seen_text(text: &str) -> String {
    text.chars()
        .filter(|letter| !is_unseen_mark(*letter))
        .collect()
}

pub(crate) fn is_blank(text: &str) -> bool {
    text.chars().all(is_unseen)
}

pub(crate) fn is_masked(text: &str) -> bool {
    redact_text(text) != text
}

pub(crate) fn has_mask(text: &str) -> bool {
    text.contains(MASK)
}

pub(crate) fn is_cut(text: &str, holds: usize, is_whole: bool) -> bool {
    if is_whole {
        return text.chars().count().min(MAX_WHOLE_CHARS) < holds;
    }
    let line = text.split_whitespace().collect::<Vec<_>>().join(" ");
    line.chars().count().min(MAX_LINE_CHARS) < holds
}

#[cfg(test)]
mod tests {
    use super::*;

    fn checked_text(text: &str, is_multiline: bool) -> Result<String, TextRefusal> {
        super::checked_text(TypedText {
            text,
            is_multiline,
            is_covered: false,
        })
    }

    #[test]
    fn takes_a_long_text_under_the_wide_yes_and_never_a_secret() {
        let covered = |text: &str, is_multiline| {
            super::checked_text(TypedText {
                text,
                is_multiline,
                is_covered: true,
            })
        };
        assert!(covered(&"a".repeat(60_000), true).is_ok());
        assert!(covered(&"a".repeat(2_000), false).is_ok());
        assert_eq!(
            covered(&"a".repeat(60_001), true),
            Err(TextRefusal::TooLong)
        );
        assert_eq!(
            covered("password: hunter2hunter2", true),
            Err(TextRefusal::Secret)
        );
    }

    #[test]
    fn keeps_a_plain_line_as_it_was_typed() {
        assert_eq!(
            checked_text("Northwind 42", false),
            Ok("Northwind 42".into())
        );
        assert_eq!(
            checked_text("  two  spaces ", false),
            Ok("  two  spaces ".into())
        );
        assert_eq!(checked_text("", false), Ok(String::new()));
    }

    #[test]
    fn cuts_a_single_line_field_at_200_characters() {
        assert!(checked_text(&"a".repeat(200), false).is_ok());
        assert_eq!(
            checked_text(&"a".repeat(201), false),
            Err(TextRefusal::TooLong)
        );
    }

    #[test]
    fn cuts_a_longer_field_at_5000_characters() {
        assert!(checked_text(&"a".repeat(5_000), true).is_ok());
        assert_eq!(
            checked_text(&"a".repeat(5_001), true),
            Err(TextRefusal::TooLong)
        );
    }

    #[test]
    fn counts_characters_and_not_bytes() {
        assert!(checked_text(&"é".repeat(200), false).is_ok());
    }

    #[test]
    fn refuses_a_second_line_in_a_single_line_field_and_keeps_it_in_a_longer_one() {
        assert_eq!(
            checked_text("one\ntwo", false),
            Err(TextRefusal::NotOneLine)
        );
        assert!(checked_text("one\ntwo", true).is_ok());
    }

    #[test]
    fn refuses_a_text_that_redaction_would_change() {
        for text in [
            "password: hunter2hunter2",
            "key sk-abcdefghijklmnopqrstuv",
            "token=abcdefghijklmnop1234",
        ] {
            assert_eq!(checked_text(text, true), Err(TextRefusal::Secret), "{text}");
        }
    }

    #[test]
    fn a_text_nobody_can_see_is_blank() {
        for text in [
            "",
            " \n",
            "\u{feff}",
            "\u{200b}",
            " \u{2060}\u{200d}\n",
            "\u{2800}\u{3164}",
        ] {
            assert!(is_blank(text), "{text:?}");
        }
        for text in ["a", "\u{200b}a", ".", "***"] {
            assert!(!is_blank(text), "{text:?}");
        }
    }

    #[test]
    fn a_masked_value_is_not_called_cut_when_all_of_it_was_read() {
        let text = "First line\npassword: hunter2hunter2\nLast line";
        let holds = text.chars().count();

        assert!(is_masked(text));
        assert!(has_mask(&whole(text)));
        assert!(!is_cut(text, holds, true));
        assert!(is_cut(&"a".repeat(200), 400, false));
        assert!(is_cut(
            &"a".repeat(MAX_WHOLE_CHARS + 1),
            MAX_WHOLE_CHARS + 1,
            true
        ));
    }

    #[test]
    fn a_label_never_carries_a_character_that_hides_or_turns_the_words() {
        assert_eq!(shown("Save\u{202e}evas\u{7}\u{1b}[2K", 200), "Saveevas[2K");
        assert_eq!(shown("de\u{200b}lete", 200), "delete");
        assert_eq!(shown_block("one\u{2066}\n\ttwo"), "one\n\ttwo");
    }

    #[test]
    fn a_long_name_loses_its_middle_and_keeps_its_ending() {
        let cut = shown_in_middle(&format!("{}.pdf.command", "a".repeat(300)));

        assert_eq!(cut.chars().count(), 199);
        assert!(cut.ends_with(".pdf.command") && cut.contains('\u{2026}'));
        assert_eq!(shown_in_middle("report.pdf"), "report.pdf");
    }

    #[test]
    fn shows_a_label_redacted_collapsed_and_cut() {
        assert_eq!(shown("  Send \n invoice ", 200), "Send invoice");
        assert_eq!(shown(&"b".repeat(300), 200).chars().count(), 200);
        assert!(!shown("password: hunter2hunter2", 200).contains("hunter2"));
    }
}
