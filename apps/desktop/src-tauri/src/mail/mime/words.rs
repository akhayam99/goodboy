use super::charset::{decode_charset, decode_unlabelled};
use super::transfer::{decode_base64, decode_quoted_printable};

const MAX_WORD_BYTES: usize = 2_000;

struct Word {
    label: String,
    bytes: Vec<u8>,
    length: usize,
}

fn find(haystack: &[u8], needle: &[u8]) -> Option<usize> {
    haystack
        .windows(needle.len())
        .position(|window| window == needle)
}

fn word_at(raw: &[u8]) -> Option<Word> {
    let window = &raw[..raw.len().min(MAX_WORD_BYTES)];
    let body = window.strip_prefix(b"=?")?;
    let label_end = body.iter().position(|byte| *byte == b'?')?;
    let label = String::from_utf8_lossy(&body[..label_end]).into_owned();
    let label = label.split('*').next().unwrap_or_default().to_string();
    let encoding = body.get(label_end + 1)?.to_ascii_uppercase();
    if body.get(label_end + 2) != Some(&b'?') {
        return None;
    }
    let text = body.get(label_end + 3..)?;
    let text_end = find(text, b"?=")?;
    let text_bytes = &text[..text_end];
    let bytes = match encoding {
        b'B' => decode_base64(text_bytes),
        b'Q' => {
            let spaced: Vec<u8> = text_bytes
                .iter()
                .map(|byte| match byte {
                    b'_' => b' ',
                    other => *other,
                })
                .collect();
            decode_quoted_printable(&spaced)
        }
        _ => return None,
    };
    Some(Word {
        label,
        bytes,
        length: 2 + label_end + 3 + text_end + 2,
    })
}

#[derive(Default)]
struct Decoded {
    text: String,
    plain: Vec<u8>,
    pending: Option<(String, Vec<u8>)>,
}

impl Decoded {
    fn flush_word(&mut self) {
        let Some((label, bytes)) = self.pending.take() else {
            return;
        };
        self.text.push_str(&decode_charset(&bytes, &label));
    }

    fn flush_plain(&mut self) {
        if self.plain.is_empty() {
            return;
        }
        let plain = std::mem::take(&mut self.plain);
        self.text.push_str(&decode_unlabelled(&plain));
    }

    fn push_word(&mut self, word: Word) {
        let is_gap = self.plain.iter().all(u8::is_ascii_whitespace);
        if self.pending.is_some() && is_gap {
            self.plain.clear();
        }
        if !is_gap || self.pending.is_none() {
            self.flush_word();
            self.flush_plain();
        }
        if let Some((label, bytes)) = self.pending.as_mut() {
            if label.eq_ignore_ascii_case(&word.label) {
                bytes.extend(word.bytes);
                return;
            }
        }
        self.flush_word();
        self.pending = Some((word.label, word.bytes));
    }

    fn push_plain(&mut self, byte: u8) {
        self.plain.push(byte);
    }

    fn finish(mut self) -> String {
        self.flush_word();
        self.flush_plain();
        self.text
    }
}

pub(crate) fn decode_words(raw: &[u8]) -> String {
    let mut decoded = Decoded::default();
    let mut index = 0;
    while index < raw.len() {
        if raw[index] == b'=' {
            if let Some(word) = word_at(&raw[index..]) {
                index += word.length;
                decoded.push_word(word);
                continue;
            }
        }
        decoded.push_plain(raw[index]);
        index += 1;
    }
    decoded.finish()
}

pub(crate) fn is_hidden_mark(character: char) -> bool {
    matches!(
        character,
        '\u{ad}'
            | '\u{34f}'
            | '\u{61c}'
            | '\u{200b}'..='\u{200f}'
            | '\u{202a}'..='\u{202e}'
            | '\u{2060}'..='\u{2069}'
            | '\u{feff}'
    )
}

pub(crate) fn tidy_line(text: &str) -> String {
    let visible: String = text
        .chars()
        .filter(|character| !is_hidden_mark(*character))
        .map(|character| match character.is_control() {
            true => ' ',
            false => character,
        })
        .collect();
    visible.split_whitespace().collect::<Vec<_>>().join(" ")
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn encoded_words_read_in_italian_and_english() {
        for (raw, expected) in [
            ("=?utf-8?B?UmV2aXNpb25lIGZhdHR1cmE=?=", "Revisione fattura"),
            ("=?UTF-8?Q?Perch=C3=A9_no=3F?=", "Perch\u{e9} no?"),
            (
                "Re: =?iso-8859-1?Q?citt=E0?= update",
                "Re: citt\u{e0} update",
            ),
            ("=?utf-8?q?North?= =?utf-8?q?wind?=", "Northwind"),
            ("=?utf-8?q?Perch=C3?= =?utf-8?q?=A9?=", "Perch\u{e9}"),
            ("=?utf-8?q?A?= =?iso-8859-1?q?=E9?=", "A\u{e9}"),
            ("=?utf-8*it?q?ciao?=", "ciao"),
            ("=?utf-8?x?nope?=", "=?utf-8?x?nope?="),
            ("=?utf-8?q?unfinished", "=?utf-8?q?unfinished"),
        ] {
            assert_eq!(decode_words(raw.as_bytes()), expected, "{raw}");
        }
    }

    #[test]
    fn many_openings_with_no_end_stay_bounded() {
        let raw = "=?a?q?x ".repeat(20_000);
        assert_eq!(decode_words(raw.as_bytes()), raw);
    }

    #[test]
    fn a_tidy_line_has_no_control_or_direction_marks() {
        assert_eq!(
            tidy_line("  Acme\u{202e}\u{200b}\r\n\tbilling\u{0}  "),
            "Acme billing"
        );
    }
}
