use crate::util::redact::redact_text;

pub(crate) const MAX_LINE_CHARS: usize = 200;
pub(crate) const MAX_BLOCK_CHARS: usize = 5_000;
pub(crate) const MAX_WHOLE_CHARS: usize = 60_000;
pub(crate) const AT_END: &str = "end";
pub(crate) const IN_PLACE_OF_ALL: &str = "all";

#[derive(Debug, PartialEq, Eq)]
pub(crate) enum TextRefusal {
    TooLong,
    Secret,
    NotOneLine,
}

pub(crate) fn checked_text(text: &str, is_multiline: bool) -> Result<String, TextRefusal> {
    let cap = match is_multiline {
        true => MAX_BLOCK_CHARS,
        false => MAX_LINE_CHARS,
    };
    if text.chars().count() > cap {
        return Err(TextRefusal::TooLong);
    }
    if !is_multiline && text.contains(['\n', '\r']) {
        return Err(TextRefusal::NotOneLine);
    }
    if redact_text(text) != text {
        return Err(TextRefusal::Secret);
    }
    Ok(text.to_string())
}

pub(crate) fn shown(text: &str, cap: usize) -> String {
    redact_text(text)
        .split_whitespace()
        .collect::<Vec<_>>()
        .join(" ")
        .chars()
        .take(cap)
        .collect()
}

pub(crate) fn shown_block(text: &str) -> String {
    redact_text(text).chars().take(MAX_BLOCK_CHARS).collect()
}

pub(crate) fn whole(text: &str) -> String {
    redact_text(text).chars().take(MAX_WHOLE_CHARS).collect()
}

pub(crate) fn is_blank(text: &str) -> bool {
    text.trim().is_empty()
}

#[cfg(test)]
mod tests {
    use super::*;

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
    fn shows_a_label_redacted_collapsed_and_cut() {
        assert_eq!(shown("  Send \n invoice ", 200), "Send invoice");
        assert_eq!(shown(&"b".repeat(300), 200).chars().count(), 200);
        assert!(!shown("password: hunter2hunter2", 200).contains("hunter2"));
    }
}
